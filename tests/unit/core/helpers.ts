// SPDX-License-Identifier: GPL-3.0-or-later
//
// Helpers for the tests of the land: small hand-made maps described in cubits, a state on such a map,
// a few finished buildings, and the calendar and flood part of the day step.
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { dayOfYear } from '../../../src/core/calendar';
import { QC } from '../../../src/core/constants';
import { updateConstruction } from '../../../src/core/construction';
import { updateProduction } from '../../../src/core/economy';
import { updateFarming } from '../../../src/core/farming';
import { newYearFlood, updateFlood } from '../../../src/core/flood';
import { updateHousing } from '../../../src/core/housing';
import { updateLabour } from '../../../src/core/labour';
import { createMap } from '../../../src/core/map';
import { ensureCache } from '../../../src/core/pathing';
import { emptyCache, emptyState, makeBuilding } from '../../../src/core/state';
import {
  type Building,
  type BuildingId,
  type Content,
  Crop,
  type Difficulty,
  Feature,
  type GameState,
  type MapGenParams,
  type MapState,
  type MissionDef,
  type SimContext,
  Terrain,
} from '../../../src/core/types';

export interface Land {
  s: GameState;
  ctx: SimContext;
}

/** The size of map the game must run well on. */
export const FULL_W = 96;
export const FULL_H = 128;

/** Valley parameters for a full-size map, as a mission would give them. */
export const FULL_VALLEY: MapGenParams = {
  w: FULL_W,
  h: FULL_H,
  riverAt: 0.45,
  riverWidth: 6,
  meander: 0.6,
  plainWest: 18,
  plainEast: 12,
  desertWest: 9,
  desertEast: 8,
  marsh: 0.35,
  mounds: 5,
  trees: 8,
  limestone: 3,
  granite: 1,
  shape: 'valley',
};

/** A mission with nothing scripted: no goals, requests, cards or starting stores, and a flood of 16 cubits. */
export function landMission(over: Partial<MissionDef> = {}): MissionDef {
  return {
    ...DEV_MISSION,
    id: 'land-test',
    start: { people: 0, stock: {}, known: [], deben: 0 },
    flood: { mean: 16, spread: 1.6 },
    goals: [],
    mastery: [],
    requests: [],
    cards: [],
    ...over,
  };
}

/** A mission whose flood peaks at exactly these heights, year after year. */
export function scriptedFlood(...peaks: number[]): MissionDef {
  return landMission({ flood: { mean: 16, spread: 1.6, script: peaks } });
}

// ---------------------------------------------------------------- maps

/** A map of one kind of ground at one height (in cubits). */
export function flatMap(w: number, h: number, cubits: number, terrain: number = Terrain.Soil): MapState {
  const map = createMap(w, h);
  map.terrain.fill(terrain);
  map.elev.fill(cubits * QC);
  return map;
}

/** Tells the simulation that a test has changed the ground by hand. */
export function touch(map: MapState): void {
  map.rev += 1;
}

/** Sets the height (in cubits), and the terrain if given, of a rectangle of tiles. */
export function setGround(
  map: MapState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  cubits: number,
  terrain?: number,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * map.w + x;
      map.elev[i] = cubits * QC;
      if (terrain !== undefined) map.terrain[i] = terrain;
    }
  }
  touch(map);
}

/** Turns a rectangle of tiles into river. */
export function setRiver(map: MapState, x0: number, y0: number, x1: number, y1: number): void {
  setGround(map, x0, y0, x1, y1, 0, Terrain.Water);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map.water[y * map.w + x] = 1;
}

/** Puts a finished feature (road, canal, sound dike, trees, stone) on a rectangle of tiles. */
export function setFeature(
  map: MapState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  feature: number,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * map.w + x;
      map.feature[i] = feature;
      map.dikeHp[i] = feature === Feature.Dike ? 100 : 0;
    }
  }
  touch(map);
}

/** Marks a rectangle of tiles as grain fields. */
export function setFields(map: MapState, x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) map.crop[y * map.w + x] = Crop.Grain;
}

/**
 * A strip of valley for flood tests: the river down the west edge (column 0) and soil at one height
 * (in cubits) everywhere else. Tests raise ridges, dikes and far fields on it.
 */
export function riverPlain(w: number, h: number, cubits: number): MapState {
  const map = flatMap(w, h, cubits);
  setRiver(map, 0, 0, 0, h - 1);
  return map;
}

