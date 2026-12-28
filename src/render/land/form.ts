// SPDX-License-Identifier: GPL-3.0-or-later
//
// The form of the land: everything about it that never changes during a game, worked out once from the
// map's tiles as smooth fields of a few samples a tile. From these the shader knows, for every point,
// how much of it is marsh, high bank, sand or rock, how high it lies, which way it slopes, and how far
// out in the river it is. Nothing here touches PixiJS, so all of it can be tested.
import { QC } from '../../core/constants';
import { Feature, type MapState, Terrain } from '../../core/types';
import { clamp, noise, noiseField, packHalves, spread, step } from './numbers';

/** Samples a tile. The fields are smooth, and the chip reads between the samples. */
export const FORM_SCALE = 4;

/** A cubit (0.52 m) as a share of a tile (about 4.6 m). */
export const CUBIT = 0.114;

/** Height in cubits at which the basin ends and the fall of the river bank begins, and where its crest does. */
const BANK_FOOT = 14.9;
const BANK_TOP = 17.4;

/** The river's floor, for the slope of its banks only: deep enough for the banks to catch the light. */
const RIVER_FLOOR = 11;

/** The high desert stands on a cliff: what a rock tile rises above this many cubits it rises at once. */
const CLIFF_FOOT = 22;

/** Towards the sun, across the ground (x east, y south), and how steeply it stands: see pictures.md. */
export const SUN_X = -0.837;
export const SUN_Y = 0.547;
export const SUN_RISE = 1.033;

export interface Form {
  /** Samples across and down. */
  w: number;
  h: number;
  /** Shares of 255 for marsh, high bank, sand and rock; what is left is the low black land. */
  kinds: Uint8Array;
  /** Limestone and granite deposits, the shade thrown by high ground, and where the sand lies thick. */
  stone: Uint8Array;
  /** Half-precision: height in cubits, slope east and south (tiles up per tile), distance out into the river. */
  relief: Uint16Array;
  /** The same distance again, in tiles, for whoever asks without the chip (edge.ts). */
  shore: Float32Array;
}

/** One value for every tile. */
function perTile(map: MapState, of: (i: number) => number): Float32Array {
  const out = new Float32Array(map.w * map.h);
  for (let i = 0; i < out.length; i++) out[i] = of(i);
  return out;
}

/** How much a tile of soil belongs to the high river bank: 0 in the basin, 1 on the crest and on rises. */
function bankShare(map: MapState, i: number): number {
  if (map.terrain[i] !== Terrain.Soil) return 0;
  return clamp(((map.elev[i] as number) / QC - BANK_FOOT) / (BANK_TOP - BANK_FOOT), 0, 1);
}

/** What is thrown for every sample at once: swells, the drift of the sand, the roughness of rock, thin and thick sand. */
interface Roughness {
  swell: Float32Array;
  drift: Float32Array;
  crag: Float32Array;
  thick: Float32Array;
}

function roughnessOf(W: number, H: number): Roughness {
  const s = FORM_SCALE;
  return {
    swell: noiseField(W, H, { wide: 1 / (3.1 * s), high: 1 / (3.1 * s), seed: 11, octaves: 3 }),
    drift: noiseField(W, H, { wide: 1 / (5.5 * s), high: 1 / (3.6 * s), seed: 23, octaves: 2, east: 7 }),
    crag: noiseField(W, H, { wide: 1 / (4.2 * s), high: 1 / (4.2 * s), seed: 37, octaves: 4, gain: 0.55 }),
    thick: noiseField(W, H, { wide: 1 / (6.5 * s), high: 1 / (4.4 * s), seed: 43, octaves: 4, gain: 0.6 }),
  };
}

/** The natural unevenness laid over the generator's heights at a sample, in cubits, by the kind of ground. */
function unevenness(of: Roughness, i: number, x: number, y: number, sand: number, rock: number): number {
  let h = (of.swell[i] as number) * 0.5;
  if (sand > 0.02) {
    // Low dunes: their crests lie across the north wind, steeper on the south side, away from it.
    const drift = of.drift[i] as number;
    const wave = noise(x / 7 + drift * 0.6, y / 2.7 + drift * 0.9, 29, 2);
    h += sand * ((1 - Math.abs(wave) * 2) * 1.5 + drift * 0.8);
  }
  if (rock > 0.02) h += rock * (of.crag[i] as number) * 4.5;
  return h;
}

