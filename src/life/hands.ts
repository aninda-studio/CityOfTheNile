// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who works where. The rules count hands by the head: so many in this bakery today, so many in the fields. Here
// each of these hands becomes somebody: as many people walk to a place as the rules put there, those who live
// nearest, and whoever has a place keeps it as long as there is work for them.
import type { Building, BuildingId } from '../core/types';
import type { Being } from './being';
import { fieldsOf } from './fieldwork';
import type { WorkPlace } from './places';
import { scatter } from './scatter';
import type { Town } from './town';

/** The number of the fields, which are no building. */
export const FIELDS = 0;

/**
 * So many of those who work there are women; everywhere else, on building sites and in the fields, it is men's work
 * (docs/research/life/ranks.md 5.2). From the eighth age on men wove too.
 */
const WOMEN_AT: Readonly<Partial<Record<BuildingId, number>>> = { bakery: 2, weaver: 4, market: 1 };
const MEN_WEAVE_FROM = 8;
/** "Men, or a man and a woman", and "a neighbour who serves by turns, man or woman". */
const EITHER: ReadonlySet<BuildingId> = new Set(['garden', 'dateGrove', 'shrine']);
/**
 * In the first two ages nobody knows how the work was shared: there it is as the pictures have it, and where men are
 * lacking women come. From the third on no picture shows them at men's work, and a place rather stays empty.
 */
const KNOWN_FROM = 3;
/** From this age on women glean behind the reapers, and later pull flax beside them: one in four of the hands. [guess] */
const GLEANERS = { from: 7, every: 4 };

/**
 * Of what rank those are who work there: who writes or heals does not live in a hut, and the master of a great house
 * does not carry stones (ranks.md 5.1 and 5.2). Everywhere else it is the work of the lower ranks.
 */
const RANK_OF: Readonly<Partial<Record<BuildingId, number>>> = {
  scribes: 4,
  court: 4,
  physician: 4,
  temple: 4,
  school: 4,
  expeditionOffice: 4,
  nilometer: 4,
  goldsmith: 3,
  coppersmith: 3,
  papyrusMaker: 3,
  potter: 3,
  weaver: 3,
  bakery: 2,
  market: 2,
  guardPost: 2,
};
const LOWEST = 1.5;
/** Tiles that somebody is taken to live farther off for each rank between them and the work. */
const A_RANK = 6;
/** Tiles by which a place that one cannot walk to seems farther. */
const OVER_THE_RIVER = 200;
/** Seconds between two rounds of giving out the work. */
const EVERY = 6;

/** Places in a picture that are for beasts, and those that are for women. */
const BEASTS: ReadonlySet<string> = new Set([
  'ox',
  'cow',
  'calf',
  'donkey',
  'goat',
  'sheep',
  'goose',
  'duck',
  'pig',
  'dog',
]);
const FOR_WOMEN: ReadonlySet<string> = new Set(['woman', 'early-woman', 'girl', 'crone', 'lady']);

/** Somebody's place at work: one of those in the picture; for whoever comes beyond them only the how-manieth he is of these. */
export interface Seat {
  readonly place: WorkPlace | null;
  readonly beyond: number;
}

const NONE: Seat = { place: null, beyond: 0 };

/** The places of a building as they are given out: the k-th of `folk` to the k-th of `seats`. */
interface Deal {
  readonly works: readonly WorkPlace[];
  readonly folk: readonly WorkPlace[];
  readonly seats: (Being | undefined)[];
}

/**
 * The rank of a grown person, 1 to 5. Master and mistress have that of their home; in a great house a brother keeps its
 * doors or its books, and the others are maids and menservants, who live like people of the second rank.
 */
export function rankOf(me: Being): number {
  const home = me.company.building?.level ?? 1;
  if (me.n === 0 || home < 3) return home;
  return home === 3 ? (me.n === 1 ? 3 : 2) : me.n === 1 ? home - 1 : 2;
}

export class Hands {
  private readonly jobs = new Map<number, number>();
  /** People who can work, by the number of their job. */
  private readonly crews = new Map<number, Being[]>();
  private readonly deals = new Map<number, Deal>();
  private given = Number.NEGATIVE_INFINITY;

