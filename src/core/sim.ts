// SPDX-License-Identifier: GPL-3.0-or-later
//
// Starting a game and stepping it a day at a time (technical design 4 and 5.16).
//
// `stepDay` is the whole simulation: the calendar moves on, then each system takes its turn in a fixed
// order. Given the same state and the same commands on the same days, the result is always the same.
import { dayOfYear, yearOf } from './calendar';
import { putBuilding } from './commands';
import { DIFF_INDEX, K, QC } from './constants';
import { updateConstruction } from './construction';
import { storeCapacity, updateProduction } from './economy';
import { updateEvents } from './events';
import { updateFarming } from './farming';
import { drawPeak, floodSills, newYearFlood, updateFlood } from './flood';
import { updateHousing } from './housing';
import { updateKnowledge } from './knowledge';
import { updateLabour } from './labour';
import { updateMaat } from './maat';
import { idx, inMap } from './map';
import { findStartSite, generateMap } from './mapgen';
import { updateMonuments } from './monuments';
import { updateObjectives } from './objectives';
import { ensureCache, inReach, reachOfBuilding } from './pathing';
import { emptyState, makeBuilding, makeContext } from './state';
import { newYearTrade, updateTrade } from './trade';
import {
  type Building,
  type Content,
  type Difficulty,
  Feature,
  type GameState,
  GOOD_IDS,
  type MapState,
  type SimContext,
  Terrain,
} from './types';

/** A game in play: the state that is saved, and the context that is rebuilt from the content tables. */
export interface Game {
  state: GameState;
  ctx: SimContext;
}

/** Day of the first year on which play begins unless the mission says otherwise: the flood is ebbing. */
const DEFAULT_START_DAY = 95;
/** How far from the town centre, in tiles, the first homes may stand. */
const FIRST_HOMES_WITHIN = 10;
/** The longest road, in tiles, laid to join one of the first homes to the others. */
const FIRST_ROAD_MAX = 14;
/** Length of the first street, in tiles, from the town centre's yard away from the river. */
const FIRST_STREET = 6;
/**
 * What a plot for a first home loses for the floods that reach it, on the scale of ten points for each
 * tile it lies from the town centre: ground flooded in about one year in six is the last resort, and
 * ground flooded in one year in forty is worth a walk of four tiles to avoid.
 */
const FLOODED_OFTEN = 1000;
const FLOODED_SELDOM = 40;
/**
 * What a plot loses for touching the river where the bank is wide enough to stand one tile back on
 * ground as dry: no dike can be laid on the river side of a home at the water's edge, so nothing can
 * save it from a high flood. More than the longest walk to the town centre is worth.
 */
const AT_WATERS_EDGE = 200;
/** The most effects kept from one day; the app clears the list after each step. */
const FX_MAX = 64;

// ---------------------------------------------------------------- the first settlement

/** Runs the first flood alone up to the day play begins, so that the land is wet and silted. */
function firstFlood(s: GameState, ctx: SimContext): void {
  const startDay = Math.max(0, Math.min(K.daysPerYear - 1, ctx.mission.start.startDay ?? DEFAULT_START_DAY));
  s.flood.peak = drawPeak(s, ctx, 1);
  for (let day = 0; day <= startDay; day++) {
    s.day = day;
    updateFlood(s, ctx);
  }
  // Nobody was there to hear the river rise.
  s.fx.length = 0;
}

function placeTownCentre(s: GameState, ctx: SimContext): Building {
  const site = findStartSite(s.map);
  if (site < 0) throw new Error(`Mission ${s.missionId}: the map has no dry ground for a town centre`);
  const centre = putBuilding(s, ctx, 'townCentre', site % s.map.w, Math.floor(site / s.map.w));
  centre.built = 1;
  centre.paid = true;
  centre.active = true;
  return centre;
}

/** True if a road can be laid on the tile: open land with nothing built or dug on it. */
function canTakeRoad(map: MapState, i: number): boolean {
  if (map.terrain[i] === Terrain.Water || map.bld[i] !== 0 || map.plan[i] !== Feature.None) return false;
  const feature = map.feature[i];
  return feature === Feature.None || feature === Feature.Trees || feature === Feature.Road;
}

