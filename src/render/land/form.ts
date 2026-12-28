// SPDX-License-Identifier: GPL-3.0-or-later
//
// The form of the land: everything about it that never changes during a game, worked out once from the
// map's tiles as smooth fields of a few samples a tile. From these the shader knows, for every point,
// how much of it is marsh, high bank, sand or rock, how high it lies, which way it slopes, and how far
// out in the river it is. Nothing here touches PixiJS, so all of it can be tested.
import { QC } from '../../core/constants';
import { Feature, type MapState, Terrain } from '../../core/types';
import { borderDistance, cliffAt, dryBeds, roundedLeast } from './desert';
import { clamp, noiseField, packHalves, spread, step } from './numbers';
import { layBed } from './river';
import { cutMouths, SWAMP_FLOOR, SWAMP_REACH, swampField, withoutSwamps } from './swamp';

/** Samples a tile. The fields are smooth, and the chip reads between the samples. */
export const FORM_SCALE = 4;

/** A cubit (0.52 m) as a share of a tile (about 4.6 m). */
export const CUBIT = 0.114;

/** Height in cubits at which the basin ends and the fall of the river bank begins, and where its crest does. */
const BANK_FOOT = 14.9;
const BANK_TOP = 17.4;

/** The river's floor, for the slope of its banks only: deep enough for the banks to catch the light. */
const RIVER_FLOOR = 11;

/** Tiles from the river that belong to its own bank, whose crest is level and whose sides are steep. */
const LEVEE = 5;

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
  /**
   * How far inside a swamp a point lies (half of 255 is its edge, the whole two tiles inside), and shares of 255 for high
   * bank, low desert and rock; what is left is the low black land. The last climbs to a third over the broken stone at the
   * foot of the cliffs, and is whole on their first ledge.
   */
  kinds: Uint8Array;
  /**
   * Limestone and granite deposits, the shade thrown by high ground, and where the sand lies thick: over the gravel of
   * the desert, and on the black land beside it where the west wind has blown it over the edge. Within two tiles of the
   * river the last says how gently its bank falls: 0 on the outer side of a bend, 1 on the inner.
   */
  stone: Uint8Array;
  /**
   * Half-precision: height in cubits, slope east and south (tiles up per tile), distance out into the river. That grows slowly
   * over a flat shelf of sand and fast where the channel is cut (river.ts). In the river the slope only points to its bank, and
   * the height says how flat the shore is: 0 where it is steep, -1 on a shelf.
   */
  relief: Uint16Array;
  /** The same distance again, in tiles, and how flat the shore is, for whoever asks without the chip (edge.ts). */
  shore: Float32Array;
  flat: Float32Array;
  /** How far inside a swamp each sample lies, in tiles, less than 0 outside: the same as in `kinds`, for those without the chip. */
  swamp: Float32Array;
}

/** One value for every tile. */
function perTile(map: MapState, of: (i: number) => number): Float32Array {
  const out = new Float32Array(map.w * map.h);
  for (let i = 0; i < out.length; i++) out[i] = of(i);
  return out;
}

/** For every tile the number of tiles in its row to the nearest one of the river. */
function fromRiver(map: MapState): Float32Array {
  const { w, h, terrain } = map;
  const out = new Float32Array(w * h).fill(w);
  for (let y = 0; y < h; y++) {
    for (const [first, step_] of [
      [0, 1],
      [w - 1, -1],
    ] as const) {
      let far = w;
      for (let k = 0, i = y * w + first; k < w; k++, i += step_) {
        far = terrain[i] === Terrain.Water ? 0 : far + 1;
        if (far < (out[i] as number)) out[i] = far;
      }
    }
  }
  return out;
}

/** For every tile the number of tiles in its row to the desert on its west side: from there the wind brings the sand. */
function eastOfSand(map: MapState): Float32Array {
  const { w, h, terrain } = map;
  const out = new Float32Array(w * h).fill(9);
  for (let y = 0; y < h; y++) {
    let far = 9;
    for (let x = 0, i = y * w; x < w; x++, i++) {
      far = terrain[i] === Terrain.Sand ? 0 : terrain[i] === Terrain.Water ? 9 : Math.min(9, far + 1);
      out[i] = far;
    }
  }
  return out;
}

/**
 * Old levees and sandy backs rise out of the basin where the rules have three or four square tiles that stand
 * higher. Seen from above such a back is long and low: away from the river's own bank the heights of the soil
 * run into one another over several tiles, and so does the step up to the low desert.
 */
