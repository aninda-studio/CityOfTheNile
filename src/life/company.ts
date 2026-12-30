// SPDX-License-Identifier: GPL-3.0-or-later
//
// A company: beings that belong together and to a place. The herd of a pasture, the people of a home, a
// flock of ibises, the dogs of a doorstep. It says who belongs to it now, and what each of them does next;
// the engine (town.ts) does the rest. How to write one: docs/design/notes/life-engine.md.
import type { Building, BuildingId } from '../core/types';
import { type Births, daysOld } from './beasts/presence';
import type { Being } from './being';
import { seedOfMember } from './being';
import { Clock, WALKING_PACE } from './clock';
import { kindOf } from './kinds';
import { type Laid, laidDown } from './laid';
import type { Spot, What, Wish } from './places';
import { Dice, scatter, seedOf, seedOfWord } from './scatter';
import { go, type Row } from './steps';
import type { Town } from './town';
import type { BeingCard } from './types';
import { usualWear, type Wear } from './wardrobe';

/** A sort of company: which of them there are now, and how one is founded. */
export interface CompanyKind {
  readonly name: string;
  /**
   * The sites that ought to have such a company in the present state: ids of buildings, tiles, or running
   * numbers; the same company must always have the same number. Asked again whenever the state has changed.
   */
  sites(town: Town): readonly number[];
  /** Its sites are ids of buildings, and each company belongs to the one of that number. */
  readonly ofBuildings?: boolean;
  found(town: Town, site: number, kind: CompanyKind): Company;
  /** Workplaces whose people this sort brings itself, so that errands.ts sends nobody there. */
  readonly staffs?: readonly BuildingId[];
}

/** Seconds from one time that a company thinks to the next; not all of them in the same moment. */
export const THINKS_EVERY = 0.5;

/** Seconds for which somebody is one too many before they really go: numbers in the state waver from day to day. */
const PATIENCE = 25;

export abstract class Company {
  readonly members: Being[] = [];
  readonly seed: number;
  /** The dice for what they all do together; each of them has its own besides. */
  protected readonly dice: Dice;
  /** The hour of its day. Members have the same clock unless `ownHours` gives them their own. */
  readonly clock: Clock;
  /** True: every member has its own hour and its own way through the day, as people of one home have. */
  protected readonly ownHours: boolean = false;
  /** It has lost its place: whoever is left goes away, and nobody new comes. */
  closing = false;
  /** How used they are to the people who go about here: 0 not at all, 1 quite. It grows as people pass and do nothing. */
  used = 0;
  /** What they have put down: it lies there until they take it up, or until the company is no more. */
  readonly laid: Laid[] = [];
  /** For the engine: up to which moment of the town's time its hours have gone on, and when it thought last. */
  lived: number;
  thought: number;
  private readonly spare = new Map<string, number>();
  private roleNumbers = new Map<string, number>();

  constructor(
    readonly town: Town,
    readonly site: number,
    readonly sort: CompanyKind,
  ) {
    this.seed = seedOf(seedOfWord(sort.name), site, town.seed);
    this.dice = new Dice(seedOf(this.seed, 99));
    this.lived = town.seconds;
    this.thought = town.seconds - scatter(this.seed, 97) * THINKS_EVERY;
    const { opensAt } = town;
    this.clock = opensAt === null ? Clock.of(this.seed, Math.floor(town.state.day)) : new Clock(opensAt);
  }

  // ---------------------------------------------------------------- what a company says

  /** Who belongs to it now: calls `keep` for each role. Asked whenever the state has changed. */
  abstract muster(): void;

  /** What somebody does next: a row of steps. Asked again when the row is done. */
  abstract live(me: Being): Row;

  /** What the whole company has in mind. Called about twice a second, before anybody lives on. */
  think(_seconds: number): void {}

  /**
   * How fast an hour of its day goes by, 1 as usual. Less for what fills the hours of a beast and would be over in
   * a moment: the ways between its grounds are as long as in life, so its grazing and its rest have to be longer too.
   */
  haste(_clock: Clock): number {
    return 1;
  }

  /**
   * How much of its pace the clock keeps while they walk. Hardly any where the way is only the way to something;
   * more for those that go about for its own sake, as a dog does on its round: else that would fill their day.
   */
  readonly goesOn: number = WALKING_PACE;

  /**
   * Somebody strange has come near (`Alarm.Look`, `Go`, `Flee`). A row given here is done at once, and
   * then whatever was interrupted goes on. `'again'`: it forgets what it was about, and `live` is asked anew.
   * `'calm'`: it does not mind. Null: the usual answer (it lifts its head, steps aside, runs a bit).
   */
  startled(_me: Being, _by: Being, _alarm: number): Row | 'again' | 'calm' | null {
    return null;
  }