/** Lays a road on every free tile that touches the building, corners included: its yard. */
function layYard(map: MapState, b: Building): void {
  for (let y = b.y - 1; y <= b.y + b.h; y++) {
    for (let x = b.x - 1; x <= b.x + b.w; x++) {
      if (inMap(map, x, y) && canTakeRoad(map, idx(map, x, y))) map.feature[idx(map, x, y)] = Feature.Road;
    }
  }
  map.rev += 1;
}

/** Steps along the row from (x, y) to the river in the direction `step`, or a large number if it is not there. */
function stepsToRiver(map: MapState, x: number, y: number, step: number): number {
  for (let tx = x, n = 0; inMap(map, tx, y); tx += step, n++) {
    if (map.terrain[idx(map, tx, y)] === Terrain.Water) return n;
  }
  return map.w * 2;
}

/** The step along a row (1 east, -1 west) that leads from the town centre away from the river. */
function inlandStep(map: MapState, centre: Building): number {
  const y = centre.y + (centre.h >> 1);
  const west = stepsToRiver(map, centre.x, y, -1);
  const east = stepsToRiver(map, centre.x + centre.w - 1, y, 1);
  return west > east ? -1 : 1;
}

/**
 * Lays the first street: from the middle of the town centre's yard straight away from the river. The
 * centre stands at the water's edge, on a mound hardly wider than itself and its first homes; without
 * a street kept open through them, the homes could wall the centre in against the water, and nothing
 * built later could be reached from it.
 */
function layFirstStreet(map: MapState, centre: Building): void {
  const y = centre.y + (centre.h >> 1);
  const step = inlandStep(map, centre);
  // The yard takes the first tile beyond the centre; the street starts after it.
  const from = step > 0 ? centre.x + centre.w + 1 : centre.x - 2;
  for (let n = 0; n < FIRST_STREET; n++) {
    const x = from + n * step;
    if (!inMap(map, x, y)) break;
    const i = idx(map, x, y);
    if (!canTakeRoad(map, i) || map.terrain[i] === Terrain.Marsh || map.water[i] === 1) break;
    map.feature[i] = Feature.Road;
  }
  map.rev += 1;
}

/** The tiles that share an edge with a footprint and lie on the map. */
function doorTiles(map: MapState, x: number, y: number, w: number, h: number): number[] {
  const tiles: number[] = [];
  for (let tx = x; tx < x + w; tx++) {
    if (inMap(map, tx, y - 1)) tiles.push(idx(map, tx, y - 1));
    if (inMap(map, tx, y + h)) tiles.push(idx(map, tx, y + h));
  }
  for (let ty = y; ty < y + h; ty++) {
    if (inMap(map, x - 1, ty)) tiles.push(idx(map, x - 1, ty));
    if (inMap(map, x + w, ty)) tiles.push(idx(map, x + w, ty));
  }
  return tiles;
}

/**
 * Finds the shortest way from a plot's doors to the nearest road, over open land and round the plot
 * itself. Returns the tiles to pave (none if a door is already on a road), or null if there is no way.
 */
function wayToRoad(map: MapState, x: number, y: number, size: number): number[] | null {
  const inPlot = (i: number) => {
    const tx = i % map.w;
    const ty = Math.floor(i / map.w);
    return tx >= x && tx < x + size && ty >= y && ty < y + size;
  };
  const from = new Map<number, number>();
  let frontier = doorTiles(map, x, y, size, size).filter((i) => canTakeRoad(map, i));
  for (const i of frontier) from.set(i, -1);
  for (let steps = 0; steps <= FIRST_ROAD_MAX && frontier.length > 0; steps++) {
    const next: number[] = [];
    for (const i of frontier) {
      if (map.feature[i] === Feature.Road)
        return pathBack(from, i).filter((t) => map.feature[t] !== Feature.Road);
      for (const j of doorTiles(map, i % map.w, Math.floor(i / map.w), 1, 1)) {
        if (from.has(j) || inPlot(j) || !canTakeRoad(map, j)) continue;
        from.set(j, i);
        next.push(j);
      }
    }
    frontier = next;
  }
  return null;
}

function pathBack(from: Map<number, number>, end: number): number[] {
  const path: number[] = [];
  for (let i = end; i >= 0; i = from.get(i) ?? -1) path.push(i);
  return path;
}

interface Plot {
  x: number;
  y: number;
  /** Lower is better: water within reach first, then out of the usual floods, then near the centre. */
  score: number;
}

