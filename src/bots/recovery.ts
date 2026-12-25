// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the steward does when a disaster has taken a good part of its people, as a flood over the bank
// does when it takes the homes: it closes the workplaces it can do without, so that the few hands
// left are free for the builders, and opens them again as people come. Without this a town of 330
// that a flood had cut to 35 never built another home: every hand was tied to 17 granaries and 10
// markets. A player has the same levers on the card of each workplace and in the labour panel.
import { type Building, type BuildingId, K } from '../core';
import type { Sight } from './sight';

/** The town is in ruins once it has lost this share of its homes, and until it has won back its people but for this share. */
const LOST_SHARE = 0.3;
/** Homes a town must once have had before the steward speaks of a loss at all. */
const WAS_A_TOWN = 8;
/** Homes that go unfed at which a short-handed town is taken to have stalled. */
const UNFED_HOMES = 3;
/** Days of food below which the hands belong in the fields and on the wharves, whatever lies in ruins. */
const FED_DAYS = 20;
/** The share of the workers whom the open workplaces may ask for, or more if some stand idle: the rest build and farm. */
const STAFFED_SHARE = 0.6;
/** Days between looks at which workplaces to keep open: a crew sent home every day does nothing. */
const LOOK_EVERY = 5;
/** Tiles from a workplace within which a home counts as one it is there for. */
const NEAR_HOME = 12;

/**
 * What a ruined town opens first, one of each kind in this order, then a second of each, and so on:
 * what hands food and reeds to homes, then what makes food and building materials, then what homes
 * ask for before they improve. A kind that is not named comes last. A closed granary keeps what it
 * holds, so all but the first can wait.
 */
const OPEN_FIRST: readonly BuildingId[] = [
  'market',
  'reedCutter',
  'granary',
  'fishery',
  'brickyard',
  'woodcutter',
  'potter',
  'shrine',
  'bakery',
  'garden',
  'weaver',
  'storehouse',
  'dock',
];

export class Recovery {
  /** Workplaces closed for want of hands. Nothing else opens them. */
  private readonly shut = new Set<number>();
  /** Closed markets that a home nevertheless could not do without: they stay open from then on. */
  private readonly missed = new Set<number>();
  private mostPeople = 0;
  private mostHomes = 0;
  private begun = false;
  private lookedOn = -LOOK_EVERY;

  /**
   * True from the day a good part of the town's homes is gone until its people are back or there are
   * hands for every workplace; and again if, with its people still gone, homes go unfed beside full
   * stores because too many workplaces share the hands (`unfed`: the homes whose cards say so). People
   * who leave for want of food do not count: their homes stand, and what that town needs is food.
   */
  underWay(see: Sight, unfed: number): boolean {
    this.mostPeople = Math.max(this.mostPeople, see.hud.people);
    const homes = see.done('house');
    this.mostHomes = Math.max(this.mostHomes, homes);
    const homesLost = this.mostHomes >= WAS_A_TOWN && homes <= this.mostHomes * (1 - LOST_SHARE);
    const back = see.hud.people > this.mostPeople * (1 - LOST_SHARE);
    // Those without a roof work while they wait, but they may be gone tomorrow: only settled people count.
    const settled = Math.floor(see.hud.people * K.workerShare);
    const overstretched = staffOf(see, workplaces(see)) > settled;
    const matched = !homesLost && this.shut.size === 0 && !overstretched;
    const stalled = !back && overstretched && unfed >= UNFED_HOMES && this.mostHomes >= WAS_A_TOWN;
    if (homesLost || stalled) this.begun = true;
    if (see.hud.foodDays < FED_DAYS || (see.s.homeless === 0 && (back || matched))) this.begun = false;
    // A town that stays smaller measures its next loss by what it is now.
    if (!this.begun && !homesLost) this.mostHomes = homes;
    return this.begun;
  }

  /** True for a workplace that stays closed until there are hands for it. */
  keepsShut(id: number): boolean {
    return this.shut.has(id);
  }

