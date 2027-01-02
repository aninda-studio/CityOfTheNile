// SPDX-License-Identifier: GPL-3.0-or-later
//
// Beasts at home: the goat in the yard of a house, the donkey that waits at a granary, an ox at its manger,
// two at the post by the storehouse, a few goats and sheep loose in a pen between the houses. Each has places of
// its own there, on open floor (beds.ts): one where its fodder lies, and others to rest. Most of the time they
// stand with the head low and one leg at rest, and do small things: a mouthful, a shake, a scratch, a look at
// whoever goes by. They lie down to chew. The donkeys of a granary sleep at the nearest house: a man brings them in
// the morning, sits by while they wait for a load, and walks home behind them before dark.
//
// What there is of each in which age, and what one sees of them: docs/research/life/animals-kept.md, parts 2
// to 5; the seconds, and how many yards have a beast, are guesses.
import { K } from '../../core/constants';
import { type Building, type BuildingId, Terrain } from '../../core/types';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { behindTheHead, gapBetween, type Lying } from '../crowd';
import type { Piece } from '../fabric';
import type { Floor, Point, Yard } from '../floors';
import { kindOf } from '../kinds';
import { acrossTheYard } from '../leeway';
import { Alarm } from '../needs';
import type { Door, Spot } from '../places';
import { scatter } from '../scatter';
import { follow, type GoWish, go, goInto, type Row, stay } from '../steps';
import { drivesWithStick, lowersStick } from '../sticks';
import { ageOfOne, counted, placeOf, temperOf } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { turnBetween } from '../walk';
import type { Why } from '../whys';
import { type Bed, bedsIn, bundleFor, INTO_IT, inBed, type Size } from './beds';
import { type Doing, oneOf } from './common';
import { flockOf, fromTemples, homes, isGreat, type KeptKind, leftBy, ofAFlock } from './keeps';
import { from, inSeason, type Season } from './presence';

/** A beast that a yard may have, and in how many of a hundred such yards it is there. */
type Want = readonly [who: string, share: number];

/** Who may stand where a goat, a donkey or an ox would. The kinds of the desert are kept for show. */
const MAY: Readonly<Record<string, readonly KeptKind[]>> = {
  goat: ['goat', 'sheep', 'gazelle', 'ibex'],
  sheep: ['sheep', 'goat'],
  pig: ['pig', 'goat', 'sheep'],
  donkey: ['donkey'],
  ox: ['ox', 'oryx'],
  cow: ['cow'],
  goose: ['goose', 'goat', 'sheep'],
};

/** The kinds as they stand in a yard: those of the desert are tied, and used to people (kinds/kept.ts). */
const AT_HOME: Readonly<Partial<Record<KeptKind, string>>> = {
  oryx: 'pen-oryx',
  ibex: 'pen-ibex',
  gazelle: 'pen-gazelle',
};
const KINDS: readonly KeptKind[] = [...new Set(Object.values(MAY).flat())];

/**
 * What the yard of a house may have beside its sheep and goats (`flockOf`), by the rank of its people: [guess]. Pigs
 * belong to the small yards, donkeys to whoever has something to carry, a cow for the milk to the great.
 */
const HOUSEHOLD: Readonly<Record<number, readonly Want[]>> = {
  1: [['pig', 0.1]],
  2: [['pig', 0.1]],
  3: [['donkey', 0.12]],
  4: [['donkey', 0.3]],
  5: [
    ['donkey', 0.45],
    ['cow', 0.3],
  ],
};

/** The other yards in which beasts stand. */
const AT_WORK: Readonly<Partial<Record<BuildingId, readonly Want[]>>> = {
  granary: [['donkey', 0.4]],
  expeditionOffice: [
    ['donkey', 0.8],
    ['donkey', 0.8],
    ['donkey', 0.5],
  ],
  sunTemple: [['ox', 0.6]],
};
/** Where donkeys wait by day until something is loaded; and the hours at which they are there. */
const BY_DAY: ReadonlySet<BuildingId> = new Set(['granary', 'expeditionOffice']);
const WORKS: readonly [from: number, to: number] = [6.5, 17];
/** From no farther than that does anybody bring his donkey every morning, in tiles. */
const FROM_AFAR = 34;
/** The room that somebody takes who squats. */
const SEAT: Size = { length: 0.15, breadth: 0.15, mouth: 0 };

const POSTS_FULL = 0.6;
const PENS_FULL = 0.95;
/** So far from a temple nobody keeps a pig, in tiles. */
const PIGS_FROM_TEMPLES = 8;
/** Beds that a beast has in its yard, beside the one where it feeds; and each of several in one yard. */
const TO_REST = { alone: 2, together: 1 } as const;