  constructor(private readonly town: Town) {}

  /** Where somebody works: the id of a building, `FIELDS`, or undefined when there is no work for them. */
  jobOf(me: Being): number | undefined {
    this.giveOut();
    return this.jobs.get(me.who);
  }

  /** Which of the places at work is theirs. They keep it as long as the picture of the building stays the same. */
  seatOf(me: Being, b: Building): Seat {
    const works = this.town.places.works(b);
    let deal = this.deals.get(b.id);
    if (deal?.works !== works || !deal.seats.includes(me)) {
      const crew = this.crews.get(b.id);
      if (!crew?.includes(me)) return NONE;
      deal = dealt(works, crew, deal);
      this.deals.set(b.id, deal);
    }
    const at = deal.seats.indexOf(me);
    return { place: deal.folk[at] ?? null, beyond: Math.max(0, at - deal.folk.length) };
  }

  /** Gives out the work of the day, if that has not been done lately. */
  private giveOut(): void {
    const { town } = this;
    if (town.seconds - this.given < EVERY) return;
    this.given = town.seconds;
    // The fields go before everything else, and what only men did before the rest.
    const mens = new Map<number, number>();
    const others = new Map<number, number>();
    for (const b of town.buildings()) {
      if (b.type === 'house' || town.staffedBy(b.type)) continue;
      const n = Math.round(b.staff);
      if (n > 0) (this.womenAt(b) > 0 ? others : mens).set(b.id, n);
    }
    const fields = Math.round(town.state.labour.farmHands);
    const wanted = new Map([...(fields > 0 ? [[FIELDS, fields] as const] : []), ...mens, ...others]);
    this.keepCrews(wanted);
    this.fill(wanted);
  }

  /** How many women work in a building. */
  private womenAt(b: Building): number {
    const { age, places } = this.town;
    if (b.built < 1 || b.stage !== undefined) return 0;
    if (age < KNOWN_FROM) return places.works(b).filter((p) => FOR_WOMEN.has(p.who)).length;
    if (EITHER.has(b.type)) return scatter(b.id, 21) < 0.5 ? 1 : 0;
    const n = WOMEN_AT[b.type] ?? 0;
    return b.type === 'weaver' && age >= MEN_WEAVE_FROM ? n / 2 : n;
  }

  /** Whether the next one of a crew is to be a woman. */
  private wantsWoman(job: number, crew: readonly Being[]): boolean {
    const b = this.town.building(job);
    if (b) return womenIn(crew) < this.womenAt(b);
    const { age } = this.town;
    return (
      age >= GLEANERS.from &&
      crew.length % GLEANERS.every === GLEANERS.every - 1 &&
      fieldsOf(this.town).harvest
    );
  }

  /** Whoever has work keeps it; places that are no more, and those who have gone, are struck out. */
  private keepCrews(wanted: ReadonlyMap<number, number>): void {
    const { town } = this;
    const gleaned = town.age >= KNOWN_FROM && !fieldsOf(town).harvest;
    this.crews.clear();
    for (const [who, job] of this.jobs) {
      const me = town.being(who);
      const crew = this.crews.get(job) ?? [];
      const over = job === FIELDS && gleaned && me?.role === 'woman';
      if (!me || me.leaving || over || crew.length >= (wanted.get(job) ?? 0)) {
        this.jobs.delete(who);
        continue;
      }
      crew.push(me);
      this.crews.set(job, crew);
    }
    for (const id of this.deals.keys()) if (!wanted.has(id)) this.deals.delete(id);
  }

  /** Every place gets its first hand before one gets its second, so that none stands empty beside a full one. */
  private fill(wanted: ReadonlyMap<number, number>): void {
    const free = this.town.beings.filter((m) => canWork(m) && !this.jobs.has(m.who));
    const left = new Map(wanted);
    for (let round = 0; left.size > 0 && free.length > 0; round++) {
      for (const [job, n] of left) {
        const crew = this.crews.get(job) ?? [];
        this.crews.set(job, crew);
        while (crew.length < n && (crew.length <= round || job === FIELDS)) {
          const k = this.nextFor(job, crew, free);
          if (k < 0) break;
          const [me] = free.splice(k, 1);
          crew.push(me);
          this.jobs.set(me.who, job);
        }
        if (crew.length <= round || crew.length >= n) left.delete(job);
      }
    }
  }