/**
 * Where the plateau has its edge: 1 on it, 0 below, with buttresses and gullies cut into the line. `share`
 * is the smooth share of rock tiles; chance only matters where that is neither 0 nor 1.
 */
function plateau(x: number, y: number, share: number): number {
  if (share < 0.03 || share > 0.97) return share < 0.5 ? 0 : 1;
  const crag = noise(x / 3.7, y / 3.7, 47, 2) * 0.5 + noise(x / 1.15, y / 1.15, 53, 2, 0.6) * 0.42;
  return step(0.38, 0.62, share + crag * 4 * share * (1 - share));
}

/** Distance (tiles) from every sample to the nearest one of the other kind: positive inside the water. */
function shoreDistance(river: Float32Array, W: number, H: number): Float32Array {
  const far = 1e6;
  const inside = new Float32Array(W * H);
  const outside = new Float32Array(W * H);
  for (let i = 0; i < inside.length; i++) {
    const wet = (river[i] as number) >= 0.5;
    inside[i] = wet ? far : 0;
    outside[i] = wet ? 0 : far;
  }
  sweep(inside, W, H);
  sweep(outside, W, H);
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const f = (river[i] as number) - 0.5;
      const rough = ((inside[i] as number) - (outside[i] as number)) / FORM_SCALE;
      // Close to the shore the smooth field itself says where the line runs, finer than a sample.
      const gx = ((river[x < W - 1 ? i + 1 : i] as number) - (river[x > 0 ? i - 1 : i] as number)) / 2;
      const gy = ((river[y < H - 1 ? i + W : i] as number) - (river[y > 0 ? i - W : i] as number)) / 2;
      const steep = Math.hypot(gx, gy) * FORM_SCALE;
      const near = steep > 0.12 ? f / steep : rough;
      const t = step(0.35, 0.9, Math.abs(rough));
      out[i] = near * (1 - t) + rough * t;
    }
  }
  return soften(out, W, H);
}

/** Two passes that carry distances across the field, by whole and diagonal steps (in samples). */
function sweep(d: Float32Array, W: number, H: number): void {
  const go = (i: number, j: number, cost: number): void => {
    const v = (d[j] as number) + cost;
    if (v < (d[i] as number)) d[i] = v;
  };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (x > 0) go(i, i - 1, 1);
      if (y > 0) go(i, i - W, 1);
      if (x > 0 && y > 0) go(i, i - W - 1, Math.SQRT2);
      if (x < W - 1 && y > 0) go(i, i - W + 1, Math.SQRT2);
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (x < W - 1) go(i, i + 1, 1);
      if (y < H - 1) go(i, i + W, 1);
      if (x < W - 1 && y < H - 1) go(i, i + W + 1, Math.SQRT2);
      if (x > 0 && y < H - 1) go(i, i + W - 1, Math.SQRT2);
    }
  }
}

/** A light smoothing over three by three samples. */
function soften(a: Float32Array, W: number, H: number): Float32Array {
  const out = new Float32Array(a.length);
  for (let y = 0; y < H; y++) {
    const up = (y > 0 ? y - 1 : y) * W;
    const mid = y * W;
    const low = (y < H - 1 ? y + 1 : y) * W;
    for (let x = 0; x < W; x++) {
      const l = x > 0 ? x - 1 : x;
      const r = x < W - 1 ? x + 1 : x;
      out[mid + x] =
        ((a[up + l] as number) + (a[up + r] as number) + (a[low + l] as number) + (a[low + r] as number)) /
          16 +
        ((a[up + x] as number) + (a[low + x] as number) + (a[mid + l] as number) + (a[mid + r] as number)) /
          8 +
        (a[mid + x] as number) / 4;
    }
  }
  return out;
}

/**
 * How deep each sample lies in the shade of higher ground, 0 to 1: a walk towards the sun, looking for
 * ground that stands above the ray.
 */