/** What each does while it stands about. */
const STANDING: Readonly<Record<string, readonly Doing[]>> = {
  donkey: [
    ['stand', 10, 7, 20],
    ['graze', 4, 5, 12],
    ['alert', 2, 2, 4],
    ['shake', 1, 1.4, 1.8],
    ['scratch', 1, 2, 3],
    ['call', 0.3, 3, 4],
    ['lie', 0.8, 12, 25],
  ],
  cattle: [
    ['chew', 7, 16, 40],
    ['graze', 5, 6, 14],
    ['stand', 4, 5, 14],
    ['alert', 1, 2, 4],
    ['shake', 1, 1.4, 1.8],
    ['call', 0.5, 2, 3],
  ],
  small: [
    ['chew', 5, 12, 28],
    ['graze', 5, 4, 9],
    ['stand', 4, 4, 10],
    ['alert', 2, 1.5, 4],
    ['call', 0.8, 1.2, 1.8],
    ['scratch', 0.8, 2, 3],
    ['shake', 0.5, 1.2, 1.6],
  ],
  pig: [
    ['lie', 6, 14, 30],
    ['sleep', 4, 14, 30],
    ['root', 5, 4, 10],
    ['stand', 1.5, 2, 5],
    ['shake', 0.5, 1.2, 1.6],
    ['call', 0.5, 1, 2],
  ],
  goose: [
    ['peck', 5, 3, 7],
    ['stand', 3, 3, 8],
    ['preen', 3, 4, 9],
    ['sleep', 3, 10, 24],
    ['alert', 1.5, 1.5, 3],
  ],
  desert: [
    ['stand', 5, 5, 14],
    ['graze', 5, 5, 11],
    ['chew', 4, 14, 30],
    ['alert', 3, 2, 5],
    ['scratch', 0.7, 2, 3],
    ['shake', 0.5, 1.2, 1.6],
  ],
};
/** Whoever has water before it drinks once or twice in a day of its life, whatever its kind. */
const AT_THE_WATER: Doing = ['drink', 4, 3, 7];
/** Alone it brays most. */
const ALONE: readonly Doing[] = [...STANDING.donkey.filter(([act]) => act !== 'call'), ['call', 1.4, 3, 4]];
const HABITS_OF: Readonly<Record<string, readonly Doing[]>> = {
  donkey: STANDING.donkey,
  ox: STANDING.cattle,
  cow: STANDING.cattle,
  pig: STANDING.pig,
  goose: STANDING.goose,
  'pen-oryx': STANDING.desert,
  'pen-ibex': STANDING.desert,
  'pen-gazelle': STANDING.desert,
};

/** Whether a kind eats what is put down for it. */
const grazes = (kind: string): boolean =>
  (HABITS_OF[kind] ?? STANDING.small).some(([act]) => act === 'graze');

/** The least clear space that beasts keep in a yard, in tiles: they stand close, and touch now and then. */
const CLEAR = -0.015;
/** Lying it does not turn round. */
const LIES: ReadonlySet<string> = new Set(['chew', 'lie', 'sleep']);
/** Those that go about their yard as they like; the others are tied. */
const LOOSE: ReadonlySet<string> = new Set(['goat', 'sheep', 'pig', 'goose']);
/** For how many of those who go by it lifts its head: the shy one for nearly all, the calm one for hardly any. */
const looksUp = (me: Being): number => 0.04 + 0.8 * (1 - me.temper.bold) ** 1.5;

/** One of the beasts of a yard: which kind, and its places there, that where it feeds first. */
interface Kept {
  readonly kind: string;
  readonly beds: readonly Bed[];
}

/** What the beasts of a house, of a post and of a pen have in common. */
export abstract class AtHome extends Company {
  /** Which beasts the yard may have, always in the same order. */
  protected abstract wants(): readonly Want[];
  /** Its floor. */
  protected abstract yard(): Yard | null;
  /** Where nobody should stand in the way: doors, and places where somebody works. */
  protected abstract busy(): readonly Point[];
  /** The open fires in it. */
  protected fires(): readonly Point[] {
    return [];
  }
  /** The building or piece that it stands in. */
  protected abstract way(): GoWish;
  /** The way in, which whoever stands inside is taken to have come by. */
  protected abstract gate(): Door | null;
  /** Whether a yard for show is meant, and whether pigs may be kept there. */
  protected great = false;
  protected pigs = true;
  /** Whose places these are, in the order of `wants`; and for which yard they were found. */
  protected filled: readonly Kept[] = [];
  private found: { floor: Floor | null; great: boolean; pigs: boolean; wants: number; year: number } | null =
    null;

  override muster(): void {
    // When the house has been rebuilt, they stand where its new yard has room for them.
    if (this.fill()) {
      this.filledAnew();
      for (const me of this.members) this.moved(me);
    }
    const left = this.great ? 1 : leftBy(this.town);
    const spared = this.filled.filter((_, k) => scatter(this.seed, 69, k) < left);
    for (const kept of KINDS) {
      const kind = AT_HOME[kept] ?? kept;
      this.keep(kind, kind, this.open ? spared.filter((f) => f.kind === kind).length : 0);
    }
  }

  /** Its place is another now. Before anybody's eyes it walks there; a new wall only pushes it aside. */
  private moved(me: Being): void {
    const [bed] = this.bedsOf(me);
    if (!bed || me.leaving || !this.isHere(me)) return;
    this.place(me, (me.seen && this.besideTheWall(me, bed)) || bed);
    this.town.thinkAgain(me);
  }

  /** The spot nearest to where it stands that has room for the whole of it, and a way to its place. */
  private besideTheWall(me: Being, bed: Spot): Spot | null {
    const yard = this.yard();
    if (!yard) return null;
    let asked = 0;
    for (let far = 0; far < 1.2; far += 0.06)
      for (let k = 0; k < (far > 0 ? 16 : 1); k++) {
        const at = (k / 8) * Math.PI;
        const [x, y] = [me.x + Math.cos(at) * far, me.y + Math.sin(at) * far];
        const turn = [0, 0.4, -0.4, 0.8, -0.8, 1.6, -1.6].find(
          (by) => this.onFloor(me, x, y, me.heading + by) && this.gap(me, x, y, me.heading + by) >= CLEAR,
        );
        if (turn === undefined) continue;
        const spot = { x, y, face: me.heading + turn };
        if (acrossTheYard(yard, me, spot, bed)) return spot;
        if (++asked === 4) return null;
      }
    return null;
  }

  /** Whether it stands in this very yard, and not in that of the house from which it came. */
  protected isHere(me: Being): boolean {
    const { into } = this.way();
    if (into) return me.door !== null && me.doorOf === into;
    const gate = this.gate();
    return !!me.door && !!gate && Math.hypot(me.door.x - gate.x, me.door.y - gate.y) < 0.1;
  }

  /** Whether they are there at this hour. */
  protected get open(): boolean {
    return true;
  }

  /** The beasts of this yard have their places; now whoever minds them can have one. */
  protected filledAnew(): void {}

