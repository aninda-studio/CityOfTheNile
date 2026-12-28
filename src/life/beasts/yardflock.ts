// SPDX-License-Identifier: GPL-3.0-or-later
//
// What goes out of a yard in the morning and comes home in the evening: the geese of an estate, in file
// before a man with a crook; tame cranes, their wings clipped, that pick up grain before the house and are
// always quarrelling; and pigs, which nobody minds: a sow and her string of piglets know the way to the heap
// of ash and home again by themselves. Through the heat they rest by the water or in the shade, and in the
// afternoon the man claps his hands, and the geese hasten to him. They feed for hours on one spot: so their clock
// goes slowly while they do.
//
// From the cards of goose, tamecrane and pig and from part 4 of docs/research/life/animals-kept.md; how many
// yards have them, the seconds and the distances are guesses.
import { type Building, Terrain } from '../../core/types';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { mps } from '../kinds/kind';
import { Alarm } from '../needs';
import type { Door, Spot } from '../places';
import { scatter } from '../scatter';
import { follow, go, goInto, type Row, stay, waitFor } from '../steps';
import { ageOfOne, counted, placeOf, temperAmong } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import {
  type Before,
  type Doing,
  type Food,
  GREEN,
  type Hours,
  hasABite,
  inFile,
  isDog,
  nextBite,
  oneOf,
  SOFT,
  setsOut,
  shareWith,
  towards,
  within,
} from './common';
import { type Ground, groundNear } from './grounds';
import { chosen, fromTemples, homes, isGreat, type KeptKind, leftBy, likelihood } from './keeps';
import { type Births, daysOld, from, inSeason, type Season } from './presence';

interface Young {
  readonly kind: string;
  /** Under which letter the table of the ages has it. */
  readonly as: KeptKind;
  readonly few: number;
  readonly many: number;
  /** One brood or litter is born in each of these times. */
  readonly births: readonly Births[];
  /** Tiles from one to the next in the string behind the mother. */
  readonly gap: number;
}

interface Yard {
  readonly name: string;
  readonly kind: string;
  /** How many go together, in the half of the year when there are most, and in the other. */
  readonly group: readonly [few: number, many: number];
  readonly fullest?: Season;
  readonly young?: Young;
  /** A man goes behind them; those without one find the way by themselves. */
  readonly keeper: boolean;
  readonly out: readonly Hours[];
  /** Where they look for their food, best first, and how far from the door. */
  readonly grounds: readonly Ground[];
  readonly reach: number;
  readonly least: number;
  /** Where they pass the heat of the day. */
  readonly noon: readonly Ground[];
  /** The ground on which they find something: nothing grows on a road, nor in the bed of a dry canal. */
  readonly food: Food;
  /** How far apart they feed, and how far behind one another they walk. */
  readonly spread: number;
  readonly gap: number;
  readonly feeds: readonly Doing[];
  readonly rests: readonly Doing[];
  /** The buildings that have such a yard; and at most one yard to so many homes, and never more than `most`. */
  readonly at: (town: Town) => readonly Building[];
  readonly each: number;
  readonly most: number;
}

/** Tiles between a pig and the next temple. */
const PIGS_FROM_TEMPLES = 8;
/** Of the homes at the edge of the place, those that let pigs run, against the letters of the table. */
const PIGS_AT_THE_EDGE = 0.36;

/** The man goes at 1.6 metres a second to keep up, and comes half a tile behind the last. */
const BRISK = mps(1.6);
const BEHIND = 0.55;
/** Tiles at most from where they fed to where they pass the heat. */
const NOON = 8;
/** To pass the heat they look within this part of the way first: geese walk slowly, and a hundred paces take them two minutes. */
const NEARER = [0.35, 0.6, 1] as const;
/** By how much each ground on the list is worth more to them than the next, where 1 is a place all covered with grass. */
const BETTER = 0.07;
/** And by how much luck counts, so that it is not the same place every morning. */
const LUCK = 0.2;
/** With less than this to eat it is only a place to stand about in. */
const BARREN = 0.2;
/** Seconds after which a handful of grain is eaten up and the man strews another. */
const HANDFUL: readonly [number, number] = [18, 36];
/** Where no ground will do they look again after so many seconds. */
const LATER = 8;
/** So many seconds at most they wait for one another before the door. */
const GATHERS = 45;
/** The young let their mother go so many tiles before they run after her. */
const APART = 0.45;
/** The first of the file looks round when the next is so many tiles behind, and waits for it so many seconds. */
const LAGS = 0.7;
/** How often, between two mouthfuls, the boldest of the cranes goes for another. */
const QUARRELS = 0.14;
const WAITS = 9;

