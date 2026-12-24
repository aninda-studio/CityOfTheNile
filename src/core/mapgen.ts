// SPDX-License-Identifier: GPL-3.0-or-later
//
// Map generation (technical design 5.2).
//
// The valley is laid out row by row. Its edges (where the black land gives way to desert) keep roughly
// to the widths the mission asks for, while the river wanders between them; that alone makes the banks
// uneven, as they are in the real valley. Every tile then takes its band, and its height, from its
// distance to the bank in its own row. Rises, groves and stone are placed last.
//
// Everything is decided by the seed: smooth shapes come from stateless noise, and the things that are
// placed one by one use a private generator started from the seed.
import { K, QC } from './constants';
import { smooth } from './flood';
import { createMap } from './map';
import { hash01, rand, randInt } from './rng';
import { Feature, type MapGenParams, type MapState, Terrain } from './types';

/** Side length of the town centre that the start site must hold. */
export const START_SITE_SIZE = 3;
/** Fertility of fresh black land. */
const SOIL_FERTILITY = 70;
/** The first settlement must find dry ground no farther than this from the river, in tiles. */
const START_MAX_RIVER_DISTANCE = 6;
/** Ground at or above this is dry enough for the town centre (quarter cubits). */
const DRY = 20 * QC;
/** Ground at or above this is beyond the highest flood there can be (quarter cubits). */
const FLOOD_SAFE = K.floodMax * QC;
/** Width of the ridge between the plain and the lake basin, in tiles. */
const RIDGE_WIDTH = 2;
/** Tiles of rock a bank must show, by the mission's widths, to be counted on for stone. */
const ROCK_ROOM = 5;

interface Dice {
  rng: number;
}

