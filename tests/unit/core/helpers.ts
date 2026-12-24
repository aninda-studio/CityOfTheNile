// SPDX-License-Identifier: GPL-3.0-or-later
//
// Helpers for the tests of the land: small hand-made maps described in cubits, a state on such a map,
// a few finished buildings, and the calendar and flood part of the day step.
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { dayOfYear } from '../../../src/core/calendar';
import { applyCommand, checkPlacement } from '../../../src/core/commands';
import { QC } from '../../../src/core/constants';
import { updateConstruction } from '../../../src/core/construction';
import { updateProduction } from '../../../src/core/economy';
import { updateFarming } from '../../../src/core/farming';
import { floodHeights, newYearFlood, updateFlood } from '../../../src/core/flood';
import { updateHousing } from '../../../src/core/housing';
import { updateLabour } from '../../../src/core/labour';
import { createMap } from '../../../src/core/map';
import { ensureCache, reachOfTile } from '../../../src/core/pathing';
import { buildingView, tileView } from '../../../src/core/selectors';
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

// ---------------------------------------------------------------- a scripted village (tests of play)

export interface Spot {
  x: number;
  y: number;
}

/** True if the footprint keeps clear of roads and fields, and no building touches it, corners included. */
function standsClear(map: MapState, x: number, y: number, w: number, h: number): boolean {
  for (let ty = y - 1; ty <= y + h; ty++) {
    for (let tx = x - 1; tx <= x + w; tx++) {
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      const inside = tx >= x && tx < x + w && ty >= y && ty < y + h;
      if (inside ? map.feature[i] === Feature.Road || map.crop[i] !== Crop.None : map.bld[i] !== 0)
        return false;
    }
  }
  return true;
}

/**
 * The nearest place to `near` where the building may stand, as a careful player would choose it: safe
 * from the usual flood (unless `anyGround`), not far from a store, with water in reach for a home, and
 * leaving roads, fields and a path round every building.
 */
export function findSpot(
  l: Land,
  type: BuildingId,
  near: Spot,
  within: number,
  anyGround = false,
): Spot | null {
  const { s, ctx } = l;
  const def = ctx.content.buildings[type];
  let best: Spot | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  for (let y = Math.floor(near.y) - within; y <= Math.floor(near.y) + within; y++) {
    for (let x = Math.floor(near.x) - within; x <= Math.floor(near.x) + within; x++) {
      const far = Math.abs(x + def.w / 2 - near.x) + Math.abs(y + def.h / 2 - near.y);
      if (far >= bestFar || !standsClear(s.map, x, y, def.w, def.h)) continue;
      const check = checkPlacement(s, ctx, type, x, y);
      if (!check.ok || check.warnings.includes('farFromStore')) continue;
      if (!anyGround && check.warnings.includes('floodRisk')) continue;
      if (type === 'house' && !tileView(s, ctx, x, y)?.waterInReach) continue;
      best = { x, y };
      bestFar = far;
    }
  }
  return best;
}

/** Field tiles for a village: black land the river reaches even in a lean year, nearest the stores first. */
export function fieldsNearStores(l: Land, most: number): number[] {
  const { s, ctx } = l;
  const map = s.map;
  const floods = floodHeights(map);
  const tiles: { tile: number; far: number }[] = [];
  for (let tile = 0; tile < map.terrain.length; tile++) {
    const far = reachOfTile(s, ctx, tile, 'store');
    const free = map.bld[tile] === 0 && map.feature[tile] === Feature.None && map.crop[tile] === Crop.None;
    // Ground that floods at 13 cubits or less is watered in all but the worst years.
    if (map.terrain[tile] === Terrain.Soil && free && floods[tile] <= 13 && far < 65535 && far > 8)
      tiles.push({ tile, far });
  }
  return tiles
    .sort((a, b) => a.far - b.far || a.tile - b.tile)
    .slice(0, most)
    .map((t) => t.tile);
}

/** One thing the scripted villager means to build, from a day counted from the start of play. */
interface Intent {
  from: number;
  type: BuildingId;
  count: number;
}

/** Workplaces the villager switches off while the stores hold plenty of what they make. */
const KEEP_AT_MOST: readonly [BuildingId, 'reeds' | 'mudbrick' | 'pottery', number][] = [
  ['reedCutter', 'reeds', 80],
  ['brickyard', 'mudbrick', 150],
  ['potter', 'pottery', 40],
];
/** The second fishery rests while fish is plentiful, so that the granaries keep room for the harvest. */
const FISH_PLENTY = 250;