  /** The beasts that are here, without whoever minds them. */
  protected get beasts(): number {
    return this.count(isBeast);
  }

  /**
   * Finds out once for each yard who is kept there, and where in it they have room: anew when it is another yard, and
   * once a year, while nobody looks, since no beast lies in the same corner for ever. True: they have other places now.
   */
  private fill(): boolean {
    const { great, pigs, found, town } = this;
    const yard = this.yard();
    const wants = this.wants();
    const floor = yard?.floor ?? null;
    const year = Math.floor(town.state.day / K.daysPerYear + scatter(this.seed, 65));
    if (
      found?.floor === floor &&
      found.great === great &&
      found.pigs === pigs &&
      found.wants === wants.length &&
      (found.year === year || this.members.some((m) => m.seen))
    )
      return false;
    this.found = { floor, great, pigs, wants: wants.length, year };
    this.filled = this.fillYard(yard, wants);
    this.laid.length = 0;
    for (const { kind, beds } of this.filled) {
      const bed = beds[0];
      if (bed?.food && !bed.trough) this.lay('fodder', bed.food.x, bed.food.y, bundleFor(kindOf(kind)));
    }
    return true;
  }

  private fillYard(yard: Yard | null, wants: readonly Want[]): readonly Kept[] {
    const filled: Kept[] = [];
    const others: Lying[] = [];
    wants.forEach(([who, share], k) => {
      const kept = this.kindFor(k, who, share);
      if (!kept) return;
      const kind = AT_HOME[kept] ?? kept;
      const size = kindOf(kind);
      const fed = filled.some((f) => f.beds[0]?.food);
      const beds = yard ? this.placesFor(yard, kind, k, others, fed) : this.drawn(who);
      if (beds.length === 0) return;
      filled.push({ kind, beds });
      for (const bed of beds) others.push(inBed(bed, size));
    });
    return filled;
  }

  /**
   * The places of the k-th beast, that where it feeds first; whoever is tied has only one. `others` have theirs
   * already, and `fed` says whether one of them has been given fodder.
   */
  protected placesFor(
    yard: Yard,
    kind: string,
    k: number,
    others: readonly Lying[],
    _fed: boolean,
  ): readonly Bed[] {
    const several = this.wants().filter(([who]) => LOOSE.has(who)).length > 1;
    return bedsIn(yard, kindOf(kind), this.seed + k + 10 * (this.found?.year ?? 0), {
      most: LOOSE.has(kind) ? 1 + (several ? TO_REST.together : TO_REST.alone) : 1,
      fed: grazes(kind),
      gate: this.gate(),
      comes: this.byDay,
      busy: this.busy(),
      fires: this.fires(),
      others,
    });
  }

  /** Whether they only work here by day, and sleep elsewhere. */
  protected get byDay(): boolean {
    return false;
  }

  /** Where the picture has such a beast: for great works, whose floor nobody has measured. */
  protected drawn(_who: string): readonly Bed[] {
    return [];
  }

  /** Which beast stands at the k-th place: always the same as long as the yard is there. */
  private kindFor(k: number, who: string, share: number): KeptKind | null {
    const { town, seed } = this;
    const may = (MAY[who] ?? []).map(
      (kind) => [kind, kind === 'pig' && !this.pigs ? 0 : ofAFlock(kind, town.age, this.great)] as const,
    );
    const sum = may.reduce((all, [, n]) => all + n, 0);
    if (scatter(seed, 60, k) >= Math.min(share, sum)) return null;
    // Goats and sheep share a pen; pigs and geese have theirs to themselves.
    let draw = scatter(seed, 61, who === 'pig' || who === 'goose' ? 0 : k) * sum;
    for (const [kind, n] of may) {
      draw -= n;
      if (draw < 0) return kind;
    }
    return null;
  }

  protected bedsOf(me: Being): readonly Bed[] {
    return this.filled.filter((f) => f.kind === me.role)[me.n]?.beds ?? [];
  }

  protected place(me: Being, at: Spot): void {
    const gate = this.gate();
    me.moved++;
    me.x = at.x;
    me.y = at.y;
    me.heading = at.face;
    me.door = gate;
    me.doorOf = this.way().into ?? null;
    me.hidden = false;
  }

  /** The house from which it comes when it is brought here, and to which it goes home. */
  protected abstract get stable(): Building | undefined;

  /** When the town is opened they are there; later they are brought from the house that keeps them. */
  override arrive(me: Being): void {
    const beds = this.bedsOf(me);
    const { stable } = this;
    if (me.skips === 0 && stable) this.town.putInside(me, stable);
    else if (beds.length > 0) this.place(me, me.dice.pick(beds));
    else super.arrive(me);
  }

  /** Home in the evening, or when the yard is no more. */
  override *depart(me: Being): Row {
    const { stable } = this;
    if (stable) yield goInto(stable, 'home');
    else yield* super.depart(me);
  }

  override *live(me: Being): Row {
    const beds = this.bedsOf(me);
    if (!beds[0]) {
      yield stay('stand', 5, 'stand');
      return;
    }
    if (!this.isHere(me)) yield go(beds[0], 'stall', this.way());
    yield* this.aboutTheYard(me, beds);
  }

  /** It feeds where its fodder lies and rests elsewhere, if it is not tied. */
  protected *aboutTheYard(me: Being, beds: readonly Bed[]): Row {
    const [act, seconds] = this.next(me);
    const feeds = beds.find((b) => b.food);
    const here = beds.find((b) => me.distanceTo(b.x, b.y) < 0.1);
    let bed = here;
    if (act === 'graze' && feeds) bed = feeds;
    else if (LIES.has(act) && !LIES.has(me.actName) && beds.length > 1) bed = me.dice.pick(beds.slice(1));
    bed ??= beds[0] as Bed;
    if (me.distanceTo(bed.x, bed.y) > 0.06) {
      // Another is in the way: it waits where it is.
      if (!this.canGo(me, bed)) {
        yield* this.atEase(
          me,
          'stand',
          me.dice.between(3, 8),
          here ?? { x: me.x, y: me.y, face: me.heading },
        );
        return;
      }
      yield go(bed, act === 'graze' ? 'feed' : 'stroll', { ...this.way(), pace: 0.6 });
    }
    yield* this.atEase(me, act, seconds, bed);
  }