/** Row-by-row plan of the valley. All arrays are indexed by y. */
interface Layout {
  p: MapGenParams;
  seed: number;
  /** West-most and east-most water tile of the west branch (the whole river where it is not split). */
  westLo: Int16Array;
  westHi: Int16Array;
  /** The same for the east branch; equal to the west branch where the river is not split. */
  eastLo: Int16Array;
  eastHi: Int16Array;
  /** Width of the black land and of the low desert on each bank, in tiles. */
  plainW: Int16Array;
  plainE: Int16Array;
  desertW: Int16Array;
  desertE: Int16Array;
  /** Width of the marsh at the water's edge: west bank, east bank, and the two shores of the island. */
  marsh: [Int16Array, Int16Array, Int16Array, Int16Array];
  /** 1 on tiles kept clear of groves (the first settlement's rise). */
  reserved: Uint8Array;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** A height in cubits as the map stores it. */
function cubits(c: number): number {
  return clamp(Math.round(c * QC), 0, 255);
}

/** Smooth stateless noise in [0, 1) along a line; `lane` keeps separate series apart. */
function noise1(seed: number, lane: number, v: number, wavelength: number): number {
  const f = v / wavelength;
  const i = Math.floor(f);
  const t = smooth(f - i);
  return hash01(seed, i, lane) * (1 - t) + hash01(seed, i + 1, lane) * t;
}

/** Smooth stateless noise in [0, 1) over the map. */
function noise2(seed: number, x: number, y: number, wavelength: number): number {
  const fx = x / wavelength;
  const fy = y / wavelength;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = smooth(fx - ix);
  const ty = smooth(fy - iy);
  const north = hash01(seed, ix, iy) * (1 - tx) + hash01(seed, ix + 1, iy) * tx;
  const south = hash01(seed, ix, iy + 1) * (1 - tx) + hash01(seed, ix + 1, iy + 1) * tx;
  return north * (1 - ty) + south * ty;
}

/** Unevenness of the ground in [0, 1): broad swells with finer ripples on top. */
function rough(seed: number, x: number, y: number): number {
  return 0.65 * noise2(seed + 101, x, y, 6) + 0.35 * noise2(seed + 202, x, y, 2.5);
}

// ---------------------------------------------------------------- the river

/** How far the river may stray from the valley's axis, in tiles: never so far as to squeeze a bank out. */
function wanderRoom(p: MapGenParams): number {
  return clamp(p.meander, 0, 1) * 0.55 * Math.min(p.plainWest, p.plainEast);
}

/** The river's centre line for each row. It starts on the axis at the south edge and wanders north. */
function riverCourse(p: MapGenParams, seed: number): Float64Array {
  const centre = new Float64Array(p.h);
  const axis = p.riverAt * p.w;
  const room = wanderRoom(p);
  // Long bends in proportion to their width keep the channel from lurching sideways between rows.
  const bend = Math.max(24, room * 9) * (0.85 + 0.4 * hash01(seed, 11));
  const turn = Math.PI * 2;
  const phase = [hash01(seed, 12) * turn, hash01(seed, 13) * turn, hash01(seed, 14) * turn];
  for (let y = 0; y < p.h; y++) {
    const run = p.h - 1 - y;
    const sway =
      0.5 * Math.sin((turn * run) / bend + phase[0]) +
      0.25 * Math.sin((turn * run) / (bend * 0.43) + phase[1]) +
      0.25 * Math.sin((turn * run) / (bend * 2.3) + phase[2]);
    centre[y] = axis + room * sway * smooth(run / 8);
  }
  return centre;
}

/** Width of one branch of a split river. */
function branchWidth(p: MapGenParams): number {
  return Math.max(2, Math.round(p.riverWidth * 0.6));
}

/** How far each branch of a delta lies from the centre line in this row; 0 where the river is whole. */
function branchOffset(p: MapGenParams, y: number): number {
  if (p.shape !== 'delta') return 0;
  const fork = p.h / 2;
  if (y >= fork) return 0;
  const widest = Math.max(branchWidth(p) + 2, Math.min(p.w * 0.15, 10));
  return widest * smooth((fork - y) / fork);
}

function setSpan(lo: Int16Array, hi: Int16Array, y: number, centre: number, width: number, w: number): void {
  const start = clamp(Math.round(centre - width / 2), 0, w - width);
  lo[y] = start;
  hi[y] = start + width - 1;
}

/** Widens a channel where two rows would otherwise touch only at a corner, so that it never breaks. */
function joinRows(lo: Int16Array, hi: Int16Array): void {
  for (let y = lo.length - 2; y >= 0; y--) {
    if (lo[y] > hi[y + 1]) lo[y] = hi[y + 1];
    if (hi[y] < lo[y + 1]) hi[y] = lo[y + 1];
  }
}

function layRiver(lay: Layout): void {
  const { p } = lay;
  const centre = riverCourse(p, lay.seed);
  const whole = Math.max(1, Math.min(p.riverWidth, p.w - 2));
  for (let y = 0; y < p.h; y++) {
    const apart = branchOffset(p, y);
    // Just north of the fork the two branches still overlap and read as one widening river.
    const width =
      apart === 0 ? whole : clamp(Math.round(whole - 2 * apart), Math.min(whole, branchWidth(p)), whole);
    setSpan(lay.westLo, lay.westHi, y, centre[y] - apart, width, p.w);
    setSpan(lay.eastLo, lay.eastHi, y, centre[y] + apart, width, p.w);
  }
  joinRows(lay.westLo, lay.westHi);
  joinRows(lay.eastLo, lay.eastHi);
}

// ---------------------------------------------------------------- the bands of land

/** A slow drift of up to `most` tiles either way along the valley. */
function drift(seed: number, lane: number, y: number, most: number): number {
  const slow = noise1(seed, lane, y, 17);
  const quick = noise1(seed, lane + 50, y, 6);
  return (slow * 0.65 + quick * 0.35) * 2 * most - most;
}

function layBands(lay: Layout): void {
  const { p, seed } = lay;
  const axis = p.riverAt * p.w;
  for (let y = 0; y < p.h; y++) {
    // A delta fans out: its edges move apart with its branches.
    const apart = branchOffset(p, y);
    const westEdge =
      axis - p.riverWidth / 2 - p.plainWest - apart + drift(seed, 21, y, Math.min(3.5, p.plainWest * 0.18));
    const eastEdge =
      axis + p.riverWidth / 2 + p.plainEast + apart + drift(seed, 22, y, Math.min(3.5, p.plainEast * 0.18));
    lay.plainW[y] = Math.max(Math.min(2, p.plainWest), Math.round(lay.westLo[y] - westEdge));
    lay.plainE[y] = Math.max(Math.min(2, p.plainEast), Math.round(eastEdge - lay.eastHi[y] - 1));
    lay.desertW[y] = Math.max(
      Math.min(2, p.desertWest),
      Math.round(p.desertWest + drift(seed, 23, y, Math.min(3, p.desertWest * 0.3))),
    );
    lay.desertE[y] = Math.max(
      Math.min(2, p.desertEast),
      Math.round(p.desertEast + drift(seed, 24, y, Math.min(3, p.desertEast * 0.3))),
    );
  }
}

/**
 * Decides where reeds grow. Each shore has its own slow noise along the valley; marsh stands where the
 * noise is lowest, and the cut-off is chosen so that the asked-for share of the banks is marsh.
 */
function layMarsh(lay: Layout): void {
  const { p, seed } = lay;
  const value = (lane: number, y: number): number => noise1(seed, 30 + lane, y, 9);
  const all: number[] = [];
  for (let y = 0; y < p.h; y++) all.push(value(0, y), value(1, y));
  all.sort((a, b) => a - b);
  const share = clamp(p.marsh, 0, 1);
  const cut = share <= 0 ? -1 : share >= 1 ? 2 : all[Math.floor(share * all.length)];
  for (let lane = 0; lane < 4; lane++) {
    for (let y = 0; y < p.h; y++) {
      const v = value(lane, y);
      // Reed beds are widest in the middle of a stretch and thin out towards its ends.
      lay.marsh[lane][y] = v < cut ? 1 + Math.min(2, Math.floor(((cut - v) / cut) * 6)) : 0;
    }
  }
}

function setTile(map: MapState, i: number, terrain: number, height: number): void {
  map.terrain[i] = terrain;
  map.elev[i] = cubits(height);
  map.fert[i] = terrain === Terrain.Soil ? SOIL_FERTILITY : 0;
  map.feature[i] = Feature.None;
}

/** One tile of a bank, `dist` tiles from the water (1 = at the water's edge). */
function paintBank(
  map: MapState,
  lay: Layout,
  i: number,
  dist: number,
  plain: number,
  desert: number,
  marsh: number,
): void {
  const bump = rough(lay.seed, i % map.w, Math.floor(i / map.w));
  if (dist <= plain) {
    // Reeds never take more than a quarter of a bank: the black land is what the valley is for.
    const reeds = Math.min(marsh, plain >> 2);
    if (dist <= reeds) {
      setTile(map, i, Terrain.Marsh, clamp(6 + (3 * (dist - 0.5)) / reeds + bump - 0.5, 6, 9));
      return;
    }
    const t = plain > 1 ? (dist - 1) / (plain - 1) : 0;
    setTile(map, i, Terrain.Soil, clamp(11 + 6 * t + (bump - 0.5) * 2, 10, 17.75));
    return;
  }
  const beyond = dist - plain;
  if (beyond <= desert) {
    const t = desert > 1 ? (beyond - 1) / (desert - 1) : 0;
    setTile(map, i, Terrain.Sand, clamp(18 + 8 * t + bump - 0.5, 18, 26));
    return;
  }
  setTile(map, i, Terrain.Rock, 30 + Math.min(9, (beyond - desert - 1) * 1.5) + bump * 3);
}

/** One tile of the land between the branches of a delta: low silt that floods every ordinary year. */
function paintIsland(map: MapState, lay: Layout, i: number, x: number, y: number): void {
  const fromWest = x - lay.westHi[y];
  const fromEast = lay.eastLo[y] - x;
  const dist = Math.min(fromWest, fromEast);
  const wide = lay.eastLo[y] - lay.westHi[y] - 1;
  const reeds = wide >= 5 ? lay.marsh[fromWest <= fromEast ? 2 : 3][y] : 0;
  const bump = rough(lay.seed, x, y);
  if (dist <= reeds) {
    setTile(map, i, Terrain.Marsh, clamp(6 + (3 * (dist - 0.5)) / reeds + bump - 0.5, 6, 9));
    return;
  }
  setTile(map, i, Terrain.Soil, clamp(11 + Math.min(3.5, (dist - 1) * 0.6) + (bump - 0.5) * 2, 10, 15.5));
}

function paintRow(map: MapState, lay: Layout, y: number): void {
  const w = map.w;
  for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const inWest = x >= lay.westLo[y] && x <= lay.westHi[y];
    const inEast = x >= lay.eastLo[y] && x <= lay.eastHi[y];
    if (inWest || inEast) {
      setTile(map, i, Terrain.Water, 0);
      map.water[i] = 1;
    } else if (x < lay.westLo[y]) {
      paintBank(map, lay, i, lay.westLo[y] - x, lay.plainW[y], lay.desertW[y], lay.marsh[0][y]);
    } else if (x > lay.eastHi[y]) {
      paintBank(map, lay, i, x - lay.eastHi[y], lay.plainE[y], lay.desertE[y], lay.marsh[1][y]);
    } else {
      paintIsland(map, lay, i, x, y);
    }
  }
}