/**
 * A scripted player for the development mission who founds a farming and fishing village: homes, two
 * fisheries, a reed cutter, grain on the black land, a granary, a brickyard, a storehouse and a potter.
 * Call the returned function once a day, before `stepDay`. It uses commands and views, as a player
 * does: it reads a home's card and digs a well when the card says water is out of reach.
 */
export function villagePlayer(l: Land): () => void {
  const { s, ctx } = l;
  const town = s.buildings[0];
  const centre: Spot = { x: town.x + 1.5, y: town.y + 1.5 };
  const began = s.day;
  const intents: Intent[] = [
    { from: 0, type: 'fishery', count: 1 },
    { from: 0, type: 'brickyard', count: 1 },
    { from: 0, type: 'reedCutter', count: 1 },
    { from: 0, type: 'house', count: 2 },
    { from: 20, type: 'granary', count: 1 },
    { from: 60, type: 'house', count: 3 },
    { from: 80, type: 'storehouse', count: 1 },
    { from: 100, type: 'potter', count: 1 },
    { from: 150, type: 'fishery', count: 1 },
    { from: 200, type: 'house', count: 3 },
    { from: 300, type: 'house', count: 2 },
  ];
  let brickyardAt: Spot | null = null;
  let fieldsPainted = false;
  let wells = 0;

  function build(type: BuildingId, near: Spot, within: number): boolean {
    const spot = findSpot(l, type, near, within, type === 'brickyard');
    if (!spot || !applyCommand(s, ctx, { t: 'place', b: type, x: spot.x, y: spot.y }).ok) return false;
    if (type === 'brickyard') brickyardAt = spot;
    return true;
  }

  /** The flood takes the brick pits by the river every year; they are dug again when it has gone. */
  function rebuildBrickyard(): void {
    if (!brickyardAt || s.buildings.some((b) => b.type === 'brickyard')) return;
    applyCommand(s, ctx, { t: 'place', b: 'brickyard', x: brickyardAt.x, y: brickyardAt.y });
  }

  function minding(): void {
    for (const [type, good, most] of KEEP_AT_MOST) {
      const b = s.buildings.find((x) => x.type === type && x.built >= 1);
      if (b && !b.paused && s.stock[good] > most)
        applyCommand(s, ctx, { t: 'pause', id: b.id, paused: true });
      if (b?.paused && s.stock[good] < most / 2)
        applyCommand(s, ctx, { t: 'pause', id: b.id, paused: false });
    }
    const second = s.buildings.filter((x) => x.type === 'fishery')[1];
    if (second && !second.paused && s.stock.fish > FISH_PLENTY)
      applyCommand(s, ctx, { t: 'pause', id: second.id, paused: true });
    if (second?.paused && s.stock.fish < FISH_PLENTY / 2)
      applyCommand(s, ctx, { t: 'pause', id: second.id, paused: false });
  }

  /** Reads the homes' cards every ten days and digs a well by the first home that asks for water. */
  function wellsWhereAsked(): void {
    if ((s.day - began) % 10 !== 0 || wells >= 4 || s.buildings.some((b) => b.type === 'well' && b.built < 1))
      return;
    for (const b of s.buildings) {
      if (b.type !== 'house' || buildingView(s, ctx, b.id)?.advice?.key !== 'line.adviceWater') continue;
      if (build('well', { x: b.x + 1, y: b.y + 1 }, 4)) wells += 1;
      return;
    }
  }

  return () => {
    const day = s.day - began;
    if (day === 0)
      applyCommand(s, ctx, { t: 'priority', order: ['food', 'building', 'services', 'crafts', 'works'] });
    for (const intent of intents) {
      if (intent.count > 0 && day >= intent.from && build(intent.type, centre, 12)) intent.count -= 1;
    }
    // The fields are marked out once the first buildings have taken their places on the bank.
    if (!fieldsPainted && intents[2].count === 0) {
      applyCommand(s, ctx, { t: 'paint', tool: 'grain', tiles: fieldsNearStores(l, 140) });
      fieldsPainted = true;
    }
    rebuildBrickyard();
    minding();
    wellsWhereAsked();
  };
}