  /** Those that cannot go about are tied where they stand. */
  protected ties(me: Being): boolean {
    return isBeast(me) && !LOOSE.has(me.role);
  }

  /** Does one of these things where it is. Without anything under its mouth it does not chew the air. */
  protected *atEase(me: Being, act: string, seconds: number, bed: Spot & Partial<Bed>): Row {
    if (this.ties(me)) me.tie();
    if (LIES.has(act))
      yield stay(act, seconds, act === 'chew' ? 'chew' : 'rest', { face: this.asItLies(me, bed) });
    else if (act === 'graze' && bed.food) yield stay('feed', seconds, 'eat', { face: bed.face });
    else if (act === 'drink') yield stay('drink', seconds, 'drink', { face: bed.face });
    else if (act === 'graze' || act === 'stand')
      yield stay('stand', seconds, 'doze', { face: this.turned(me, bed) });
    else yield stay(act, seconds, act as Why, { face: this.turned(me, bed) });
  }

  /** Whoever lies goes on lying so. Whoever comes to lie down turns into its bed, unless there is room as it stands. */
  private asItLies(me: Being, bed: Spot): number {
    return LIES.has(me.actName) || this.onFloor(me, me.x, me.y, me.heading) ? me.heading : bed.face;
  }

  /** A little otherwise than before, where there is room; whoever is tied keeps to its place, and to its peg. */
  protected turned(me: Being, bed: Spot): number {
    const to = me.tied ? bed.face + me.dice.between(-0.1, 0.1) : me.heading + me.dice.between(-0.3, 0.3);
    if (this.onFloor(me, me.x, me.y, to)) return to;
    return this.onFloor(me, me.x, me.y, me.heading) ? me.heading : bed.face;
  }

  /** Whether its whole body would be on open floor there. */
  protected onFloor({ length, breadth }: Size, x: number, y: number, heading: number): boolean {
    const yard = this.yard();
    return !yard || yard.floor.holds(x - yard.x, y - yard.y, heading, length, breadth);
  }

  /** The clear space that one would have, standing there with its head that way. */
  protected gap(me: Being, x: number, y: number, heading: number): number {
    const there = { x, y, heading, length: me.length, breadth: me.breadth };
    let least = 9;
    for (const m of this.members) if (m !== me && !m.gone) least = Math.min(least, gapBetween(there, m));
    return least;
  }

  /** Whether one can walk straight from one point to another without treading on anybody. */
  private free(me: Being, from: Point, to: Point): boolean {
    const way = Math.atan2(to.y - from.y, to.x - from.x);
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.05));
    for (let k = 0; k <= steps; k++) {
      const [x, y] = [from.x + ((to.x - from.x) * k) / steps, from.y + ((to.y - from.y) * k) / steps];
      if (this.gap(me, x, y, way) < CLEAR) return false;
    }
    return true;
  }

  /** Whether nobody else in this yard is under way, nobody stands or lies in its own way there, and it has one. */
  protected canGo(me: Being, to: Spot): boolean {
    if (this.members.some((m) => m !== me && m.step?.do === 'go' && this.isHere(m))) return false;
    const yard = this.yard();
    const stands = yard ? acrossTheYard(yard, me, { x: me.x, y: me.y, face: me.heading }, to) : [];
    if (!stands) return false;
    let from: Point = me;
    for (const next of [...stands, to]) {
      if (!this.free(me, from, next)) return false;
      from = next;
    }
    return true;
  }

  /** The next of the small things that a beast at home does, and for how long; at night, and in the heat of noon, it lies. */
  protected next(me: Being): readonly [act: string, seconds: number] {
    const { dice, clock } = me;
    const night = !clock.between(5, 20);
    const drowsy = night || (clock.between(11.5, 14.5) && dice.chance(0.5));
    if (drowsy && me.role !== 'donkey') {
      const chews = me.role !== 'pig' && me.role !== 'goose';
      const act = !chews || (night && dice.chance(0.6)) ? 'sleep' : 'chew';
      return [act, dice.between(16, 36)];
    }
    let habits = HABITS_OF[me.role] ?? STANDING.small;
    // A donkey by itself is unhappy, and says so.
    if (me.role === 'donkey' && this.beasts < 2) habits = ALONE;
    if (this.bedsOf(me)[0]?.trough === 'water') habits = [...habits, AT_THE_WATER];
    const [act, , least, most] = oneOf(dice, habits);
    return [act, dice.between(least, most)];
  }

  /** They know everybody who goes by, and lift their heads for some. */
  override startled(me: Being, by: Being, alarm: number): Row | 'calm' {
    if (alarm < Alarm.Look || LIES.has(me.actName) || !me.dice.chance(looksUp(me))) return 'calm';
    return this.lookAt(me, by);
  }

  /** It turns towards somebody a little way, as far as there is room; the rest is done by its head. */
  private *lookAt(me: Being, by: Being): Row {
    const off = turnBetween(me.heading, Math.atan2(by.y - me.y, by.x - me.x));
    const most = me.tied ? 0.1 : 0.35;
    const face = me.heading + Math.max(-most, Math.min(most, off));
    const room = this.onFloor(me, me.x, me.y, face);
    yield stay('alert', me.dice.between(1.4, 3), 'look', { face: room ? face : me.heading });
  }

  /** Whose they are. */
  protected abstract get owner(): Building | undefined;
  /** How they are kept there: `life.line.<kept>`. */
  protected abstract readonly kept: string;

  override card(me: Being): Partial<BeingCard> {
    const { owner } = this;
    const lines = owner ? [counted(this.kept, this.beasts, placeOf(owner))] : [];
    return {
      lines: [...lines, ...ageOfOne(me), ...temperOf(me, { bold: 'bold.home', shy: 'shy.home' })],
    };
  }
}

