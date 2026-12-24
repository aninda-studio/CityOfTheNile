// SPDX-License-Identifier: GPL-3.0-or-later
//
// Helpers for the tests of ma'at, knowledge, goals and events: small hand-made settlements on an empty
// map, and a stand-in for the reach calculation so that each test says outright what is within reach.
//
// This file must not import (directly or through another module) src/core/pathing, because the tests
// load it from inside the factory that replaces that module.
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { createMap } from '../../../src/core/map';
import { emptyState, makeBuilding, makeContext } from '../../../src/core/state';
import type {
  Building,
  BuildingId,
  Content,
  Fx,
  GameState,
  MissionDef,
  ReachId,
  SimContext,
} from '../../../src/core/types';

export interface World {
  s: GameState;
  ctx: SimContext;
}

/** The distance value that means "no source can be reached". */
export const OUT = 65535;

// ---------------------------------------------------------------- reach stand-in

const reach = {
  /** Distance in half ground tiles, by building id and reach id. */
  dist: new Map<string, number>(),
  /** Distance for everything not listed. */
  rest: OUT,
};

/** Forgets every distance set so far. `rest` is the distance of everything not set afterwards. */
export function resetReach(rest = OUT): void {
  reach.dist.clear();
  reach.rest = rest;
}

/** Puts a source of `id` at this distance (in half ground tiles) from the building; next door by default. */
export function setReach(b: Building, id: ReachId, dist = 0): void {
  reach.dist.set(`${b.id}:${id}`, dist);
}

/**
 * The reach module with its queries answered from the table above. Use it in a test file as
 *   vi.mock('../../../src/core/pathing', async (real) => (await import('./helpers2')).fakePathing(await real()));
 * so that the test does not depend on the walking-distance code.
 */
export function fakePathing<T extends object>(real: T): T {
  return {
    ...real,
    ensureCache: () => {},
    reachOfBuilding: (_s: GameState, _ctx: SimContext, b: Building, id: ReachId) =>
      reach.dist.get(`${b.id}:${id}`) ?? reach.rest,
    reachOfTile: () => reach.rest,
    inReach: (_ctx: SimContext, _id: ReachId, value: number) => value < OUT,
  };
}

// ---------------------------------------------------------------- worlds

/** A mission with everything allowed and nothing scripted: no goals, requests, cards or starting stores. */
export function testMission(over: Partial<MissionDef> = {}): MissionDef {
  return {
    ...DEV_MISSION,
    id: 'test',
    start: { people: 0, stock: {}, known: [], deben: 0 },
    goals: [],
    mastery: [],
    requests: [],
    cards: [],
    ...over,
  };
}

/** An empty settlement on a square of dry sand. Nothing is within reach of anything until a test says so. */
export function world(over: Partial<MissionDef> = {}, size = 48, common: Content['cards'] = []): World {
  resetReach();
  const mission = testMission(over);
  const content: Content = { ...CONTENT, cards: common, missions: [mission] };
  const s = emptyState(mission, createMap(size, size), 'standard', 7);
  return { s, ctx: makeContext(content, s) };
}

/**
 * Adds a building on the map: finished, in full repair, fully staffed and supplied, and active.
 * `over` changes any of that.
 */
export function add(
  w: World,
  type: BuildingId,
  x: number,
  y: number,
  over: Partial<Building> = {},
): Building {
  const { s, ctx } = w;
  const b = makeBuilding(ctx.content, s.nextId, type, x, y);
  s.nextId += 1;
  if (x < 0 || y < 0 || x + b.w > s.map.w || y + b.h > s.map.h)
    throw new Error(`${type} is off the test map`);
  Object.assign(b, { built: 1, paid: true, staff: ctx.content.buildings[type].jobs, buf: 1, active: true });
  Object.assign(b, over);
  for (let ty = y; ty < y + b.h; ty++) {
    for (let tx = x; tx < x + b.w; tx++) s.map.bld[ty * s.map.w + tx] = b.id;
  }
  s.buildings.push(b);
  ctx.cache.byId.set(b.id, b);
  s.map.rev += 1;
  return b;
}

/** Adds a finished home with people living in it (as many as the test likes, whatever the rank holds). */
export function addHome(w: World, x: number, y: number, people: number, level = 1): Building {
  const b = add(w, 'house', x, y, { level, people });
  w.s.people += people;
  return b;
}

/** Marks tiles as fields of grain, starting at the top-left corner of the map. */
export function addFields(w: World, tiles: number): void {
  for (let i = 0; i < tiles; i++) w.s.map.crop[i] = 1;
}

/** How many effects of one kind are waiting in the state. */
export function fxCount(s: GameState, k: Fx['k']): number {
  return s.fx.filter((f) => f.k === k).length;
}

/** Runs a daily update a number of times, moving the day on before each run as the day step does. */
export function runDays(w: World, days: number, update: (s: GameState, ctx: SimContext) => void): void {
  for (let i = 0; i < days; i++) {
    w.s.day += 1;
    update(w.s, w.ctx);
  }
}