// ---------------------------------------------------------------- the lake basin

/**
 * Sinks a low basin west of the plain (the lake country). The first tiles beyond the plain are left as
 * a ridge, so the basin stays dry until a canal is cut through to it.
 */
function carveLake(map: MapState, lay: Layout): void {
  const { w, h } = map;
  const mid = h >> 1;
  const plainEdge = lay.westLo[mid] - lay.plainW[mid];
  const rx = Math.min(13, (plainEdge - 2) / 2);
  // A map with no room west of the plain simply has no basin.
  if (rx < 3) return;
  const ry = clamp(h * 0.22, 4, 24);
  const cx = plainEdge - rx;
  const basin = new Uint8Array(w * h);
  for (
    let y = Math.max(0, Math.floor(mid - ry * 1.3));
    y <= Math.min(h - 1, Math.ceil(mid + ry * 1.3));
    y++
  ) {
    for (let x = 1; x < lay.westLo[y] - lay.plainW[y]; x++) {
      const e = ((x - cx) / rx) ** 2 + ((y - mid) / ry) ** 2;
      if (e >= 0.8 + 0.4 * noise2(lay.seed + 303, x, y, 5)) continue;
      const i = y * w + x;
      const beyond = lay.westLo[y] - lay.plainW[y] - x;
      const bump = rough(lay.seed, x, y);
      if (beyond <= RIDGE_WIDTH) {
        setTile(map, i, Terrain.Sand, 18 + bump);
      } else {
        setTile(map, i, Terrain.Soil, clamp(9 + 3 * Math.min(1, e) + (bump - 0.5) * 0.6, 9, 12));
        basin[i] = 1;
      }
    }
  }
  softenLakeShore(map, lay, basin);
}

