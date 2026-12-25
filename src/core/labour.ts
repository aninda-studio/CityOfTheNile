// SPDX-License-Identifier: GPL-3.0-or-later
//
// Labour (technical design 5.4): one pool of workers, shared out every day between five kinds of work
// in the order the player has set. Inside a kind of work everyone who asked gets the same share of
// what they asked for, so that a shortage thins every workplace instead of emptying the last ones.
// Services are the exception: they are staffed whole or not at all, and some of their people
// (priests, physicians, judges, teachers, scribes) are excused from being called up.
import { seasonOf } from './calendar';
import { K } from './constants';
import { earthCrew, needsRepair, REPAIR_CREW, siteCrew } from './construction';
import {
  cycleOutputs,
  hasWaterToLift,
  inputsInStore,
  isMadeFood,
  madeFoodRoom,
  madeFoodTotalRoom,
  STORE_CLASSES,
  storeRoom,
  underWater,
} from './economy';
import { fieldDemand } from './farming';
import { standsInFlood } from './map';
import { hasWorkToday, monumentOf, worksDemand } from './monuments';
import { workersAway } from './trade';
import {
  type Building,
  type BuildingDef,
  type GameState,
  type GoodId,
  LABOUR_CATEGORIES,
  type LabourCategory,
  type SimContext,
  type StoreClass,
} from './types';

type PerCategory = Record<LabourCategory, number>;

function noHands(): PerCategory {
  return { food: 0, services: 0, crafts: 0, building: 0, works: 0 };
}

// ---------------------------------------------------------------- who asks for what

/**
 * People fit and free to work today: about half of everyone in the town, less those away. People whose
 * home is gone count too, for as long as they wait for a new one: after a flood that took every home
 * there is nobody else to build, and a town whose people may not lift a brick for themselves is lost
 * whatever the player does.
 */
export function workersToday(s: GameState): number {
  return Math.max(0, Math.floor((s.people + s.homeless) * K.workerShare) - workersAway(s));
}

/**
 * Hands a finished workplace asks for: all its jobs, or none while it is switched off, in ruins, under
 * water (unless water does it no harm), has nothing in store to work with or no water to lift.
 */
