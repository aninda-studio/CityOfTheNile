// SPDX-License-Identifier: GPL-3.0-or-later
//
// The herd of a pasture: one of cattle, or one of sheep and goats. It leaves at first light and is home
// before sunset. Cattle walk two and two behind the boldest, each calf at its mother's flank; sheep go as one
// close lump without a leader; goats go as they like and stop to browse; the herdsman comes behind the last
// with his stick, for one man will do. They graze scattered and almost on the spot, only where something
// grows, go to the water before noon, lie and chew through the heat, and graze again. While the river is up they
// stand on high ground and are fed from bundles; and so they are where nothing is green within reach.
//
// Of the seven hours for which such a herd feeds it walks two (animals-kept.md, part 1). A shown day has only
// three minutes, but the ways are as long as in life: so its clock goes slowly where it grazes and rests.
//
// Kinds, numbers, hours, months, and who walks where: docs/research/life/animals-kept.md, parts 1, 3 and 4.
// How many of each a pasture has is a guess that keeps to the words of its part 2.
import { K } from '../../core/constants';
import type { Building } from '../../core/types';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import type { Lying } from '../crowd';
import { atTheTray, type Bed, bedIn, foldOf } from '../folds';
import { mps } from '../kinds/kind';
import { G, TRUNK } from '../land';
import { Alarm } from '../needs';
import { type Door, GATE, type Spot, sideIn, type What } from '../places';
import { Dice, scatter, seedOf } from '../scatter';
import { follow, go, goInto, type Row, stay, waitFor } from '../steps';
import { drivesWithStick, lowersStick, takesStick, watches } from '../sticks';
import { ageOfOne, counted, line, temperAmong } from '../telling';
import type { BeingCard, Words } from '../types';
import { Route } from '../ways';
import { INTO_IT, type Size } from './beds';
import {
  type Before,
  type Food,
  GREEN,
  hasABite,
  inFile,
  nextBite,
  SCRUB,
  setsOut,
  shareWith,
  shoved,
  towards,
} from './common';
import { type Births, from } from './presence';

type Grown = 'cow' | 'ox' | 'donkey' | 'sheep' | 'goat' | 'ram';
type Head = Readonly<Partial<Record<Grown, number>>>;

/** What a middling pasture of an age keeps; no two are alike (`headOf`). */
interface Stock {
  /** The share of them that keeps cattle; the others keep sheep and goats. */
  readonly cattle: number;
  readonly herd: Head;
  readonly flock: Head;
}

/** One for each of the eight ages. In the first villages sheep lead and there is hardly a goat; after them goats are the commoner. */
export const STOCK: readonly Stock[] = [
  { cattle: 0.35, herd: { cow: 4, ox: 1 }, flock: { sheep: 13, goat: 0.65 } },
  { cattle: 0.55, herd: { cow: 6, ox: 2 }, flock: { goat: 8, sheep: 4 } },
  { cattle: 0.5, herd: { cow: 6, ox: 2, donkey: 1 }, flock: { sheep: 8, goat: 6 } },
  { cattle: 0.5, herd: { cow: 6, ox: 3, donkey: 1 }, flock: { sheep: 8, goat: 6 } },
  { cattle: 0.5, herd: { cow: 6, ox: 3, donkey: 1 }, flock: { sheep: 8, goat: 6 } },
  { cattle: 0.35, herd: { cow: 4, ox: 1, donkey: 1 }, flock: { goat: 9, sheep: 4 } },
  { cattle: 0.5, herd: { cow: 6, ox: 2, donkey: 1 }, flock: { goat: 8, sheep: 5 } },
  { cattle: 0.5, herd: { cow: 6, ox: 2, donkey: 1 }, flock: { goat: 8, sheep: 5 } },
];
const GROWN: readonly Grown[] = ['cow', 'ox', 'donkey', 'sheep', 'goat', 'ram'];
/** The fewest that make a herd or a flock. */
const FEWEST: Head = { cow: 2, sheep: 2, goat: 2 };
/** Those that go as one lump. Among so many of them one is a ram, and among so many now and then two: [guess]. */
const SHEEP: ReadonlySet<string> = new Set(['sheep', 'ram']);
const A_RAM = 4;
const TWO_RAMS = 10;

/**
 * The young: whose they are, how many a year to one that is grown, when they are born, and for how many days they
 * count as young. So the calves are most in June and fewest in the autumn, and from November to January there is no lamb.
 */
interface Young {
  readonly kind: string;
  readonly of: Grown;
  readonly share: number;
  readonly births: Births;
}
const YOUNG: readonly Young[] = [
  { kind: 'calf', of: 'cow', share: 0.6, births: { born: from(11, 1, 5, 31), stays: 240 } },
  { kind: 'foal', of: 'donkey', share: 0.4, births: { born: from(3, 1, 9, 30), stays: 365 } },
  { kind: 'lamb', of: 'sheep', share: 0.65, births: { born: from(1, 20, 4, 20), stays: 180 } },
  { kind: 'kid', of: 'goat', share: 0.65, births: { born: from(1, 1, 3, 5), stays: 180 } },
];
const MOTHER: Readonly<Record<string, Grown>> = { calf: 'cow', foal: 'donkey', lamb: 'sheep', kid: 'goat' };

/** Those who mind them. */
const PEOPLE: ReadonlySet<string> = new Set(['herdsman', 'boy', 'dog']);

/** What the herd is about, the same for all of it. */
type Stage = 'pen' | 'graze' | 'water' | 'rest' | 'high';

/** Tiles from where it is in which it looks for grass, first near by; how far apart it grazes; and what is so near that no file is formed. */
const RANGE = [7, 12] as const;
const SCATTER = 2.6;
/** Whoever is so near to the middle of its ground has come to it; tiles. */
const THERE = SCATTER + 1;
const NEAR = 4;
/** Out of so many places it takes the one with most to eat, a way of so many tiles being worth as much as all of that. */
const DRAWS = 6;
const WORTH = 16;
/** The least share of a place that has to be green, so that a herd can live by it. */
const LEAST_GREEN = 0.3;
/** Where nothing in reach will do it looks again after so many seconds. */
const LATER = 12;
/**
 * So many days before the year turns they go up, for then the river begins to rise: [guess]. A herd that loses its
 * ground to the water in the weeks before that goes up at once, not for a few days to another ground.
 */
const UP_BEFORE = 12;
const UP_AT_ONCE = 25;
/** For less than so much of an hour it does not lie down, and after this hour it looks for no other ground, but goes home. */
const WORTH_WHILE = 0.5;
const LATE = 16.2;
/**
 * One heap of fodder for so many of them, and so far from the next, in tiles, cattle needing more room than sheep;
 * and nearer than that nobody lies down.
 */
const TO_A_HEAP = 3;
const HEAPS_APART = { cattle: 1.2, flock: 0.8 };
const OFF_THE_HEAPS = 0.55;
/** Places it looks at beside each heap, and in all; and whoever is hungry by less than this can wait and lies down to chew. */
const PLACES = 3;
const MOST_PLACES = 24;
const CAN_WAIT = 0.35;
/** Ground on which fodder is laid: not in the corn, not on a road, not in a ditch. */
const FOR_FODDER: Food = new Set([...SCRUB, G.Bare, G.Rock, G.Dike, G.Parched]);
/** The water's edge moves every day: only where it has come so deep over their place they look for another. */
const OVER_THE_EDGE = 0.05;
/** Tiles to the water; whoever has none so near drinks at home. */
const TO_WATER = 18;
/** So much quicker than usual he walks when he goes before them with the fodder. */
const AHEAD = 1.2;
/** One man five metres behind the last is enough; and he goes at 1.6 metres a second to keep up. */
const BEHIND = 1.1;
const BRISK = mps(1.6);
/**
 * Cattle and sheep feed almost on the spot: a step or two on from bite to bite, in tiles, and across to another
 * patch only now and then. Together that is the 0.1 metres a second of the sheet.
 */
const CREEP = { least: 0.06, most: 0.3, pace: 0.35, across: 0.025 };
/** At so many days one of the young eats as much as it ever will at its mother's side: [guess]. */
const HALF_GROWN = 150;
/** Now and then one lifts its head between two mouthfuls and calls: [guess]. */
const CALLS = 0.02;
/** Herdsmen with a dog: [guess]. */
const WITH_A_DOG = 0.55;
/** What a beast goes on with while it makes up its mind to follow. */
const CALM: ReadonlySet<string> = new Set(['chew', 'lie', 'graze', 'browse', 'feed']);
const calm = (me: Being): string => (CALM.has(me.actName) ? me.actName : 'stand');
/**
 * What one does at rest. Cattle, sheep and goats lie and chew; a donkey dozes on its feet, its head low, and lies
 * down only now and then; the very young do not chew yet.
 */
const DOZES: ReadonlySet<string> = new Set(['donkey', 'foal']);
function resting(me: Being, lies: number): 'chew' | 'lie' | 'stand' {
  const dozes = DOZES.has(me.role);
  if (!me.dice.chance(dozes ? lies * 0.12 : lies)) return 'stand';
  return dozes || MOTHER[me.role] ? 'lie' : 'chew';
}
/**
 * From the middle of one to the middle of the next in the gateway, in tiles. It is a metre and a half wide
 * between its two wings of reed: cattle go through one by one, sheep and goats two and two, each on its side.
 */