/** Turns bare rock at the very edge of the basin into a sandy shore, so that it can be walked and built on. */
function softenLakeShore(map: MapState, lay: Layout, basin: Uint8Array): void {
  const { w, h } = map;
  const n = w * h;
  for (let i = 0; i < n; i++) {
    if (map.terrain[i] !== Terrain.Rock) continue;
    const x = i % w;
    const beside =
      (x > 0 && basin[i - 1] === 1) ||
      (x < w - 1 && basin[i + 1] === 1) ||
      (i >= w && basin[i - w] === 1) ||
      (i < n - w && basin[i + w] === 1);
    if (beside) setTile(map, i, Terrain.Sand, 19 + 2 * rough(lay.seed, x, Math.floor(i / w)));
  }
}

// ---------------------------------------------------------------- rises, groves and stone

/**
 * The bank the first settlement stands on: the one with more black land, unless the map is too narrow
 * to show any rock on that side and the other bank has some. Stone that can only be had by crossing the
 * river is no use to a village without a ferry.
 */
function startsWest(p: MapGenParams): boolean {
  const axis = p.riverAt * p.w;
  const rockWest = axis - p.riverWidth / 2 - p.plainWest - p.desertWest;
  const rockEast = p.w - axis - p.riverWidth / 2 - p.plainEast - p.desertEast;
  const wider = p.plainWest >= p.plainEast;
  const here = wider ? rockWest : rockEast;
  const there = wider ? rockEast : rockWest;
  return p.limestone > 0 && here < ROCK_ROOM && there >= ROCK_ROOM ? !wider : wider;
}

