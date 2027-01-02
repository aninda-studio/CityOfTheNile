// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the river lies in its bed. The rules know one width and two equal banks. A real river cuts the outer side of
// each bend, which stands steep and dark, and lays sand down on the inner side; as the water falls a flat shelf comes out
// there, and at its lowest the stream is little more than half as wide as the bed and swings from side to side. So the
// distance from the bank that form.ts has worked out is bent here: where the shelf lies flat it grows slowly.
//
// From docs/research/visual/land-plants.md, "river, banks and flood", and 4.2 of docs/research/life/nature-in-numbers.md;
// how far each shelf reaches is a guess.
import { type MapState, Terrain } from '../../core/types';
import { clamp, noiseField, step } from './numbers';

/** The distance at which the painted bed has come down to low water (water-glsl.ts), and at which its foot begins. */
const LOW = 0.32;
const FOOT = 0.1;
const LIP = -0.12;
/** Tiles from the bank to low water on the outer side of a bend, and by how much more on the inner. */
const SHELF = 1.9;
/** Beyond it lies the channel: so many times as fast as the distance grows its bed falls on the outer side, and on the inner. */
const CUT = 2.6;
const LAID = 1.1;
/** Tiles that stay free between the two shelves, however wide they would be: the stream needs a bed. */
const CHANNEL = 2;
/** Second difference of the river's middle over four rows to each side at which a bend is as strong as they come. */
const BENT = 1.6;
/** The river flows up the picture, and what it lays down lies a little below the bend: so many rows. */
const BELOW = 2;
/** By how much the shelves of a straight reach lie now on this side and now on that. */
const SWAY = 0.45;
/** Tiles on land up to which the shore belongs to its bank. */
const ASHORE = 3;
/**
 * Here and there the river has thrown up a bar along the shelf, with a hollow behind it. The bar comes out of the water in
 * January, and in the hollow stands a long pool until the spring. By how much the one rises and the other sinks.
 */
const BAR = 0.07;
const HOLLOW = 0.085;

/** Where the river runs in each row of tiles, how it bends there, and how sure all this is. */
interface Course {
  /** The middle of the river in tiles. */
  middle: Float32Array;
  /** How gently its west and its east bank fall, 0 to 1. */
  west: Float32Array;
  east: Float32Array;
  /** How much wider than usual the shelf is, about -0.7 to 0.7; and where a bar lies on it, 0 to 1. */
  wide: Float32Array;
  bars: Float32Array;
}

/** One of the banks in one row: how gentle it is, how many tiles its shelf reaches out, and how clearly a bar lies on it. */
interface Bank {
  gentle: number;
  shelf: number;
  bar: number;
}

/** Null for a map on which no river runs from the south to the north. */
function courseOf(map: MapState): Course | null {
  const { w, h, terrain } = map;
  const at = new Float32Array(h);
  const sure = new Float32Array(h);
  let last = -1;
  for (let y = 0; y < h; y++) {
    let runs = 0;
    let first = -1;
    let end = -1;
    for (let x = 0; x < w; x++) {
      if (terrain[y * w + x] !== Terrain.Water) continue;
      if (end !== x) {
        runs++;
        first = x;
      }
      end = x + 1;
    }
    // One stream with land on both sides, and room in it for a channel.
    if (runs === 1 && first > 0 && end < w && end - first >= 4) {
      at[y] = (first + end) / 2;
      sure[y] = 1;
      if (last < 0) at.fill(at[y], 0, y);
      last = y;
    } else if (last >= 0) at[y] = at[last];
  }
  if (last < 0) return null;
  let middle: Float32Array = at;
  for (let k = 0; k < 4; k++) middle = eased(middle);
  const known = eased(eased(sure));
  const bend = Float32Array.from(
    middle,
    (m, y) => (middle[Math.max(0, y - 4)] as number) - 2 * m + (middle[Math.min(h - 1, y + 4)] as number),
  );
  const sway = noiseField(1, h, { wide: 1, high: 1 / 9, seed: 53, octaves: 2 });
  const wide = noiseField(1, h, { wide: 1, high: 1 / 7, seed: 59, octaves: 2 });
  const west = new Float32Array(h);
  const east = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    // Above 0 the river bulges to the west: there it cuts, and on the east side it lays down its sand.
    const turn = clamp((bend[Math.min(h - 1, y + BELOW)] as number) / BENT, -1, 1) / 2;
    const side = (sway[y] as number) * SWAY;
    west[y] = clamp(0.5 - turn + side, 0, 1) * (known[y] as number);
    east[y] = clamp(0.5 + turn - side, 0, 1) * (known[y] as number);
  }
  const bars = noiseField(1, h, { wide: 1, high: 1 / 8, seed: 67, octaves: 2 }).map((v) => step(0, 0.45, v));
  return { middle, west: eased(west), east: eased(east), wide, bars };
}