const isBeast = (me: Being): boolean => me.role !== 'driver';

// ---------------------------------------------------------------- in the yards of buildings

/** The yard of a building, where they live or where they wait by day. */
class Stall extends AtHome {
  protected override readonly kept = 'stall';
  /** The house where the beasts of a granary sleep, as the town was when it was last looked for. */
  private from: Building | null = null;
  private asOf: readonly Piece[] | null = null;
  /** Where whoever has brought them squats in the meantime. */
  private seat: Spot | null = null;

  protected override get owner(): Building | undefined {
    return this.building;
  }

  protected override get byDay(): boolean {
    return !!this.building && BY_DAY.has(this.building.type);
  }

  protected override get open(): boolean {
    return !this.byDay || this.clock.between(...WORKS);
  }

  override muster(): void {
    const b = this.building;
    if (!b || b.built < 1) return;
    this.great = isGreat(this.town, b);
    this.pigs = fromTemples(this.town, b) > PIGS_FROM_TEMPLES;
    if (this.asOf !== this.town.between) {
      this.asOf = this.town.between;
      this.from = this.byDay ? this.nearestStable(b) : null;
    }
    super.muster();
    const donkeys = this.filled.length > 0;
    this.keep('driver', 'driver', this.from && this.seat && donkeys && this.open ? 1 : 0);
  }

  /** When the work is over they are led home, one a little later than the other, and the man behind the last. */
  override think(): void {
    if (this.open) return;
    const late = this.clock.hour - WORKS[1];
    for (const m of this.members)
      if (isBeast(m) && !m.leaving && (late < 0 || late > scatter(m.seed, 21) * 0.5)) this.town.dismiss(m);
    const man = this.member('driver');
    if (man && this.beasts === 0) this.town.dismiss(man);
  }

  protected override filledAnew(): void {
    const yard = this.yard();
    const others = this.filled.flatMap(({ kind, beds }) => beds.map((bed) => inBed(bed, kindOf(kind))));
    const wants = { most: 1, fed: false, gate: this.gate(), busy: this.busy(), fires: this.fires(), others };
    this.seat = (yard && bedsIn(yard, SEAT, this.seed + 9, wants)[0]) ?? null;
  }

  protected override bedsOf(me: Being): readonly Bed[] {
    if (isBeast(me)) return super.bedsOf(me);
    return this.seat ? [{ ...this.seat, food: null }] : [];
  }

  override *live(me: Being): Row {
    if (isBeast(me)) {
      yield* super.live(me);
      return;
    }
    const last = this.hindmost((m) => !m.leaving && !this.isHere(m));
    if (last) {
      drivesWithStick(me);
      yield follow(last, 5, 'drive', { behind: BEHIND, until: () => this.isHere(last) });
      lowersStick(me);
      return;
    }
    const { seat } = this;
    if (seat && !(this.isHere(me) && me.distanceTo(seat.x, seat.y) < 0.1)) yield go(seat, 'wait', this.way());
    const until = (): boolean => !this.open;
    yield stay('squat', me.dice.between(20, 50), 'wait', { until });
    if (me.dice.chance(0.4)) yield stay('stand', me.dice.between(4, 10), 'wait', { until });
  }

  /** The last of those beasts, seen from where they are going. */
  private hindmost(which: (m: Being) => boolean): Being | undefined {
    const to = this.gate();
    let last: Being | undefined;
    for (const m of this.members) {
      if (!to || !isBeast(m) || m.gone || !which(m)) continue;
      if (!last || m.distanceTo(to.x, to.y) > last.distanceTo(to.x, to.y)) last = m;
    }
    return last;
  }

  /** Home behind the last of them. */
  override *depart(me: Being): Row {
    if (!isBeast(me)) {
      for (;;) {
        const whom = this.members.filter((m) => isBeast(m) && m.leaving && !m.gone && !m.hidden).pop();
        if (!whom) break;
        drivesWithStick(me);
        yield follow(whom, 5, 'drive', { behind: BEHIND, until: () => whom.gone || whom.hidden });
      }
      lowersStick(me);
    }
    yield* super.depart(me);
  }

  override card(me: Being): Partial<BeingCard> {
    return isBeast(me) ? super.card(me) : { lines: [counted('driver', this.beasts)] };
  }

  /** Where nobody lives near enough to bring one, no donkey waits. */
  protected override wants(): readonly Want[] {
    const b = this.building;
    return !b || (this.byDay && !this.from) ? [] : wantsOf(this.town, b);
  }

  protected override yard(): Yard | null {
    const b = this.building;
    return b ? this.town.places.yard(b) : null;
  }

  protected override busy(): readonly Point[] {
    const b = this.building;
    if (!b) return [];
    const { places } = this.town;
    return [...places.doors(b), ...places.works(b).filter((p) => !MAY[p.who])];
  }

  protected override fires(): readonly Point[] {
    return this.building ? this.town.places.fires(this.building) : [];
  }

  protected override way(): GoWish {
    return { into: this.building };
  }

  protected override gate(): Door | null {
    return this.building ? this.town.places.door(this.building) : null;
  }

  protected override drawn(who: string): readonly Bed[] {
    const b = this.building;
    const at = b && this.town.places.works(b).find((p) => p.who === who);
    return at ? [{ x: at.x, y: at.y, face: at.face, food: null }] : [];
  }

  protected override get stable(): Building | undefined {
    return this.byDay ? (this.from ?? undefined) : this.building;
  }