const fileOf = (a: Being, b: Being): number =>
  ((a.length + b.length) / 2 + 0.05) * (sideIn(GATE, a) * sideIn(GATE, b) < 0 ? 0.5 : 1);
/** It closes up to the one before it by this share of the room between them a second, and stands so many at most. */
const CLOSES_UP = 0.9;
const QUEUES = 8;
/** So many are on their feet and wait for their turn; the others still lie. */
const UP_IN_TIME = 3;
/** So many seconds it takes until one that stood is at its pace. */
const STARTS = 1.1;
/** So many seconds the others wait for one whose turn it is and that does not set out. */
const LAGS = 9;
/** In a large herd the last waits long for its turn; seconds. */
const AS_LONG_AS_IT_TAKES = 600;
/** And so many seconds one whose time is over still lies in the pen when somebody looks at it. */
const STAYS_BEHIND = 60;
/** Whoever is within so many tiles of the gate is asked for when another wants to go through. */
const BY_THE_GATE = 1.6;
/** So far from the pen is the middle of the ground they choose, for they stand all round it; tiles. */
const CLEAR_OF_THE_GATE = 3.2;
/** So far from the gate the last ones wait until all are out, and so much is between the rows of those who wait; tiles. */
const GATHERS = 1.5;
const BETWEEN_ROWS = 0.17;
/** Of two that go side by side one is so much farther on, so that both have room to turn; tiles. */
const STAGGERED = 0.3;
/** So far from the middle of its mother one of the young waits for her when it has come out first. */
const BESIDE_HER = 0.25;

export class Herd extends Company {
  stage: Stage = 'pen';
  /** Rises with every change of mind, so that everybody sees that something new is on. */
  turn = 0;
  /** The middle of the place where it is or is going. */
  place: Spot | null = null;
  /** Nothing grows where it is, or it stands on high ground: it is fed from bundles. */
  private fed = false;
  /** Where the heaps are to lie from which it is fed, and how many of them the herdsman has laid. */
  private heaps: Spot[] = [];
  private strewn = 0;
  /** Until when it does not look for another place, for there is none. */
  private later = 0;
  /** The river stands in the pen, and there is no dry ground to which they could go. */
  private lost = false;
  /** Where each of them lies this night. */
  private readonly beds = new Map<Being, Bed>();
  /** The herdsman has opened the gate and stands beside it. */
  private open = false;
  /** Who leaves the pen after whom, in which turn that was settled, and when one of them last had its turn. */
  private readonly leavers: { turn: number; list: Being[]; since: number } = { turn: -1, list: [], since: 0 };
  /**
   * The way to that place, from the gate or from the last of them. All take the same, also where another round
   * the village is as short; and who is before whom is told by it, for the grass may lie right behind the pen.
   */
  private readonly way = new Route();

  /** Whether this pasture keeps cattle; else sheep and goats. */
  get ofCattle(): boolean {
    return scatter(this.seed, 41) < STOCK[this.town.age - 1].cattle;
  }

  /**
   * Whether it is out and has come to where it was going, more than half of it: then the birds come to it. Those
   * still in the pen do not count, however near to the pen their ground lies.
   */
  get settled(): boolean {
    const { place, stage } = this;
    if (stage === 'pen' || !place) return false;
    let there = 0;
    let grown = 0;
    for (const m of this.members) {
      if (m.leaving || !GROWN.includes(m.role as Grown)) continue;
      grown++;
      if (!m.door && m.distanceTo(place.x, place.y) < THERE) there++;
    }
    return grown > 0 && there * 2 > grown;
  }

  /** Time goes slowly for it where it feeds and where it rests, for that is what it does most of the day. */
  override haste(): number {
    if (this.stage === 'pen' || !this.settled) return 1;
    return this.stage === 'graze' || this.stage === 'high' ? 0.3 : 0.5;
  }

  /** Nobody crosses the fields alone: whoever is born or bought joins them in the pen, and whoever goes lies there already. */
  protected override joins(role: string): boolean {
    return PEOPLE.has(role) || this.out === 0;
  }
  protected override parts(me: Being): boolean {
    if (!this.isBeast(me) || me.hidden || !this.building) return true;
    return me.door !== null && me.step?.do === 'stay' && this.through(me) < 0;
  }

  /** How many of a kind this pasture keeps; the rams are counted among the sheep. */
  private headOf(kind: Grown): number {
    if (!SHEEP.has(kind)) return this.many(kind);
    const sheep = this.many('sheep');
    const rams = sheep < A_RAM ? 0 : sheep < TWO_RAMS || scatter(this.seed, 50) < 0.5 ? 1 : 2;
    return kind === 'ram' ? rams : sheep - rams;
  }

  /** One pasture has a large herd, the next a small one, and the shares differ. */
  private many(kind: Grown): number {
    const { cattle: _, herd, flock } = STOCK[this.town.age - 1];
    const middling = (this.ofCattle ? herd : flock)[kind] ?? 0;
    if (middling === 0) return 0;
    const k = GROWN.indexOf(kind);
    const large = 0.65 + 0.7 * scatter(this.seed, 45);
    const many = 0.75 + 0.5 * scatter(this.seed, 46, k);
    return Math.max(FEWEST[kind] ?? 0, Math.floor(middling * large * many + scatter(this.seed, 47, k)));
  }

  override muster(): void {
    const b = this.building;
    if (!b || b.built < 1) return;
    const { town } = this;
    const men = Math.min(2, Math.round(b.staff));
    // Without people it is let run down; it is not gone from one day to the next, but where the river takes it.
    const kept = this.lost ? 0 : b.paused ? 0.4 : men === 0 ? 0.6 : 1;
    this.keep('herdsman', 'herdsman', men > 0 ? 1 : 0);
    this.keep('boy', 'boy', men > 1 ? 1 : 0);
    for (const kind of GROWN) this.keep(kind, kind, Math.ceil(this.headOf(kind) * kept));
    for (const [k, { kind, of, share, births }] of YOUNG.entries()) {
      const most = Math.floor(this.headOf(of) * kept * share + scatter(this.seed, 42, k));
      this.keepYoung(kind, kind, most, births, (n) => scatter(this.seed, 49, k * 64 + n));
    }
    // Every other herdsman has a dog; from about 1900 BC on some are of the small short-legged kind.
    const small = town.age >= 7 && scatter(this.seed, 44) < 0.4;
    this.keep('dog', small ? 'cur' : 'dog', men > 0 && scatter(this.seed, 43) < WITH_A_DOG ? 1 : 0);
  }

  // ---------------------------------------------------------------- what the herd as a whole is about

  override think(): void {
    const wanted = this.stageNow();
    if (wanted !== this.stage) this.turnTo(wanted);
    // Water has come to where it stands, or the grass is under the plough: somewhere else.
    else if (this.stage !== 'pen' && this.spoilt)
      this.turnTo(this.clock.between(LATE, 24) ? 'pen' : this.daysLeft < UP_AT_ONCE ? 'high' : wanted);
  }

  private stageNow(): Stage {
    const { town, clock, stage, awash } = this;
    const driven = this.member('herdsman') !== undefined;
    if (!awash || !driven) this.lost = awash;
    // Nobody waits for the river in the pen: they go up before it comes, and sleep there.
    if (awash && driven) return 'high';
    if (!driven || !clock.between(5.6, 17.4)) return 'pen';
    // Whoever is at home so late goes out no more.
    if (stage === 'pen' && clock.between(LATE, 24)) return 'pen';
    if (town.flood || town.day < UP_BEFORE) return 'high';
    if (this.daysLeft <= (stage === 'high' ? UP_AT_ONCE : UP_BEFORE)) return 'high';
    // In the great heat it is at the water by half past ten and rests until three; in winter it rests an hour.
    const hot = Math.max(0, town.weather.heat);
    const [drinks, lies, eats] = [11.5 - hot, 12.6 - hot, 13.6 + hot * 1.4];
    if (clock.between(drinks, stage === 'water' ? lies : lies - WORTH_WHILE)) return 'water';
    if (clock.between(drinks, stage === 'rest' ? eats : eats - WORTH_WHILE)) return 'rest';
    return 'graze';
  }

  /** Days until the year turns. */
  private get daysLeft(): number {
    return K.daysPerYear - this.town.day;
  }

  /** Whether water stands in the pen or before its gate, or will within weeks. */
  private get awash(): boolean {
    const { building: b, town } = this;
    if (!b) return false;
    const { outX, outY } = this.gate();
    for (let y = b.y; y < b.y + b.h; y++)
      for (let x = b.x; x < b.x + b.w; x++) if (!town.dry(x + 0.5, y + 0.5)) return true;
    return !town.dry(outX, outY);
  }

  /** Whether the place where it is, or to which it is going, is no longer what it was. */
  private get spoilt(): boolean {
    const { place, town } = this;
    if (!place) return false;
    if (this.stage === 'water') return town.land.depthAt(place.x, place.y) > OVER_THE_EDGE;
    return !town.dry(place.x, place.y);
  }