/** A light smoothing along the river. */
function eased(a: Float32Array): Float32Array {
  const n = a.length;
  return a.map(
    (v, i) => ((a[Math.max(0, i - 1)] as number) + 2 * v + (a[Math.min(n - 1, i + 1)] as number)) / 4,
  );
}

/** A round hill of height 1, by the share t of the way over the shelf. */
function hill(t: number, middle: number, half: number): number {
  const v = 1 - ((t - middle) / half) ** 2;
  return v > 0 ? v * v : 0;
}

/** The distance that the picture works with, from the true one and from how the bank falls. */
function bent(d: number, { gentle, shelf, bar }: Bank): number {
  const lip = LIP - 0.1 * gentle;
  const foot = FOOT + 0.35 * gentle;
  if (d <= -1) return d;
  if (d <= lip) return -1 + ((LIP + 1) * (d + 1)) / (lip + 1);
  if (d <= foot) return LIP + ((FOOT - LIP) * (d - lip)) / (foot - lip);
  if (d <= shelf) {
    const t = (d - foot) / (shelf - foot);
    return FOOT + (LOW - FOOT) * t + bar * (HOLLOW * hill(t, 0.3, 0.28) - BAR * hill(t, 0.68, 0.26));
  }
  return LOW + (d - shelf) * (CUT + (LAID - CUT) * gentle);
}

/** The lesser of two numbers, without a crease where they meet. */
function lesser(a: number, b: number, soft: number): number {
  const h = Math.max(soft - Math.abs(a - b), 0) / soft;
  return Math.min(a, b) - (h * h * soft) / 4;
}

/** For every sample near the river how gently its bank falls, 0 to 1; and how flat the ground lies at the water's edge. */
export interface Bed {
  gentle: Float32Array;
  flat: Float32Array;
}

/**
 * Bends `shore`, the distance in tiles from the bank out into the river for every sample. `river` is the smooth share of water,
 * `s` the number of samples a tile.
 */