function shade(height: Float32Array, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H);
  const steps = 11;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const here = (height[i] as number) * CUBIT;
      let most = 0;
      for (let k = 1; k <= steps; k++) {
        const far = k * 0.75; // samples
        const qx = Math.round(x + SUN_X * far);
        const qy = Math.round(y + SUN_Y * far);
        if (qx < 0 || qy < 0 || qx >= W || qy >= H) break;
        const over = (height[qy * W + qx] as number) * CUBIT - here - (far / FORM_SCALE) * SUN_RISE;
        if (over > most) most = over;
      }
      out[i] = step(0, 0.16, most);
    }
  }
  return soften(out, W, H);
}

/** Works out the form of the land of a map. It takes a few hundredths of a second, once a game. */
export function formOf(map: MapState): Form {
  const { w, h } = map;
  const s = FORM_SCALE;
  const W = w * s;
  const H = h * s;
  const isWater = (i: number): boolean => map.terrain[i] === Terrain.Water;
  const field = (of: (i: number) => number): Float32Array => spread(perTile(map, of), w, h, s);
  const river = field((i) => (isWater(i) ? 1 : 0));
  const marsh = field((i) => (map.terrain[i] === Terrain.Marsh ? 1 : 0));
  const bank = field((i) => bankShare(map, i));
  const sand = field((i) => (map.terrain[i] === Terrain.Sand ? 1 : 0));
  const rock = field((i) => (map.terrain[i] === Terrain.Rock ? 1 : 0));
  const lime = field((i) => (map.feature[i] === Feature.Limestone ? 1 : 0));
  const granite = field((i) => (map.feature[i] === Feature.Granite ? 1 : 0));
  const above = (i: number): number =>
    map.terrain[i] === Terrain.Rock ? Math.max(0, (map.elev[i] as number) / QC - CLIFF_FOOT) : 0;
  const height = field((i) => (isWater(i) ? RIVER_FLOOR : (map.elev[i] as number) / QC - above(i)));
  const cliff = field(above);

  const n = W * H;
  const kinds = new Uint8Array(n * 4);
  const stone = new Uint8Array(n * 4);
  const byte = (v: number): number => Math.round(clamp(v, 0, 1) * 255);
  const rough = roughnessOf(W, H);
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      // Under the river the land beside it goes on, so that the shore belongs to what it is the shore of.
      const land = Math.max(1 - (river[i] as number), 1e-3);
      const o = i * 4;
      const tx = (x + 0.5) / s;
      const ty = (y + 0.5) / s;
      const stones = (rock[i] as number) / land;
      const high = plateau(tx, ty, stones);
      const dunes = clamp((sand[i] as number) / land + stones - high, 0, 1);
      kinds[o] = byte((marsh[i] as number) / land);
      kinds[o + 1] = byte((bank[i] as number) / land);
      kinds[o + 2] = byte(dunes);
      kinds[o + 3] = byte(high);
      // The tiles' own heights are spread smoothly; the step up to the plateau is not.
      const step_ = stones > 0.03 ? ((cliff[i] as number) / land / Math.max(stones, 0.12)) * high : 0;
      height[i] = (height[i] as number) + step_ + unevenness(rough, i, tx, ty, dunes, high);
      stone[o] = byte(lime[i] as number);
      stone[o + 1] = byte(granite[i] as number);
      stone[o + 3] = byte(0.5 + 0.5 * (rough.thick[i] as number));
    }
  }
  const shadow = shade(height, W, H);
  const out = shoreDistance(river, W, H);
  const relief = new Float32Array(n * 4);
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const west = height[x > 0 ? i - 1 : i] as number;
      const east = height[x < W - 1 ? i + 1 : i] as number;
      const north = height[y > 0 ? i - W : i] as number;
      const south = height[y < H - 1 ? i + W : i] as number;
      const o = i * 4;
      stone[o + 2] = byte(shadow[i] as number);
      relief[o] = height[i] as number;
      relief[o + 1] = ((east - west) / 2) * s * CUBIT;
      relief[o + 2] = ((south - north) / 2) * s * CUBIT;
      relief[o + 3] = out[i] as number;
    }
  }
  const halves = new Uint16Array(n * 4);
  packHalves(relief, halves);
  return { w: W, h: H, kinds, stone, relief: halves, shore: out };
}

/** The form of a map, worked out once for the picture and for those who live in it. */
export function theForm(map: MapState): Form {
  const kept = known.get(map.terrain);
  if (kept) return kept;
  const form = formOf(map);
  known.set(map.terrain, form);
  return form;
}
const known = new WeakMap<object, Form>();