  /**
   * Closes what there are no hands for, or opens again what there are. `unfed` are the homes whose cards
   * say that nothing hands them food: a market that looked near enough on the map may be a long walk away.
   */
  minding(see: Sight, underWay: boolean, unfed: Building[]): void {
    if (!underWay) {
      for (const id of this.shut) if (this.stillShut(see, id)) see.send({ t: 'pause', id, paused: false });
      this.shut.clear();
      this.missed.clear();
      return;
    }
    if (see.day - this.lookedOn < LOOK_EVERY) return;
    this.lookedOn = see.day;
    this.missMarketOf(see, unfed);
    // A place that rests for another reason, as a potter does with a full store, asks for nobody.
    const places = workplaces(see).filter((b) => !b.paused || this.shut.has(b.id));
    const { freeWorkers } = see.hud;
    const withTheIdle = freeWorkers > 0 ? staffOf(see, places) + freeWorkers : 0;
    let hands = Math.max(1, Math.floor(see.hud.workers * STAFFED_SHARE), withTheIdle);
    for (const b of inOrderOfNeed(see, places, this.missed)) {
      const jobs = see.def(b.type).jobs;
      const open = jobs <= hands;
      if (open) hands -= jobs;
      if (open && this.shut.delete(b.id)) see.send({ t: 'pause', id: b.id, paused: false });
      else if (!open && !b.paused && see.send({ t: 'pause', id: b.id, paused: true })) this.shut.add(b.id);
    }
  }

  /** Of the closed markets, the one nearest to any home that goes unfed is opened first from now on. */
  private missMarketOf(see: Sight, unfed: Building[]): void {
    let best: Building | null = null;
    let nearest = Number.POSITIVE_INFINITY;
    for (const market of see.s.buildings) {
      if (!HANDS_OUT_FOOD.includes(market.type) || !this.shut.has(market.id)) continue;
      for (const home of unfed) {
        const steps = stepsBetween(home, market);
        if (steps < nearest) {
          best = market;
          nearest = steps;
        }
      }
    }
    if (best) this.missed.add(best.id);
  }

  private stillShut(see: Sight, id: number): boolean {
    return see.s.buildings.some((b) => b.id === id && b.paused);
  }
}

/** Finished workplaces of every kind but the great works. */
function workplaces(see: Sight): Building[] {
  return see.s.buildings.filter((b) => b.built >= 1 && see.def(b.type).jobs > 0 && !see.def(b.type).monument);
}

/** The staff that these workplaces ask for while they are open. */
function staffOf(see: Sight, places: Building[]): number {
  return places.reduce((sum, b) => sum + (b.paused ? 0 : see.def(b.type).jobs), 0);
}

/**
 * The workplaces of one kind, the most useful first: each time the one with most homes near it that
 * no earlier one serves. `serving` says how many of the list are needed so that every home that can
 * have one near it has one.
 */
function byHomesServed(see: Sight, places: Building[]): { sorted: Building[]; serving: number } {
  let unserved = see.all('house').filter((home) => home.built >= 1);
  const left = [...places];
  const sorted: Building[] = [];
  let serving = 0;
  while (left.length > 0) {
    let best = 0;
    let most = -1;
    left.forEach((b, i) => {
      const n = unserved.filter((home) => near(home, b)).length;
      if (n > most) {
        best = i;
        most = n;
      }
    });
    const [b] = left.splice(best, 1);
    if (most > 0) serving += 1;
    unserved = unserved.filter((home) => !near(home, b));
    sorted.push(b);
  }
  return { sorted, serving };
}

const stepsBetween = (a: Building, b: Building): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

const near = (home: Building, b: Building): boolean => stepsBetween(home, b) <= NEAR_HOME;

/** What hands food to homes: every home left must have one of these at work near it. */
const HANDS_OUT_FOOD: readonly BuildingId[] = ['market', 'granary'];

/** The first of each kind in order of need, then the second of each; but whatever feeds a home first of all. */
function inOrderOfNeed(see: Sight, places: Building[], missed: ReadonlySet<number>): Building[] {
  const byKind = new Map<BuildingId, Building[]>();
  for (const b of places) byKind.set(b.type, [...(byKind.get(b.type) ?? []), b]);
  const feeds = HANDS_OUT_FOOD.find((type) => byKind.has(type));
  const rank = (type: BuildingId): number => {
    const at = OPEN_FIRST.indexOf(type);
    return at < 0 ? OPEN_FIRST.length : at;
  };
  const placed: { b: Building; round: number; need: number }[] = [];
  for (const [type, all] of byKind) {
    const { sorted, serving } = byHomesServed(see, all);
    sorted.forEach((b, i) => {
      placed.push({
        b,
        round: missed.has(b.id) || (type === feeds && i < serving) ? 0 : i,
        need: rank(type),
      });
    });
  }
  return placed.sort((a, b) => a.round - b.round || a.need - b.need || a.b.id - b.b.id).map(({ b }) => b);
}
