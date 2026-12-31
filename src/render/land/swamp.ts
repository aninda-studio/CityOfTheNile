// SPDX-License-Identifier: GPL-3.0-or-later
//
// The swamps: beds of reeds and papyrus at the foot of the desert, and the old arms of the river that lead to them across
// the plain. The rules know them as square tiles, one or two to a row, that step up and down like a stair. Here a line is
// drawn round them that winds as an old watercourse does, and every point knows how far inside it lies.
//
// And they dry out. The flood comes in by the arms and fills the low land at the foot of the desert first; there the water
// stays all year. The arms fall dry from the river on, the nearest reaches at midwinter and the others until the spring.
// Then their beds are cracked mud with yellow reeds, until the next flood runs in.
//
// From 4.4 of docs/research/life/nature-in-numbers.md (swamp and lagoon at the edge of the desert all year, side branches
// that dried out in midwinter) and docs/research/visual/land-plants.md (reeds and papyrus belong to still water). How fast
// each reach falls dry is a guess.
import { K, QC } from '../../core/constants';
import { type MapState, Terrain } from '../../core/types';
import { BIG, cloudAt, MIDDLING, SMALL } from './cloud';
import { clamp, noise, step } from './numbers';

/** So many tiles on both sides of the line the distance to it is known. */
export const SWAMP_REACH = 1.25;

/**
 * Between the reeds lie lanes of open water, and the reeds stand in closed beds with low sedge between them. Both go by the
 * unevenness that all share: from where to where it decides. The painter of the land, the plants (src/render/reedbeds.ts)
 * and the painted edge of the water (edge.ts) read the same numbers, so that nothing grows in the open water and the duck
 * finds it.
 */
export const LANES = [0.54, 0.74] as const;
export const BEDS = [0.42, 0.5] as const;
/**
 * Round a house and before the gate of a pen the ground has been filled up and trodden: so far from it, in tiles as lines.ts
 * counts them, the pools begin, and there they are whole.
 */
export const FILLED = [0.62, 0.8] as const;

/** How much of a point `inside` a swamp is an open lane between the plants, 0 to 1, as the painter of the land has it. */
export function laneAt(x: number, y: number, inside: number): number {
  const low = cloudAt(x, y, MIDDLING, 3) + (cloudAt(x, y, SMALL, 0) - 0.5) * 0.5;
  return step(LANES[0], LANES[1], low) * step(-0.1, 0.25, inside);
}

/** How much of it lies in a closed bed. */
export function bedAt(x: number, y: number, inside: number): number {
  const thick = cloudAt(x, y, BIG, 0) + (cloudAt(x, y, MIDDLING, 0) - 0.5) * 0.4;
  return step(BEDS[0], BEDS[1], thick) * step(0.05, 0.25, inside) * (1 - laneAt(x, y, inside));
}

/** Tiles beyond the edge of the map, and out into the river, for which the line goes on, so that it does not close there. */
const MARGIN = 3;
const MOUTH = 2;
/** Points of the line to a tile, and how often it is evened out. */
const POINTS = 2;
const ROUNDS = 12;
/** Every other time it is stretched as much as it was drawn together: so the stairs go, and the width stays (Taubin 1995). */
const TOGETHER = 0.5;
const APART = -0.53;
/** How far the arms swing to and fro, and over how many tiles. */
const SWING = 0.5;
const REACHES = 5.2;

/** A closed line, point after point. */
interface Outline {
  x: Float64Array;
  y: Float64Array;
}