/**
 * Raises the rise the first settlement stands on: a broad, low mound of old silt near the river, about
 * half-way along the valley, with a core beyond the reach of any flood. It guarantees that every map
 * has somewhere safe to begin. Returns the row of its centre.
 */
function raiseSettlementRise(map: MapState, lay: Layout, dice: Dice): number {
  const { w, h } = map;
  const west = startsWest(lay.p);
  const along = lay.p.shape === 'delta' ? 0.62 : 0.5;
  const cy = clamp(
    Math.round(h * along + (rand(dice) - 0.5) * h * 0.08),
    Math.min(6, h >> 1),
    Math.max(h - 7, h >> 1),
  );
  // Measure from the nearest water in any row the rise touches, so that a bend cannot drown its core.
  let bank = west ? w : -1;
  for (let y = Math.max(0, cy - 5); y <= Math.min(h - 1, cy + 5); y++) {
    bank = west ? Math.min(bank, lay.westLo[y]) : Math.max(bank, lay.eastHi[y]);
  }
  const cx = clamp(west ? bank - 5 : bank + 5, 2, w - 3);
  const rx = 3.7 + rand(dice) * 0.5;
  const ry = 4.3 + rand(dice) * 0.6;
  for (let y = Math.max(0, cy - 6); y <= Math.min(h - 1, cy + 6); y++) {
    for (let x = Math.max(0, cx - 5); x <= Math.min(w - 1, cx + 5); x++) {
      const i = y * w + x;
      const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (map.terrain[i] === Terrain.Water || e >= 0.85 + 0.3 * noise2(lay.seed + 404, x, y, 3)) continue;
      const top = Math.max(map.elev[i], e < 0.6 ? FLOOD_SAFE : DRY + 1);
      // Reeds and bare rock give way; sand stays sand where the rise runs into the desert.
      setTile(map, i, map.terrain[i] === Terrain.Sand ? Terrain.Sand : Terrain.Soil, top / QC);
      lay.reserved[i] = 1;
    }
  }
  return cy;
}

/** True if a mound of this size would sit wholly on open, low black land. */
function moundFits(map: MapState, cx: number, cy: number, radius: number): boolean {
  const reach = Math.ceil(radius) + 1;
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
      const i = y * map.w + x;
      if (map.terrain[i] !== Terrain.Soil || map.elev[i] >= 18 * QC) return false;
    }
  }
  return true;
}

/** Low rises inside the plain: 3 to 5 tiles across, 19 to 21 cubits high. */
function raiseMounds(map: MapState, lay: Layout, dice: Dice): void {
  const { p } = lay;
  for (let k = 0; k < p.mounds; k++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const y = 3 + randInt(dice, Math.max(1, map.h - 6));
      const west = rand(dice) * (p.plainWest + p.plainEast) < p.plainWest;
      const plain = west ? lay.plainW[y] : lay.plainE[y];
      const dist = Math.round((0.3 + 0.5 * rand(dice)) * plain) + 1;
      const x = west ? lay.westLo[y] - dist : lay.eastHi[y] + dist;
      const radius = 1.5 + rand(dice);
      if (!moundFits(map, x, y, radius)) continue;
      paintMound(map, x, y, radius);
      break;
    }
  }
}