  /** The house where the donkeys that work here are kept: the nearest on this bank. Whose they are is another thing. */
  private nearestStable(b: Building): Building | null {
    const { places, ways } = this.town;
    const to = places.door(b);
    let least = FROM_AFAR;
    let nearest: Building | null = null;
    for (const home of homes(this.town)) {
      if (home.type !== 'house') continue;
      const far = Math.hypot(home.x - b.x, home.y - b.y);
      if (far >= least) continue;
      const { outX, outY } = places.door(home);
      if (!ways.joined('herd', outX, outY, to.outX, to.outY)) continue;
      if (this.riverBetween(outX, outY, to.outX, to.outY)) continue;
      least = far;
      nearest = home;
    }
    return nearest;
  }

  /** Whether the river's bed lies between two points: at low water one could wade it, and does so for no granary. */
  private riverBetween(x0: number, y0: number, x1: number, y1: number): boolean {
    const { map } = this.town.state;
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 1; k < steps; k++) {
      const [x, y] = [x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps];
      if (map.terrain[this.town.land.tile(x, y)] === Terrain.Water) return true;
    }
    return false;
  }
}

/** So far behind a donkey walks the man who drives it, in tiles. */
const BEHIND = 0.42;

/** Which beasts a yard may have. Its sheep and goats come last: the others are larger, and find less room. */
function wantsOf(town: Town, b: Building): readonly Want[] {
  if (b.type !== 'house') return AT_WORK[b.type] ?? [];
  const flock = Array.from({ length: flockOf(town, b) }, (): Want => ['goat', 1]);
  return [...(HOUSEHOLD[b.level ?? 1] ?? []), ...flock];
}

/** Buildings whose beasts are nobody else's: the herds have their pastures, and dogs have a life of their own. */
const YARDS: readonly BuildingId[] = ['house', ...(Object.keys(AT_WORK) as BuildingId[])];

const STALLS: CompanyKind = {
  name: 'stalls',
  ofBuildings: true,
  sites: (town) =>
    YARDS.flatMap((type) => town.buildings(type))
      .filter((b) => b.built >= 1 && wantsOf(town, b).length > 0)
      .map((b) => b.id),
  found: (town, site, sort) => new Stall(town, site, sort),
};

// ---------------------------------------------------------------- at a post, and in a pen

/** What stands there for the beasts, as in the models of the pictures: its middle and half its size, in tiles. */
export type Trough = readonly [x: number, y: number, rx: number, ry: number];

/** At each post there is something to stand round: a trough of water, a tray of straw bound of reeds, a manger of mud. */
const POSTS: readonly Trough[] = [
  [0.48, 0.24, 0.13, 0.06],
  [0.51, 0.26, 0.15, 0.06],
  [0.5, 0.19, 0.26, 0.03],
];

/** In a pen it is a trough, a bowl, or a hollow of mud for the geese, and always water. */
const PENS: Readonly<Record<string, readonly Trough[]>> = {
  'fab-pen': [
    [0.6, 0.28, 0.11, 0.05],
    [0.72, 0.24, 0.1, 0.05],
    [1.3, 0.34, 0.06, 0.06],
  ],
  'fab-penEarly': [
    [0.6, 0.32, 0.06, 0.06],
    [1.4, 0.32, 0.06, 0.06],
  ],
  'fab-penSmall': [
    [0.38, 0.27, 0.085, 0.045],
    [0.62, 0.42, 0.08, 0.08],
    [0.66, 0.36, 0.05, 0.05],
  ],
  'fab-penSmallEarly': [
    [0.36, 0.36, 0.05, 0.05],
    [0.36, 0.36, 0.05, 0.05],
  ],
};

/** What holds the water or the fodder in a piece of the town's fabric, seen from its corner. */
export const troughOf = ({ name, look }: Pick<Piece, 'name' | 'look'>): Trough | undefined =>
  (name === 'fab-post' ? POSTS : PENS[name])?.[look];

const YOUNG: Readonly<Record<string, string>> = { goat: 'kid', sheep: 'lamb' };
const SPRING: Season = from(1, 10, 5, 31);

/** The beasts of a piece of the town's fabric. */
abstract class Enclosed extends AtHome {
  private known: Piece | undefined;
  /** The house that it belongs to. */
  private home = 0;

  /** The piece itself; the fabric is grown anew whenever the town changes, and mostly it is the same again. */
  protected get piece(): Piece | undefined {
    const { town, site, known } = this;
    if (known && town.between.includes(known)) return known;
    this.known = town.between.find((p) => p.name.startsWith(this.name) && town.siteOf(p) === site);
    return this.known;
  }

  protected abstract readonly name: string;
  /** How many of the places of its picture are filled: [guess]. */
  protected abstract readonly full: number;

  protected override get owner(): Building | undefined {
    return this.town.building(this.home);
  }

  override muster(): void {
    const { piece, town } = this;
    if (!piece) return;
    this.home = piece.of;
    const owner = town.building(piece.of);
    this.great = isGreat(town, owner);
    this.pigs = !owner || fromTemples(town, owner) > PIGS_FROM_TEMPLES;
    super.muster();
  }

  /** As many as the picture has places for. */
  protected override wants(): readonly Want[] {
    const { piece, full } = this;
    if (!piece) return [];
    return this.town.places.inPiece(piece).flatMap(({ who }): Want[] => (MAY[who] ? [[who, full]] : []));
  }

  protected override yard(): Yard | null {
    const { piece } = this;
    return piece ? this.town.places.yardIn(piece) : null;
  }

  protected override busy(): readonly Point[] {
    const gate = this.gate();
    return gate ? [gate] : [];
  }

