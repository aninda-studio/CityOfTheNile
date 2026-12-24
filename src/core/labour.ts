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
import { standsInFlood } from './map';
import { monumentOf, worksDemand } from './monuments';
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
  if (!standsInFlood(def) && underWater(s.map, b)) return 0;
  if (!inputsInStore(s, def.production?.inputs)) return 0;
  return def.jobs;
}

/**
 * Hands the fields ask for today. However much land is under crops, the fields never call on more
 * than a set share of the workers: a harvest that emptied the granaries and markets of their staff
 * would leave the homes unable to draw the very food being brought in.
 */
export function fieldHandsAsked(s: GameState, workers: number): number {
  return Math.min(fieldDemand(s), Math.ceil(workers * K.fieldsShareMax));
}

/** The kind of work a building draws its hands from today. */
function categoryOf(b: Building, def: BuildingDef): LabourCategory {
  if (def.monument) return 'works';
  return b.built < 1 ? 'building' : def.labour;
}

/** Hands a building asks of the pool today: a crew for a great work or a site, staff for a workplace. */
function handsAsked(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): number {
  if (def.monument) {
    // The same test as `worksUnderWay`: placed, unfinished and switched on.
    return b.built < 1 && !b.paused ? (monumentOf(ctx, b)?.maxWorkers ?? 0) : 0;
  }
  return b.built < 1 ? siteCrew(s, ctx, b) : workplaceDemand(s, b, def);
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
  const defs = ctx.content.buildings;
  const workers = workersToday(s);
  const fields = fieldHandsAsked(s, workers);
  const demand = noHands();
  // First pass: `staff` holds what each building asks for; the second pass turns it into what it gets.
  for (const b of s.buildings) {
    const def = defs[b.type];
    b.staff = handsAsked(s, ctx, b, def);
    demand[categoryOf(b, def)] += b.staff;
  }
  demand.food += fields;
  demand.building += menderAndDiggerDemand(s, ctx);
  // The great works' own count is the one their crews are later shared out by.
  demand.works = worksDemand(s, ctx);

  const given = shareOut(s, workers, demand);
  const share = noHands();
  for (const c of LABOUR_CATEGORIES) share[c] = demand[c] > 0 ? given[c] / demand[c] : 0;
  for (const b of s.buildings) {
    const def = defs[b.type];
    b.staff *= share[categoryOf(b, def)];
    b.active = isActive(b, def);
  }

  lab.workers = workers;
  lab.demand = demand;
  lab.assigned = given;
  lab.free = Math.max(0, workers - LABOUR_CATEGORIES.reduce((sum, c) => sum + given[c], 0));
  lab.farmHands = fields * share.food;
  lab.buildHands = given.building;
  lab.worksHands = given.works;
}