function paintMound(map: MapState, cx: number, cy: number, radius: number): void {
  const reach = Math.ceil(radius);
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= radius) map.elev[y * map.w + x] = cubits(19 + 2 * (1 - d / radius));
    }
  }
}

/** Groves of trees along the outer edge of the plain and the margin of the desert. */
function plantGroves(map: MapState, lay: Layout, dice: Dice): void {
  for (let k = 0; k < lay.p.trees; k++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const y = 2 + randInt(dice, Math.max(1, map.h - 4));
      const west = rand(dice) < 0.5;
      const dist = (west ? lay.plainW[y] : lay.plainE[y]) + randInt(dice, 5) - 2;
      const x = west ? lay.westLo[y] - dist : lay.eastHi[y] + dist;
      if (dist < 2 || plantGrove(map, lay, dice, x, y) >= 4) break;
    }
  }
}

/** Plants one grove and returns the number of trees that found a place. */
function plantGrove(map: MapState, lay: Layout, dice: Dice, cx: number, cy: number): number {
  const radius = 1.3 + rand(dice) * 0.9;
  const reach = Math.ceil(radius);
  let planted = 0;
  for (let y = Math.max(0, cy - reach); y <= Math.min(map.h - 1, cy + reach); y++) {
    for (let x = Math.max(0, cx - reach); x <= Math.min(map.w - 1, cx + reach); x++) {
      const i = y * map.w + x;
      const t = map.terrain[i];
      const open = (t === Terrain.Soil || t === Terrain.Sand) && map.feature[i] === Feature.None;
      if (!open || lay.reserved[i] === 1 || Math.hypot(x - cx, y - cy) > radius) continue;
      // A few gaps keep a grove from looking like a stamped disc.
      if (rand(dice) < 0.85) {
        map.feature[i] = Feature.Trees;
        planted++;
      }
    }
  }
  return planted;
}

/** True if tile i is bare rock that an outcrop may spread onto. */
function bareRock(map: MapState, i: number): boolean {
  return map.terrain[i] === Terrain.Rock && map.feature[i] === Feature.None;
}

/**
 * Grows one outcrop of 6 to 12 tiles from a seed tile by repeatedly stepping from a random tile of the
 * cluster to a neighbour. Returns false, leaving the map as it was, if there was no room.
 */
function growOutcrop(map: MapState, dice: Dice, start: number, feature: number): boolean {
  const { w, h } = map;
  const size = 6 + randInt(dice, 7);
  const cluster = [start];
  map.feature[start] = feature;
  for (let guard = 0; guard < 240 && cluster.length < size; guard++) {
    const from = cluster[randInt(dice, cluster.length)];
    const x = from % w;
    const dir = randInt(dice, 4);
    const to = dir === 0 ? from - 1 : dir === 1 ? from + 1 : dir === 2 ? from - w : from + w;
    const offMap = (dir === 0 && x === 0) || (dir === 1 && x === w - 1) || to < 0 || to >= w * h;
    if (offMap || !bareRock(map, to)) continue;
    map.feature[to] = feature;
    cluster.push(to);
  }
  if (cluster.length >= 6) return true;
  for (const i of cluster) map.feature[i] = Feature.None;
  return false;
}

/** The tile `out` tiles beyond the desert's edge in row y on one bank, or -1 if that is off the map. */
function beyondDesert(map: MapState, lay: Layout, west: boolean, y: number, out: number): number {
  const band = west ? lay.plainW[y] + lay.desertW[y] : lay.plainE[y] + lay.desertE[y];
  const x = west ? lay.westLo[y] - band - out : lay.eastHi[y] + band + out;
  return x < 0 || x >= map.w ? -1 : y * map.w + x;
}