/** Whether a tile belongs to a swamp, with the map going on beyond its edges and the arms running out into the river. */
function swampTiles(map: MapState): { at: Uint8Array; w: number; h: number } | null {
  const { w, h, terrain } = map;
  const own = new Uint8Array(w * h);
  let any = false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (terrain[i] !== Terrain.Marsh) continue;
      any = true;
      own[i] = 1;
      for (const east of [-1, 1]) {
        for (let k = 1; k <= MOUTH; k++) {
          const nx = x + east * k;
          if (nx < 0 || nx >= w || terrain[y * w + nx] !== Terrain.Water) break;
          own[y * w + nx] = 1;
        }
      }
    }
  }
  if (!any) return null;
  const W = w + MARGIN * 2;
  const H = h + MARGIN * 2;
  const at = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = clamp(y - MARGIN, 0, h - 1) * w;
    for (let x = 0; x < W; x++) at[y * W + x] = own[row + clamp(x - MARGIN, 0, w - 1)] as number;
  }
  // Beyond the margin there is nothing: every line closes.
  for (let y = 0; y < H; y++) at[y * W] = at[y * W + W - 1] = 0;
  for (let x = 0; x < W; x++) at[x] = at[(H - 1) * W + x] = 0;
  return { at, w: W, h: H };
}

/** Steps east, south, west and north, in this order. */
const EAST = [1, 0, -1, 0] as const;
const SOUTH = [0, 1, 0, -1] as const;

/** The lines round all swamps, along the sides of their tiles, each with the swamp on its right hand. */
function stairs(map: MapState): Outline[] {
  const tiles = swampTiles(map);
  if (!tiles) return [];
  const { at, w, h } = tiles;
  const is = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && at[y * w + x] === 1;
  /** Whether a side of a tile starts at a corner in a direction: swamp on the right of it, none on the left. */
  const goes = (x: number, y: number, to: number): boolean => {
    if (to === 0) return is(x, y) && !is(x, y - 1);
    if (to === 1) return is(x - 1, y) && !is(x, y);
    if (to === 2) return is(x - 1, y - 1) && !is(x - 1, y);
    return is(x, y - 1) && !is(x - 1, y - 1);
  };
  const done = new Uint8Array((w + 1) * (h + 1) * 4);
  const all: Outline[] = [];
  for (let y0 = 0; y0 <= h; y0++) {
    for (let x0 = 0; x0 <= w; x0++) {
      if (!goes(x0, y0, 0) || done[(y0 * (w + 1) + x0) * 4]) continue;
      const xs: number[] = [];
      const ys: number[] = [];
      let [x, y, to] = [x0, y0, 0];
      for (;;) {
        const side = (y * (w + 1) + x) * 4 + to;
        if (done[side]) break;
        done[side] = 1;
        const [dx, dy] = [EAST[to] as number, SOUTH[to] as number];
        for (let k = 0; k < POINTS; k++) {
          xs.push(x + (dx * k) / POINTS - MARGIN);
          ys.push(y + (dy * k) / POINTS - MARGIN);
        }
        x += dx;
        y += dy;
        // Where two tiles touch at a corner the water has a way through: turn left there, and both have one line.
        to = goes(x, y, (to + 3) % 4) ? (to + 3) % 4 : goes(x, y, to) ? to : (to + 1) % 4;
      }
      all.push({ x: Float64Array.from(xs), y: Float64Array.from(ys) });
    }
  }
  return all;
}

/** Evens out the stairs of a closed line without making what it encloses narrower. */
function evened(line: Outline): Outline {
  let { x, y } = line;
  const n = x.length;
  for (let round = 0; round < ROUNDS * 2; round++) {
    const by = round % 2 === 0 ? TOGETHER : APART;
    const nx = new Float64Array(n);
    const ny = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = i === 0 ? n - 1 : i - 1;
      const b = i === n - 1 ? 0 : i + 1;
      nx[i] = (x[i] as number) + by * (((x[a] as number) + (x[b] as number)) / 2 - (x[i] as number));
      ny[i] = (y[i] as number) + by * (((y[a] as number) + (y[b] as number)) / 2 - (y[i] as number));
    }
    x = nx;
    y = ny;
  }
  return { x, y };
}