function lowBacks(map: MapState, values: Float32Array, far: Float32Array, passes: number): Float32Array {
  const { w, h, terrain } = map;
  const isSoil = (i: number): boolean => terrain[i] !== Terrain.Rock && terrain[i] !== Terrain.Water;
  let from = values;
  for (let pass = 0; pass < passes; pass++) {
    const out = from.slice();
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        if ((far[i] as number) <= LEVEE || !isSoil(i)) continue;
        let sum = 0;
        let share = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const j = i + dy * w + dx;
            if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h || !isSoil(j)) continue;
            const s = (dx === 0 ? 2 : 1) * (dy === 0 ? 2 : 1);
            sum += s * (from[j] as number);
            share += s;
          }
        }
        const soft = step(LEVEE, LEVEE + 3, far[i] as number);
        out[i] = (from[i] as number) * (1 - soft) + (sum / share) * soft;
      }
    }
    from = out;
  }
  return from;
}

/** How much a tile of soil belongs to the high river bank: 0 in the basin, 1 on the crest and on rises. */
function bankShare(map: MapState, i: number): number {
  if (map.terrain[i] !== Terrain.Soil) return 0;
  return clamp(((map.elev[i] as number) / QC - BANK_FOOT) / (BANK_TOP - BANK_FOOT), 0, 1);
}

/**
 * What is thrown for every sample at once: swells, the drift of the sand and its low crests, the roughness of rock,
 * thin and thick sand. All but the first only near the desert, whose edge is so many tiles away (less than 0 outside).
 */
interface Roughness {
  swell: Float32Array;
  drift: Float32Array;
  crests: Float32Array;
  crag: Float32Array;
  thick: Float32Array;
}