  /** What somebody new has on. */
  outfit(me: Being): Wear {
    return usualWear(me.kind.name);
  }

  /** How somebody new comes: put them where they come from. The usual way is out of the door of the site. */
  arrive(me: Being): void {
    const home = this.building;
    if (home) this.town.putInside(me, home);
    else this.town.putAtEdge(me);
  }

  /** How somebody goes for good. When the row is done they are gone. */
  *depart(me: Being): Row {
    yield go(this.town.edgeNear(me), 'away', { near: 0.3 });
  }

  /** What the card says of them; the engine fills in the rest. */
  card(_me: Being): Partial<BeingCard> {
    return {};
  }

  // ---------------------------------------------------------------- what the engine gives

  /** The building of the site, when the site is a building that stands; those of the wild have only a number. */
  get building(): Building | undefined {
    return this.sort.ofBuildings ? this.town.building(this.site) : undefined;
  }

  /** Whether somebody of a role may join just now. If not, it is asked again later. */
  protected joins(_role: string): boolean {
    return true;
  }

  /** Whether somebody who is one too many may go just now. If not, it is asked again later. */
  protected parts(_me: Being): boolean {
    return true;
  }

  /**
   * So many of a role belong to the company, no more and no fewer. New ones arrive, spare ones depart in time.
   * Where each of them has a time of its own, `there` tells for its number whether it is among them now; and for
   * somebody who is, whether it still is the same one.
   */
  protected keep(
    role: string,
    kindName: string,
    count: number,
    there: (n: number, me?: Being) => boolean = () => true,
  ): void {
    const { town } = this;
    const kind = kindOf(kindName);
    const wanted = town.hasBody(kind) ? Math.max(0, Math.round(count)) : 0;
    let roleNo = this.roleNumbers.get(role);
    if (roleNo === undefined) {
      roleNo = this.roleNumbers.size;
      this.roleNumbers.set(role, roleNo);
    }
    for (let n = 0; n < wanted; n++) {
      if (this.member(role, n) || !there(n)) continue;
      if (!this.joins(role)) break;
      const me = town.newBeing(this, kind, seedOfMember(this.seed, roleNo, n), role, n);
      if (this.ownHours) me.clock = new Clock((this.clock.hour + (scatter(me.seed, 21) - 0.5) * 2 + 24) % 24);
      this.members.push(me);
      this.arrive(me);
    }
    const spare = this.members.filter(
      (m) => m.role === role && !m.leaving && (m.n >= wanted || !there(m.n, m)),
    );
    if (spare.length === 0) {
      this.spare.delete(role);
      return;
    }
    const since = this.spare.get(role) ?? town.seconds;
    this.spare.set(role, since);
    if (town.seconds - since < PATIENCE) return;
    for (const m of spare) if (this.parts(m)) town.dismiss(m);
  }

  /**
   * The young of the year, up to so many: each has a birthday of its own, comes when it is born, grows, and is no
   * longer counted among the young when its time is over.
   */
  protected keepYoung(
    role: string,
    kindName: string,
    most: number,
    births: Births,
    birthday: (n: number) => number,
  ): void {
    const days = (n: number): number => daysOld(this.town.day, births, birthday(n));
    // Whoever is older than the one that now has its number is of last year.
    this.keep(role, kindName, most, (n, me) => days(n) >= 0 && (!me || me.days <= days(n)));
    for (const m of this.members)
      if (m.role === role && !m.leaving) m.grows(days(m.n) < 0 ? births.stays : days(m.n), births.stays);
  }

  member(role: string, n = 0): Being | undefined {
    return this.members.find((m) => m.role === role && m.n === n && !m.leaving);
  }

  /** How many of the members (of a role) are so. */
  count(so: (m: Being) => boolean): number {
    let n = 0;
    for (const m of this.members) if (!m.leaving && so(m)) n++;
    return n;
  }

  /** Puts something down; `size` 1 is as large as it is made. */
  protected lay(thing: string, x: number, y: number, size = 1): void {
    const { town } = this;
    const seed = seedOf(this.seed, 98, Math.floor(town.seconds * 8) + this.laid.length);
    const laid = laidDown(town.ids, thing, town.age, x, y, seed, size);
    if (laid) this.laid.push(laid);
  }

  /** The nearest place of a sort to somebody, that they can walk to; null when there is none. */
  protected near(me: Being, what: What, reach: number, wish: Partial<Wish> = {}): Spot | null {
    return this.town.places.near(what, me.x, me.y, me.dice, {
      reach,
      by: me.kind.walker,
      room: me.room + 0.05,
      ...wish,
    });
  }
}