/** Lets a line swing to and fro. What lies on both sides of an arm swings with it, so that it stays as wide as it was. */
function swung({ x, y }: Outline): Outline {
  const by = (px: number, py: number, seed: number): number =>
    clamp(noise(px / REACHES, py / REACHES, seed, 2) * SWING * 2, -SWING, SWING);
  return {
    x: x.map((px, i) => px + by(px, y[i] as number, 83)),
    y: y.map((py, i) => py + by(x[i] as number, py, 89)),
  };
}

/** Writes into `far` the squared distance from each sample to a line, and into `flips` where a row of samples crosses it. */
function draw(
  { x, y }: Outline,
  far: Float32Array,
  flips: Uint8Array,
  W: number,
  H: number,
  s: number,
): void {
  const n = x.length;
  const reach = SWAMP_REACH * s;
  for (let i = 0; i < n; i++) {
    const j = i === n - 1 ? 0 : i + 1;
    const ax = (x[i] as number) * s - 0.5;
    const ay = (y[i] as number) * s - 0.5;
    const bx = (x[j] as number) * s - 0.5;
    const by = (y[j] as number) * s - 0.5;
    const dx = bx - ax;
    const dy = by - ay;
    const foot = Math.min(H - 1, Math.floor(Math.max(ay, by)));
    for (let row = Math.max(0, Math.ceil(Math.min(ay, by))); row <= foot; row++) {
      // Half open, so that a point between two pieces of the line counts once.
      if (row >= ay === row >= by) continue;
      const cross = Math.ceil(ax + ((row - ay) / dy) * dx);
      if (cross < W) flips[row * (W + 1) + Math.max(0, cross)] ^= 1;
    }
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx) - reach));
    const x1 = Math.min(W - 1, Math.max(ax, bx) + reach);
    const y1 = Math.min(H - 1, Math.max(ay, by) + reach);
    const long = dx * dx + dy * dy || 1;
    for (let row = Math.max(0, Math.ceil(Math.min(ay, by) - reach)); row <= y1; row++) {
      const py = row - ay;
      for (let k = x0, o = row * W + x0; k <= x1; k++, o++) {
        const px = k - ax;
        const along = (px * dx + py * dy) / long;
        const t = along < 0 ? 0 : Math.min(along, 1);
        const ex = px - t * dx;
        const ey = py - t * dy;
        const d = ex * ex + ey * ey;
        if (d < (far[o] as number)) far[o] = d;
      }
    }
  }
}

/**
 * How far inside a swamp every sample lies, in tiles: 0 on the line round it, less than 0 outside, and no more than
 * `SWAMP_REACH` either way. `s` is the number of samples a tile.
 */
export function swampField(map: MapState, s: number): Float32Array {
  const [W, H] = [map.w * s, map.h * s];
  const out = new Float32Array(W * H).fill(-SWAMP_REACH);
  const lines = stairs(map).map((line) => swung(evened(line)));
  if (lines.length === 0) return out;
  const far = new Float32Array(W * H).fill((SWAMP_REACH * s) ** 2);
  const flips = new Uint8Array((W + 1) * H);
  for (const line of lines) draw(line, far, flips, W, H, s);
  for (let y = 0, i = 0; y < H; y++) {
    let inside = 0;
    for (let x = 0; x < W; x++, i++) {
      inside ^= flips[y * (W + 1) + x] as number;
      out[i] = (Math.sqrt(far[i] as number) / s) * (inside ? 1 : -1);
    }
  }
  return out;
}

// ---------------------------------------------------------------- its bed in the land

/** The height of the bed in cubits: the lowest land of the valley. */
const SWAMP_FLOOR = 8.6;
/**
 * So far below the land beside it, in cubits, the bed is drawn at most. In truth an arm is cut deeper through the bank of
 * the river; but a wall of three metres in a picture that knows four points a tile is not a wall, it is a sooty band.
 */
const DEEPEST = 2.4;

/** The height of the land at a point `inside` a swamp: its bed is cut into the land as its outline runs, and not in squares. */
export function sunkBed(height: number, inside: number): number {
  const deep = Math.min(DEEPEST, Math.max(0, height - SWAMP_FLOOR));
  return height - deep * step(-0.12, 0.42, inside);
}
/** So many times the tiles look round for the height of the land beside a swamp. */
const LOOKS = 6;

