// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who works where. The rules count hands by the head: so many in this bakery today, so many in the fields. Here
// each of these hands becomes somebody: as many people walk to a place as the rules put there, those who live
// nearest, and whoever has a place keeps it as long as there is work for them.
import type { Building, BuildingId } from '../core/types';
import type { Being } from './being';
import type { Town } from './town';

/** The number of the fields, which are no building. */
export const FIELDS = 0;

/**
 * Whose work it was, where the research says (docs/research/egypt/06, docs/research/life/work-steps.md): women
 * baked, wove and ran the market; only men are shown fishing, herding, and at bricks and stone.
 */
const WOMENS_WORK: ReadonlySet<BuildingId> = new Set(['bakery', 'weaver', 'market']);
const MENS_WORK: ReadonlySet<BuildingId> = new Set([
  'quarry',
  'woodcutter',
  'huntersCamp',
  'coppersmith',
  'scribes',
  'temple',
  'fishery',
  'pasture',
  'brickyard',
  'dock',
]);
/**
 * Women in the fields: in the first two missions nobody knows how the work was shared, so they come when there
 * are too few men. From the third on no picture shows them there, but for winnowing. From the seventh on they
 * glean behind the reapers, and later pull flax beside them: one in four of the hands. [guess]
 */
const GLEANERS = { from: 7, every: 4 };
const NO_WOMEN_FROM = 3;
/** Tiles that somebody is taken to live farther off when the work is not usual for them. */
const UNUSUAL = 40;
/** Tiles by which a place that one cannot walk to seems farther. */
const OVER_THE_RIVER = 200;
/** Seconds between two rounds of giving out the work. */
const EVERY = 6;

export class Hands {
  private readonly jobs = new Map<number, number>();
  /** People who can work, by the number of their job. */
  private readonly crews = new Map<number, Being[]>();
  private given = Number.NEGATIVE_INFINITY;

  constructor(private readonly town: Town) {}

  /** Where somebody works: the id of a building, `FIELDS`, or undefined when there is no work for them. */
  jobOf(me: Being): number | undefined {
    this.giveOut();
    return this.jobs.get(me.who);
  }

  /** The how-manieth of its crew somebody is: which of the places at work is theirs. */
  placeOf(me: Being): number {
    const job = this.jobs.get(me.who);
    return job === undefined ? 0 : (this.crews.get(job)?.indexOf(me) ?? 0);
  }

  /** Gives out the work of the day, if that has not been done lately. */
  private giveOut(): void {
    const { town } = this;
    if (town.seconds - this.given < EVERY) return;
    this.given = town.seconds;
    // What only men did is given out first, then the fields, and the rest to whoever is left.
    const wanted = new Map<number, number>();
    const others = new Map<number, number>();
    for (const b of town.buildings()) {
      if (b.type === 'house' || town.staffedBy(b.type)) continue;
      const n = Math.round(b.staff);
      if (n > 0) (isMens(b) ? wanted : others).set(b.id, n);
    }
    const fields = Math.round(town.state.labour.farmHands);
    if (fields > 0) wanted.set(FIELDS, fields);
    for (const [job, n] of others) wanted.set(job, n);
    this.keepCrews(wanted);
    this.fill(wanted);
  }

  /** Whoever has work keeps it; places that are no more, and those who have gone, are struck out. */
  private keepCrews(wanted: Map<number, number>): void {
    this.crews.clear();
    for (const [who, job] of this.jobs) {
      const me = this.town.being(who);
      const crew = this.crews.get(job) ?? [];
      if (!me || me.leaving || crew.length >= (wanted.get(job) ?? 0)) {
        this.jobs.delete(who);
        continue;
      }
      crew.push(me);
      this.crews.set(job, crew);
    }
  }

  private fill(wanted: Map<number, number>): void {
    const free = this.town.beings.filter((m) => canWork(m) && !this.jobs.has(m.who));
    for (const [job, n] of wanted) {
      const crew = this.crews.get(job) ?? [];
      this.crews.set(job, crew);
      const b = this.town.building(job);
      while (crew.length < n && free.length > 0) {
        const k = b ? nearestOf(this.town, free, b) : fieldHand(this.town.age, free, crew.length);
        if (k < 0) break;
        const me = free.splice(k, 1)[0];
        crew.push(me);
        this.jobs.set(me.who, job);
      }
    }
  }
}

function canWork(me: Being): boolean {
  return !me.leaving && (me.role === 'man' || me.role === 'woman');
}

/** Building was men's work too, whatever it is that is built. */
const isMens = (b: Building): boolean => MENS_WORK.has(b.type) || b.built < 1 || b.stage !== undefined;

/** The place in the list of the next one for the fields, when so many go already; -1 when nobody is left for them. */
function fieldHand(age: number, free: readonly Being[], going: number): number {
  const gleans = age >= GLEANERS.from && going % GLEANERS.every === GLEANERS.every - 1;
  const first = free.findIndex((m) => m.role === (gleans ? 'woman' : 'man'));
  return first >= 0 || (age >= NO_WOMEN_FROM && !gleans) ? first : 0;
}

/** The place in the list of whoever lives nearest to a job. */
function nearestOf(town: Town, free: readonly Being[], b: Building): number {
  const there = town.places.door(b);
  const land = town.ways.near('person', there.outX, there.outY);
  let best = 0;
  let least = Number.POSITIVE_INFINITY;
  for (let k = 0; k < free.length; k++) {
    const me = free[k];
    const home = me.company.building;
    if (!home) continue;
    const unusual = me.role === 'man' ? WOMENS_WORK.has(b.type) : isMens(b);
    let d = Math.abs(home.x - b.x) + Math.abs(home.y - b.y) + (unusual ? UNUSUAL : 0);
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