/** The governor's house of the ages of the estates has geese or cranes for show, and often both. */
const forShow = (town: Town, b: Building): number => scatter(b.id, 76, town.seed);

/** Whether a home stands at the edge: land with nothing built near it within a few steps, wet or dry just now. */
function atTheEdge(town: Town, b: Building): boolean {
  const { map } = town.state;
  const { outX, outY } = town.places.door(b);
  for (let k = 0; k < 40; k++) {
    const r = Math.sqrt((k + 0.5) / 40) * 5;
    const i = town.land.tile(outX + Math.cos(k * 2.4) * r, outY + Math.sin(k * 2.4) * r);
    if (i >= 0 && map.terrain[i] !== Terrain.Water && town.land.quiet[i] >= 3) return true;
  }
  return false;
}

export const YARDS: readonly Yard[] = [
  {
    name: 'geese',
    kind: 'goose',
    group: [6, 11],
    young: {
      kind: 'gosling',
      as: 'gosling',
      few: 4,
      many: 8,
      births: [{ born: from(3, 1, 4, 20), stays: 50 }],
      gap: 0.075,
    },
    keeper: true,
    out: [
      [6, 11],
      [15, 18],
    ],
    grounds: ['bank', 'stubble', 'grass', 'grazing', 'open'],
    reach: 11,
    least: 2,
    noon: ['bank', 'shade'],
    food: SOFT,
    spread: 1.1,
    gap: 0.21,
    feeds: [
      ['graze', 5, 2.5, 7],
      ['peck', 3, 2, 5],
      ['alert', 1.2, 1, 3],
      ['preen', 0.8, 3, 7],
      ['call', 0.3, 0.8, 1.6],
    ],
    rests: [
      ['sleep', 5, 10, 26],
      ['preen', 2, 4, 9],
      ['stand', 2, 3, 9],
      ['alert', 1, 1.5, 3],
    ],
    at: (town) =>
      homes(town).filter((b) => {
        const great = isGreat(town, b);
        const likely = likelihood('goose', town.age, great);
        if (b.type === 'townCentre') return likely >= 0.1 && forShow(town, b) < 0.7;
        return (
          (great || (b.level ?? 1) >= 2) && chosen(town, b, 'geese', great ? likely : likely * leftBy(town))
        );
      }),
    each: 16,
    most: 3,
  },
  {
    name: 'cranes',
    kind: 'tamecrane',
    group: [4, 9],
    // They are caught on passage: the yard is fuller after October.
    fullest: from(10, 10, 4, 30),
    keeper: true,
    out: [
      [6, 10],
      [15, 18],
    ],
    grounds: ['open'],
    reach: 5,
    least: 1.4,
    noon: ['shade'],
    food: SOFT,
    spread: 1,
    gap: 0.3,
    feeds: [
      ['peck', 6, 1.5, 4],
      ['alert', 2, 1.5, 4],
      ['stand', 1, 2, 5],
      ['preen', 1, 3, 7],
      ['call', 0.4, 1, 2],
    ],
    rests: [
      ['stand', 4, 6, 16],
      ['sleep', 3, 10, 24],
      ['preen', 2, 4, 9],
      ['alert', 1, 2, 4],
    ],
    at: (town) =>
      homes(town).filter((b) => {
        const likely = likelihood('tamecrane', town.age, true);
        if (b.type === 'townCentre') return likely >= 0.1 && forShow(town, b) > 0.3;
        return isGreat(town, b) && chosen(town, b, 'cranes', likely);
      }),
    each: 24,
    most: 2,
  },
  {
    name: 'pigs',
    kind: 'pig',
    group: [1, 3],
    young: {
      kind: 'piglet',
      as: 'pig',
      few: 5,
      many: 8,
      births: [
        { born: from(2, 25, 4, 5), stays: 75 },
        { born: from(9, 25, 11, 5), stays: 75 },
      ],
      gap: 0.11,
    },
    keeper: false,
    out: [
      [6, 9.5],
      [16.5, 20.5],
    ],
    grounds: ['heap', 'marsh', 'stubble', 'rubbish', 'grass', 'open'],
    reach: 14,
    least: 1.5,
    noon: ['shade', 'bank'],
    food: SOFT,
    spread: 0.9,
    gap: 0.42,
    feeds: [
      ['root', 8, 4, 12],
      ['alert', 0.8, 1, 2.5],
      ['scratch', 0.6, 1.5, 3],
      ['shake', 0.3, 1.2, 1.6],
      ['call', 0.4, 0.8, 1.6],
    ],
    rests: [
      ['lie', 5, 15, 34],
      ['sleep', 4, 15, 34],
      ['scratch', 0.6, 1.5, 3],
    ],
    at: (town) =>
      homes(town).filter((b) => {
        const share = likelihood('pig', town.age, false) * PIGS_AT_THE_EDGE * leftBy(town);
        return (
          b.type === 'house' &&
          (b.level ?? 1) < 4 &&
          chosen(town, b, 'pigs', share) &&
          fromTemples(town, b) > PIGS_FROM_TEMPLES &&
          atTheEdge(town, b)
        );
      }),
    each: 9,
    most: 4,
  },
];