  private turnTo(stage: Stage): void {
    const { town } = this;
    if (stage !== 'pen' && town.seconds < this.later) return;
    const from = this.place ?? this.gate();
    const place = stage === 'pen' ? this.gate() : this.findPlace(stage, from);
    // No water, shade or grass in reach: it stays where it is.
    if (!place) {
      this.later = town.seconds + LATER;
      this.lost = stage === 'high' && this.awash;
      return;
    }
    this.later = 0;
    this.fed = stage === 'high' || (stage === 'graze' && this.green(place, GREEN) < LEAST_GREEN / 2);
    this.laid.length = 0;
    this.strewn = 0;
    this.heaps = this.fed ? this.heapsAt(place) : [];
    if (stage === 'pen' && this.inPen() === 0) this.beds.clear();
    const { outX, outY } = this.gate();
    let start = { x: outX, y: outY };
    if (this.inPen() === 0) {
      for (const m of this.members)
        if (
          GROWN.includes(m.role as Grown) &&
          m.distanceTo(place.x, place.y) > Math.hypot(start.x - place.x, start.y - place.y)
        )
          start = m;
    }
    const goal = stage === 'pen' ? { x: outX, y: outY } : place;
    town.ways.ask(this.way, 'herd', start.x, start.y, goal.x, goal.y);
    this.stage = stage;
    this.place = place;
    this.open = false;
    this.turn++;
    for (const m of this.members) {
      // Whoever is under way turns round at once; those who stand or lie notice it one after another.
      if (!this.isBeast(m) || (m.step?.do !== 'stay' && m.step?.why !== 'mother')) town.thinkAgain(m);
    }
  }

  private findPlace(stage: Stage, from: Spot | Door): Spot | null {
    const { town, dice } = this;
    const home = this.gate();
    const by = 'herd' as const;
    if (stage === 'water')
      return town.places.near('bank', from.x, from.y, dice, { reach: TO_WATER, by, roam: 0.1, brink: 0 });
    if (stage === 'rest') {
      // Not right before the pen, where it would be in its own way.
      let spot: Spot | null = null;
      for (let k = 0; k < DRAWS; k++) {
        const wish = { reach: 12, by, roam: 0.15 + 0.1 * k };
        const next = town.places.near('shade', from.x, from.y, dice, wish);
        if (next && Math.hypot(next.x - home.x, next.y - home.y) > CLEAR_OF_THE_GATE) return next;
        spot ??= next;
      }
      return spot ?? this.place;
    }
    if (stage === 'high') {
      const wish = { reach: RANGE[1], by, roam: 0.2, afoot: true };
      return (
        town.places.near('high', home.x, home.y, dice, { ...wish, quiet: 2, least: CLEAR_OF_THE_GATE }) ??
        town.places.near('high', home.x, home.y, dice, { ...wish, least: 2 }) ??
        town.places.near('high', home.x, home.y, dice, wish)
      );
    }
    // Every day another ground, not right at the houses, and in the afternoon not back to the other side of them:
    // the greenest within an easy way. Shorn fields when there are any; goats rather the bushes where the sand begins.
    const goats = this.count((m) => m.role === 'goat') > this.count((m) => SHEEP.has(m.role));
    const food = goats ? SCRUB : GREEN;
    const out = this.inPen() === 0 && this.place !== null;
    const { x, y } = out ? from : home;
    let best: Spot | null = null;
    for (const reach of RANGE) {
      let most = Number.NEGATIVE_INFINITY;
      for (let k = 0; k < DRAWS; k++) {
        const what: What = k % 3 === 0 ? 'stubble' : goats && k % 3 === 1 ? 'desertEdge' : 'grazing';
        const quiet = k < DRAWS / 2 ? 3 : 2;
        const wish = { reach, by, roam: 0.4, quiet, least: out ? 1.5 : CLEAR_OF_THE_GATE, afoot: true };
        const spot = town.places.near(what, x, y, dice, wish);
        if (!spot || Math.hypot(spot.x - home.x, spot.y - home.y) > RANGE[1] + 2) continue;
        const far = town.ways.afoot(town.land.tile(spot.x, spot.y));
        const value = this.green(spot, food) - far / WORTH;
        if (value <= most) continue;
        most = value;
        best = spot;
      }
      if (best && this.green(best, food) >= LEAST_GREEN) return best;
    }
    if (best) return best;
    // Fed in the open, then: on dry ground, and on a road only where there is nothing else.
    const wish = { reach: 10, by, quiet: 1, least: CLEAR_OF_THE_GATE };
    return (
      town.places.near('high', home.x, home.y, dice, wish) ??
      town.places.near('open', home.x, home.y, dice, wish)
    );
  }

  /** Where the fodder is to lie: one heap for every few of them, so far apart that all come to it. */
  private heapsAt(place: Spot): Spot[] {
    const { town, dice } = this;
    const out: Spot[] = [];
    const wanted = Math.ceil(this.count((m) => GROWN.includes(m.role as Grown)) / TO_A_HEAP);
    for (let k = 0; k < wanted * 12 && out.length < wanted; k++) {
      const a = dice.roll() * Math.PI * 2;
      const r = SCATTER * 0.8 * Math.sqrt(dice.roll());
      const at = { x: place.x + Math.cos(a) * r, y: place.y + Math.sin(a) * r, face: a };
      if (!town.ways.open('herd', at.x, at.y) || !town.dry(at.x, at.y)) continue;
      if (!FOR_FODDER.has(town.land.groundAt(at.x, at.y))) continue;
      const apart = this.ofCattle ? HEAPS_APART.cattle : HEAPS_APART.flock;
      if (out.every((heap) => Math.hypot(heap.x - at.x, heap.y - at.y) > apart)) out.push(at);
    }
    return out;
  }

  /** The share of the ground about a point on which something grows for them. */
  private green(at: Spot, food: Food): number {
    return shareWith(this.town, food, at, SCATTER);
  }

  private gate(): Door {
    const b = this.building;
    if (b) return this.town.places.door(b);
    const { x, y } = this.members[0] ?? { x: 1, y: 1 };
    return { x, y, face: 0, outX: x, outY: y };
  }

  // ---------------------------------------------------------------- the people

  override *live(me: Being): Row {
    if (me.role === 'herdsman') yield* this.herd(me);
    else if (me.role === 'boy') yield* this.mind(me);
    else if (me.role === 'dog') yield* this.hisDog(me);
    else yield* this.beast(me);
  }

  /**
   * The herdsman stands by the gate until the last is out, walks behind it, and has his eye on them. Where they are
   * to be fed he goes ahead with the fodder, and nobody need drive them: when they come, it lies there.
   */
  private *herd(me: Being): Row {
    const { place, stage, turn } = this;
    const same = (): boolean => this.turn === turn;
    if (stage === 'pen' || !place) {
      yield* this.homeAgain(me);
      return;
    }
    takesStick(me);
    // When the town is opened he is with them already.
    const comes = me.skips === 0;
    if (comes && me.door) {
      yield waitFor(() => !same() || this.way.state !== 'asked', 3, 'stand', 'gate');
      yield go(this.besideTheGate(this.further(GATHERS) ?? place), 'gate', { near: 0.15 });
    }
    this.open = same();
    if (comes && !this.fed) {
      yield waitFor(() => !same() || this.inPen() === 0, 40, 'stand', 'gate');
      yield* this.drive(me, same);
    }
    if (!same()) return;
    yield* this.laysFodder(me, same);
    if (!same()) return;
    yield go(this.besideHerd(me, place), stage, { near: 0.3 });
    if (stage === 'water') {
      me.empties();
      yield stay('drink', 3, 'drink');
    }
    const until = (): boolean => !same();
    while (same()) {
      const stray = stage === 'graze' && !this.member('boy') ? this.stray(place) : undefined;
      if (stray) {
        drivesWithStick(me);
        yield follow(stray, 5, 'drive', { behind: 0.7 });
      }
      // He leans on his staff, or squats with his head on his knees.
      const why = stage === 'rest' ? 'shade' : 'mind';
      yield* watches(me, me.dice.chance(0.4), me.dice.between(8, 20), why, until);
      if (!same() || stage === 'rest') continue;
      // Up there with them for the night.
      while (same() && !this.clock.between(4.5, 20.5)) {
        me.empties();
        yield stay('sleep', me.dice.between(20, 40), 'sleep', { until });
      }
      takesStick(me);
      // Now and then he goes round to another side.
      if (me.dice.chance(0.35)) yield go(this.besideHerd(me, place), 'mind', { near: 0.3, pace: 0.7 });
    }
  }

  /** From heap to heap, always to the nearest: he shakes out straw, or reeds that were cut for them. */
  private *laysFodder(me: Being, same: () => boolean): Row {
    const { heaps } = this;
    const far = (heap: Spot): number => me.distanceTo(heap.x, heap.y);
    while (this.strewn < heaps.length) {
      const next = heaps.splice(this.strewn).sort((a, b) => far(a) - far(b));
      heaps.push(...next);
      const heap = next[0] as Spot;
      // When the town is opened it has long been done.
      if (me.skips === 0) {
        // On the way there he keeps ahead of the herd.
        yield go(heap, 'feed', { near: 0.25, pace: this.strewn === 0 ? AHEAD : 1 });
        if (!same()) return;
        // Somebody lies in his way there: one heap less.
        if (far(heap) > 0.35) {
          heaps.splice(heaps.indexOf(heap), 1);
          continue;
        }
        me.empties();
        yield stay('lift', me.dice.between(1.5, 2.5), 'feed', { face: towards(me, heap) });
        takesStick(me);
        if (!same()) return;
      }
      this.lay('fodder', heap.x, heap.y);
      this.strewn++;
    }
  }