/**
 * A map for reach tests: dry sand at 30 cubits with the river running north to south through the
 * columns x0..x1.
 */
export function sandWithRiver(w: number, h: number, x0: number, x1: number): MapState {
  const map = flatMap(w, h, 30, Terrain.Sand);
  setRiver(map, x0, 0, x1, h - 1);
  return map;
}

// ---------------------------------------------------------------- states and buildings

/** A state with nothing on the given map, and the context that goes with it. */
export function land(
  map: MapState,
  mission: MissionDef = landMission(),
  seed = 7,
  difficulty: Difficulty = 'standard',
): Land {
  const content: Content = { ...CONTENT, missions: [mission] };
  const s = emptyState(mission, map, difficulty, seed);
  return { s, ctx: { content, mission, cache: emptyCache(map) } };
}

/**
 * Adds a building on the map: finished, in full repair, fully staffed and active. `over` changes any
 * of that, and may give it a smaller footprint than its kind has.
 */
export function addBuilding(
  l: Land,
  type: BuildingId,
  x: number,
  y: number,
  over: Partial<Building> = {},
): Building {
  const { s, ctx } = l;
  const b = makeBuilding(ctx.content, s.nextId, type, x, y);
  s.nextId += 1;
  // `over` may shrink the footprint, which lets a test put any kind of source on a narrow strip of map.
  Object.assign(b, { built: 1, paid: true, staff: ctx.content.buildings[type].jobs, active: true }, over);
  if (x < 0 || y < 0 || x + b.w > s.map.w || y + b.h > s.map.h)
    throw new Error(`${type} is off the test map`);
  for (let ty = y; ty < y + b.h; ty++) {
    for (let tx = x; tx < x + b.w; tx++) s.map.bld[ty * s.map.w + tx] = b.id;
  }
  s.buildings.push(b);
  ctx.cache.byId.set(b.id, b);
  touch(s.map);
  return b;
}

/** Adds a finished home with people living in it. */
export function addHome(l: Land, x: number, y: number, people = 4): Building {
  const b = addBuilding(l, 'house', x, y, { level: 1, people });
  l.s.people += people;
  return b;
}

// ---------------------------------------------------------------- time

/** The calendar and flood part of one day step: the day moves on, new-year work is done, the river acts. */
export function floodDay(l: Land): void {
  l.s.day += 1;
  if (dayOfYear(l.s.day) === 0) newYearFlood(l.s, l.ctx);
  updateFlood(l.s, l.ctx);
}

/** Runs `floodDay` until the day of the year is `doy` (at least one day). */
export function floodUntil(l: Land, doy: number): void {
  do floodDay(l);
  while (dayOfYear(l.s.day) !== doy);
}

/** Starts year 1 with the given peak and brings the river to the given day of that year. */
export function startFlood(l: Land, peak: number, doy = 0): void {
  l.s.day = 0;
  l.s.flood.peak = peak;
  updateFlood(l.s, l.ctx);
  if (doy > 0) floodUntil(l, doy);
}

/**
 * The land and town part of one day step, in the order of the technical design: calendar and flood,
 * reach, labour, fields, stores and production, building, homes. Ma'at, knowledge and the rest stand still.
 */
export function townDay(l: Land): void {
  floodDay(l);
  ensureCache(l.s, l.ctx);
  updateLabour(l.s, l.ctx);
  updateFarming(l.s, l.ctx);
  updateProduction(l.s, l.ctx);
  updateConstruction(l.s, l.ctx);
  updateHousing(l.s, l.ctx);
}

/** Runs `townDay` a number of times. */
export function townDays(l: Land, days: number): void {
  for (let k = 0; k < days; k++) townDay(l);
}

/** Number of land tiles under water. */
export function coveredLand(map: MapState): number {
  let count = 0;
  for (let i = 0; i < map.water.length; i++)
    if (map.water[i] === 1 && map.terrain[i] !== Terrain.Water) count++;
  return count;
}

/** Times a piece of work in milliseconds: the best of several runs, to leave out warming up. */
export function bestTime(runs: number, work: () => void): number {
  let best = Number.POSITIVE_INFINITY;
  for (let k = 0; k < runs; k++) {
    const t0 = performance.now();
    work();
    best = Math.min(best, performance.now() - t0);
  }
  return best;
}
