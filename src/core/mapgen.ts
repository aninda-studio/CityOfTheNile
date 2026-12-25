// SPDX-License-Identifier: GPL-3.0-or-later
//
// Map generation (technical design 5.2).
//
// The plain of the Nile is highest beside the river. The river has built up its own banks out of the
// silt it drops first, so a bank's level crest is where a town stands; behind it the fields lie in a
// wide, lower basin that slopes down away from the river, and the lowest, wettest ground is the back
// marsh at the foot of the desert. The flood does not climb the bank: it enters each basin through old
// flood channels that cut the bank, and fills the basin from its low side upward.
//
// The valley is laid out row by row. Its edges (where the black land gives way to desert) keep roughly
// to the widths the mission asks for, while the river wanders between them; that alone makes the plain
// uneven, as it is in the real valley. Every tile then takes its band, and its height, from its
// distance to the water in its own row. Rises, groves and stone are placed last.
//
// Everything is decided by the seed: smooth shapes come from stateless noise, and the things that are
// placed one by one use a private generator started from the seed.
import { K, QC } from './constants';
import { floodSills, smooth } from './flood';
import { createMap } from './map';
import { hash01, rand, randInt } from './rng';
import { Feature, type MapGenParams, type MapState, Terrain } from './types';

/** Side length of the town centre that the start site must hold. */
export const START_SITE_SIZE = 3;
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
/**
 * The lowest crest of a river bank, in cubits. The highest is three quarters of a cubit more, so that a
 * flood of 18.5 cubits stands over every crest and one of 17.5 over none.
 */
const CREST_LOW = 17.5;
/** The tiles of a river bank that fall from its crest to the basin, when the bank has room for them. */
const BANK_SLOPE = 2;
/** Every row keeps at least this much basin behind its bank, so that the basins join along the valley. */
const BASIN_MIN = 2;
/** The settlement's mound: how far its middle lies from the water, and how far it runs along the valley. */
const MOUND_FROM_WATER = 4;
const MOUND_REACH = 6;
/** Flood channels come about this far apart along the valley, in tiles. */
const CHANNEL_GAP_MIN = 14;
const CHANNEL_GAP_MAX = 20;
/** A plain at least this wide has flood channels two tiles wide. */
const WIDE_PLAIN = 20;
/** A basin tile may lie this far below the level that first reaches it (quarter cubits): half a cubit. */
const HOLLOW_MAX = 2;

/**
 * What each tile of a generated map is, for the tests, the scripted players and anyone who wants to
 * know where the bank ends and the basin begins. The map itself stores only terrain and height.
 */
export const Band = {
  River: 0,
  /** The level top of a river bank: 17.5 to 18.5 cubits. */
  Crest: 1,
  /** The bank's fall on the land side, about 16.5 and 15.5 cubits. */
  Slope: 2,
  /** The fields: about 15 cubits at the bank's foot, 10 at the desert's foot. */
  Basin: 3,
  /** Reeds at the desert's foot, 8 to 9.5 cubits. */
  BackMarsh: 4,
  /** An old flood channel through the bank and across the basin, 8 to 9 cubits. */
  Channel: 5,
  Desert: 6,
  Rock: 7,
  /** The land between the branches of a delta. */
  Island: 8,
  /** The floor of the lake basin, and the ridge that keeps the flood out of it. */
  Lake: 9,
  Ridge: 10,
  /** The mound of the first settlement. */
  Mound: 11,
  /** A rise inside the plain. */
  Rise: 12,
} as const;

/** A generated map together with the band of every tile. */
export interface Land {
  map: MapState;
  band: Uint8Array;
}

interface Dice {
  rng: number;
}

/** One side of the valley, row by row. All arrays are indexed by y. */
interface Side {
  west: boolean;
  /** Width of the whole plain (bank and basin), of its bank and of the low desert, in tiles. */
  plain: Int16Array;
  bank: Int16Array;
  desert: Int16Array;
  /** Width of the back marsh at the desert's foot. */
  marsh: Int16Array;
}

