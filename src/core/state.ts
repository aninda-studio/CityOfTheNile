// SPDX-License-Identifier: GPL-3.0-or-later
//
// Building blocks for a fresh game state. `newGame` in sim.ts and the unit tests both start here, so the
// shape of every part of the state is fixed in one place.
import { K, SAVE_VERSION } from './constants';
import {
  type Building,
  type BuildingId,
  type Content,
  type Difficulty,
  type FloodReport,
  type GameState,
  GOOD_IDS,
  type GoodId,
  type MapState,
  type MissionDef,
  REACH_IDS,
  type ReachId,
  type SimCache,
  type SimContext,
} from './types';

export function emptyReport(year: number): FloodReport {
  return {
    year,
    peak: 0,
    fieldsWatered: 0,
    fieldsDry: 0,
    buildingsDamaged: 0,
    buildingsLost: 0,
    dikesBreached: 0,
    foodLost: 0,
  };
}

/** A state with the given map and nothing on it: no buildings, no people, the mission's starting stores. */
export function emptyState(
  mission: MissionDef,
  map: MapState,
  difficulty: Difficulty,
  seed: number,
): GameState {
  const stock = {} as Record<GoodId, number>;
  for (const g of GOOD_IDS) stock[g] = mission.start.stock[g] ?? 0;
  return {
    v: SAVE_VERSION,
    missionId: mission.id,
    difficulty,
    seed,
    rng: seed >>> 0,
    day: 0,
    map,
    flood: {
      peak: mission.flood.mean,
      nextPeak: 0,
      level: K.lowWater,
      forecast: null,
      history: [],
      tally: emptyReport(1),
      lastReport: null,
    },
    buildings: [],
    nextId: 1,
    stock,
    capacity: { food: 0, goods: 0, bulk: 0 },
    people: 0,
    homeless: 0,
    arrivals: 0,
    hunger: 0,
    labour: {
      // Stores and markets come first: they are few, and without them no home can draw the food that
      // is already in store, however many hands bring in more. Builders come before the crafts: a new
      // settlement that staffs a reed cutter and a brickyard must still be able to build.
      priority: { services: 1, food: 2, building: 3, crafts: 4, works: 5 },
      callUp: 'akhet',
      workers: 0,
      demand: { food: 0, services: 0, crafts: 0, building: 0, works: 0 },
      assigned: { food: 0, services: 0, crafts: 0, building: 0, works: 0 },
      free: 0,
      farmHands: 0,
      buildHands: 0,
      worksHands: 0,
    },
    maat: {
      value: K.maatStart,
      target: K.maatStart,
      parts: { food: 0, homes: 0, gods: 0, justice: 0, burial: 0, order: 0, works: 0, events: 0 },
      festival: 0,
      lasting: 0,
      strike: 0,
      mods: [],
    },
    knowledge: { points: 0, known: [...mission.start.known] },
    trade: { deben: mission.start.deben, orders: [], nextVisit: {}, expeditions: [], exported: 0 },
    events: { nextUid: 1, cards: [], requests: [], alerts: [], log: [], flags: {} },
    goals: mission.goals.map(() => ({ done: false, progress: 0, count: 0 })),
    mastery: mission.mastery.map(() => ({ done: false, progress: 0, count: 0 })),
    stats: {
      years: [],
      harvestThisYear: 0,
      fieldsHarvestedThisYear: 0,
      hungerDaysThisYear: 0,
      yearsWithoutFamine: 0,
    },
    acc: {},
    tutorial: mission.tutorial && mission.tutorial.length > 0 ? 0 : -1,
    outcome: 'playing',
    fx: [],
  };
}

/** Buildings are seen as neighbours up to this distance from middle to middle, in tiles. */
const NEARBY = 9;

/** How many looks a kind of building has, where they are not two. A test holds this against the photographs. */
const LOOKS: Partial<Record<BuildingId, number>> = { house: 4, well: 3 };

/**
 * The `variant` of a new building, chosen so that it does not look like its neighbours of the same kind, or like
 * the farthest of them if there are too many. What stands keeps its look when something is built beside it.
 */
export function lookApart(standing: readonly Building[], b: Building): number {
  const looks = LOOKS[b.type] ?? 2;
  const alike = new Array<number>(looks).fill(0);
  for (const other of standing) {
    if (other.type !== b.type || other.id === b.id) continue;
    // One twin next door is worse than several farther down the lane. Squares only: roots differ between machines.
    const apart = Math.max(1, (other.x - b.x) ** 2 + (other.y - b.y) ** 2);
    if (apart < NEARBY * NEARBY) (alike[other.variant % looks] as number) += 1 / (apart * apart);
  }
  let best = b.variant;
  for (let k = 1; k < looks; k++) {
    const other = (b.variant + k) % 16;
    if ((alike[other % looks] as number) < (alike[best % looks] as number)) best = other;
  }
  return best;
}

/** A building record with every common field set. It is not added to the state or the map. */
export function makeBuilding(content: Content, id: number, type: BuildingId, x: number, y: number): Building {
  const def = content.buildings[type];
  const b: Building = {
    id,
    type,
    x,
    y,
    w: def.w,
    h: def.h,
    built: def.buildWork === 0 && !def.monument ? 1 : 0,
    paid: def.buildWork === 0,
    hp: 100,
    staff: 0,
    eff: 0,
    buf: 0,
    paused: false,
    variant: (id * 7) % 16,
    active: false,
  };
  if (type === 'house') {
    b.level = 1;
    b.people = 0;
    b.needDays = 0;
    b.needsMet = 0;
  }
  if (def.monument) {
    b.stage = 0;
    b.stageWork = 0;
    b.delivered = {};
  }
  return b;
}

export function emptyCache(map: MapState): SimCache {
  const reach = {} as Record<ReachId, Uint16Array>;
  for (const id of REACH_IDS) reach[id] = new Uint16Array(map.w * map.h).fill(65535);
  return { rev: -1, waterRev: -1, day: -1, reach, byId: new Map() };
}

export function makeContext(content: Content, s: GameState): SimContext {
  const mission = content.missions.find((m) => m.id === s.missionId);
  if (!mission) throw new Error(`Unknown mission: ${s.missionId}`);
  const cache = emptyCache(s.map);
  for (const b of s.buildings) cache.byId.set(b.id, b);
  return { content, mission, cache };
}