/** Places one outcrop somewhere on the rock just beyond the desert, on the wanted bank if it has room. */
function placeOutcrop(map: MapState, lay: Layout, dice: Dice, feature: number, wantWest: boolean): void {
  for (let attempt = 0; attempt < 80; attempt++) {
    const west = attempt < 50 ? wantWest : !wantWest;
    const y = clamp(randInt(dice, map.h), 1, map.h - 2);
    const i = beyondDesert(map, lay, west, y, 1 + randInt(dice, 3));
    if (i >= 0 && bareRock(map, i) && growOutcrop(map, dice, i, feature)) return;
  }
}

/**
 * Places the outcrop that the first settlement will quarry: on its own bank, in the row nearest to the
 * settlement that has rock to offer. Returns false if that bank has no room for one at all.
 */
function placeOutcropNear(
  map: MapState,
  lay: Layout,
  dice: Dice,
  feature: number,
  west: boolean,
  row: number,
): boolean {
  const span = Math.round(map.h * 0.1);
  const aim = clamp(row + randInt(dice, span * 2 + 1) - span, 1, map.h - 2);
  for (let away = 0; away < map.h; away++) {
    for (const y of away === 0 ? [aim] : [aim - away, aim + away]) {
      if (y < 1 || y > map.h - 2) continue;
      const i = beyondDesert(map, lay, west, y, 1 + randInt(dice, 3));
      if (i >= 0 && bareRock(map, i) && growOutcrop(map, dice, i, feature)) return true;
    }
  }
  return false;
}

/** Stone: the first limestone is always on the settlement's bank and as near along the valley as may be. */
function placeStone(map: MapState, lay: Layout, dice: Dice, startRow: number): void {
  const west = startsWest(lay.p);
  for (let k = 0; k < lay.p.limestone; k++) {
    const side = k % 2 === 0 ? west : !west;
    if (k === 0 && placeOutcropNear(map, lay, dice, Feature.Limestone, side, startRow)) continue;
    placeOutcrop(map, lay, dice, Feature.Limestone, side);
  }
  for (let k = 0; k < lay.p.granite; k++) {
    placeOutcrop(map, lay, dice, Feature.Granite, k % 2 === 0 ? !west : west);
  }
}

// ---------------------------------------------------------------- entry points

function newLayout(p: MapGenParams, seed: number): Layout {
  const rows = (): Int16Array => new Int16Array(p.h);
  return {
    p,
    seed,
    westLo: rows(),
    westHi: rows(),
    eastLo: rows(),
    eastHi: rows(),
    plainW: rows(),
    plainE: rows(),
    desertW: rows(),
    desertE: rows(),
    marsh: [rows(), rows(), rows(), rows()],
    reserved: new Uint8Array(p.w * p.h),
  };
}

/** Builds the valley for a mission. The same parameters and seed always give the same map. */
export function generateMap(p: MapGenParams, seed: number): MapState {
  const map = createMap(p.w, p.h);
  const lay = newLayout(p, seed >>> 0);
  const dice: Dice = { rng: (lay.seed ^ 0x51ed270b) >>> 0 };
  layRiver(lay);
  layBands(lay);
  layMarsh(lay);
  for (let y = 0; y < p.h; y++) paintRow(map, lay, y);
  if (p.shape === 'lake') carveLake(map, lay);
  const startRow = raiseSettlementRise(map, lay, dice);
  raiseMounds(map, lay, dice);
  plantGroves(map, lay, dice);
  placeStone(map, lay, dice, startRow);
  return map;
}

/** For each tile, the number of steps (4-neighbour, over any ground) to the nearest river tile. */
export function riverDistance(map: MapState): Uint16Array {
  const { w, h } = map;
  const n = w * h;
  const dist = new Uint16Array(n).fill(65535);
  const queue = new Int32Array(n);
  let tail = 0;
  for (let i = 0; i < n; i++) {
    if (map.terrain[i] !== Terrain.Water) continue;
    dist[i] = 0;
    queue[tail++] = i;
  }
  for (let at = 0; at < tail; at++) {
    const i = queue[at];
    const d = dist[i] + 1;
    const x = i % w;
    if (x > 0 && dist[i - 1] > d) queue[tail++] = mark(dist, i - 1, d);
    if (x < w - 1 && dist[i + 1] > d) queue[tail++] = mark(dist, i + 1, d);
    if (i >= w && dist[i - w] > d) queue[tail++] = mark(dist, i - w, d);
    if (i < n - w && dist[i + w] > d) queue[tail++] = mark(dist, i + w, d);
  }
  return dist;
}