/** True if a first home can stand here: dry soil or sand with nothing on it. */
function plotFree(map: MapState, x: number, y: number, size: number): boolean {
  for (let ty = y; ty < y + size; ty++) {
    for (let tx = x; tx < x + size; tx++) {
      if (!inMap(map, tx, ty)) return false;
      const i = idx(map, tx, ty);
      const ground = map.terrain[i] === Terrain.Soil || map.terrain[i] === Terrain.Sand;
      if (!ground || map.bld[i] !== 0 || map.water[i] === 1) return false;
      if (map.feature[i] !== Feature.None || map.plan[i] !== Feature.None) return false;
    }
  }
  return true;
}

/** True if ground of this kind touches the plot, corners included. */
function touches(map: MapState, x: number, y: number, size: number, terrain: number): boolean {
  for (let ty = y - 1; ty <= y + size; ty++) {
    for (let tx = x - 1; tx <= x + size; tx++) {
      if (inMap(map, tx, ty) && map.terrain[idx(map, tx, ty)] === terrain) return true;
    }
  }
  return false;
}

/** Every spot near the town centre where a first home could stand, best first. */
function homePlots(s: GameState, ctx: SimContext, centre: Building): Plot[] {
  const map = s.map;
  const size = ctx.content.buildings.house.w;
  const sills = floodSills(map);
  // Ground that a flood one spread above the usual would reach is no place for the first homes. Ground
  // that only a flood two spreads above it reaches (the crest of the river bank) is where villages
  // stood: it is taken after the mound, but before a place a long walk away across the fields.
  const { mean, spread } = ctx.mission.flood;
  const often = (mean + spread) * QC;
  const seldom = (mean + 2 * spread) * QC;
  /** What the floods cost a plot, or null if it is not wholly on the map. */
  const riskAt = (x: number, y: number): { lowest: number; risk: number } | null => {
    let lowest = 255;
    for (let ty = y; ty < y + size; ty++) {
      for (let tx = x; tx < x + size; tx++) {
        if (!inMap(map, tx, ty)) return null;
        lowest = Math.min(lowest, sills[idx(map, tx, ty)]);
      }
    }
    return { lowest, risk: lowest < often ? FLOODED_OFTEN : lowest < seldom ? FLOODED_SELDOM : 0 };
  };
  const inland = inlandStep(map, centre);
  const plots: Plot[] = [];
  const reach = FIRST_HOMES_WITHIN;
  for (let y = centre.y - reach - size; y <= centre.y + centre.h + reach; y++) {
    for (let x = centre.x - reach - size; x <= centre.x + centre.w + reach; x++) {
      // A gap of one tile is the centre's yard; homes start beyond it.
      const gapX = Math.max(centre.x - (x + size), x - (centre.x + centre.w), -1) + 1;
      const gapY = Math.max(centre.y - (y + size), y - (centre.y + centre.h), -1) + 1;
      const gap = Math.max(gapX, gapY);
      if (gap < 2 || !plotFree(map, x, y, size)) continue;
      const spot = makeBuilding(ctx.content, 0, 'house', x, y);
      const dry = inReach(ctx, 'water', reachOfBuilding(s, ctx, spot, 'water')) ? 0 : 1;
      const here = riskAt(x, y);
      if (!here) continue;
      // The mound stands above every flood, and a home at its edge needs no dike. On a crest two
      // tiles wide a home has nowhere else to stand: one tile back it would be down the slope.
      const back = riskAt(x + inland, y);
      // The crest swells by half a cubit along the river; the slope behind it is a cubit lower.
      const roomBehind = back !== null && here.lowest - back.lowest <= QC / 2;
      const canFlood = here.lowest < K.floodMax * QC;
      const atRiver = roomBehind && touches(map, x, y, size, Terrain.Water);
      // Beside the reeds of a flood channel a ring of dike would have to cross the channel and shut
      // the fields off from their water; there is always room a tile further along the bank.
      const atReeds = touches(map, x, y, size, Terrain.Marsh);
      const edge = canFlood && (atRiver || atReeds) ? AT_WATERS_EDGE : 0;
      plots.push({ x, y, score: dry * 10000 + here.risk + edge + gap * 10 + Math.min(9, gapX + gapY) });
    }
  }
  // The sort is stable, so equal plots keep their map order and the layout is the same every time.
  return plots.sort((a, b) => a.score - b.score);
}