  protected override gate(): Door | null {
    const { piece } = this;
    if (!piece) return null;
    const { x: gx, y: gy } = this.town.places.gateOf(piece) ?? {
      x: piece.x + piece.w / 2,
      y: piece.y + piece.h - 0.05,
    };
    // Straight through the wall, which goes round in an oval.
    const face = Math.atan2(
      (piece.y + piece.h / 2 - gy) / piece.h ** 2,
      (piece.x + piece.w / 2 - gx) / piece.w ** 2,
    );
    // The first open ground before the gate.
    let out = 0.35;
    while (out < 1.2 && inside(piece, gx - Math.cos(face) * out, gy - Math.sin(face) * out)) out += 0.1;
    return {
      x: gx,
      y: gy,
      face,
      outX: gx - Math.cos(face) * out,
      outY: gy - Math.sin(face) * out,
      yard: this.yard(),
    };
  }

  protected override way(): GoWish {
    return { gate: this.gate() };
  }

  protected override get stable(): Building | undefined {
    return this.owner;
  }

  /** Whether it would lie clear of the others there, and with its whole length on open floor. */
  protected clear(me: Being, x: number, y: number, heading: number): boolean {
    return this.onFloor(me, x, y, heading) && this.gap(me, x, y, heading) >= CLEAR;
  }

  /** With its head over something that stands or lies there, on a side where there is room; `far` from it facing so. */
  protected before(me: Being, at: Point, far: (face: number) => number): Spot | null {
    const { dice, piece } = this;
    const floor = this.yard()?.floor;
    for (let k = 0; k < 12 && piece && floor; k++) {
      const face = dice.roll() * Math.PI * 2;
      const off = far(face);
      const to = { x: at.x - Math.cos(face) * off, y: at.y - Math.sin(face) * off, face };
      const stands = standsClear(floor, to.x - piece.x, to.y - piece.y, face, me);
      if (stands && this.gap(me, to.x, to.y, face) >= CLEAR && this.canGo(me, to)) return to;
    }
    return null;
  }
}

const inside = (p: Piece, x: number, y: number): boolean =>
  x > p.x - 0.05 && x < p.x + p.w + 0.05 && y > p.y - 0.05 && y < p.y + p.h + 0.05;

/** So far beyond the rim of a trough is the mouth of whoever eats or drinks from it. */
const OVER_THE_RIM = 0.03;

/** From the middle of a trough to that of a beast that stands before it and faces it so. */
const toTheTrough = ([, , rx, ry]: Trough, face: number, mouth: number): number =>
  1 / Math.hypot(Math.cos(face) / rx, Math.sin(face) / ry) - OVER_THE_RIM + mouth;

/** So many are tied at the trough; the others beside it, each before a bundle of its own: [guess]. */
const AT_THE_TROUGH = 0.25;

/** Those at a post are tied, each to a peg of its own. */
class AtPost extends Enclosed {
  protected override readonly name = 'fab-post';
  protected override readonly kept = 'post';
  protected override readonly full = POSTS_FULL;

  protected override placesFor(
    yard: Yard,
    kind: string,
    k: number,
    others: readonly Lying[],
  ): readonly Bed[] {
    const trough = this.piece && troughOf(this.piece);
    if (!trough) return [];
    const busy = [{ x: yard.x + trough[0], y: yard.y + trough[1] }];
    const wants = { most: 1, fed: grazes(kind), gate: null, busy, others };
    const beside = bedsIn(yard, kindOf(kind), this.seed + k, wants);
    // Only the first look has water.
    const holds = this.piece?.look === 0 ? 'water' : 'fodder';
    if (beside[0]?.food && scatter(this.seed + k, 64) >= AT_THE_TROUGH) return beside;
    const at = this.at(trough, holds, yard, kind, k, others);
    return at ? [at] : beside;
  }

  /** The mouth over the trough, which is no floor; the rest of it stands on clear ground. */
  private at(
    trough: Trough,
    holds: 'fodder' | 'water',
    { floor, x, y }: Yard,
    kind: string,
    k: number,
    others: readonly Lying[],
  ): Bed | null {
    const size = kindOf(kind);
    for (let n = 0; n < 36; n++) {
      // Not always at the middle of it.
      const middle = {
        x: x + trough[0] + (scatter(this.seed + k, 63, n) - 0.5) * 1.3 * trough[2],
        y: y + trough[1],
      };
      const face = -Math.PI / 2 + (scatter(this.seed + k, 62, n) - 0.5) * 2.4;
      const far = toTheTrough(trough, face, size.mouth);
      const bed = {
        x: middle.x - Math.cos(face) * far,
        y: middle.y - Math.sin(face) * far,
        face,
        food: holds === 'fodder' ? middle : null,
        trough: holds,
      };
      if (!standsClear(floor, bed.x - x, bed.y - y, face, size)) continue;
      if (others.every((o) => gapBetween(inBed(bed, size), o) > 0.01)) return bed;
    }
    return null;
  }
}

/** Those in a pen are shut in and not tied: they go to the fodder, to the water and to another corner. */
class Penned extends Enclosed {
  protected override readonly name = 'fab-pen';
  protected override readonly kept = 'pen';
  protected override readonly full = PENS_FULL;

  protected override ties(): boolean {
    return false;
  }

  override muster(): void {
    super.muster();
    // Kids and lambs from January to May, one or two in every other pen.
    const { town, seed } = this;
    const mothers = this.count((m) => YOUNG[m.role] !== undefined);
    const now = mothers > 0 && inSeason(town.day, [SPRING]) && scatter(seed, 66) < 0.55;
    const of = this.members.find((m) => YOUNG[m.role])?.role ?? '';
    for (const [role, young] of Object.entries(YOUNG)) this.keep(young, young, now && of === role ? 1 : 0);
  }

  /** One bundle for all of them, at the place of the first who eats of it. */
  protected override placesFor(
    yard: Yard,
    kind: string,
    k: number,
    others: readonly Lying[],
    fed: boolean,
  ): readonly Bed[] {
    return bedsIn(yard, kindOf(kind), this.seed + k, {
      most: 1,
      fed: grazes(kind) && !fed,
      gate: this.gate(),
      busy: this.busy(),
      others,
      within: this.within,
    });
  }