/** The height of every tile in cubits, as if there were no swamps: they have the height of the black land beside them. */
export function withoutSwamps(map: MapState): Float32Array {
  const { w, h, terrain, elev } = map;
  const out = Float32Array.from(elev, (v) => v / QC);
  const has = Uint8Array.from(terrain, (t) => (t === Terrain.Soil ? 1 : 0));
  for (let look = 0; look < LOOKS; look++) {
    const found: number[] = [];
    for (let i = 0; i < out.length; i++) {
      if (terrain[i] !== Terrain.Marsh || has[i] === 1) continue;
      let sum = 0;
      let count = 0;
      const x = i % w;
      const y = (i - x) / w;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++)
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const j = ny * w + nx;
          if (has[j] !== 1) continue;
          sum += out[j] as number;
          count++;
        }
      if (count === 0) continue;
      out[i] = sum / count;
      found.push(i);
    }
    if (found.length === 0) break;
    for (const i of found) has[i] = 1;
  }
  return out;
}

/**
 * The gully in which an arm runs out through the bank: as a distance into the river, `foot` where it meets the river and
 * `lip` where it has climbed to the bed of the arm, `inland` tiles from there. At low water it lies dry. In its last
 * `fades` tiles it runs out into the bed of the arm, so that it has no edge there.
 */
const GULLY = { foot: 0.17, lip: -0.17, inland: 1.3, fades: 0.8 } as const;

/**
 * Where an arm meets the river its bank has a gap: the flood has run in there every summer, and out again every autumn.
 * The distances into the river, `out` in its bed as it was laid and `ashore` before that, go on inland in the gully, so
 * that the line of the bank bends round it. Its sides are those of the arm as it is painted, with the same small bends:
 * `W` points across, `scale` to a tile.
 */
export function cutMouths(
  swamp: Float32Array,
  ashore: Float32Array,
  out: Float32Array,
  W: number,
  scale: number,
): void {
  const H = swamp.length / W;
  const painted = (x: number, y: number): number => {
    const small = cloudAt(x, y, SMALL, 0) - 0.5;
    const fine = cloudAt(x, y, SMALL, 3) - 0.5;
    const u = clamp(
      (x + (cloudAt(x, y, MIDDLING, 0) - 0.5) * 0.9 + small * 0.35) * scale - 0.5,
      0,
      W - 1.001,
    );
    const v = clamp((y + (cloudAt(x, y, MIDDLING, 3) - 0.5) * 0.9 + fine * 0.35) * scale - 0.5, 0, H - 1.001);
    const [a, b] = [u - Math.floor(u), v - Math.floor(v)];
    const o = Math.floor(v) * W + Math.floor(u);
    const row = (k: number): number => (swamp[k] as number) * (1 - a) + (swamp[k + 1] as number) * a;
    return row(o) * (1 - b) + row(o + W) * b;
  };
  for (let i = 0; i < swamp.length; i++) {
    const far = ashore[i] as number;
    // The bends are less than a tile wide: farther out no point of the arm is painted.
    if ((swamp[i] as number) <= -1 || far <= -GULLY.inland || far >= 2) continue;
    const inside = painted(((i % W) + 0.5) / scale, (Math.floor(i / W) + 0.5) / scale);
    if (inside <= 0) continue;
    const open = step(0, 0.4, inside) * step(-GULLY.inland, GULLY.fades - GULLY.inland, far);
    const at = GULLY.foot + ((GULLY.foot - GULLY.lip) * Math.min(0, far)) / GULLY.inland;
    const laid = out[i] as number;
    if (far < at) ashore[i] = far + (at - far) * open;
    if (laid < at) out[i] = laid + (at - laid) * open;
  }
}

// ---------------------------------------------------------------- how long the water stays