function mark(dist: Uint16Array, i: number, d: number): number {
  dist[i] = d;
  return i;
}

/**
 * The lowest ground of the square site whose north-west tile is (x, y), in quarter cubits, or -1 if the
 * site leaves the map or holds a tile the town centre cannot stand on.
 */
function siteFloor(map: MapState, x: number, y: number): number {
  if (x < 0 || y < 0 || x + START_SITE_SIZE > map.w || y + START_SITE_SIZE > map.h) return -1;
  let floor = 255;
  for (let dy = 0; dy < START_SITE_SIZE; dy++) {
    for (let dx = 0; dx < START_SITE_SIZE; dx++) {
      const i = (y + dy) * map.w + x + dx;
      const t = map.terrain[i];
      const f = map.feature[i];
      const free = map.bld[i] === 0 && map.plan[i] === 0 && f !== Feature.Canal && f !== Feature.Dike;
      if ((t !== Terrain.Soil && t !== Terrain.Sand) || !free) return -1;
      if (map.elev[i] < floor) floor = map.elev[i];
    }
  }
  return floor;
}

/** Steps to the river from the nearest tile of the site whose north-west tile is (x, y). */
function siteRiverDistance(map: MapState, dist: Uint16Array, x: number, y: number): number {
  let least = 65535;
  for (let dy = 0; dy < START_SITE_SIZE; dy++) {
    for (let dx = 0; dx < START_SITE_SIZE; dx++) least = Math.min(least, dist[(y + dy) * map.w + x + dx]);
  }
  return least;
}

/**
 * The place for the town centre: the index of the north-west tile of a 3 by 3 site of soil or sand that
 * is dry (20 cubits or more), as near the river as possible and near the middle of the map's length.
 * A site beyond the highest possible flood is taken first if there is one within settling distance of
 * the river, so that the heart of the town is never under water. On a map with no dry site at all the
 * highest site is returned; -1 only if no 3 by 3 site of soil or sand exists.
 */
export function findStartSite(map: MapState): number {
  const dist = riverDistance(map);
  // Best site of each kind: [never flooded and near the river, dry, any].
  const best = [-1, -1, -1];
  const bestScore = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const offer = (kind: number, site: number, score: number): void => {
    if (score >= bestScore[kind]) return;
    bestScore[kind] = score;
    best[kind] = site;
  };
  for (let y = 0; y + START_SITE_SIZE <= map.h; y++) {
    for (let x = 0; x + START_SITE_SIZE <= map.w; x++) {
      const floor = siteFloor(map, x, y);
      if (floor < 0) continue;
      const site = y * map.w + x;
      const toRiver = siteRiverDistance(map, dist, x, y);
      const offCentre = Math.abs(y + (START_SITE_SIZE >> 1) - (map.h - 1) / 2);
      const score = toRiver + offCentre * 0.2;
      if (floor >= FLOOD_SAFE && toRiver <= START_MAX_RIVER_DISTANCE) offer(0, site, score);
      if (floor >= DRY) offer(1, site, score);
      offer(2, site, -floor);
    }
  }
  return best[0] >= 0 ? best[0] : best[1] >= 0 ? best[1] : best[2];
}

/** True if the 3 by 3 site at `tile` (its north-west corner) has a tile within the settling distance of the river. */
export function startSiteNearRiver(map: MapState, tile: number): boolean {
  const x = tile % map.w;
  return siteRiverDistance(map, riverDistance(map), x, (tile - x) / map.w) <= START_MAX_RIVER_DISTANCE;
}