export function workplaceDemand(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): number {
  if (def.jobs <= 0 || b.built < 1 || b.paused || b.hp <= 0) return 0;
  if (!standsInFlood(def) && underWater(s.map, b)) return 0;
  if (!inputsInStore(s, def.production?.inputs)) return 0;
  // A shaduf by a dry canal has nothing to lift: its hand goes to other work until the flood.
  if (!hasWaterToLift(s, ctx, b, def)) return 0;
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

// ---------------------------------------------------------------- room for what is made

/** Room left today for what the workplaces make, counted down as each one is given its hands. */
interface Room {
  byClass: Record<StoreClass, number>;
  byGood: Partial<Record<GoodId, number>>;
  /** Room for the made foods taken together (see `madeFoodTotalRoom`). */
  madeFood: number;
}

function roomToday(s: GameState, ctx: SimContext): Room {
  const byClass = {} as Record<StoreClass, number>;
  for (const cls of STORE_CLASSES) byClass[cls] = storeRoom(s, ctx, cls);
  return { byClass, byGood: {}, madeFood: madeFoodTotalRoom(s, ctx) };
}

/**
 * The share (0..1) of its full day's work that the stores can take from a workplace, taking that
 * much out of the room left for those that come after it. A wharf has no need of all its crew when
 * the stores hold all the fish they may: the hands it does not need are free for other work.
 */
function shareWanted(s: GameState, ctx: SimContext, b: Building, def: BuildingDef, room: Room): number {
  const prod = def.production;
  if (!prod) return 1;
  const made = cycleOutputs(s, b, prod);
  const season = seasonOf(s.day);
  const perDay = (prod.seasonal ? prod.seasonal[season === 3 ? 2 : season] : 1) / prod.days;
  let share = 1;
  for (const g in made) {
    const good = g as GoodId;
    const full = (made[good] ?? 0) * perDay;
    if (full <= 0) continue;
    const goodRoom = room.byGood[good] ?? madeFoodRoom(s, ctx, good);
    room.byGood[good] = goodRoom;
    share = Math.min(share, goodRoom / full, room.byClass[ctx.content.goods[good].store] / full);
    if (isMadeFood(ctx, good)) share = Math.min(share, room.madeFood / full);
  }
  share = Math.max(0, share);
  for (const g in made) {
    const good = g as GoodId;
    const taken = (made[good] ?? 0) * perDay * share;
    room.byGood[good] = (room.byGood[good] ?? 0) - taken;
    room.byClass[ctx.content.goods[good].store] -= taken;
    if (isMadeFood(ctx, good)) room.madeFood -= taken;
  }
  return share;
}

/** The kind of work a building draws its hands from today. */
function categoryOf(b: Building, def: BuildingDef): LabourCategory {
  if (def.monument) return 'works';
  return b.built < 1 ? 'building' : def.labour;
}

/** True for a finished service whose people are never called up. */
function isExcused(b: Building, def: BuildingDef): boolean {
  return def.excused === true && categoryOf(b, def) === 'services';
}

/** Hands a building asks of the pool today: a crew for a great work or a site, staff for a workplace. */
function handsAsked(s: GameState, ctx: SimContext, b: Building, def: BuildingDef, room: Room): number {
  if (def.monument) {
    // The same test as `worksWithWork`: under way, and with something to haul or to build today.
    return hasWorkToday(s, ctx, b) ? (monumentOf(ctx, b)?.maxWorkers ?? 0) : 0;
  }
  if (b.built < 1) return siteCrew(s, ctx, b);
  const jobs = workplaceDemand(s, ctx, b, def);
  // Whole hands only: a crew is sent even for a small day's work, and nobody for none.
  return jobs > 0 ? Math.max(0, Math.ceil(jobs * shareWanted(s, ctx, b, def, room) - 1e-9)) : 0;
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

/** The share of its staff a workplace needs to work at all; with less it stands idle. */
const WORKING_SHARE = 0.5;

/**
 * Shares the workers out in two rounds, each in the order of work. The first round gives every kind
 * of work up to half of what it asks for, which is just enough to keep its places working; the
 * second gives what is left until each has all it asked for. So a town short of hands runs on half
 * crews everywhere before the first kind of work takes them all: with markets staffed and wharves
 * empty, or wharves staffed and markets empty, the people starve either way.
 *
 * Two things are not halves. The `excused` part of what the services ask (their priests, physicians
 * and the like, who are never called up) is served whole in the services' first turn. And half the
 * crew of a great work can be more than the whole town has to give, so in the first round the works
 * come after every other kind, wherever the player ranks them; if they are not called up they wait
 * for the second round. In a stoppage only food is served.
 */
function shareOut(s: GameState, workers: number, demand: PerCategory, excused: number): PerCategory {
  const given = noHands();
  const strike = s.maat.strike > 0;
  let left = workers;
  const serve = (category: LabourCategory, part: number) => {
    if (strike && category !== 'food') return;
    const whole = category === 'services' ? excused : 0;
    const wanted = whole + (demand[category] - whole) * part;
    const more = Math.max(0, Math.min(wanted - given[category], left));
    given[category] += more;
    left -= more;
  };
  const order = servingOrder(s);
  for (const category of order) if (category !== 'works') serve(category, WORKING_SHARE);
  if (worksCalledUp(s)) serve('works', WORKING_SHARE);
  for (const category of order) serve(category, 1);
  return given;
}

/** Finished, switched on, standing, and with at least half its staff (or needing none). */
function isActive(b: Building, def: BuildingDef): boolean {
  if (b.built < 1 || b.paused || b.hp <= 0) return false;
  return def.jobs <= 0 || b.staff >= def.jobs * WORKING_SHARE;
}

/**
 * Counts the days running on which a finished workplace asked for hands, was given fewer than it
 * asked for, and so stood idle. A place that asked for nobody (switched off, under water, nothing to
 * work with, no room in store for what it makes) is not short of hands, whatever its staff.
 */
function countIdleDays(b: Building, def: BuildingDef, asked: number): void {
  const wentShort = b.built >= 1 && !def.monument && asked >= 1 && b.staff < asked - 1e-9 && !b.active;
  if (wentShort) b.idleDays = (b.idleDays ?? 0) + 1;
  else if (b.idleDays !== undefined) delete b.idleDays;
}

// ---------------------------------------------------------------- the daily step

export function updateLabour(s: GameState, ctx: SimContext): void {
  const lab = s.labour;
  const defs = ctx.content.buildings;
  const workers = workersToday(s);
  const fields = fieldHandsAsked(s, workers);
  const demand = noHands();
  let excused = 0;
  const room = roomToday(s, ctx);
  // First pass: `staff` holds what each building asks for; the second pass turns it into what it gets.
  for (const b of s.buildings) {
    const def = defs[b.type];
    b.staff = handsAsked(s, ctx, b, def, room);
    demand[categoryOf(b, def)] += b.staff;
    if (isExcused(b, def)) excused += b.staff;
  }
  demand.food += fields;
  demand.building += menderAndDiggerDemand(s, ctx);
  // The great works' own count is the one their crews are later shared out by.
  demand.works = worksDemand(s, ctx);

  const given = shareOut(s, workers, demand, excused);
  const share = noHands();
  for (const c of LABOUR_CATEGORIES) share[c] = demand[c] > 0 ? given[c] / demand[c] : 0;
  // A market or a granary with a third of its staff serves nobody, so when hands are short the
  // services are not thinned like the rest: the excused are staffed first, then the others, in each
  // case the oldest in full while the newest go without.
  let excusedLeft = Math.min(excused, given.services);
  let othersLeft = given.services - excusedLeft;
  for (const b of s.buildings) {
    const def = defs[b.type];
    const category = categoryOf(b, def);
    const asked = b.staff;
    if (isExcused(b, def)) {
      b.staff = Math.min(b.staff, excusedLeft);
      excusedLeft -= b.staff;
    } else if (category === 'services') {
      b.staff = Math.min(b.staff, othersLeft);
      othersLeft -= b.staff;
    } else b.staff *= share[category];
    b.active = isActive(b, def);
    countIdleDays(b, def, asked);
  }

  lab.workers = workers;
  lab.demand = demand;
  lab.assigned = given;
  lab.free = Math.max(0, workers - LABOUR_CATEGORIES.reduce((sum, c) => sum + given[c], 0));
  lab.farmHands = fields * share.food;
  lab.buildHands = given.building;
  lab.worksHands = given.works;
}
