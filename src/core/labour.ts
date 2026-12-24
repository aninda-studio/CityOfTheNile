// SPDX-License-Identifier: GPL-3.0-or-later
//
// Labour (technical design 5.4): one pool of workers, shared out every day between five kinds of work
// in the order the player has set. Inside a kind of work everyone who asked gets the same share of
// what they asked for, so that a shortage thins every workplace instead of emptying the last ones.
import { seasonOf } from './calendar';
import { K } from './constants';
import { earthCrew, needsRepair, REPAIR_CREW, siteCrew } from './construction';
import { inputsInStore, underWater } from './economy';
import { fieldDemand } from './farming';
import { monumentOf, worksDemand, worksUnderWay } from './monuments';
import { workersAway } from './trade';
import {
  type Building,
  type BuildingDef,
  type GameState,
  LABOUR_CATEGORIES,
  type LabourCategory,
  type SimContext,
} from './types';

type PerCategory = Record<LabourCategory, number>;

/** What one building asks of the pool today. */
interface Ask {
  b: Building;
  category: LabourCategory;
  hands: number;
}

function noHands(): PerCategory {
  return { food: 0, services: 0, crafts: 0, building: 0, works: 0 };
}

// ---------------------------------------------------------------- who asks for what

/** People fit and free to work today: about half of those living in homes, less those away. */
export function workersToday(s: GameState): number {
  return Math.max(0, Math.floor(s.people * K.workerShare) - workersAway(s));
}

/**
 * Hands a finished workplace asks for: all its jobs, or none while it is switched off, in ruins, under
 * water (unless water does it no harm) or has nothing in store to work with.
 */
export function workplaceDemand(s: GameState, b: Building, def: BuildingDef): number {
  if (def.jobs <= 0 || b.built < 1 || b.paused || b.hp <= 0) return 0;
  if (!def.floodProof && underWater(s.map, b)) return 0;
  if (!inputsInStore(s, def.production?.inputs)) return 0;
  return def.jobs;
}

/** One entry for every building, in building order. */
function buildingAsks(s: GameState, ctx: SimContext): Ask[] {
  const works = new Set(worksUnderWay(s, ctx));
  return s.buildings.map((b): Ask => {
    const def = ctx.content.buildings[b.type];
    if (def.monument) {
      const crew = works.has(b) ? (monumentOf(ctx, b)?.maxWorkers ?? 0) : 0;
      return { b, category: 'works', hands: crew };
    }
    if (b.built < 1) return { b, category: 'building', hands: siteCrew(s, ctx, b) };
    return { b, category: def.labour, hands: workplaceDemand(s, b, def) };
  });
}

/** Builders asked for beyond the crews of the sites: two for each damaged building, and the diggers. */
function menderAndDiggerDemand(s: GameState, ctx: SimContext): number {
  let hands = earthCrew(s.map);
  for (const b of s.buildings) if (needsRepair(s, ctx, b)) hands += REPAIR_CREW;
  return hands;
}

// ---------------------------------------------------------------- sharing out

/** True if great works are served at their own rank today, not from what everyone else leaves. */
export function worksCalledUp(s: GameState): boolean {
  const mode = s.labour.callUp;
  return mode === 'always' || (mode === 'akhet' && seasonOf(s.day) === 0);
}

/** The kinds of work in the order they are served today. */
export function servingOrder(s: GameState): LabourCategory[] {
  const rank = s.labour.priority;
  // The sort is stable, so equal ranks keep the usual order.
  const order = [...LABOUR_CATEGORIES].sort((a, b) => rank[a] - rank[b]);
  if (worksCalledUp(s)) return order;
  return [...order.filter((c) => c !== 'works'), 'works'];
}

/** Gives each kind of work what it asks for while the pool lasts. In a stoppage only food is served. */
function shareOut(s: GameState, workers: number, demand: PerCategory): PerCategory {
  const given = noHands();
  const strike = s.maat.strike > 0;
  let left = workers;
  for (const category of servingOrder(s)) {
    if (strike && category !== 'food') continue;
    given[category] = Math.min(demand[category], left);
    left -= given[category];
  }
  return given;
}

/** Finished, switched on, standing, and with at least half its staff (or needing none). */
function isActive(b: Building, def: BuildingDef): boolean {
  if (b.built < 1 || b.paused || b.hp <= 0) return false;
  return def.jobs <= 0 || b.staff >= def.jobs / 2;
}

// ---------------------------------------------------------------- the daily step

export function updateLabour(s: GameState, ctx: SimContext): void {
  const lab = s.labour;
  const asks = buildingAsks(s, ctx);
  const fields = fieldDemand(s);
  const demand = noHands();
  for (const ask of asks) demand[ask.category] += ask.hands;
  demand.food += fields;
  demand.building += menderAndDiggerDemand(s, ctx);
  // The great works' own count is the one their crews are later shared out by.
  demand.works = worksDemand(s, ctx);

  const workers = workersToday(s);
  const given = shareOut(s, workers, demand);
  const share = noHands();
  for (const c of LABOUR_CATEGORIES) share[c] = demand[c] > 0 ? given[c] / demand[c] : 0;
  for (const ask of asks) {
    ask.b.staff = ask.hands * share[ask.category];
    ask.b.active = isActive(ask.b, ctx.content.buildings[ask.b.type]);
  }

  lab.workers = workers;
  lab.demand = demand;
  lab.assigned = given;
  lab.free = Math.max(0, workers - LABOUR_CATEGORIES.reduce((sum, c) => sum + given[c], 0));
  lab.farmHands = fields * share.food;
  lab.buildHands = given.building;
  lab.worksHands = given.works;
}