/** Where the first settlement's mound is raised. */
interface Settlement {
  west: boolean;
  /** The row of its middle. */
  cy: number;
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
  westSide: Side;
  eastSide: Side;
  /** Width of the reeds in the middle of a delta's island, seen from each branch. */
  islandMarsh: [Int16Array, Int16Array];
  band: Uint8Array;
  /** 1 on the tiles of the old flood channels. */
  channel: Uint8Array;
  /** 1 on tiles kept clear of groves (the first settlement's mound). */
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

/**
 * Width of the river bank on a plain `plain` tiles wide: three tenths of the plain, at least four tiles
 * where the plain has room for them and never more than eight. Missions are planned with this.
 */
export function bankWidth(plain: number): number {
  if (plain < 1) return 0;
  return clamp(Math.round(plain * 0.3), Math.max(1, Math.min(4, Math.floor(plain / 2))), 8);
}

/** Width of the level crest of a bank `bank` tiles wide: all of it but the tiles of its landward fall. */
export function crestWidth(bank: number): number {
  return bank - Math.min(BANK_SLOPE, Math.max(0, bank - 1));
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

/**
 * The bank's width in one row: what the plain's width asks for, and less where the river has wandered
 * close to the desert, so that some basin is left in every row and the basins join along the valley.
 */
function rowBank(asked: number, plain: number): number {
  return plain < 1 ? 0 : clamp(asked, 1, Math.max(1, plain - BASIN_MIN));
}

function layBands(lay: Layout): void {
  const { p, seed, westSide, eastSide } = lay;
  const axis = p.riverAt * p.w;
  const bankWest = bankWidth(p.plainWest);
  const bankEast = bankWidth(p.plainEast);
  for (let y = 0; y < p.h; y++) {
    // A delta fans out: its edges move apart with its branches.
    const apart = branchOffset(p, y);
    const westEdge =
      axis - p.riverWidth / 2 - p.plainWest - apart + drift(seed, 21, y, Math.min(3.5, p.plainWest * 0.18));
    const eastEdge =
      axis + p.riverWidth / 2 + p.plainEast + apart + drift(seed, 22, y, Math.min(3.5, p.plainEast * 0.18));
    westSide.plain[y] = Math.max(Math.min(2, p.plainWest), Math.round(lay.westLo[y] - westEdge));
    eastSide.plain[y] = Math.max(Math.min(2, p.plainEast), Math.round(eastEdge - lay.eastHi[y] - 1));
    westSide.bank[y] = rowBank(bankWest, westSide.plain[y]);
    eastSide.bank[y] = rowBank(bankEast, eastSide.plain[y]);
    westSide.desert[y] = Math.max(
      Math.min(2, p.desertWest),
      Math.round(p.desertWest + drift(seed, 23, y, Math.min(3, p.desertWest * 0.3))),
    );
    eastSide.desert[y] = Math.max(
      Math.min(2, p.desertEast),
      Math.round(p.desertEast + drift(seed, 24, y, Math.min(3, p.desertEast * 0.3))),
    );
  }
}

/** Plains narrower than this on average are narrow: a tile of reeds there is a fifth of the basin. */
const NARROW_PLAIN = 10;
/** The most of a narrow valley's length that may carry reeds, whatever the valley asks for. */
const MARSH_ON_NARROW_PLAIN = 0.6;

/**
 * The share of the valley's length that gets reeds. A narrow valley asked to be all reeds would keep
 * too little black land under the flood to feed a town, so there the share stops short of the whole.
 */
function marshShare(p: MapGenParams): number {
  const narrow = (p.plainWest + p.plainEast) / 2 < NARROW_PLAIN;
  return clamp(p.marsh, 0, narrow ? MARSH_ON_NARROW_PLAIN : 1);
}

/**
 * Decides where reeds grow: at the desert's foot on each side, and in the middle of a delta's island.
 * Each has its own slow noise along the valley; marsh stands where the noise is lowest, and the cut-off
 * is chosen so that the asked-for share of the valley's length has back marsh.
 */
function layMarsh(lay: Layout): void {
  const { p, seed } = lay;
  const value = (lane: number, y: number): number => noise1(seed, 30 + lane, y, 9);
  const all: number[] = [];
  for (let y = 0; y < p.h; y++) all.push(value(0, y), value(1, y));
  all.sort((a, b) => a - b);
  const share = marshShare(p);
  const cut = share <= 0 ? -1 : share >= 1 ? 2 : all[Math.floor(share * all.length)];
  const lanes = [lay.westSide.marsh, lay.eastSide.marsh, lay.islandMarsh[0], lay.islandMarsh[1]];
  lanes.forEach((rows, lane) => {
    for (let y = 0; y < p.h; y++) {
      const v = value(lane, y);
      // Reed beds are widest in the middle of a stretch and thin out towards its ends.
      rows[y] = v < cut ? 1 + Math.min(2, Math.floor(((cut - v) / cut) * 6)) : 0;
    }
  });
}

// ---------------------------------------------------------------- flood channels

/** The row nearest to `y` that passes the test, or -1 if no row does. */
function nearestRow(y: number, h: number, free: (row: number) => boolean): number {
  for (let away = 0; away < h; away++) {
    if (free(y - away)) return y - away;
    if (free(y + away)) return y + away;
  }
  return -1;
}

/**
 * The rows along which old flood channels cross one side of the valley: one every 14 to 20 tiles, none
 * through the settlement's mound, and never none at all. Where the mound stands on this side it may
 * shut the basin in two on a narrow plain, so each part gets a channel of its own.
 */
function channelRows(lay: Layout, side: Side, home: Settlement): number[] {
  const h = lay.p.h;
  const lane = side.west ? 60 : 61;
  const here = side.west === home.west;
  const free = (y: number): boolean =>
    y >= 1 && y <= h - 2 && !(here && Math.abs(y - home.cy) <= MOUND_REACH + 1);
  const rows: number[] = [];
  const add = (y: number): void => {
    if (y >= 0 && !rows.includes(y)) rows.push(y);
  };
  let y = 2 + Math.floor(hash01(lay.seed, lane, 0) * CHANNEL_GAP_MIN);
  for (let k = 1; y <= h - 3; k++) {
    add(nearestRow(y, h, free));
    y += CHANNEL_GAP_MIN + Math.floor(hash01(lay.seed, lane, k) * (CHANNEL_GAP_MAX - CHANNEL_GAP_MIN + 1));
  }
  if (here) {
    const north = home.cy - MOUND_REACH - 2;
    const south = home.cy + MOUND_REACH + 2;
    if (!rows.some((row) => row <= north)) add(nearestRow(north >> 1, h, (row) => free(row) && row <= north));
    if (!rows.some((row) => row >= south))
      add(nearestRow((south + h - 1) >> 1, h, (row) => free(row) && row >= south));
  }
  if (rows.length === 0) add(nearestRow(h >> 1, h, free));
  // A map too short to hold both the mound and a channel beside it: the channel takes the far edge.
  if (rows.length === 0) add(home.cy > h / 2 ? 0 : h - 1);
  return rows;
}

/** The row an old channel would be in, `dist` tiles from the water: its own row, or one to either side. */
function channelDrift(lay: Layout, lane: number, dist: number): number {
  return clamp(Math.round((noise1(lay.seed, lane, dist, 4) - 0.5) * 4), -1, 1);
}

/**
 * Marks one flood channel. It cuts straight through the bank from the water in row `y`, then crosses
 * the basin to the desert's foot, stepping a row north or south here and there as an old watercourse
 * does. With `wide`, the row to the south is channel too.
 */
function traceChannel(lay: Layout, side: Side, y: number, wide: boolean): void {
  const { w, h } = lay.p;
  const water = side.west ? lay.westLo[y] : lay.eastHi[y];
  const lane = 70 + y * 2 + (side.west ? 0 : 1);
  const last = h - (wide ? 3 : 2);
  let row = y;
  for (let dist = 1; ; dist++) {
    const x = side.west ? water - dist : water + dist;
    if (x < 0 || x >= w) return;
    const rows = [row];
    if (dist > side.bank[y] + 1) {
      const want = clamp(y + channelDrift(lay, lane, dist), Math.min(y, 1), Math.max(y, last));
      // One row at a time, with both rows open where it steps, so that the water has a way through.
      if (want !== row) rows.push(row + Math.sign(want - row));
      row = rows[rows.length - 1];
    }
    if (wide) rows.push(Math.max(...rows) + 1);
    for (const r of rows) {
      // The channel ends where it leaves the plain of the row it has strayed into.
      const from = side.west ? lay.westLo[r] - x : x - lay.eastHi[r];
      if (from < 1 || from > side.plain[r]) return;
    }
    for (const r of rows) lay.channel[r * w + x] = 1;
  }
}

/** Marks the flood channels on each side that has a plain worth the name. */
function layChannels(lay: Layout, home: Settlement): void {
  for (const side of [lay.westSide, lay.eastSide]) {
    const plain = side.west ? lay.p.plainWest : lay.p.plainEast;
    if (plain < 3) continue;
    for (const y of channelRows(lay, side, home)) {
      const clear = side.west !== home.west || Math.abs(y + 1 - home.cy) > MOUND_REACH + 2;
      traceChannel(lay, side, y, plain >= WIDE_PLAIN && y + 1 <= lay.p.h - 2 && clear);
    }
  }
}

// ---------------------------------------------------------------- painting the land

function setTile(map: MapState, lay: Layout, i: number, terrain: number, height: number, band: number): void {
  map.terrain[i] = terrain;
  map.elev[i] = cubits(height);
  map.feature[i] = Feature.None;
  lay.band[i] = band;
}

/** One tile of the river bank, `dist` tiles from the water (1 = at the water's edge). */
function paintRiverBank(map: MapState, lay: Layout, side: Side, i: number, y: number, dist: number): void {
  const bank = side.bank[y];
  const crest = crestWidth(bank);
  const bump = rough(lay.seed, i % map.w, y);
  if (dist <= crest) {
    // The crest is level across; a slow swell along the valley decides where it is higher and lower.
    const swell = noise1(lay.seed, side.west ? 40 : 41, y, 23);
    setTile(map, lay, i, Terrain.Soil, CREST_LOW + 0.55 * swell + 0.3 * bump, Band.Crest);
    return;
  }
  const step = dist - crest;
  const fall = bank - crest === BANK_SLOPE ? (step === 1 ? 16.5 : 15.5) : 16;
  setTile(map, lay, i, Terrain.Soil, fall + (bump - 0.5) * 0.5, Band.Slope);
}

/**
 * One tile of the basin, `across` tiles from the foot of the bank (1 = next to the bank). The ground
 * falls away from the river along a curve chosen so that a flood of 12 cubits waters three fifths of the
 * basin, one of 13 three quarters and one of 14 nearly nine tenths, as the research records.
 */
function paintBasin(map: MapState, lay: Layout, side: Side, i: number, y: number, across: number): void {
  const width = side.plain[y] - side.bank[y];
  const bump = rough(lay.seed, i % map.w, y);
  const reeds = width >= 2 ? Math.min(side.marsh[y], Math.max(1, Math.floor(width / 3))) : 0;
  const soil = width - reeds;
  if (across > soil) {
    setTile(map, lay, i, Terrain.Marsh, 8 + 1.5 * bump, Band.BackMarsh);
    return;
  }
  const t = (soil - across + 0.5) / soil;
  setTile(map, lay, i, Terrain.Soil, clamp(10 + 5 * t ** 1.8 + (bump - 0.5), 10, 15.25), Band.Basin);
}

/** One tile beyond the plain, `beyond` tiles past its edge: the low desert, then rock. */
function paintDesert(map: MapState, lay: Layout, i: number, y: number, beyond: number, desert: number): void {
  const bump = rough(lay.seed, i % map.w, y);
  if (beyond <= desert) {
    const t = desert > 1 ? (beyond - 1) / (desert - 1) : 0;
    setTile(map, lay, i, Terrain.Sand, clamp(18 + 8 * t + bump - 0.5, 18, 26), Band.Desert);
    return;
  }
  setTile(map, lay, i, Terrain.Rock, 30 + Math.min(9, (beyond - desert - 1) * 1.5) + bump * 3, Band.Rock);
}

/** One tile of one side of the valley, `dist` tiles from the water (1 = at the water's edge). */
function paintSide(map: MapState, lay: Layout, side: Side, i: number, y: number, dist: number): void {
  const plain = side.plain[y];
  if (dist > plain) paintDesert(map, lay, i, y, dist - plain, side.desert[y]);
  else if (lay.channel[i] === 1)
    setTile(map, lay, i, Terrain.Marsh, 8 + rough(lay.seed, i % map.w, y), Band.Channel);
  else if (dist <= side.bank[y]) paintRiverBank(map, lay, side, i, y, dist);
  else paintBasin(map, lay, side, i, y, dist - side.bank[y]);
}

/**
 * One tile of the land between the branches of a delta: low silt that floods every ordinary year, with
 * a slight bank along each branch and reeds in the middle where the island is wide.
 */
function paintIsland(map: MapState, lay: Layout, i: number, x: number, y: number): void {
  const fromWest = x - lay.westHi[y];
  const fromEast = lay.eastLo[y] - x;
  const dist = Math.min(fromWest, fromEast);
  const wide = lay.eastLo[y] - lay.westHi[y] - 1;
  const middle = Math.ceil(wide / 2);
  const bump = rough(lay.seed, x, y);
  if (dist <= 1) {
    setTile(map, lay, i, Terrain.Soil, 11.5 + (bump - 0.5), Band.Island);
    return;
  }
  const reeds = wide >= 7 ? lay.islandMarsh[fromWest <= fromEast ? 0 : 1][y] : 0;
  if (reeds > 0 && dist > middle - Math.ceil(reeds / 2)) {
    setTile(map, lay, i, Terrain.Marsh, 9 + bump * 0.5, Band.Island);
    return;
  }
  const height = clamp(11.25 - 0.3 * (dist - 2) + (bump - 0.5) * 0.8, 10, 11.5);
  setTile(map, lay, i, Terrain.Soil, height, Band.Island);
}

function paintRow(map: MapState, lay: Layout, y: number): void {
  const w = map.w;
  for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const inWest = x >= lay.westLo[y] && x <= lay.westHi[y];
    const inEast = x >= lay.eastLo[y] && x <= lay.eastHi[y];
    if (inWest || inEast) {
      setTile(map, lay, i, Terrain.Water, 0, Band.River);
      map.water[i] = 1;
    } else if (x < lay.westLo[y]) {
      paintSide(map, lay, lay.westSide, i, y, lay.westLo[y] - x);
    } else if (x > lay.eastHi[y]) {
      paintSide(map, lay, lay.eastSide, i, y, x - lay.eastHi[y]);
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
  const side = lay.westSide;
  const mid = h >> 1;
  const plainEdge = lay.westLo[mid] - side.plain[mid];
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
    for (let x = 1; x < lay.westLo[y] - side.plain[y]; x++) {
      const e = ((x - cx) / rx) ** 2 + ((y - mid) / ry) ** 2;
      if (e >= 0.8 + 0.4 * noise2(lay.seed + 303, x, y, 5)) continue;
      const i = y * w + x;
      const beyond = lay.westLo[y] - side.plain[y] - x;
      const bump = rough(lay.seed, x, y);
      if (beyond <= RIDGE_WIDTH) {
        setTile(map, lay, i, Terrain.Sand, 18 + bump, Band.Ridge);
      } else {
        const floor = clamp(9 + 3 * Math.min(1, e) + (bump - 0.5) * 0.6, 9, 12);
        setTile(map, lay, i, Terrain.Soil, floor, Band.Lake);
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
    if (beside)
      setTile(map, lay, i, Terrain.Sand, 19 + 2 * rough(lay.seed, x, Math.floor(i / w)), Band.Desert);
  }
}

// ---------------------------------------------------------------- the first settlement

/**
 * The side the first settlement stands on: the one with more black land, unless the map is too narrow
 * to show any rock on that side and the other side has some. Stone that can only be had by crossing the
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
 * Chooses the place of the first settlement's mound: on the river bank, about half-way along the
 * valley (a little south of the fork in a delta). It is chosen before the land is painted, because the
 * flood channels must keep clear of it.
 */
function siteSettlement(lay: Layout, dice: Dice): Settlement {
  const h = lay.p.h;
  const along = lay.p.shape === 'delta' ? 0.62 : 0.5;
  const cy = clamp(
    Math.round(h * along + (rand(dice) - 0.5) * h * 0.08),
    Math.min(6, h >> 1),
    Math.max(h - 7, h >> 1),
  );
  return { west: startsWest(lay.p), cy };
}

/**
 * Raises the mound the first settlement stands on: a broad, low mound of old silt on the river bank,
 * with a core beyond the reach of any flood. It guarantees that every map has somewhere safe to begin.
 * The mound is measured from the water in each row, so it follows the bank round a bend and always
 * stands at the water's edge.
 */
function raiseSettlementMound(map: MapState, lay: Layout, dice: Dice, home: Settlement): void {
  const { w, h } = map;
  const { west, cy } = home;
  const rx = 3.7 + rand(dice) * 0.5;
  const ry = 4.3 + rand(dice) * 0.6;
  for (let y = Math.max(0, cy - MOUND_REACH); y <= Math.min(h - 1, cy + MOUND_REACH); y++) {
    for (let dist = 1; dist <= MOUND_FROM_WATER + 5; dist++) {
      const x = west ? lay.westLo[y] - dist : lay.eastHi[y] + dist;
      if (x < 0 || x >= w) break;
      const i = y * w + x;
      const e = ((dist - MOUND_FROM_WATER) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (map.terrain[i] === Terrain.Water || e >= 0.85 + 0.3 * noise2(lay.seed + 404, x, y, 3)) continue;
      const top = Math.max(map.elev[i], e < 0.6 ? FLOOD_SAFE : DRY + 1);
      // Reeds and bare rock give way; sand stays sand where the mound runs into the desert.
      const terrain = map.terrain[i] === Terrain.Sand ? Terrain.Sand : Terrain.Soil;
      setTile(map, lay, i, terrain, top / QC, Band.Mound);
      lay.reserved[i] = 1;
    }
  }
}

// ---------------------------------------------------------------- rises, groves and stone

/** True if a rise of this size would sit wholly on open black land, clear of reeds, channels and the desert. */
function riseFits(map: MapState, lay: Layout, cx: number, cy: number, radius: number): boolean {
  const reach = Math.ceil(radius) + 1;
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
      const band = lay.band[y * map.w + x];
      if (band !== Band.Basin && band !== Band.Slope && band !== Band.Crest) return false;
    }
  }
  return true;
}

/** Low rises inside the plain: 3 to 5 tiles across, 19 to 21 cubits high, with their middle in the basin. */
function raiseRises(map: MapState, lay: Layout, dice: Dice): void {
  const { p } = lay;
  for (let k = 0; k < p.mounds; k++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const y = 3 + randInt(dice, Math.max(1, map.h - 6));
      const side = rand(dice) * (p.plainWest + p.plainEast) < p.plainWest ? lay.westSide : lay.eastSide;
      const basin = side.plain[y] - side.bank[y];
      const dist = side.bank[y] + 1 + randInt(dice, Math.max(1, basin - 1));
      const x = side.west ? lay.westLo[y] - dist : lay.eastHi[y] + dist;
      const radius = 1.5 + rand(dice);
      if (!riseFits(map, lay, x, y, radius)) continue;
      paintRise(map, lay, x, y, radius);
      break;
    }
  }
}

function paintRise(map: MapState, lay: Layout, cx: number, cy: number, radius: number): void {
  const reach = Math.ceil(radius);
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > radius) continue;
      map.elev[y * map.w + x] = cubits(19 + 2 * (1 - d / radius));
      lay.band[y * map.w + x] = Band.Rise;
    }
  }
}