/** Builds the first homes round the town centre, each joined to it by road, and moves the people in. */
function placeFirstHomes(s: GameState, ctx: SimContext, centre: Building): void {
  const map = s.map;
  const size = ctx.content.buildings.house.w;
  let waiting = Math.max(0, Math.floor(ctx.mission.start.people));
  // The first homes are full: each holds as many as a home of the first rank can.
  const household = ctx.content.houseLevels[0].capacity;
  layYard(map, centre);
  layFirstStreet(map, centre);
  ensureCache(s, ctx);
  for (const plot of homePlots(s, ctx, centre)) {
    if (waiting <= 0) break;
    // An earlier home or its road may have taken part of this plot since the list was made.
    if (!plotFree(map, plot.x, plot.y, size)) continue;
    const road = wayToRoad(map, plot.x, plot.y, size);
    if (!road) continue;
    for (const i of road) map.feature[i] = Feature.Road;
    const home = putBuilding(s, ctx, 'house', plot.x, plot.y);
    home.built = 1;
    home.paid = true;
    home.active = true;
    home.people = Math.min(household, waiting);
    waiting -= home.people;
    s.people += home.people;
  }
  // On a map with no room at all the rest wait without a roof, as newcomers would.
  s.homeless += waiting;
}

/**
 * Starts a mission: the valley is made, the first flood has come and is going, the town centre stands
 * on its rise with the first homes round it, and the mission's stores are in hand.
 */
export function newGame(content: Content, missionId: string, difficulty: Difficulty, seed?: number): Game {
  const mission = content.missions.find((m) => m.id === missionId);
  if (!mission) throw new Error(`Unknown mission: ${missionId}`);
  const gameSeed = (seed ?? mission.seed) >>> 0;
  const map = generateMap(mission.map, gameSeed);
  const s = emptyState(mission, map, difficulty, gameSeed);
  const ctx = makeContext(content, s);
  const share = K.diffStartStock[DIFF_INDEX[difficulty]];
  for (const g of GOOD_IDS) s.stock[g] *= share;
  // The flood runs over the empty valley first: nothing has been built yet for it to harm.
  firstFlood(s, ctx);
  const centre = placeTownCentre(s, ctx);
  placeFirstHomes(s, ctx, centre);
  s.capacity = storeCapacity(s, ctx);
  ensureCache(s, ctx);
  // So that the first screen shows who works where.
  updateLabour(s, ctx);
  return { state: s, ctx };
}

// ---------------------------------------------------------------- the day step

/**
 * New-year work: the year that ended goes into the record, and the yearly counts start again. The fields
 * know no new year: a late harvest goes on over it, and stubble lies until it is gone (farming.ts).
 */
function newYear(s: GameState, ctx: SimContext): void {
  const stats = s.stats;
  stats.years.push({
    year: yearOf(s.day) - 1,
    people: s.people,
    peak: s.flood.peak,
    harvest: stats.harvestThisYear,
    maat: Math.round(s.maat.value),
    hungerDays: stats.hungerDaysThisYear,
  });
  stats.yearsWithoutFamine = stats.hungerDaysThisYear === 0 ? stats.yearsWithoutFamine + 1 : 0;
  stats.harvestThisYear = 0;
  stats.hungerDaysThisYear = 0;
  newYearFlood(s, ctx);
  newYearTrade(s);
}

/**
 * Moves the game on by one day. It does not clear `s.fx`: the app does, once it has shown and played
 * the day's effects. The list is only kept from growing without end.
 */
export function stepDay(s: GameState, ctx: SimContext): void {
  s.day += 1;
  if (dayOfYear(s.day) === 0) newYear(s, ctx);
  updateFlood(s, ctx);
  ensureCache(s, ctx);
  updateLabour(s, ctx);
  updateFarming(s, ctx);
  updateProduction(s, ctx);
  updateConstruction(s, ctx);
  updateMonuments(s, ctx);
  updateHousing(s, ctx);
  updateMaat(s, ctx);
  updateKnowledge(s, ctx);
  updateTrade(s, ctx);
  updateEvents(s, ctx);
  updateObjectives(s, ctx);
  if (s.fx.length > FX_MAX) s.fx.splice(0, s.fx.length - FX_MAX);
}