  /** The place in the list of the free of whoever goes there next; -1 when nobody is left for it. */
  private nextFor(job: number, crew: readonly Being[], free: readonly Being[]): number {
    const role = this.wantsWoman(job, crew) ? 'woman' : 'man';
    const b = this.town.building(job);
    const k = b ? nearestOf(this.town, free, b, role) : lowestOf(free, role);
    if (k >= 0) return k;
    // A man may take a woman's place. The other way round only where nobody knows better.
    if (role === 'man' && this.town.age >= KNOWN_FROM) return -1;
    const other = role === 'man' ? 'woman' : 'man';
    return b ? nearestOf(this.town, free, b, other) : lowestOf(free, other);
  }
}

function canWork(me: Being): boolean {
  return !me.leaving && (me.role === 'man' || me.role === 'woman');
}

const womenIn = (crew: readonly Being[]): number => crew.filter((m) => m.role === 'woman').length;

/**
 * Deals out the places of a picture. Whoever has one keeps it; then those come for whom one is drawn, a woman at the
 * grinding stone and a man at the kiln, and then the others take what is left.
 */
function dealt(works: readonly WorkPlace[], crew: readonly Being[], before: Deal | undefined): Deal {
  const same = before?.works === works ? before : undefined;
  const folk = same?.folk ?? works.filter((p) => !BEASTS.has(p.who));
  const seats: (Being | undefined)[] = (same?.seats ?? []).map((m) =>
    m && crew.includes(m) ? m : undefined,
  );
  const fits = (me: Being, k: number): boolean => FOR_WOMEN.has(folk[k].who) === (me.role === 'woman');
  for (const strict of [true, false]) {
    for (const me of crew) {
      if (seats.includes(me)) continue;
      const k = folk.findIndex((_, at) => !seats[at] && (!strict || fits(me, at)));
      if (k >= 0) seats[k] = me;
    }
  }
  for (const me of crew) {
    if (seats.includes(me)) continue;
    let k = folk.length;
    while (seats[k]) k++;
    seats[k] = me;
  }
  return { works, folk, seats };
}

/** The place in the list of whoever of a role goes into the fields first: the lower somebody stands, the sooner. */
function lowestOf(free: readonly Being[], role: string): number {
  let best = -1;
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < free.length; k++) {
    const me = free[k];
    if (me.role !== role) continue;
    const rank = rankOf(me);
    if (rank >= least) continue;
    least = rank;
    best = k;
  }
  return best;
}

/** The place in the list of whoever of a role lives nearest to a job, and is of the rank for it. */
function nearestOf(town: Town, free: readonly Being[], b: Building, role: string): number {
  const there = town.places.door(b);
  const land = town.ways.near('person', there.outX, there.outY);
  const usual = b.built < 1 || b.stage !== undefined ? LOWEST : (RANK_OF[b.type] ?? LOWEST);
  let best = -1;
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < free.length; k++) {
    const me = free[k];
    const home = me.company.building;
    if (!home || me.role !== role) continue;
    let d = Math.abs(home.x - b.x) + Math.abs(home.y - b.y) + Math.abs(rankOf(me) - usual) * A_RANK;
    if (d >= least) continue;
    // Whoever lives on the other side of the river comes last.
    const { outX, outY } = town.places.door(home);
    if (!town.ways.sameLand(land, outX, outY)) d += OVER_THE_RIVER;
    if (d >= least) continue;
    least = d;
    best = k;
  }
  return best;
}

const HANDS = new WeakMap<Town, Hands>();

/** The hands of a town. */
export function handsOf(town: Town): Hands {
  let hands = HANDS.get(town);
  if (!hands) {
    hands = new Hands(town);
    HANDS.set(town, hands);
  }
  return hands;
}