  /** Behind the wall and not before it: all pens are ovals with rounded corners. */
  private readonly within = (x: number, y: number): boolean => {
    const wide = (this.piece?.w ?? 1) > 1;
    const across = Math.abs(x - (wide ? 1 : 0.5)) / (wide ? 0.8 : 0.32);
    const down = Math.abs(y - 0.5) / 0.32;
    return across ** 2.6 + down ** 2.6 < 1;
  };

  /** The young one begins its days beside its mother, on whichever side there is room. */
  protected override bedsOf(me: Being): readonly Bed[] {
    if (!isYoung(me)) return super.bedsOf(me);
    const mother = this.members.find((m) => YOUNG[m.role] === me.role);
    if (!mother) return [];
    for (let k = 0; k < 24; k++) {
      const [way, face] = [scatter(me.seed, 67, k) * Math.PI * 2, scatter(me.seed, 68, k) * Math.PI * 2];
      const far = 0.1 + k * 0.006;
      const [x, y] = [mother.x + Math.cos(way) * far, mother.y + Math.sin(way) * far];
      if (this.clear(me, x, y, face)) return [{ x, y, face, food: null }];
    }
    return [{ x: mother.x, y: mother.y, face: mother.heading, food: null }];
  }

  /** The bundle, and from how far one of them has its mouth over it. */
  private get heap(): { at: Point; far: (me: Being) => number } | null {
    for (const { kind, beds } of this.filled) {
      const at = beds[0]?.food;
      if (at) return { at, far: (me) => me.mouth + INTO_IT * bundleFor(kindOf(kind)) };
    }
    return null;
  }

  protected override *aboutTheYard(me: Being): Row {
    const { dice } = me;
    const { heap, piece } = this;
    const young = isYoung(me);
    let [act, seconds] = this.next(me);
    // One at a time: there is no room in a pen for two that change places.
    const quiet = me.clock.between(5, 20) && !this.members.some((m) => m !== me && m.step?.do === 'go');
    const inside = { ...this.way(), near: 0.03, pace: 0.6 };
    if (act === 'graze' && heap) {
      const far = heap.far(me);
      const mouth = [me.x + Math.cos(me.heading) * far, me.y + Math.sin(me.heading) * far] as const;
      const over = Math.hypot(mouth[0] - heap.at.x, mouth[1] - heap.at.y) < 0.06;
      const here = { x: me.x, y: me.y, face: me.heading };
      const to = over ? here : quiet ? this.before(me, heap.at, () => far) : null;
      if (to) {
        if (!over) yield go(to, 'feed', inside);
        yield stay('feed', seconds, 'eat', { face: to.face });
        return;
      }
    }
    // Dry fodder makes them thirsty: after it they rather go to the water than to another corner.
    const thirsty = me.actName === 'feed';
    if (quiet && dice.chance(young || thirsty ? 0.6 : 0.25)) {
      const trough = piece && !young && dice.chance(thirsty ? 0.8 : 0.35) ? troughOf(piece) : undefined;
      const water = piece && trough && { x: piece.x + trough[0], y: piece.y + trough[1] };
      const to = water
        ? this.before(me, water, (face) => toTheTrough(trough, face, me.mouth))
        : this.corner(me);
      const skips = young && dice.chance(0.6);
      if (to) yield go(to, skips ? 'play' : 'stroll', skips ? { ...inside, pace: 2.4 } : inside);
      if (to && water) {
        yield stay('drink', dice.between(3, 6), 'drink', { face: to.face });
        return;
      }
    }
    // Nobody lies down with its head in the trough.
    if (LIES.has(act) && !LIES.has(me.actName) && !this.onFloor(me, me.x, me.y, me.heading)) {
      const to = this.corner(me);
      if (to) yield go(to, 'stroll', inside);
      else act = 'stand';
    }
    yield* this.atEase(me, act, seconds, { x: me.x, y: me.y, face: me.heading });
  }

  protected override turned(me: Being): number {
    const to = me.heading + me.dice.between(-0.8, 0.8);
    return this.clear(me, me.x, me.y, to) ? to : me.heading;
  }

  /** A free corner of the pen to which nobody is in the way. */
  private corner(me: Being): Spot | null {
    const { piece } = this;
    if (!piece) return null;
    for (let k = 0; k < 12; k++) {
      const [x, y] = [me.dice.roll() * piece.w, me.dice.roll() * piece.h];
      if (!this.within(x, y)) continue;
      const to = { x: piece.x + x, y: piece.y + y, face: Math.atan2(piece.y + y - me.y, piece.x + x - me.x) };
      if (me.distanceTo(to.x, to.y) < 0.12) continue;
      if (this.clear(me, to.x, to.y, to.face) && this.canGo(me, to)) return to;
    }
    return null;
  }
}

const isYoung = (me: Being): boolean => me.role === 'kid' || me.role === 'lamb';

/** Whether whoever has its head over a trough, which is no floor, stands clear with the rest of it. */
function standsClear(floor: Floor, x: number, y: number, face: number, { length, breadth }: Size): boolean {
  const trunk = behindTheHead({ x, y, heading: face, length, breadth });
  return floor.holds(trunk.x, trunk.y, face, trunk.length, trunk.breadth);
}

const pieces = (town: Town, name: string): readonly number[] =>
  town.between.filter((p) => p.name.startsWith(name)).map((p) => town.siteOf(p));

/** Pens and posts, houses and granaries. */
export const AT_HOME_SORTS: readonly CompanyKind[] = [
  STALLS,
  {
    name: 'posts',
    sites: (town) => pieces(town, 'fab-post'),
    found: (town, site, sort) => new AtPost(town, site, sort),
  },
  {
    name: 'pens',
    sites: (town) => pieces(town, 'fab-pen'),
    found: (town, site, sort) => new Penned(town, site, sort),
  },
];
