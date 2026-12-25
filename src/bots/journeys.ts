// SPDX-License-Identifier: GPL-3.0-or-later
//
// The steward's journeys: which party the king's office sends, and when. The office takes only people
// who stand free or serve at a great work, fifty of them for the granite of Abu, and in a busy town
// that many may not stand free for a year. So for a cargo that work waits for, the steward does what a
// player can do on the workplaces' cards: it closes workshops and spare stores for a day, sends the
// party from the hands that this frees, and opens them again.
import {
  type Building,
  type BuildingId,
  type Command,
  type GoodId,
  K,
  type TradeView,
  tradeView,
} from '../core';
import type { Sight } from './sight';

type Journey = TradeView['expeditions'][number];

/** How much a journey's cargo is wanted: not at all, soon, or by work that waits for it today. */
export type Wanted = 0 | 1 | 2;

/** Days between looks at the journeys. */
const LOOK_EVERY = 5;
/** Days of food below which no crew is sent away with rations. */
const NO_JOURNEY_BELOW_DAYS = 60;
/**
 * The share of the workers that may be away at once. Every journey takes its people for months: with
 * four parties gone together a town had nobody left to bring the harvest in.
 */
const AWAY_SHARE_AT_MOST = 0.3;
/** Bread and beer that must be left in store when a party has taken its rations. */
const RATIONS_LEFT_AT_HOME = 30;
/** A workshop's raw material is fetched from afar when fewer than this many are in store. */
const FETCH_BELOW = 8;
/** Workplaces that homes or the harvest cannot miss for a day, or that the journey itself needs. */
const NEVER_CLOSED: readonly BuildingId[] = ['market', 'shrine', 'physician', 'expeditionOffice', 'dock'];

/** Commands that take goods from the stores as soon as they are given. */
const SPENDS: readonly Command['t'][] = ['card', 'request', 'festival'];

export class Journeys {
  /** Workplaces closed for a day so that a party finds its hands. */
  private readonly shut = new Set<number>();

  /** True for a workplace that is closed for a party's sake today. */
  keepsShut(id: number): boolean {
    return this.shut.has(id);
  }

  /**
   * Sends an expedition for what the town cannot make or buy: metal for a workshop that stands idle
   * for want of it, and whatever a great work or a goal lacks (`lacks` is the steward's reading of
   * them). While work waits for one cargo and its party still waits for hands or goods, no lesser
   * journey may take them: the granite of an obelisk came a year late, behind copper for a workshop.
   */
  minding(see: Sight, lacks: (good: GoodId) => Wanted): void {
    const gathered = this.shut.size > 0;
    if (see.ctx.mission.expeditions.length === 0 || !(gathered || see.day % LOOK_EVERY === 2)) return;
    // What a card, a request or a feast took this morning may be what the party was to carry.
    const spent = see.commands.some((c) => SPENDS.includes(c.t));
    if (see.hud.foodDays >= NO_JOURNEY_BELOW_DAYS && !spent) this.send(see, lacks, gathered);
    if (gathered) this.openAgain(see);
  }

  private send(see: Sight, lacks: (good: GoodId) => Wanted, gathered: boolean): void {
    const journeys = tradeView(see.s, see.ctx).expeditions;
    const away = journeys.reduce((sum, j) => sum + (j.daysLeft >= 0 ? j.workers : 0), 0);
    const mayBeAway = Math.floor(see.hud.people * K.workerShare * AWAY_SHARE_AT_MOST);
    // The crews at home are paid from the same bread: a journey must leave them some.
    const affordable = (j: Journey): boolean =>
      away + j.workers <= mayBeAway && see.stock.rations >= j.rations + RATIONS_LEFT_AT_HOME;
    const pressing = journeys.filter((j) => j.daysLeft < 0 && wanted(see, j, lacks) === 2);
    const going =
      pressing.find((j) => j.open && affordable(j)) ??
      (pressing.some((j) => j.why === 'busy' || j.why === 'noGoods')
        ? undefined
        : journeys.find((j) => j.open && affordable(j) && wanted(see, j, lacks) === 1));
    if (going) {
      if (see.send({ t: 'expedition', dest: going.id })) see.deeds.expeditions += 1;
      return;
    }
    const waiting = pressing.find((j) => j.why === 'busy' && affordable(j) && paidFor(see, j));
    if (waiting && !gathered) this.gather(see, waiting);
  }

  /** Closes workplaces so that `journey` finds its hands tomorrow, if that can free enough of them. */
  private gather(see: Sight, journey: Journey): void {
    const { demand, assigned, free, worksHands } = see.s.labour;
    // Whoever else is short of hands takes them first.
    const asked = demand.food - assigned.food + demand.services - assigned.services;
    let lacking = journey.workers - free - worksHands + asked + demand.building - assigned.building;
    const closing: Building[] = [];
    for (const b of canSpareADay(see)) {
      if (lacking <= 0) break;
      closing.push(b);
      lacking -= see.def(b.type).jobs;
    }
    if (lacking > 0) return;
    for (const b of closing) if (see.send({ t: 'pause', id: b.id, paused: true })) this.shut.add(b.id);
  }

  /** Opens what was closed: the party has set out, or could not. */
  private openAgain(see: Sight): void {
    for (const b of see.s.buildings)
      if (this.shut.has(b.id) && b.paused) see.send({ t: 'pause', id: b.id, paused: false });
    this.shut.clear();
  }
}

function wanted(see: Sight, journey: Journey, lacks: (good: GoodId) => Wanted): Wanted {
  let most: Wanted = 0;
  for (const { good } of journey.returns) {
    const forShops = workshopsUse(see, good) && see.stock[good] < FETCH_BELOW ? 1 : 0;
    most = Math.max(most, lacks(good), forShops) as Wanted;
  }
  return most;
}

/** True if a standing workshop is fed with the good, as the coppersmith is with copper. */
function workshopsUse(see: Sight, good: GoodId): boolean {
  return see.s.buildings.some((b) => b.built >= 1 && (see.def(b.type).production?.inputs?.[good] ?? 0) > 0);
}

const paidFor = (see: Sight, journey: Journey): boolean =>
  journey.cost.every(({ good, n }) => see.stock[good] >= n);

/** Staffed workplaces that a town can do without for a day: workshops first, then spare stores and the rest. */
function canSpareADay(see: Sight): Building[] {
  const rank = (b: Building): number => {
    const { labour } = see.def(b.type);
    if (labour === 'crafts') return 0;
    return labour === 'services' ? 1 : 2;
  };
  return see.s.buildings
    .filter((b) => b.active && !b.paused && see.def(b.type).jobs > 0 && !see.def(b.type).monument)
    .filter((b) => !NEVER_CLOSED.includes(b.type))
    .sort((a, b) => rank(a) - rank(b) || b.id - a.id);
}