type Stage = 'home' | 'feed' | 'rest' | 'call';

/** What needs something under the bill or the snout. */
const EATS: ReadonlySet<string> = new Set(['graze', 'peck', 'root']);

export class YardFlock extends Company {
  stage: Stage = 'home';
  /** Rises with every change of mind, so that everybody sees that something new is on. */
  turn = 0;
  place: Spot | null = null;
  /** In which order they walk: made anew for every way, and kept until it is done, however the way may bend. */
  private file: readonly Being[] = [];
  /** Until when they do not look for another place, for there is none. */
  private later = 0;
  /** Nothing grows where they are now, as when the water stands on the fields: the man strews grain for them. */
  private fed = false;
  /** Who has come to the end of this way. */
  private readonly there = new Set<Being>();

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: Yard,
  ) {
    super(town, site, sort);
  }

  override muster(): void {
    const { habit, town, seed } = this;
    const b = this.building;
    if (!b || b.built < 1) return;
    const [few, many] = habit.group;
    const full = !habit.fullest || inSeason(town.day, [habit.fullest]) ? 1 : 0.6;
    this.keep('grown', habit.kind, Math.max(few * full, (few + (many - few) * scatter(seed, 72)) * full));
    const { young } = habit;
    if (young) {
      // Where the table has the young rare and the grown ones not, few yards have any.
      const great = isGreat(town, b);
      const grown = likelihood(habit.kind as KeptKind, town.age, great);
      const share = grown > 0 ? Math.min(1, likelihood(young.as, town.age, great) / grown) : 0;
      const some = scatter(seed, 73) < 0.7 * share;
      const litter = young.few + Math.floor(scatter(seed, 74) * (young.many - young.few + 1));
      // All of a brood have one birthday, and each time of the year its own.
      const birthday = (k: number): number => scatter(seed, 77, k);
      const k = Math.max(
        0,
        young.births.findIndex((births, i) => daysOld(town.day, births, birthday(i)) >= 0),
      );
      const births = young.births[k] as Births;
      this.keepYoung('young', young.kind, some ? litter : 0, births, () => birthday(k));
    }
    this.keep('keeper', 'herdsman', habit.keeper ? 1 : 0);
  }

  // ---------------------------------------------------------------- what they are all about

  /** Slowly while they feed and while they rest, once most of them are there. */
  override haste(): number {
    const { stage, there, file } = this;
    if (stage === 'home' || there.size * 2 <= file.length) return 1;
    return stage === 'rest' ? 0.5 : 0.35;
  }

  /** The young come out with their mother one morning, and one evening they are gone in with her for the last time. */
  protected override joins(role: string): boolean {
    return role !== 'young' || this.members.every((m) => m.role !== 'grown' || m.hidden);
  }
  protected override parts(me: Being): boolean {
    return me.role !== 'young' || me.hidden || !this.building;
  }

  override think(): void {
    const { stage, place, town } = this;
    const wanted = this.stageNow();
    if (wanted !== stage) this.turnTo(wanted);
    else if (place && stage !== 'home' && !town.dry(place.x, place.y)) this.turnTo(stage);
  }

  private stageNow(): Stage {
    const { clock, habit } = this;
    if (within(clock, habit.out)) {
      const calls = this.stage === 'feed' || this.stage === 'call';
      return habit.keeper && calls && clock.between(16, 17) ? 'call' : 'feed';
    }
    const first = habit.out[0]?.[0] ?? 6;
    const last = habit.out[habit.out.length - 1]?.[1] ?? 18;
    return clock.between(first, last) ? 'rest' : 'home';
  }

  private turnTo(stage: Stage): void {
    const { town } = this;
    if (stage !== 'home' && town.seconds < this.later) return;
    let place = this.findPlace(stage);
    if (!place) {
      this.later = town.seconds + LATER;
      // Nowhere a dry spot, and none here: then they go in.
      const { place: here, gate } = this;
      if (this.stage === 'home' || !here || !gate || town.dry(here.x, here.y)) return;
      stage = 'home';
      place = { x: gate.outX, y: gate.outY, face: gate.face };
    } else this.later = 0;
    this.stage = stage;
    this.place = place;
    this.fed = stage === 'feed' && this.habit.keeper && this.eatable(place) < BARREN;
    this.turn++;
    this.file = this.inOrder(place);
    this.there.clear();
    for (const m of this.members) {
      // Whoever sleeps or feeds notices it one after another.
      if (m.role === 'keeper' || stage === 'call' || m.step?.do !== 'stay') town.thinkAgain(m);
    }
  }

  private findPlace(stage: Stage): Spot | null {
    const { town, dice, habit, place } = this;
    const { gate } = this;
    if (!gate) return null;
    const before = { x: gate.outX, y: gate.outY, face: gate.face };
    if (stage === 'home') return before;
    if (stage === 'call') {
      const man = this.member('keeper');
      return man && !man.hidden && !man.door ? { x: man.x, y: man.y, face: man.heading } : place;
    }
    if (stage === 'feed') return this.toEat(before);
    // Mostly to the best that there is, and farther only where there is nothing near.
    const { noon } = habit;
    const at = place ?? before;
    const first = dice.chance(0.7) ? 0 : Math.floor(dice.roll() * noon.length);
    const wish = { by: 'person', roam: 0.2, room: 0.2, afoot: true } as const;
    for (const part of NEARER)
      for (let k = 0; k < noon.length; k++) {
        const ground = noon[(first + k) % noon.length] as Ground;
        const spot = groundNear(town, ground, at.x, at.y, dice, { ...wish, reach: NOON * part });
        if (spot && town.dry(spot.x, spot.y)) return spot;
      }
    return [at, before].find((spot) => town.dry(spot.x, spot.y)) ?? null;
  }

  /** Where there is most to eat, the whole of their way being worth as much as all of that. */
  private toEat(door: Spot): Spot | null {
    const { town, dice, habit } = this;
    const { grounds, reach, least } = habit;
    let best: Spot | null = null;
    let most = Number.NEGATIVE_INFINITY;
    for (const [k, ground] of grounds.entries()) {
      const wish = { reach, least, by: 'person', roam: 0.4, room: 0.2, afoot: true } as const;
      const spot = groundNear(town, ground, door.x, door.y, dice, wish);
      if (!spot || !town.dry(spot.x, spot.y)) continue;
      const far = town.ways.afoot(town.land.tile(spot.x, spot.y)) / reach;
      const grass = this.eatable(spot);
      const value = grass - far - k * BETTER + LUCK * dice.roll() - (grass < BARREN ? 1 : 0);
      if (value <= most) continue;
      most = value;
      best = spot;
    }
    return best;
  }

  /** How much there is to eat round a point: 1 where all is grass, half as much on bare ground. */
  private eatable(at: Spot): number {
    const { food, spread } = this.habit;
    return (shareWith(this.town, food, at, spread) + shareWith(this.town, GREEN, at, spread)) / 2;
  }

  private get gate(): Door | null {
    const b = this.building;
    return b ? this.town.places.door(b) : null;
  }

  override *live(me: Being): Row {
    const { stage, place, turn } = this;
    const same = (): boolean => this.turn === turn;
    if (me.role === 'keeper') yield* this.minds(me, same);
    else if (stage === 'home' || !place) yield* this.home(me, same);
    else {
      if (me.skips > 0) yield go(this.spotAt(me, place), stage, { near: 0.1, by: 'person' });
      else yield* this.toThePlace(me, place, same);
      if (!same()) return;
      if (me.role === 'young') yield* this.byTheMother(me, same);
      else if (stage === 'rest') yield* this.atRest(me, place, same);
      else yield* this.atFeed(me, place, same);
    }
  }

  // ---------------------------------------------------------------- the man

  /** Behind the last of them on the way; then he leans on his crook and has his eye on them. */
  private *minds(me: Being, same: () => boolean): Row {
    const { stage, place, building: b } = this;
    const { dice } = me;
    if (!b) return;
    if (stage === 'home' || !place) {
      if (!me.hidden) {
        yield* this.drives(same);
        yield waitFor(() => !same() || this.count((m) => m !== me && !m.hidden) === 0, 30, 'lean', 'gate');
        if (!same()) return;
        yield goInto(b, 'home');
      }
      yield waitFor(() => !same(), 60, 'sleep', 'sleep');
      return;
    }
    if (stage === 'call') {
      // They know it, and come running with their wings half open.
      yield stay('clap', dice.between(2.5, 4), 'call');
      yield stay('pour', dice.between(3, 5), 'feed');
    } else {
      if (me.hidden) yield waitFor(() => !same() || this.indoors === 0, GATHERS, 'stand', 'gate');
      if (me.skips === 0) yield* this.drives(same);
      if (!same()) return;
      yield go(this.beside(place), stage, { near: 0.2 });
    }
    let eaten = Number.NEGATIVE_INFINITY;
    while (same()) {
      const stray = stage === 'feed' ? this.strayed(place) : undefined;
      if (stray) yield follow(stray, 4, 'drive', { behind: BEHIND, towards: place });
      if (this.fed && this.town.seconds >= eaten) {
        yield stay('pour', dice.between(3, 5), 'feed');
        eaten = this.town.seconds + dice.between(...HANDFUL);
      }
      yield stay(dice.chance(0.55) ? 'lean' : 'squat', dice.between(7, 18), 'mind', { until: () => !same() });
      if (same() && dice.chance(0.3)) yield go(this.beside(place), 'mind', { near: 0.2, pace: 0.7 });
    }
  }

  private *drives(same: () => boolean): Row {
    yield waitFor(() => !same() || this.hindmost() !== undefined, 8, 'stand', 'drive');
    for (let k = 0; k < 30 && same(); k++) {
      const whom = this.hindmost();
      if (!whom) return;
      yield follow(whom, 5, 'drive', {
        behind: BEHIND,
        until: () => !same() || !setsOut(whom),
        most: BRISK,
      });
    }
  }

  /** Who goes last of all that are still on their way: the smallest of the young, if there are any. */
  private hindmost(): Being | undefined {
    return [...this.file, ...this.young].filter((m) => this.onTheWay(m) && setsOut(m)).pop();
  }

  private onTheWay(m: Being): boolean {
    return !m.hidden && !m.leaving && !m.gone && !this.there.has(m);
  }

  /** One that has wandered off while they feed. */
  private strayed(place: Spot): Being | undefined {
    const far = this.habit.spread + 1.4;
    return this.file.find((m) => !m.hidden && !m.leaving && m.distanceTo(place.x, place.y) > far);
  }

  /** At their rim, facing them. */
  private beside(place: Spot): Spot {
    const { town, dice, habit } = this;
    for (let k = 0; k < 8; k++) {
      const a = dice.roll() * Math.PI * 2;
      const r = habit.spread + 0.35;
      const [x, y] = [place.x + Math.cos(a) * r, place.y + Math.sin(a) * r];
      if (town.ways.open('person', x, y) && town.dry(x, y) && !town.taken(x, y, 0.15))
        return { x, y, face: a + Math.PI };
    }
    return place;
  }

  // ---------------------------------------------------------------- on the way

  private get young(): Being[] {
    return this.members.filter((m) => m.role === 'young' && !m.leaving).sort((a, b) => a.n - b.n);
  }

  /** How many of the beasts are still indoors or in the door. */
  private get indoors(): number {
    return this.count((m) => m.role !== 'keeper' && !m.leaving && (m.hidden || m.door !== null));
  }

  /** The nearest to the goal goes first, those that are still indoors come after it, and a mother with her young last. */
  private inOrder(place: Spot): Being[] {
    const grown = this.members.filter((m) => m.role === 'grown' && !m.leaving);
    const mother = this.count((m) => m.role === 'young') > 0 ? this.member('grown') : undefined;
    const rank = (m: Being): number =>
      m === mother ? 2000 : m.hidden ? 1000 + m.n : m.distanceTo(place.x, place.y);
    return grown.sort((a, b) => rank(a) - rank(b));
  }

  /** Whom one goes behind: the next before it that is not there yet. */
  private before(me: Being): Being | undefined {
    const { file } = this;
    const ahead = file.slice(0, Math.max(0, file.indexOf(me)));
    return ahead.filter((m) => this.onTheWay(m)).pop();
  }

  /** In at the door one behind the other, and out of sight until the morning. */
  private *home(me: Being, same: () => boolean): Row {
    const { place, building: b } = this;
    if (!b) return;
    if (!me.hidden) {
      if (place && this.stage === 'home') yield* this.inRow(me, place, same);
      if (!same()) return;
      yield goInto(b, 'home');
    }
    yield waitFor(() => !same(), 60, 'sleep', 'sleep');
  }

  private *toThePlace(me: Being, place: Spot, same: () => boolean): Row {
    const { town, stage, habit, gate } = this;
    if ((me.hidden || me.door) && gate) {
      // One after another through the door, the young last.
      const { young } = this;
      const row = [...this.file, ...young];
      const next = row[row.indexOf(me) - 1];
      const clear = (next?.length ?? 0) * 0.5 + me.length * 0.5 + 0.05;
      const free = (): boolean =>
        !next || next.leaving || (!next.hidden && next.distanceTo(gate.x, gate.y) > clear);
      yield waitFor(() => !same() || free(), GATHERS, 'stand', 'gate');
      if (!same()) return;
      // They gather before it, and set out when all are there.
      const [x, y] = [gate.outX - Math.cos(gate.face) * 0.45, gate.outY - Math.sin(gate.face) * 0.45];
      const spot = town.spotAround(me, x, y, 0.55, 0.01) ?? { x: gate.outX, y: gate.outY };
      yield go(spot, 'gather', { near: 0.06, by: 'person' });
      yield waitFor(() => !same() || this.indoors === 0, GATHERS, 'alert', 'gather');
      if (!same()) return;
    }
    if (stage === 'call') {
      // As quickly as their feet carry them.
      yield waitFor(() => !same(), me.dice.between(0.2, 1.6), 'alert', 'call');
      if (same()) yield go(this.spotAt(me, place, 0.6), 'call', { near: 0.1, pace: 2, by: 'person' });
      return;
    }
    if (me.distanceTo(place.x, place.y) > habit.spread + 0.5) yield* this.inRow(me, place, same);
    else this.there.add(me);
  }

  /** In file to a point; each goes to a place of its own when that is near. */
  private *inRow(me: Being, to: Spot, same: () => boolean): Row {
    const { stage, habit, there } = this;
    const near = stage === 'home' ? 0.6 : habit.spread;
    if (me.role === 'young') {
      // Their way ends where hers does.
      const mother = this.member('grown');
      const arrived = (): boolean => !same() || !mother || mother.hidden || there.has(mother);
      yield* this.inAString(me, () => arrived() || me.distanceTo(to.x, to.y) < near * 0.5);
    } else {
      const arrived = (): boolean => !same() || me.distanceTo(to.x, to.y) < near;
      const before = (): Before | null => {
        const whom = this.before(me);
        return whom ? { whom, behind: habit.gap, side: 0 } : null;
      };
      yield* inFile(me, stage, arrived, before, 0.5);
      const goal = stage === 'home' ? to : this.spotAt(me, to);
      if (!arrived()) yield go(goal, stage, { near: 0.2, by: 'person', waits: this.looksRound(me) });
    }
    if (same()) there.add(me);
  }

  /** Whoever goes first stands when the next one lags behind, but not for ever. */
  private looksRound(me: Being): () => boolean {
    const { town } = this;
    let since = -1;
    return () => {
      const next = this.file.find((m) => m !== me && this.onTheWay(m));
      if (!next || me.distanceTo(next.x, next.y) < LAGS) {
        since = -1;
        return false;
      }
      if (since < 0) since = town.seconds;
      return town.seconds - since < WAITS;
    };
  }

  private spotAt(
    me: Being,
    place: Spot,
    radius = this.habit.spread,
    food: Food | null = null,
  ): { x: number; y: number } {
    return this.town.spotAround(me, place.x, place.y, radius, 0.02, food) ?? place;
  }

  // ---------------------------------------------------------------- feeding and resting

  private *atFeed(me: Being, place: Spot, same: () => boolean): Row {
    const { town, habit, stage } = this;
    const { dice } = me;
    const until = (): boolean => !same();
    // The grain that is poured out for them lies wherever the man stands.
    const food = stage === 'call' || this.fed ? null : habit.food;
    const spread = food ? habit.spread : 0.55;
    while (same()) {
      if (habit.name === 'cranes' && dice.chance(QUARRELS * me.temper.bold)) yield* this.quarrels(me);
      const [wanted, , least, most] = oneOf(dice, habit.feeds);
      if (food && EATS.has(wanted) && !hasABite(me, town, food)) {
        yield go(nextBite(me, town, food) ?? this.spotAt(me, place, spread, food), 'feed', { near: 0.05 });
        if (!hasABite(me, town, food)) yield stay('alert', dice.between(1, 3), 'look', { until });
        continue;
      }
      // On bare ground there is no grass to graze, but a grain here and there.
      const act = wanted === 'graze' && !hasABite(me, town, GREEN) ? 'peck' : wanted;
      yield stay(act, dice.between(least, most), act, { until });
      if (!same()) return;
      const far = me.distanceTo(place.x, place.y) > spread + 0.25;
      const next = far
        ? this.spotAt(me, place, spread, food)
        : dice.chance(0.6)
          ? nextBite(me, town, food)
          : null;
      if (next) yield go(next, act, { pace: far ? 0.9 : 0.6, near: 0.05 });
    }
  }

  private *atRest(me: Being, place: Spot, same: () => boolean): Row {
    const { dice } = me;
    const until = (): boolean => !same();
    const wet = this.near(me, 'shallows', 1.6, { room: 0.05 });
    const water = wet && this.near(me, 'bank', 2.5, { room: 0.05, brink: true });
    if (water) {
      yield go(water, 'drink', { near: 0.05 });
      yield stay('drink', dice.between(2.5, 5), 'drink', { until });
      if (!same()) return;
      // They lie up the bank, not with their feet in the water.
      yield go(this.spotAt(me, place), 'rest', { near: 0.08, pace: 0.7 });
    }
    while (same()) {
      const [act, , least, most] = oneOf(dice, this.habit.rests);
      yield stay(act, dice.between(least, most), 'rest', { until });
    }
  }

  /** "Always fighting": one runs at another, and that one gives way. */
  private *quarrels(me: Being): Row {
    const other = this.members.find(
      (m) =>
        m !== me && m.role === 'grown' && !m.hidden && m.step?.do === 'stay' && me.distanceTo(m.x, m.y) < 1.3,
    );
    if (!other) return;
    const far = me.distanceTo(other.x, other.y);
    const part = Math.max(0, 1 - 0.26 / far);
    this.town.interrupt(other, givesWay(this.town, other, me));
    yield go({ x: me.x + (other.x - me.x) * part, y: me.y + (other.y - me.y) * part }, 'quarrel', {
      pace: 2.2,
      near: 0.05,
    });
    yield stay('peck', 0.7, 'quarrel', { face: towards(me, other) });
    yield stay('call', me.dice.between(0.8, 1.6), 'quarrel');
  }

  // ---------------------------------------------------------------- the young

  /** The first behind its mother, and each other one behind the one before it. */
  private *inAString(me: Being, there: () => boolean): Row {
    const before = me.n > 0 ? this.member('young', me.n - 1) : this.member('grown');
    const gap = (this.habit.young?.gap ?? 0.1) + (me.n === 0 ? 0.08 : 0);
    if (!before) return;
    for (let k = 0; k < 40 && !there() && !before.hidden; k++) {
      if (!setsOut(before)) yield waitFor(() => there() || setsOut(before), 3, 'stand', 'mother');
      yield follow(before, me.dice.between(2, 4), 'mother', {
        behind: gap,
        side: me.dice.between(-0.02, 0.02),
        until: there,
      });
    }
  }

  /** A place at the belly of a mother that lies, so many places from its middle; none where there is water or a wall. */
  private atHerSide(me: Being, mother: Being, side: number, k: number): { x: number; y: number } | null {
    const { town } = this;
    const along = k * 0.045;
    const off = mother.breadth * 0.5 + me.length * 0.5 + 0.015;
    const [c, s] = [Math.cos(mother.heading), Math.sin(mother.heading)];
    const at = { x: mother.x + c * along - s * side * off, y: mother.y + s * along + c * side * off };
    return town.ways.open(me.kind.walker, at.x, at.y) && town.dry(at.x, at.y) ? at : null;
  }

  /** Never far from her: they pick about where she feeds, and lie against her when she lies. */
  private *byTheMother(me: Being, same: () => boolean): Row {
    const { dice } = me;
    const { stage, habit, town } = this;
    const mother = this.member('grown');
    if (!mother) {
      yield stay('stand', 4, 'stand', { until: () => !same() });
      return;
    }
    const pigs = habit.name === 'pigs';
    while (same() && !mother.leaving) {
      const lies = ['lie', 'sleep', 'down'].includes(mother.actName);
      if (lies) {
        // In a row at her belly, on the side where there is room for them.
        const liked = scatter(this.seed, 75) < 0.5 ? 1 : -1;
        const side = this.atHerSide(me, mother, liked, 0) ? liked : -liked;
        const at = this.atHerSide(me, mother, side, me.n - this.young.length / 2 + 0.5);
        if (!at) {
          yield stay('sleep', dice.between(4, 9), 'rest', { until: () => !same() || setsOut(mother) });
          continue;
        }
        if (me.distanceTo(at.x, at.y) > 0.07) yield go(at, 'mother', { near: 0.03, pace: 1.3 });
        yield stay(
          pigs && dice.chance(0.6) ? 'drink' : 'sleep',
          dice.between(8, 20),
          pigs ? 'suck' : 'rest',
          {
            face: mother.heading - (Math.PI / 2) * side,
            until: () => !same() || setsOut(mother),
          },
        );
        continue;
      }
      const apart = (): boolean => !same() || me.distanceTo(mother.x, mother.y) > APART;
      if (apart()) {
        // When she goes far they go in a string behind her; to where she feeds each runs by itself.
        const far = (): boolean =>
          setsOut(mother) && (mother.step?.do !== 'go' || (mother.step.pace ?? 1) > 0.8);
        if (far())
          yield* this.inAString(me, () => !same() || !far() || me.distanceTo(mother.x, mother.y) < 0.2);
        const near = town.spotAround(me, mother.x, mother.y, 0.3, 0);
        if (near && same()) yield go(near, 'mother', { near: 0.03, pace: dice.between(1.2, 2) });
      }
      const finds = stage === 'call' || this.fed || hasABite(me, town, habit.food);
      const act = stage === 'rest' ? 'sleep' : !finds || dice.chance(0.2) ? 'alert' : pigs ? 'root' : 'peck';
      yield stay(act, dice.between(2, 6), act, { until: apart });
      const next = !apart() && stage !== 'rest' && dice.chance(0.6) ? nextBite(me, town, habit.food) : null;
      if (next) yield go(next, act, { pace: dice.between(0.7, 1.4), near: 0.03 });
    }
  }

  // ---------------------------------------------------------------- others

  /** They know the people of the place. On the way nothing turns them aside; at their food they do not let themselves be trodden on. */
  override startled(me: Being, by: Being, alarm: number): Row | 'calm' | null {
    if (by.company === this || me.role === 'keeper' || setsOut(me)) return 'calm';
    return alarm < (isDog(by) ? Alarm.Go : Alarm.Flee) ? 'calm' : givesWay(this.town, me, by);
  }

  override *depart(me: Being): Row {
    const b = this.building;
    if (b) yield goInto(b, 'home');
    else yield* super.depart(me);
  }

  override card(me: Being): Partial<BeingCard> {
    const b = this.building;
    if (!b) return {};
    const { kind } = this.habit;
    const grown = this.members.filter((m) => m.role === 'grown');
    const n = this.count((m) => m.role === 'grown');
    if (me.role === 'keeper') return { lines: [counted(`keeper.${kind}`, n, placeOf(b))] };
    if (me.role === 'young')
      return {
        lines: [
          counted(
            'young',
            this.count((m) => m.role === 'young'),
          ),
        ],
      };
    const lines = [counted('yard', n, placeOf(b)), ...ageOfOne(me)];
    if (kind === 'tamecrane') lines.push(...temperAmong(me, grown, { bold: 'bold.crane' }));
    return { lines };
  }
}

/** A few quick steps, and a look back. */
function* givesWay(town: Town, me: Being, by: Being): Row {
  const to = town.awayFrom(me, by, 0.6);
  if (to) yield go(to, 'aside', { pace: 2, near: 0.1 });
  me.gotAway();
  yield stay('alert', me.dice.between(1, 2.5), 'alert', { face: towards(me, by) });
}

export const YARD_FLOCKS: readonly CompanyKind[] = YARDS.map((habit) => ({
  name: habit.name,
  ofBuildings: true,
  sites: (town) => {
    const most = Math.min(habit.most, Math.ceil(homes(town).length / habit.each));
    return habit
      .at(town)
      .slice(0, most)
      .map((b) => b.id);
  },
  found: (town, site, sort) => new YardFlock(town, site, sort, habit),
}));