/** So near to the desert, in tiles, a swamp keeps its water all year; and so far from it an arm falls dry first. */
const FOOT = 1.5;
const BARE = 7;
/** Days at whose middle the first reach falls dry, and the last one that does: early December, and late in May. */
const FIRST = 168;
const LAST = 330;
/** Days that a reach needs to fall dry, half before the middle and half after it. */
const SLOWLY = 32;
/** From this share on the water stays all year; and this much of it is gone at the lowest. */
const STAYS = 0.8;
const SHRINKS = 0.35;
/** The days in which the next flood runs into the arms. */
const FILLS = [26, 42] as const;

const known = new WeakMap<object, Uint8Array>();

/**
 * How long each swamp tile keeps its water, 0 to 255: 0 is dry at midwinter, and from about 200 on it stays all year. The
 * tiles beside a swamp have the mean of their neighbours, so that it can be read smoothly; all others 0. Read only.
 */
export function staysWet(map: MapState): Uint8Array {
  const kept = known.get(map.terrain);
  if (kept) return kept;
  const { w, h, terrain } = map;
  const n = w * h;
  const toDesert = steps(map, (t) => t === Terrain.Sand || t === Terrain.Rock);
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (terrain[i] !== Terrain.Marsh) continue;
    const near = 1 - step(FOOT, BARE, toDesert[i] as number);
    // Here and there an arm is deeper, and a pool is left in it for some weeks more.
    const deep = Math.max(0, noise((i % w) / 3.1, Math.floor(i / w) / 3.1, 97, 1)) * 0.5;
    out[i] = Math.round(clamp(near + deep * (1 - near), 0, 1) * 254) + 1;
  }
  const own = out.slice();
  for (let i = 0; i < n; i++) {
    if (terrain[i] === Terrain.Marsh) continue;
    let sum = 0;
    let count = 0;
    const x = i % w;
    for (let ny = Math.max(0, i - x - w); ny <= Math.min(n - w, i - x + w); ny += w) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
        const v = own[ny + nx] as number;
        if (v === 0) continue;
        sum += v;
        count++;
      }
    }
    if (count > 0) out[i] = Math.round(sum / count);
  }
  known.set(map.terrain, out);
  return out;
}

/** Tiles from every tile to the nearest one of some kind, a diagonal step counting as one and a half. */
function steps(map: MapState, is: (terrain: number) => boolean): Float32Array {
  const { w, h, terrain } = map;
  const n = w * h;
  const d = Float32Array.from(terrain, (t) => (is(t) ? 0 : 1e3));
  const near = (i: number, j: number, cost: number): void => {
    const v = (d[j] as number) + cost;
    if (v < (d[i] as number)) d[i] = v;
  };
  for (const back of [false, true]) {
    for (let k = 0; k < n; k++) {
      const i = back ? n - 1 - k : k;
      const x = i % w;
      const by = back ? 1 : -1;
      const before = back ? x < w - 1 : x > 0;
      const after = back ? x > 0 : x < w - 1;
      const row = back ? i < n - w : i >= w;
      if (before) near(i, i + by, 1);
      if (row) near(i, i + by * w, 1);
      if (row && before) near(i, i + by * w + by, 1.5);
      if (row && after) near(i, i + by * w - by, 1.5);
    }
  }
  return d;
}

/** How much of its water a reach still has on a day of the year, 0 to 1, by the number that `staysWet` gives it. */
export function waterLeft(stays: number, doy: number): number {
  const fills = step(FILLS[0], FILLS[1], doy);
  if (fills >= 1 && doy < K.fallEnd) return 1;
  const lasts = stays / 255 / STAYS;
  const left = (day: number): number => {
    const always = step(0.86, 1.05, lasts) * (1 - SHRINKS * step(240, 345, day));
    const middle = FIRST + (LAST - FIRST) * lasts;
    return Math.max(always, 1 - step(middle - SLOWLY, middle + SLOWLY, day));
  };
  // Until the river has risen so far, the arms lie as the summer has left them.
  return doy < FILLS[1] ? Math.max(fills, left(K.daysPerYear)) : left(doy);
}