function roughnessOf(W: number, H: number, sand: Float32Array, rock: Float32Array): Roughness {
  const s = FORM_SCALE;
  const close = (i: number): boolean => (sand[i] as number) > -2;
  return {
    swell: noiseField(W, H, { wide: 1 / (3.1 * s), high: 1 / (3.1 * s), seed: 11, octaves: 3 }),
    drift: noiseField(W, H, {
      wide: 1 / (5.5 * s),
      high: 1 / (3.6 * s),
      seed: 23,
      octaves: 2,
      east: 7,
      where: close,
    }),
    // They lie across the north wind.
    crests: noiseField(W, H, { wide: 1 / (7 * s), high: 1 / (2.7 * s), seed: 29, octaves: 2, where: close }),
    crag: noiseField(W, H, {
      wide: 1 / (4.2 * s),
      high: 1 / (4.2 * s),
      seed: 37,
      octaves: 4,
      gain: 0.55,
      where: (i) => (rock[i] as number) > -3,
    }),
    thick: noiseField(W, H, {
      wide: 1 / (6.5 * s),
      high: 1 / (4.4 * s),
      seed: 43,
      octaves: 4,
      gain: 0.6,
      where: (i) => (sand[i] as number) > -5,
    }),
  };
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
  const far = fromRiver(map);
  const lowField = (of: (i: number) => number, passes: number): Float32Array =>
    spread(lowBacks(map, perTile(map, of), far, passes), w, h, s);
  const river = field((i) => (isWater(i) ? 1 : 0));
  const swamp = swampField(map, s);
  const bank = lowField((i) => bankShare(map, i), 2);
  const sand = field((i) => (map.terrain[i] === Terrain.Sand ? 1 : 0));
  const rock = field((i) => (map.terrain[i] === Terrain.Rock ? 1 : 0));
  const lime = field((i) => (map.feature[i] === Feature.Limestone ? 1 : 0));
  const granite = field((i) => (map.feature[i] === Feature.Granite ? 1 : 0));
  const above = (i: number): number =>
    map.terrain[i] === Terrain.Rock ? Math.max(0, (map.elev[i] as number) / QC - CLIFF_FOOT) : 0;
  const ground = withoutSwamps(map);
  const height = lowField((i) => (isWater(i) ? RIVER_FLOOR : (ground[i] as number) - above(i)), 3);
  const cliff = field(above);

  const n = W * H;
  const kinds = new Uint8Array(n * 4);
  const stone = new Uint8Array(n * 4);
  const byte = (v: number): number => Math.round(clamp(v, 0, 1) * 255);
  // Under the river the land beside it goes on, so that the shore belongs to what it is the shore of.
  const land = river.map((v) => Math.max(1 - v, 1e-3));
  const dry = sand.map((v, i) => clamp((v + (rock[i] as number)) / (land[i] as number), 0, 1));
  const isRock = (t: number): boolean => t === Terrain.Rock;
  const edge = borderDistance(map, (t) => isRock(t) || t === Terrain.Sand, dry, s);
  const inside = borderDistance(map, isRock, rock, s);
  const beds = dryBeds(map, W, H, s);
  const rough = roughnessOf(W, H, edge, inside);
  const blown = spread(eastOfSand(map), w, h, s);
  for (let i = 0, o = 0; i < n; i++, o += 4) {
    const swell = rough.swell[i] as number;
    const share = land[i] as number;
    kinds[o] = byte(0.5 + (swamp[i] as number) / (2 * SWAMP_REACH));
    kinds[o + 1] = byte((bank[i] as number) / share);
    stone[o] = byte(lime[i] as number);
    stone[o + 1] = byte(granite[i] as number);
    height[i] = (height[i] as number) + swell * 0.5;
    // The bed of an arm or a swamp is cut into the land as its outline runs, and not in squares.
    const cut = step(-0.5, 0.35, swamp[i] as number);
    if (cut > 0)
      height[i] = (height[i] as number) * (1 - cut) + Math.min(SWAMP_FLOOR, height[i] as number) * cut;
    const out = edge[i] as number;
    if (out < -5) continue;
    const thick = 0.5 + 0.5 * (rough.thick[i] as number);
    const veil = thick + 0.12 - (blown[i] as number) * 0.24;
    stone[o + 3] = byte(veil);
    if (out < -2) continue;

    const drift = rough.drift[i] as number;
    const bed = (beds[i] as number) + swell * 0.7;
    const inBed = step(-0.5, 0.45, bed);
    const bend = clamp(drift * 2.2 + swell * 0.9 + inBed * 0.5, -0.85, 0.85);
    const desert = step(-0.45, 0.45, out + bend);
    if (desert === 0) continue;
    let up = 0;
    let high = 0;
    if ((inside[i] as number) > -3) {
      // Buttresses and gullies are cut into the line of the cliff, and dry valleys come down through it.
      const crag = rough.crag[i] as number;
      const behind = roundedLeast((inside[i] as number) + crag * 1.5, -bed, 1.6);
      high = step(0.5, 0.95, behind);
      // The tiles' own heights are spread smoothly; the steps up to the plateau are not.
      const stones = (rock[i] as number) / share;
      if (stones > 0.03) up = ((cliff[i] as number) / share / Math.max(stones, 0.12)) * cliffAt(behind);
      up += high * crag * 3;
      high = 0.67 * high + 0.33 * step(-0.6, 0.35, behind);
    }
    const low = clamp(desert - high, 0, 1);
    kinds[o + 2] = byte(low);
    kinds[o + 3] = byte(high);
    // Most of the low desert is gravel, and nearly flat. Where sand lies thick it has low crests.
    const crests = (1 - Math.abs(rough.crests[i] as number) * 2) * step(0.45, 0.75, thick);
    height[i] =
      (height[i] as number) + up + low * (crests * 1.5 + drift * 0.8) - desert * inBed * (1.5 - high);
    // Floods that come once in many years have left gravel in the dry beds.
    stone[o + 3] = byte((thick - 0.4 * inBed) * desert + veil * (1 - desert));
  }
  const shadow = shade(height, W, H);
  const out = shoreDistance(river, W, H);
  const ashore = out.slice();
  const { gentle, flat } = layBed(map, river, out, s);
  cutMouths(swamp, ashore, out, height);
  const relief = new Float32Array(n * 4);
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const west = height[x > 0 ? i - 1 : i] as number;
      const east = height[x < W - 1 ? i + 1 : i] as number;
      const north = height[y > 0 ? i - W : i] as number;
      const south = height[y < H - 1 ? i + W : i] as number;
      const o = i * 4;
      stone[o + 2] = byte(shadow[i] as number);
      if ((ashore[i] as number) > -2) stone[o + 3] = byte(gentle[i] as number);
      relief[o] = height[i] as number;
      relief[o + 1] = ((east - west) / 2) * s * CUBIT;
      relief[o + 2] = ((south - north) / 2) * s * CUBIT;
      relief[o + 3] = out[i] as number;
      if ((ashore[i] as number) < -1) continue;
      relief[o] = -(flat[i] as number);
      const k = step(-0.3, -0.05, ashore[i] as number);
      const bx = (ashore[x > 0 ? i - 1 : i] as number) - (ashore[x < W - 1 ? i + 1 : i] as number);
      const by = (ashore[y > 0 ? i - W : i] as number) - (ashore[y < H - 1 ? i + W : i] as number);
      const half = 0.5 / (Math.sqrt(bx * bx + by * by) || 1);
      relief[o + 1] = (relief[o + 1] as number) * (1 - k) + bx * half * k;
      relief[o + 2] = (relief[o + 2] as number) * (1 - k) + by * half * k;
    }
  }
  const halves = new Uint16Array(n * 4);
  packHalves(relief, halves);
  return { w: W, h: H, kinds, stone, relief: halves, shore: out, flat, swamp };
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