  /** Out of the way of whoever comes through: rather on the side away from where they are going, so that he is behind the last at once. */
  private besideTheGate(to: { x: number; y: number }): { x: number; y: number; face: number } {
    const { outX, outY, face } = this.gate();
    const right = (to.y - outY) * Math.cos(face) - (to.x - outX) * Math.sin(face) > 0;
    for (const side of right ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, -Math.PI / 2]) {
      const x = outX + Math.cos(face + side) * 0.85;
      const y = outY + Math.sin(face + side) * 0.85;
      if (this.town.ways.open('person', x, y) && !this.town.taken(x, y, 0.1))
        return { x, y, face: face - side };
    }
    return { x: outX - Math.cos(face) * 0.8, y: outY - Math.sin(face) * 0.8, face };
  }

  /** Behind the last of them, until all are where they are going. */
  private *drive(me: Being, same: () => boolean): Row {
    const done = (): boolean => !same() || this.onTheWay() === 0;
    // They do not all start at the first call.
    yield waitFor(() => !same() || this.onTheWay() > 0, 6, 'stand', 'drive');
    drivesWithStick(me);
    for (let k = 0; k < 20 && !done(); k++) {
      const last = this.hindmost();
      if (!last) break;
      yield follow(last, 6, 'drive', {
        behind: me.role === 'boy' ? BEHIND * 0.8 : BEHIND,
        side: me.role === 'boy' ? 0.5 : 0,
        until: done,
        towards: this.further(this.along(last) + 2) ?? undefined,
        // A herdsman walks; he runs only after one that gets away from him.
        most: BRISK,
      });
    }
    lowersStick(me);
  }

  /** The boy goes along, fetches those who have strayed, and plays. */
  private *mind(me: Being): Row {
    const { place, stage, turn } = this;
    const same = (): boolean => this.turn === turn;
    if (stage === 'pen' || !place) {
      yield* this.homeAgain(me);
      return;
    }
    if (me.skips === 0) {
      yield waitFor(() => !same() || this.inPen() === 0, 40, 'stand', 'gate');
      yield* this.drive(me, same);
      if (!same()) return;
    }
    yield go(this.besideHerd(me, place), stage, { near: 0.3 });
    while (same()) {
      const stray = this.stray(place);
      if (stray && stage === 'graze') {
        drivesWithStick(me);
        yield follow(stray, 5, 'drive', { behind: 0.7 });
        lowersStick(me);
      } else
        yield stay(me.dice.pick(['sit', 'toss', 'squat']), me.dice.between(6, 16), 'mind', {
          until: () => !same(),
        });
    }
  }

  /** The last one in shuts the gate, and sleeps where the beasts sleep. */
  private *homeAgain(me: Being): Row {
    const b = this.building;
    if (!b) return;
    const { turn } = this;
    const same = (): boolean => this.turn === turn;
    if (!me.hidden) {
      yield* this.drive(me, same);
      yield waitFor(() => !same() || this.onTheWay() === 0, 40, 'lean', 'gate');
      if (!same()) return;
      yield goInto(b, 'home');
    }
    yield waitFor(() => !same(), 60, 'sleep', 'sleep');
  }

  /**
   * The herdsman's dog drives nobody. It is where he is: at his heel on the way, at his feet when he squats,
   * asleep when he sleeps; and at night it lies before the gate.
   */
  private *hisDog(me: Being): Row {
    const { town } = this;
    const { dice } = me;
    const man = this.member('herdsman');
    const away = (): boolean => !man || man.hidden || man.leaving;
    if (!man || away()) {
      const { outX, outY, face } = this.gate();
      const at = { x: outX - Math.sin(face) * 0.5, y: outY + Math.cos(face) * 0.5 };
      const spot = town.ways.open('person', at.x, at.y) ? at : { x: outX, y: outY };
      if (me.hidden || me.distanceTo(spot.x, spot.y) > 0.3)
        yield go(spot, 'gate', { near: 0.1, by: 'person' });
      const sleeps = !this.clock.between(5.5, 20);
      yield stay(sleeps ? 'sleep' : 'lie', dice.between(15, 40), sleeps ? 'sleep' : 'gate', {
        until: () => !away(),
      });
      return;
    }
    const stays = (): boolean => man.step?.do === 'stay';
    if (!stays()) {
      yield follow(man, dice.between(6, 14), 'heel', {
        behind: dice.between(0.24, 0.36),
        side: me.seed % 2 === 0 ? 0.2 : -0.2,
        until: () => away() || stays(),
      });
      if (me.hidden) yield stay('stand', 1, 'gate');
      return;
    }
    // Not under his feet: beside him, or where he looks.
    if (me.hidden || me.distanceTo(man.x, man.y) > 0.55) {
      for (const side of me.seed % 2 === 0 ? [1, -1] : [-1, 1]) {
        const a = man.heading + side * dice.between(0.6, 1.5);
        const at = { x: man.x + Math.cos(a) * 0.36, y: man.y + Math.sin(a) * 0.36 };
        if (!town.ways.open('person', at.x, at.y)) continue;
        yield go(at, 'heel', { near: 0.08, by: 'person' });
        break;
      }
      if (me.hidden) {
        yield stay('stand', 1, 'gate');
        return;
      }
    }
    const act = dice.pick(['lie', 'lie', 'sleep', 'sit', 'sit', 'scratch', 'sniff']);
    const long = act === 'scratch' || act === 'sniff' ? dice.between(1.5, 3) : dice.between(6, 18);
    yield stay(act, long, 'heel', { until: () => away() || !stays() });
  }

  /** A place at the rim of the herd to watch it from. */
  private besideHerd(me: Being, place: Spot): { x: number; y: number; face?: number } {
    const { town } = this;
    for (let k = 0; k < 8; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = this.stage === 'graze' || this.fed ? SCATTER + 0.3 : 0.9;
      const x = place.x + Math.cos(a) * r;
      const y = place.y + Math.sin(a) * r;
      if (town.ways.open('person', x, y) && town.dry(x, y) && !town.taken(x, y, 0.15))
        return { x, y, face: a + Math.PI };
    }
    return town.spotAround(me, place.x, place.y, SCATTER) ?? place;
  }

  // ---------------------------------------------------------------- the beasts in the gateway

  /** How far one of them has come out through the gate, in tiles: below 0 it is still inside. */
  private through(m: Being): number {
    const { x, y, face } = this.gate();
    const far = m.distanceTo(x, y);
    const inside = m.door !== null && (m.x - x) * Math.cos(face) + (m.y - y) * Math.sin(face) > 0;
    return inside ? -far : far;
  }

  /** Who goes before whom: whoever lies nearest to the gate, and the donkeys last. */
  private eager(m: Being, through: number): number {
    return through - (m.role === 'donkey' ? 3 : 0) + m.who * 1e-6;
  }

  /**
   * In which order they leave the pen. It is settled once, when the gate is opened, and a mother and her young keep
   * together, whichever of them lies nearer to it: whoever looks round for itself at each step finds everybody in its
   * way.
   */
  private goingOut(): Being[] {
    const { leavers, town } = this;
    if (leavers.turn === this.turn) return leavers.list;
    const inside = this.members.filter((m) => this.isBeast(m) && m.door && !m.hidden && !m.leaving);
    const rank = (m: Being): number => this.eager(m, this.through(m));
    const leads = (m: Being): boolean => !inside.includes(this.motherOf(m) as Being);
    leavers.list = inside
      .filter(leads)
      .sort((p, q) => rank(q) - rank(p))
      .flatMap((m) => {
        const young = inside.filter((one) => this.motherOf(one) === m);
        const ahead = young.filter((one) => this.through(one) > this.through(m) + 0.08);
        return [...ahead, m, ...young.filter((one) => !ahead.includes(one))];
      });
    leavers.turn = this.turn;
    leavers.since = town.seconds;
    return leavers.list;
  }

  /** Whether its turn comes soon: then it gets up. */
  private isSoon(me: Being): boolean {
    const list = this.goingOut();
    const before = list.slice(0, Math.max(0, list.indexOf(me)));
    return before.filter((m) => m.door !== null && this.goesAlong(m) && !setsOut(m)).length < UP_IN_TIME;
  }

  /** The gate is wide enough for one: it is its turn when the one before it in that order is a length ahead of it. */
  private mayGoOut(me: Being): boolean {
    const { leavers } = this;
    const { seconds } = this.town;
    const list = this.goingOut();
    if (seconds - leavers.since > LAGS) {
      // Whoever does not set out in its turn loses it.
      const k = list.findIndex((m) => m.door !== null && !setsOut(m));
      if (k >= 0) list.push(...list.splice(k, 1));
      leavers.since = seconds;
    }
    let k = list.indexOf(me) - 1;
    while (k >= 0 && !this.goesAlong(list[k] as Being)) k--;
    const before = list[k];
    // Until it is on its way itself, the one before it is a little farther still.
    const clear =
      !before ||
      ((!before.door || setsOut(before)) &&
        this.through(before) + before.speed * STARTS - this.through(me) >= fileOf(me, before));
    if (clear) leavers.since = seconds;
    return clear;
  }

  /** On the way out nobody runs into the one before it: as fast as that one, and faster for the room between them. */
  private inTheQueue(me: Being): () => number {
    const list = this.goingOut();
    const before = list.slice(0, Math.max(0, list.indexOf(me)));
    let since = -1;
    return () => {
      const { seconds } = this.town;
      const mine = this.through(me);
      let most = Number.POSITIVE_INFINITY;
      for (const m of before) {
        const its = this.through(m);
        if (!this.goesAlong(m) || its >= BY_THE_GATE || its <= mine) continue;
        most = Math.min(most, m.speed + (its - mine - fileOf(me, m)) * CLOSES_UP);
      }
      if (most > 0.01) since = -1;
      else if (since < 0) since = seconds;
      // It does not stand there for ever.
      return since >= 0 && seconds - since > QUEUES ? Number.POSITIVE_INFINITY : most;
    };
  }

  private goesAlong(m: Being): boolean {
    return !m.gone && !m.leaving && !m.hidden;
  }

  /** On the way in: how far one of them still has to go to the gate, by way of the ground before it. */
  private toTheGate(m: Being): number {
    const { x, y, outX, outY } = this.gate();
    return m.door ? this.through(m) : m.distanceTo(outX, outY) + Math.hypot(outX - x, outY - y);
  }

  /** On the way in: whoever comes to the gate behind another waits until that one is through. */
  private holdsBack(me: Being): boolean {
    const mine = this.toTheGate(me);
    if (mine > BY_THE_GATE) return false;
    return this.members.some((m) => {
      if (m === me || m.hidden || !this.isBeast(m) || !setsOut(m)) return false;
      if (m.step?.do === 'follow') {
        // Whoever only follows another may be following the one that would wait for it. One of the young goes through
        // with its mother, and those behind her wait for both.
        const mother = this.motherOf(m);
        if (!mother || this.toTheGate(mother) >= mine) return false;
      }
      const its = this.toTheGate(m);
      return its < mine && mine - its < fileOf(me, m);
    });
  }

  // ---------------------------------------------------------------- the beasts on the way

  private *beast(me: Being): Row {
    const { place, stage, turn } = this;
    const same = (): boolean => this.turn === turn;
    const b = this.building;
    if (!place || (stage === 'pen' && (!b || me.door !== null))) {
      if (b) yield* this.inThePen(me, b, same);
      else yield stay('stand', 5, 'stand');
      return;
    }
    // When the town is opened all are there already.
    if (me.skips > 0) {
      if (stage !== 'pen') yield go(this.spotAt(me, place), stage);
    } else if (me.door !== null || me.distanceTo(place.x, place.y) > NEAR) {
      yield* this.onTheRoad(me, place, same);
      if (!same()) return;
    }
    if (stage === 'pen') {
      if (b) yield* this.inThePen(me, b, same);
    } else if (MOTHER[me.role]) yield* this.byItsMother(me, place, same);
    else if (stage === 'water') yield* this.toTheWater(me, place, same);
    else if (stage === 'rest') yield* this.inTheShade(me, place, same);
    else if (this.fed) yield* this.atTheHeaps(me, place, same);
    else yield* this.onTheGrass(me, place, same);
  }

  /** From one place to another, each kind in its own manner. */
  private *onTheRoad(me: Being, place: Spot, same: () => boolean): Row {
    const { stage } = this;
    const mother = this.motherOf(me);
    const near = stage === 'pen' ? 1.2 : SCATTER;
    const there = (): boolean =>
      !same() ||
      // Whoever is still in the pen or its gate is not there, however near the place lies.
      ((stage === 'pen' || !me.door) && me.distanceTo(place.x, place.y) < near) ||
      // Its mother is in the pen: it looks for the gate, not for her behind the wall.
      (stage === 'pen' && !!mother?.door);
    if (mother) {
      if (me.door && mother.door) {
        yield* this.outOfThePen(me, mother, same);
        if (!same()) return;
      } else yield waitFor(() => !same() || mother.gone || setsOut(mother), 40, calm(me), 'mother');
      const side = me.seed % 2 === 0 ? 0.2 : -0.2;
      // At her flank on the road, at her tail where there is room for one only; and where she stands it stands. Beside
      // her shoulder it would stand in her way at every bend to that side.
      while (!there() && !mother.leaving && !mother.gone) {
        const narrow = Math.abs(this.through(mother)) < 0.8;
        yield follow(mother, narrow ? 1 : me.dice.between(2, 5), stage, {
          behind: narrow ? (mother.length + me.length) / 2 + 0.03 : mother.length * 0.45,
          side: narrow ? 0 : side,
          until: there,
        });
      }
      return;
    }
    if (me.door) {
      // Nobody goes before the gate is open.
      yield waitFor(() => !same() || this.open, 12, calm(me), 'gate');
      yield waitFor(() => !same(), (1 - me.temper.bold) * 1.2, calm(me), 'gate');
      yield waitFor(() => !same() || this.isSoon(me), AS_LONG_AS_IT_TAKES, calm(me), 'gate');
      yield waitFor(() => !same() || this.mayGoOut(me), AS_LONG_AS_IT_TAKES, 'stand', 'gate');
      if (!same()) return;
      const gate = this.gate();
      yield go({ x: gate.outX, y: gate.outY }, stage, { near: 0.45, atMost: this.inTheQueue(me) });
      yield* this.gathersOutside(me, place, same);
      if (!same()) return;
    } else if (calm(me) !== 'stand') yield waitFor(() => !same(), (1 - me.temper.bold) * 3, calm(me), 'rest');
    if (me.role === 'goat') yield* this.browsingAlong(me, place, same);
    else if (SHEEP.has(me.role)) {
      // One lump: it starts, turns and stops as one body, and nobody leads it, not the ram either.
      const n = me.n + (me.role === 'ram' ? this.count((m) => m.role === 'sheep') : 0);
      const r = 0.19 * Math.sqrt(n + 1);
      const wide = 0.19 * Math.sqrt(this.count((m) => SHEEP.has(m.role)));
      const behind = wide + r * Math.cos(n * 2.4);
      const side = r * Math.sin(n * 2.4);
      yield* this.inOrder(me, place, there, () => {
        const first = this.order(SHEEP)[0];
        return first && first !== me ? { whom: first, behind, side } : null;
      });
    } else {
      // Two and two: the second half a length behind the first at its side, each other behind the one two places before it.
      yield* this.inOrder(me, place, there, () => {
        const file = this.order();
        const k = file.indexOf(me);
        const [first] = file;
        if (k <= 0 || !first) return null;
        const right =
          (me.x - first.x) * -Math.sin(first.heading) + (me.y - first.y) * Math.cos(first.heading) > 0;
        if (k === 1) return { whom: first, behind: STAGGERED, side: right ? 0.3 : -0.3 };
        return { whom: file[k - 2] as Being, behind: 0.62, side: 0 };
      });
    }
  }

  /**
   * One of the young comes out right behind its mother. If it lies nearer to the gate than she does, it runs ahead of
   * her, so that she need not step over it, and waits for her outside.
   */
  private *outOfThePen(me: Being, mother: Being, same: () => boolean): Row {
    const isOut = (): boolean => !same() || mother.gone || !mother.door;
    yield waitFor(() => isOut() || this.isSoon(me), AS_LONG_AS_IT_TAKES, calm(me), 'mother');
    const list = this.goingOut();
    const ahead = list.indexOf(me) < list.indexOf(mother);
    const goes = (): boolean => (ahead || setsOut(mother)) && this.mayGoOut(me);
    yield waitFor(() => isOut() || goes(), AS_LONG_AS_IT_TAKES, 'stand', 'mother');
    if (!ahead || !same() || !mother.door) return;
    const { outX, outY } = this.gate();
    yield go({ x: outX, y: outY }, this.stage, { near: 0.45, atMost: this.inTheQueue(me) });
    const spot = same() ? this.besideTheWay(me) : null;
    if (spot) yield go(spot, this.stage, { near: 0.1 });
    yield waitFor(isOut, 30, 'stand', 'mother');
  }

  /** The grown ones that are out of the pen, or those of some roles, the foremost first. */
  private order(roles?: ReadonlySet<string>): Being[] {
    return this.members
      .filter((m) => !m.leaving && !m.door && (roles ? roles.has(m.role) : GROWN.includes(m.role as Grown)))
      .map((m) => ({ m, far: this.along(m) }))
      .sort((a, b) => b.far - a.far || a.m.who - b.m.who)
      .map(({ m }) => m);
  }

  /** Keeps its place in the file, and goes to its own place when that is near. */
  private *inOrder(me: Being, place: Spot, there: () => boolean, before: () => Before | null): Row {
    const { stage } = this;
    yield* inFile(me, stage, there, before);
    if (!there()) yield go(this.spotAt(me, place), stage, { near: 0.4 });
  }

  /** The point so many tiles along the way of the herd. */
  private further(far: number): { x: number; y: number } | null {
    const { way } = this;
    if (way.state !== 'ready') return null;
    let { x0: x, y0: y } = way;
    let left = far;
    for (let k = 0; k < way.n; k++) {
      const tx = way.xs[k] ?? x;
      const ty = way.ys[k] ?? y;
      const long = Math.hypot(tx - x, ty - y);
      if (long >= left && long > 0)
        return { x: x + ((tx - x) * left) / long, y: y + ((ty - y) * left) / long };
      left -= long;
      x = tx;
      y = ty;
    }
    return { x, y };
  }

  /** How far along the way of the herd somebody is, in tiles. */
  private along(m: Being): number {
    const { way, place } = this;
    if (way.state !== 'ready') return place ? -m.distanceTo(place.x, place.y) : 0;
    let { x0: x, y0: y } = way;
    let behind = 0;
    let least = Number.POSITIVE_INFINITY;
    let best = 0;
    for (let k = 0; k < way.n; k++) {
      const dx = (way.xs[k] ?? x) - x;
      const dy = (way.ys[k] ?? y) - y;
      const long = Math.hypot(dx, dy);
      const part = long > 0 ? Math.min(1, Math.max(0, ((m.x - x) * dx + (m.y - y) * dy) / long ** 2)) : 0;
      const off = m.distanceTo(x + dx * part, y + dy * part);
      if (off < least) {
        least = off;
        best = behind + long * part;
      }
      behind += long;
      x += dx;
      y += dy;
    }
    return best;
  }

  /**
   * Where one of them stands and waits for the others: as they will go on, two and two, the first farthest from the
   * gate. So nobody comes out into the midst of those who wait. Null when their goal is so near that nobody need wait.
   */
  private besideTheWay(me: Being): { x: number; y: number } | null {
    const { town, way } = this;
    const { dice } = me;
    const grown = this.goingOut().filter((m) => GROWN.includes(m.role as Grown));
    const mother = this.motherOf(me);
    const k = grown.indexOf(mother ?? me);
    const behind = Math.max(0, grown.length - 1 - k) >> 1;
    const row = Math.max(0, ...grown.map((m) => m.length)) + BETWEEN_ROWS;
    const far = GATHERS + behind * row + (k % 2 === 0 ? STAGGERED : 0);
    for (let t = 0; t < 8; t++) {
      const at = far + t * 0.25 + dice.between(-0.08, 0.08);
      const [from, to] = [this.further(at - 0.15), this.further(at + 0.15)];
      if (!from || !to || at > way.length) return null;
      const a = Math.atan2(to.y - from.y, to.x - from.x);
      const off = (mother ?? me).breadth * 1.25 + (mother ? BESIDE_HER : dice.between(-0.02, 0.05));
      const side = (k % 2 === t % 2 ? 1 : -1) * off;
      const [x, y] = [(from.x + to.x) / 2 - Math.sin(a) * side, (from.y + to.y) / 2 + Math.cos(a) * side];
      if (town.ways.open('herd', x, y) && town.dry(x, y) && !town.taken(x, y, me.room, me)) return { x, y };
    }
    return null;
  }

  /** Whoever is out goes a little way on and stands about until the last has come through the gate and up to the others. */
  private *gathersOutside(me: Being, place: Spot, same: () => boolean): Row {
    const comes = (m: Being): boolean => m.door !== null || this.along(m) < GATHERS - 0.4;
    const some = (is: (m: Being) => boolean): boolean =>
      this.members.some((m) => m !== me && GROWN.includes(m.role as Grown) && this.goesAlong(m) && is(m));
    if (!same() || !some(comes)) return;
    const spot = this.besideTheWay(me);
    // Rather at once to its own place than standing before the gate, where the next one wants to come out.
    if (!spot) {
      yield go(this.spotAt(me, place), this.stage, { near: 0.3 });
      return;
    }
    yield go(spot, this.stage, { near: 0.15 });
    const nibbles = hasABite(me, this.town, GREEN) && me.dice.chance(0.5);
    yield waitFor(() => !same() || !some(comes), 60, nibbles ? 'graze' : 'stand', 'gather');
    yield waitFor(() => !same(), (1 - me.temper.bold) * 2, 'stand', 'gather');
  }

  /** Goats are no soldiers: they spread out and stop at every bush. */
  private *browsingAlong(me: Being, place: Spot, same: () => boolean): Row {
    const { town, stage } = this;
    const to = this.spotAt(me, place);
    const { x, y } = me;
    const stops = Math.min(3, Math.floor(Math.hypot(to.x - x, to.y - y) / 5));
    for (let k = 1; k <= stops && same(); k++) {
      const t = (k + me.dice.between(-0.25, 0.25)) / (stops + 1);
      const at = town.spotAround(me, x + (to.x - x) * t, y + (to.y - y) * t, 1.4, 0.1, SCRUB);
      if (!at) continue;
      yield go(at, stage, { near: 0.4 });
      if (same()) yield stay('browse', me.dice.between(1, 3.5), 'browse', { until: () => !same() });
    }
    if (same()) yield go(to, stage, { near: 0.3 });
  }

  private spotAt(me: Being, place: Spot): { x: number; y: number } {
    if (this.stage === 'pen') {
      const gate = this.gate();
      return { x: gate.outX, y: gate.outY };
    }
    return this.roomAt(me, place, SCATTER * 0.7) ?? place;
  }

  /** A free spot about the middle of their place, and where they stand close a little farther out. */
  private roomAt(me: Being, place: Spot, radius: number): { x: number; y: number } | null {
    const { town } = this;
    for (const wider of [0, 0.8, 1.6]) {
      const spot = town.spotAround(me, place.x, place.y, radius + wider);
      if (spot) return spot;
    }
    return null;
  }

  private motherOf(me: Being): Being | undefined {
    const kind = MOTHER[me.role];
    return kind ? (this.member(kind, me.n) ?? this.member(kind)) : undefined;
  }

  // ---------------------------------------------------------------- the beasts at the place

  private *inThePen(me: Being, b: Building, same: () => boolean): Row {
    const bed = this.bedOf(me, b);
    const isIn = (): boolean => me.doorOf?.id === b.id && !me.hidden;
    while (same() && !isIn()) {
      yield go(bed, 'pen', { into: b, waits: () => this.holdsBack(me) });
      // In a throng it may not come to the gate at the first attempt.
      if (!isIn()) yield stay('stand', me.dice.between(1, 4), 'gate', { until: () => !same() });
    }
    const { dice } = me;
    const until = (): boolean => !same();
    while (same()) {
      const night = !this.clock.between(4.5, 20.5);
      if (bed.fed && !night && dice.chance(0.7)) {
        yield stay('feed', dice.between(8, 20), 'eat', { face: bed.face, until });
        continue;
      }
      const act = night && !DOZES.has(me.role) && dice.chance(0.35) ? 'sleep' : resting(me, 0.8);
      yield stay(act, dice.between(12, 30), act === 'stand' ? 'doze' : act, { until });
    }
  }

  /** Everybody has a place in the pen for the night: the bolder the nearer to the gate, and the young beside their mothers. */
  private bedOf(me: Being, b: Building): Bed {
    const { beds } = this;
    const known = beds.get(me);
    if (known) return known;
    for (const m of [...beds.keys()]) if (m.gone) beds.delete(m);
    const dice = new Dice(seedOf(this.seed, 48, this.clock.day));
    const without = this.members.filter((m) => this.isBeast(m) && !beds.has(m));
    const grown = without.filter((m) => !MOTHER[m.role] && m.role !== 'donkey');
    // Places for the largest of them, so that any may have any: the boldest takes the one nearest to the gate.
    const most = (of: (m: Being) => number): number => Math.max(0, ...grown.map(of));
    const [length, breadth, mouth] = [most((m) => m.length), most((m) => m.breadth), most((m) => m.mouth)];
    const all: Bed[] = [];
    const lying = (): Lying[] => [
      ...[...beds].map(([m, bed]) => ({ ...bed, heading: bed.face, length: m.length, breadth: m.breadth })),
      ...all.map((bed) => ({ ...bed, heading: bed.face, length, breadth })),
    ];
    const gate = this.gate();
    const far = (bed: Bed): number => Math.hypot(bed.x - gate.x, bed.y - gate.y);
    // The donkeys go last, and so they lie deep in the pen: before the gate the whole herd would have to go by them.
    for (const m of without) {
      if (m.role !== 'donkey') continue;
      const draws = Array.from({ length: DRAWS }, () => this.newBed(b, m, lying(), dice));
      beds.set(
        m,
        draws.reduce((p, q) => (far(q) > far(p) ? q : p)),
      );
    }
    for (const _ of grown) all.push(this.newBed(b, { length, breadth, mouth }, lying(), dice));
    all.sort((p, q) => far(p) - far(q));
    grown.sort((p, q) => q.temper.bold - p.temper.bold || p.who - q.who);
    for (const [k, m] of grown.entries()) beds.set(m, all[k] as Bed);
    all.length = 0;
    for (const m of without) {
      if (!MOTHER[m.role]) continue;
      const mother = this.motherOf(m);
      const hers = mother && beds.get(mother);
      const side = hers && { ...hers, heading: hers.face, length: mother.length, breadth: mother.breadth };
      beds.set(m, bedIn(b, m, lying(), dice, side));
    }
    return beds.get(me) as Bed;
  }

  /** One before each tray, mostly; the others lie where there is clear ground. */
  private newBed(b: Building, m: Size, others: readonly Lying[], dice: Dice): Bed {
    for (let k = 0; k < foldOf(b).trays.length; k++) {
      if (!dice.chance(0.6)) continue;
      const bed = atTheTray(b, k, m, others, dice);
      if (bed) return bed;
    }
    return bedIn(b, m, others, dice);
  }

  /** A few mouthfuls, a step or two, and now and then across to another patch; where nothing grows it lifts its head and goes on. */
  private *onTheGrass(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const { dice } = me;
    const until = (): boolean => !same();
    const goat = me.role === 'goat';
    const act = goat ? 'browse' : 'graze';
    const food = goat ? SCRUB : GREEN;
    const patch = (): { x: number; y: number } | null =>
      town.spotAround(me, place.x, place.y, SCATTER, 0.1, food);
    if (me.claimX < 0 || me.step === null || me.distanceTo(place.x, place.y) > SCATTER) {
      const first = patch();
      if (first) yield go(first, this.stage, { near: 0.2 });
    }
    while (same()) {
      const full = me.needs.hunger < 0.1 && dice.chance(0.3);
      if (full) {
        const rest = resting(me, 1);
        yield stay(rest, dice.between(10, 25), rest === 'stand' ? 'doze' : rest, { until });
      } else if (goat && dice.chance(0.3)) yield* this.upATree(me, same);
      if (!hasABite(me, town, food)) {
        const on = nextBite(me, town, food) ?? patch();
        if (on) yield go(on, act, { pace: 0.7, near: 0.05 });
        if (on && hasABite(me, town, food)) continue;
        yield stay('stand', dice.between(2, 5), 'look', { until });
        continue;
      }
      // Goats move on all the time, cattle and sheep creep.
      const off = shoved(me, town, food);
      yield stay(act, goat ? dice.between(3, 8) : dice.between(6, 16), act, {
        until: () => !same() || off(),
      });
      if (!same()) return;
      if (dice.chance(goat ? CALLS / 2 : CALLS))
        yield stay('call', dice.between(1.4, 2.6), 'call', { until });
      const far = me.distanceTo(place.x, place.y) > SCATTER + 0.6 || dice.chance(goat ? 0.18 : CREEP.across);
      if (far) {
        const other = patch();
        if (other) yield go(other, act, { pace: 0.8, near: 0.1 });
        continue;
      }
      // The head stays down for these few steps.
      const next = goat ? nextBite(me, town, food) : nextBite(me, town, food, CREEP.least, CREEP.most);
      const pace = goat ? 0.45 : CREEP.pace;
      if (next) yield go(next, act, { pace, near: goat ? 0.1 : 0.03, gait: 'forage', insists: false });
    }
  }

  /**
   * Fed from the ground: for a while with its head over one heap, then aside to lie and chew, then at another. As long
   * as nothing has been laid, or all are taken, it stands and waits, or chews when it is not so hungry.
   */
  private *atTheHeaps(me: Being, place: Spot, same: () => boolean): Row {
    const { dice } = me;
    const until = (): boolean => !same();
    const night = (): boolean => !this.clock.between(4.5, 20.5);
    // On into the ground: whoever stopped at its rim would stand in the way of those who come behind.
    let comes = me.claimX < 0;
    while (same()) {
      const at = night() ? null : this.besideAHeap(me, comes);
      if (!at && comes) {
        comes = false;
        const spot = this.asideFrom(me, place, SCATTER * 0.8);
        if (spot) yield go(spot, this.stage, { near: 0.2 });
        continue;
      }
      comes = false;
      if (at) {
        yield go(at, 'feed', { near: 0.03, pace: 0.7, insists: false });
        // Another was there first, or has stepped into the way.
        if (me.distanceTo(at.x, at.y) > 0.07) continue;
        // In a throng one is pushed off a heap, and looks for another.
        const pushed = (): boolean => me.distanceTo(at.x, at.y) > 0.12;
        yield stay('feed', dice.between(30, 65), 'feed', {
          face: at.face,
          until: () => !same() || pushed(),
        });
        if (!same() || pushed() || dice.chance(0.3)) continue;
      }
      const rests = at !== null || night() || me.needs.hunger < CAN_WAIT;
      const stands = !at && me.distanceTo(place.x, place.y) < SCATTER && this.town.dry(me.x, me.y);
      const aside = stands ? null : this.asideFrom(me, at ?? place, at ? 1.2 : SCATTER * 0.8);
      if (aside) {
        yield go(aside, 'rest', { near: 0.15, pace: 0.7 });
        // It was held up on its way, and the river stands where it is.
        if (this.town.land.depthAt(me.x, me.y) > 0) continue;
      }
      if (rests) {
        const act = night() && !DOZES.has(me.role) && dice.chance(0.35) ? 'sleep' : resting(me, 0.8);
        yield stay(act, dice.between(25, 60), act === 'stand' ? 'doze' : act, { until });
      } else yield stay('stand', dice.between(3, 7), 'feed', { until });
    }
  }

  /** Hardly a step farther than it must, but not so near to a heap that nobody else could come to it. */
  private asideFrom(me: Being, from: Spot, reach: number): { x: number; y: number } | null {
    let spot: { x: number; y: number } | null = null;
    for (let k = 0; k < 4; k++) {
      spot = this.town.spotAround(me, from.x, from.y, reach);
      const off = (heap: Spot): boolean =>
        !spot || Math.hypot(heap.x - spot.x, heap.y - spot.y) > OFF_THE_HEAPS + me.length / 2;
      if (this.heaps.every(off)) break;
    }
    return spot;
  }

  /**
   * Where it has its mouth over one of the heaps that lie there: mostly the nearest, straight up to it if it can, and
   * only where nobody stands or lies in the way. Whoever comes from the road goes on to the farthest, as after the man
   * with the fodder, and leaves the nearest to those behind.
   */
  private besideAHeap(me: Being, comes = false): Spot | null {
    const { town, strewn } = this;
    const { dice } = me;
    const heaps = this.heaps
      .slice(0, strewn)
      .map((heap) => ({ heap, far: me.distanceTo(heap.x, heap.y) * dice.between(0.8, 1.25) }))
      .sort((a, b) => (comes ? b.far - a.far : a.far - b.far));
    // Three places at each heap; and in a second round it does not mind a neighbour close behind it.
    const round = heaps.length * PLACES;
    for (let k = 0; k < Math.min(2 * round, MOST_PLACES); k++) {
      const { heap } = heaps[Math.floor((k % round) / PLACES)] as { heap: Spot };
      const face = k % PLACES < 2 ? towards(me, heap) + (dice.roll() - 0.5) * 1.2 : dice.roll() * Math.PI * 2;
      const far = me.mouth + INTO_IT;
      const x = heap.x - Math.cos(face) * far;
      const y = heap.y - Math.sin(face) * far;
      if (!town.ways.open('herd', x, y) || !town.dry(x, y)) continue;
      if (!town.hasRoom(me, x, y, face) || !town.clearTo(me, x, y)) continue;
      if (town.taken(x, y, me.room * 0.7, me)) continue;
      // It comes to it from behind that spot, so there has to be room as well.
      const tail = { x: x - Math.cos(face) * me.length, y: y - Math.sin(face) * me.length };
      if (k >= round || !town.taken(tail.x, tail.y, me.breadth / 2, me)) return { x, y, face };
    }
    return null;
  }

  /** Up on its hind legs in a bush or at a tree. */
  private *upATree(me: Being, same: () => boolean): Row {
    const { town } = this;
    const tile = this.near(me, 'tree', 3, { room: 0, roam: 0.3 });
    if (!tile) return;
    const x = Math.floor(tile.x) + TRUNK.x;
    const y = Math.floor(tile.y) + TRUNK.y;
    const a = me.dice.roll() * Math.PI * 2;
    const at = { x: x + Math.cos(a) * 0.22, y: y + Math.sin(a) * 0.22 };
    if (!town.ways.open('herd', at.x, at.y) || town.taken(at.x, at.y, 0.12)) return;
    yield go(at, 'browse', { near: 0.05 });
    yield stay('reach', me.dice.between(4, 9), 'browse', { face: a + Math.PI, until: () => !same() });
  }

  /** The young one sucks, lies in the grass, and skips about its mother. */
  private *byItsMother(me: Being, place: Spot, same: () => boolean): Row {
    const { dice } = me;
    const { stage } = this;
    const mother = this.motherOf(me);
    if (!mother) {
      yield* this.inTheShade(me, place, same);
      return;
    }
    const until = (): boolean => !same();
    // It does not stop in the water either, however near she is.
    const parted = (): boolean =>
      !same() ||
      me.distanceTo(mother.x, mother.y) > 1.5 ||
      (stage !== 'water' && this.town.land.depthAt(me.x, me.y) > OVER_THE_EDGE);
    while (same() && !mother.leaving) {
      if (parted() && same()) {
        // Cows and calves, ewes and lambs call when they are parted.
        if (dice.chance(0.6)) yield stay('call', dice.between(1.2, 2), 'call', { face: towards(me, mother) });
        if (parted() && dice.chance(0.5) && mother.step?.do === 'stay' && mother.alarm === 0)
          this.town.interrupt(mother, answers(mother, me));
        yield follow(mother, 8, 'mother', { behind: 0.1, side: 0.2, until: () => !parted() });
      }
      if (!same()) return;
      const roll = dice.roll();
      // The older it is the more it eats, and the less it lies and skips about.
      const eats = 0.3 + 0.45 * Math.min(1, me.days / HALF_GROWN);
      if (stage === 'rest' || roll < 0.8 - eats)
        yield stay('lie', dice.between(8, 20), 'lie', { until: parted });
      else if (roll < 0.88 - eats) yield* this.skipping(me, mother, same);
      else if (roll < 0.88) {
        const heap = this.fed ? this.besideAHeap(me) : null;
        if (heap && Math.hypot(heap.x - mother.x, heap.y - mother.y) < 1) {
          yield go(heap, 'feed', { near: 0.03, pace: 0.7, insists: false });
          if (me.distanceTo(heap.x, heap.y) < 0.07)
            yield stay('feed', dice.between(4, 9), 'feed', { face: heap.face, until: parted });
          continue;
        }
        const nibbles = hasABite(me, this.town, GREEN);
        yield stay(nibbles ? 'graze' : 'stand', dice.between(4, 9), nibbles ? 'graze' : 'mother', {
          until: parted,
        });
      } else yield follow(mother, dice.between(4, 8), 'mother', { behind: 0.06, side: 0.16, until });
    }
  }

  /** Three or four bounds round its mother, for nothing. */
  private *skipping(me: Being, mother: Being, same: () => boolean): Row {
    const turns = me.dice.chance(0.5) ? 1.3 : -1.3;
    let a = Math.atan2(me.y - mother.y, me.x - mother.x);
    for (let k = 0; k < 4 && same(); k++) {
      a += turns * me.dice.between(0.7, 1.2);
      const r = me.dice.between(0.5, 0.95);
      const at = { x: mother.x + Math.cos(a) * r, y: mother.y + Math.sin(a) * r };
      if (!this.town.ways.open(me.kind.walker, at.x, at.y) || this.town.taken(at.x, at.y, 0.08)) continue;
      yield go(at, 'play', { pace: 3.5, near: 0.15 });
    }
    yield stay('stand', me.dice.between(1, 3), 'stand', { until: () => !same() });
  }

  /** They stand side by side at the edge, as many as find room; the others wait until one has done. */
  private *toTheWater(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const bank = town.places.near('bank', place.x, place.y, me.dice, {
      reach: 5,
      by: 'herd',
      room: me.breadth,
      roam: 0.3,
      brink: 0,
    });
    const wait = this.roomAt(me, place, 2.2);
    if (!bank) {
      if (wait) yield go(wait, 'water', { near: 0.2 });
      yield stay('stand', 6, 'water', { until: () => !same() });
      return;
    }
    yield go(bank, 'water', { near: 0.12 });
    yield stay('drink', me.dice.between(4, 9), 'drink', { face: bank.face });
    // It makes room at once.
    if (wait) yield go(wait, 'aside', { near: 0.2, pace: 0.8 });
    while (same()) yield stay(resting(me, 0.5), me.dice.between(6, 16), 'rest', { until: () => !same() });
  }

  private *inTheShade(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const hot = town.weather.heat > 0;
    const wish = { reach: 5, by: 'herd' as const, room: me.room, roam: 0.3 };
    const near = hot ? town.places.near('shade', place.x, place.y, me.dice, wish) : null;
    // Not the shade behind the houses, to which it is a long way round.
    const clear = near && town.ways.line('herd', place.x, place.y, near.x, near.y, Number.POSITIVE_INFINITY);
    const shade = clear ? near : null;
    const spot = shade ?? this.roomAt(me, place, 1.8);
    const why = shade ? 'shade' : 'rest';
    if (spot) yield go(spot, why, { near: 0.15 });
    // The lazy lie down as soon as they are there, the lively stand about for a while yet, and get up sooner.
    const { lively } = me.temper;
    const until = (): boolean => !same();
    yield stay('stand', 1 + 9 * lively, why, { until });
    while (same()) {
      const act = resting(me, 0.55 + 0.35 * (1 - lively));
      const long = act === 'stand' ? me.dice.between(6, 14) : me.dice.between(16, 40) * (1.3 - 0.6 * lively);
      yield stay(act, long, why, { until });
    }
  }

  // ---------------------------------------------------------------- one for another

  /**
   * They know the people of the town: driven or in the pen they mind nobody, and at grass they look up when
   * somebody comes close. Only the young run, and then only a little way, to their mothers.
   */
  override startled(me: Being, by: Being, alarm: number): Row | 'calm' {
    if (by.company === this || me.step?.do !== 'stay' || alarm < Alarm.Flee || this.stage === 'pen')
      return 'calm';
    const mother = this.motherOf(me);
    return mother ? toMother(mother) : lifted(me);
  }

  /** When its time is over it is not seen to go off alone: it stays in the pen until nobody looks. */
  override *depart(me: Being): Row {
    const { building: b, town } = this;
    if (!b) yield* super.depart(me);
    else if (me.door && this.isBeast(me))
      yield stay(calm(me), STAYS_BEHIND, 'rest', { until: () => !town.inSight(me.x, me.y) });
    else yield goInto(b, 'home');
  }

  private isBeast(m: Being): boolean {
    return !PEOPLE.has(m.role);
  }

  /** How many of the beasts are not in the pen. */
  private get out(): number {
    return this.members.filter((m) => this.isBeast(m) && !m.door && !m.hidden).length;
  }

  /** How many are still on their way: to the gate and through it, or to the ground where they are to be. */
  private onTheWay(): number {
    const { stage, place } = this;
    if (this.turn === 0 || !place) return 0;
    return this.count(
      (m) =>
        this.isBeast(m) &&
        m.step?.do !== 'stay' &&
        m.step?.why === stage &&
        // Whoever goes about on its ground from bite to bite has long been there.
        (stage === 'pen' || m.door !== null || m.distanceTo(place.x, place.y) > THERE),
    );
  }

  private inPen(): number {
    return this.count((m) => this.isBeast(m) && m.door !== null);
  }

  /** The last of them on the way. */
  private hindmost(): Being | undefined {
    return this.farthest((m) => -this.along(m));
  }

  private stray(place: Spot): Being | undefined {
    const last = this.farthest((m) => m.distanceTo(place.x, place.y));
    return last && last.distanceTo(place.x, place.y) > SCATTER + 1.5 ? last : undefined;
  }

  private farthest(far: (m: Being) => number): Being | undefined {
    let last: Being | undefined;
    let most = Number.NEGATIVE_INFINITY;
    for (const m of this.members) {
      if (!this.isBeast(m) || m.leaving || m.door !== null) continue;
      const d = far(m);
      if (d <= most) continue;
      most = d;
      last = m;
    }
    return last;
  }

  override card(me: Being): Partial<BeingCard> {
    const n = this.count((m) => this.isBeast(m));
    if (me.role === 'herdsman') return { lines: [counted('herd.man', n)] };
    if (me.role === 'boy') return { lines: [line('herd.boy')] };
    if (me.role === 'dog') return { lines: [line('herd.dog'), ...ageOfOne(me)] };
    return { lines: [counted('herd', n), ...ageOfOne(me), ...this.particular(me)] };
  }

  /** Who leads through the gate, who lies down at once and who hardly at all: the grown ones. Which is the last varies. */
  private particular(me: Being): Words[] {
    const b = this.building;
    const grown = this.members.filter((m) => !m.leaving && GROWN.includes(m.role as Grown));
    if (!b || !grown.includes(me) || grown.length < 3) return [];
    // The bolder one is the nearer to the gate it lies, so it is every morning the same that goes first.
    const { x, y } = this.gate();
    const rank = (m: Being): number => {
      const bed = this.bedOf(m, b);
      return this.eager(m, -Math.hypot(bed.x - x, bed.y - y));
    };
    if (this.member('herdsman') && rank(me) === Math.max(...grown.map(rank)))
      return [{ key: 'life.temper.gate.first' }];
    return temperAmong(me, grown, { lively: 'lively.herd', lazy: 'lazy.herd' });
  }
}

function* lifted(me: Being): Row {
  yield stay('alert', me.dice.between(1.5, 3), 'alert');
}

/** The mother lifts her head towards her young one. */
function* answers(me: Being, young: Being): Row {
  yield stay('call', me.dice.between(1.8, 2.8), 'call', { face: towards(me, young) });
}

function* toMother(mother: Being): Row {
  yield follow(mother, 4, 'mother', { behind: 0, side: 0.25 });
}

export const HERDS: CompanyKind = {
  name: 'herds',
  ofBuildings: true,
  staffs: ['pasture'],
  sites: (town) => town.buildings('pasture').map((b) => b.id),
  found: (town, site, sort) => new Herd(town, site, sort),
};