/**
 * Makes sure the flood can reach every part of the basin. The gentle unevenness of the ground leaves
 * hollows here and there that lie lower than every way in; real water would find them, but the flood
 * of this game covers a tile only once the river stands higher than the way to it. A hollow is
 * therefore filled until it lies no more than half a cubit below that level.
 */
function fillHollows(map: MapState, lay: Layout): void {
  const sill = floodSills(map);
  for (let i = 0; i < sill.length; i++) {
    if (lay.band[i] === Band.Basin && sill[i] > map.elev[i] + HOLLOW_MAX) map.elev[i] = sill[i] - HOLLOW_MAX;
  }
  // The heights changed after the flood looked at them: anything worked out for this map is stale.
  map.rev += 1;
}

/** Groves of trees, turn and turn about: on the river bank, and along the margin of the desert. */
function plantGroves(map: MapState, lay: Layout, dice: Dice): void {
  for (let k = 0; k < lay.p.trees; k++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const y = 2 + randInt(dice, Math.max(1, map.h - 4));
      const side = rand(dice) < 0.5 ? lay.westSide : lay.eastSide;
      const dist =
        k % 2 === 0 ? Math.max(1, side.bank[y] - randInt(dice, 2)) : side.plain[y] + randInt(dice, 3);
      const x = side.west ? lay.westLo[y] - dist : lay.eastHi[y] + dist;
      if (plantGrove(map, lay, dice, x, y) >= 4) break;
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

/** The tile `out` tiles beyond the desert's edge in row y on one side, or -1 if that is off the map. */
function beyondDesert(map: MapState, lay: Layout, west: boolean, y: number, out: number): number {
  const side = west ? lay.westSide : lay.eastSide;
  const band = side.plain[y] + side.desert[y];
  const x = west ? lay.westLo[y] - band - out : lay.eastHi[y] + band + out;
  return x < 0 || x >= map.w ? -1 : y * map.w + x;
}

/** Places one outcrop somewhere on the rock just beyond the desert, on the wanted side if it has room. */
function placeOutcrop(map: MapState, lay: Layout, dice: Dice, feature: number, wantWest: boolean): void {
  for (let attempt = 0; attempt < 80; attempt++) {
    const west = attempt < 50 ? wantWest : !wantWest;
    const y = clamp(randInt(dice, map.h), 1, map.h - 2);
    const i = beyondDesert(map, lay, west, y, 1 + randInt(dice, 3));
    if (i >= 0 && bareRock(map, i) && growOutcrop(map, dice, i, feature)) return;
  }
}

/**
 * Places the outcrop that the first settlement will quarry: on its own side, in the row nearest to the
 * settlement that has rock to offer. Returns false if that side has no room for one at all.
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

/** Stone: the first limestone is always on the settlement's side and as near along the valley as may be. */
function placeStone(map: MapState, lay: Layout, dice: Dice, home: Settlement): void {
  for (let k = 0; k < lay.p.limestone; k++) {
    const side = k % 2 === 0 ? home.west : !home.west;
    if (k === 0 && placeOutcropNear(map, lay, dice, Feature.Limestone, side, home.cy)) continue;
    placeOutcrop(map, lay, dice, Feature.Limestone, side);
  }
  for (let k = 0; k < lay.p.granite; k++) {
    placeOutcrop(map, lay, dice, Feature.Granite, k % 2 === 0 ? !home.west : home.west);
  }
}

// ---------------------------------------------------------------- entry points

function newSide(west: boolean, h: number): Side {
  return {
    west,
    plain: new Int16Array(h),
    bank: new Int16Array(h),
    desert: new Int16Array(h),
    marsh: new Int16Array(h),
  };
}

function newLayout(p: MapGenParams, seed: number): Layout {
  const rows = (): Int16Array => new Int16Array(p.h);
  return {
    p,
    seed,
    westLo: rows(),
    westHi: rows(),
    eastLo: rows(),
    eastHi: rows(),
    westSide: newSide(true, p.h),
    eastSide: newSide(false, p.h),
    islandMarsh: [rows(), rows()],
    band: new Uint8Array(p.w * p.h),
    channel: new Uint8Array(p.w * p.h),
    reserved: new Uint8Array(p.w * p.h),
  };
}

/**
 * Builds the valley for a mission and says which band every tile belongs to. The same parameters and
 * seed always give the same land.
 */
export function generateLand(p: MapGenParams, seed: number): Land {
  const map = createMap(p.w, p.h);
  const lay = newLayout(p, seed >>> 0);
  const dice: Dice = { rng: (lay.seed ^ 0x51ed270b) >>> 0 };
  layRiver(lay);
  layBands(lay);
  layMarsh(lay);
  const home = siteSettlement(lay, dice);
  layChannels(lay, home);
  for (let y = 0; y < p.h; y++) paintRow(map, lay, y);
  if (p.shape === 'lake') carveLake(map, lay);
  raiseSettlementMound(map, lay, dice, home);
  raiseRises(map, lay, dice);
  fillHollows(map, lay);
  plantGroves(map, lay, dice);
  placeStone(map, lay, dice, home);
  return { map, band: lay.band };
}

/** Builds the valley for a mission. The same parameters and seed always give the same map. */
export function generateMap(p: MapGenParams, seed: number): MapState {
  return generateLand(p, seed).map;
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