export function layBed(map: MapState, river: Float32Array, shore: Float32Array, s: number): Bed {
  const W = map.w * s;
  const H = map.h * s;
  const gentle = new Float32Array(W * H);
  const flat = new Float32Array(W * H);
  const course = courseOf(map);
  if (!course) return { gentle, flat };
  const { edges, along } = banksOf(course, river, W, H, s);
  const near = (i: number): boolean => (shore[i] as number) > -1;
  // Tongues and ridges of sand lie along the stream.
  const tongues = noiseField(W, H, {
    wide: 1 / (1.3 * s),
    high: 1 / (5.5 * s),
    seed: 61,
    octaves: 2,
    where: near,
  });
  for (let y = 0; y < H; y++) {
    const [xw, xe] = [edges[y * 2] as number, edges[y * 2 + 1] as number];
    if (!(xe > xw)) continue;
    const row = (y + 0.5) / s - 0.5;
    const more = between(course.wide, row) * 0.5;
    const bars = between(course.bars, row);
    const bank = (gentle: number, reach: number): Bank => ({
      gentle,
      shelf: LOW + SHELF * gentle * reach,
      bar: bars * step(0.5, 0.8, gentle),
    });
    const west = bank(between(course.west, row), 1 + more);
    const east = bank(between(course.east, row), 1 - more);
    const across = (along[y * 2] as number) + (along[y * 2 + 1] as number);
    const room = ((xe - xw) * across) / 2 - CHANNEL;
    const share = Math.min(1, Math.max(LOW * 2, room) / (west.shelf + east.shelf));
    west.shelf = Math.max(LOW, west.shelf * share);
    east.shelf = Math.max(LOW, east.shelf * share);
    const from = Math.max(0, Math.floor((xw - ASHORE) * s));
    const to = Math.min(W - 1, Math.ceil((xe + ASHORE) * s));
    for (let x = from; x <= to; x++) {
      const i = y * W + x;
      const px = (x + 0.5) / s;
      const d = shore[i] as number;
      let g: number;
      let bed: number;
      if (px <= xw || px >= xe) {
        const side = px <= xw ? west : east;
        bed = bent(Math.min(d, 0), side);
        g = side.gentle * (1 - step(1.8, ASHORE, -d));
      } else {
        const a = bent((px - xw) * (along[y * 2] as number), west);
        const b = bent((xe - px) * (along[y * 2 + 1] as number), east);
        bed = lesser(a, b, 0.4);
        g = west.gentle + (east.gentle - west.gentle) * step(-0.5, 0.5, a - b);
      }
      // On a flat shelf the scallops of the bank would tear the water's edge to pieces: long tongues take their place.
      const level = step(0.1, 0.5, g) * step(-0.5, -0.1, bed) * (1 - step(0.45, 0.9, bed));
      shore[i] = bed + level * (tongues[i] as number) * 0.13;
      gentle[i] = g;
      flat[i] = level;
    }
  }
  return { gentle, flat };
}

/** The value of a row of numbers, one for the middle of each tile, at a point between them. */
function between(a: Float32Array, at: number): number {
  const y = clamp(at, 0, a.length - 1);
  const i = Math.min(a.length - 2, Math.floor(y));
  const f = y - i;
  return (a[i] as number) * (1 - f) + (a[i + 1] as number) * f;
}

/** For every row of samples where the west and the east bank run, in tiles, and the share of a step eastwards that leads away from each. */
function banksOf(
  course: Course,
  river: Float32Array,
  W: number,
  H: number,
  s: number,
): { edges: Float32Array; along: Float32Array } {
  const edges = new Float32Array(H * 2);
  const along = new Float32Array(H * 2);
  const wet = (i: number): number => (river[i] as number) - 0.5;
  for (let y = 0; y < H; y++) {
    const middle = clamp(Math.round(between(course.middle, (y + 0.5) / s - 0.5) * s), 1, W - 2);
    const row = y * W;
    if (wet(row + middle) <= 0) continue;
    let a = middle;
    while (a > 0 && wet(row + a) > 0) a--;
    let b = middle;
    while (b < W - 1 && wet(row + b) > 0) b++;
    if (wet(row + a) > 0 || wet(row + b) > 0) continue;
    // Between the last dry sample and the first wet one.
    edges[y * 2] = (a + 0.5 - wet(row + a) / (wet(row + a + 1) - wet(row + a))) / s;
    edges[y * 2 + 1] = (b + 0.5 + wet(row + b) / (wet(row + b - 1) - wet(row + b))) / s;
  }
  for (let y = 0; y < H; y++) {
    for (const side of [0, 1]) {
      const north = edges[Math.max(0, y - s) * 2 + side] as number;
      const south = edges[Math.min(H - 1, y + s) * 2 + side] as number;
      const slant = north > 0 && south > 0 ? (south - north) / 2 : 0;
      along[y * 2 + side] = 1 / Math.sqrt(1 + slant * slant);
    }
  }
  return { edges, along };
}
