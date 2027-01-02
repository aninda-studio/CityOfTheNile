// SPDX-License-Identifier: GPL-3.0-or-later
//
// The smallest that one still sees: the lizard at the foot of a sunny wall, the rat of the fields on the paths
// that it has bitten through the grass, the mouse that runs along the granary by night. They are everywhere, and
// from afar nobody sees them. So only those are told who live where one is looking from near by, and each of
// them keeps to a few steps round its hole.
//
// From the cards and part 4 of docs/research/life/animals-wild.md; seconds, and how many there are to a piece of
// ground, are guesses.
import type { Building, BuildingId } from '../../core/types';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { kindOf } from '../kinds';
import { Alarm } from '../needs';
import type { What } from '../places';
import { go, type Row, stay } from '../steps';
import { line, OF_THE_WILD, temperAmong } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import type { Why } from '../whys';
import { type Hours, towards, within } from './common';
import { atTheWall, type Ground, groundNear } from './grounds';
import { from, inSeason, type Season, shareOf } from './presence';

/** The lizard lies in the sun, dashes, stops dead; the rat runs from one of its holes to another; the mouse keeps to the wall. */
type Manner = 'basks' | 'paths' | 'wall';

interface SmallHabit {
  readonly kind: string;
  readonly manner: Manner;
  /** So many tiles in sight for each of them, and the most of them at a time. */
  readonly each: number;
  readonly most: number;
  /** Where it has its hole: at the walls of such buildings in so many cases of a hundred, else on such ground. */
  readonly walls: number;
  readonly houses: readonly BuildingId[];
  readonly grounds: readonly What[];
  /** When it is about, and the times at which it is hardly ever still. */
  readonly out: (day: number) => readonly Hours[];
  readonly best: readonly Hours[];
  /** The part of the year in which few of them are to be seen. */
  readonly few?: Season;
}

const SUMMER: Season = from(4, 1, 10, 31);

const HABITS: readonly SmallHabit[] = [
  {
    kind: 'lizard',
    manner: 'basks',
    each: 13,
    most: 9,
    walls: 65,
    houses: [
      'house',
      'granary',
      'bakery',
      'storehouse',
      'townCentre',
      'court',
      'shrine',
      'temple',
      'mastaba',
    ],
    grounds: ['high', 'road', 'bank', 'desertEdge', 'cliff'],
    // In the hot months it shuns the noon; in winter it is out only while the sun is high.
    out: (day) =>
      inSeason(day, [SUMMER])
        ? [
            [7, 11],
            [15, 18],
          ]
        : [[10, 15]],
    best: [[7, 18]],
    few: from(12, 1, 1, 31),
  },
  {
    kind: 'rat',
    manner: 'paths',
    each: 45,
    most: 4,
    walls: 0,
    houses: [],
    grounds: ['growing', 'ripe', 'stubble', 'high', 'bank', 'heap'],
    out: () => [[4.5, 21]],
    best: [
      [4.5, 7.5],
      [16, 21],
    ],
  },
  {
    kind: 'mouse',
    manner: 'wall',
    each: 26,
    most: 5,
    walls: 85,
    houses: ['granary', 'house', 'bakery', 'storehouse'],
    grounds: ['stubble', 'ripe', 'heap'],
    out: () => [[19, 5]],
    best: [[19, 5]],
  },
];

/** From this length on the screen on, in device pixels, one of them is worth having. */
const SEEN_FROM = 3.2;
/** Faster than any of them can run: it goes as fast as it can. */
const FULL_SPEED = 40;
/** Tiles round its hole in which it stays; and the longest way that it runs without a stop, about three metres. */
const ROUND = 1.1;
const DASH = 0.62;
/** Nearer than half a metre it does not run past a foot. */
const PASSES = 0.11;

/** Where one of them lives. */
interface Hole {
  x: number;
  y: number;
  /** Along the wall at whose foot it is; NaN where there is none. */
  along: number;
  /** The other mouth of it, or another hole: null until one has been looked for. */
  other: { x: number; y: number } | null;
}

export class Small extends Company {
  private readonly holes = new Map<Being, Hole>();

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: SmallHabit,
  ) {
    super(town, site, sort);
  }

  override muster(): void {
    const { habit, town } = this;
    const { tile } = town.somewhereInSight(this.dice);
    const near = tile * kindOf(habit.kind).length >= SEEN_FROM;
    const thin = habit.few && inSeason(town.day, [habit.few]) ? 0.2 : 1;
    const n = near ? Math.min(habit.most, Math.ceil((town.tilesInSight / habit.each) * thin)) : 0;
    this.keep('grown', habit.kind, n);
  }

  private until = 0;

  /** Now and then it is seen to who has been left behind by the eye that looks on. */
  override think(seconds: number): void {
    this.until -= seconds;
    if (this.until > 0) return;
    this.until = 1.5;
    this.muster();
    for (const me of this.members) {
      if (me.leaving || me.seen) continue;
      const hole = this.holes.get(me);
      if (hole && this.town.inSight(hole.x, hole.y)) continue;
      if (this.moveIn(me)) this.town.thinkAgain(me);
    }
    if (this.holes.size > this.members.length)
      for (const me of this.holes.keys()) if (me.gone) this.holes.delete(me);
  }

  get out(): boolean {
    return within(this.clock, this.habit.out(this.town.day));
  }

  override arrive(me: Being): void {
    if (!this.moveIn(me)) this.town.putUnder(me, 0.5, 0.5);
  }

  /** Nobody sees it go: it is down in its hole, or gets there. */
  override *depart(me: Being): Row {
    if (!me.holed) yield* this.home(me, 'den');
    yield stay('under', 0.4, 'den');
  }

  // ---------------------------------------------------------------- its hole

  /** Gives it a hole somewhere in sight, and puts it there. */
  private moveIn(me: Being): boolean {
    const { town } = this;
    for (let k = 0; k < 8; k++) {
      const { x, y } = town.somewhereInSight(me.dice);
      const hole = this.holeNear(me, x, y, 7);
      if (!hole || !town.inSight(hole.x, hole.y)) continue;
      this.holes.set(me, hole);
      town.putUnder(me, hole.x, hole.y);
      return true;
    }
    return false;
  }

  private holeNear(me: Being, x: number, y: number, reach: number): Hole | null {
    const { town, habit } = this;
    const { dice } = me;
    if (dice.roll() * 100 < habit.walls) {
      const house = this.houseNear(me, x, y, reach);
      const spots = house ? atTheWall(town, house, me.kind.walker) : [];
      const at = spots.length > 0 ? dice.pick(spots) : null;
      if (at && this.free(me, at)) return { x: at.x, y: at.y, along: at.along, other: null };
    }
    const ground = dice.pick(habit.grounds) as Ground;
    const at = groundNear(town, ground, x, y, dice, { reach, roam: 0.9, by: me.kind.walker });
    const good = at && this.free(me, at) && town.dry(at.x, at.y);
    return good ? { x: at.x, y: at.y, along: Number.NaN, other: null } : null;
  }

  private houseNear(me: Being, x: number, y: number, reach: number): Building | null {
    const near: Building[] = [];
    for (const type of this.habit.houses)
      for (const b of this.town.buildings(type))
        if (b.built >= 1 && Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y) < reach) near.push(b);
    return near.length > 0 ? me.dice.pick(near) : null;
  }

  /** Two of them never share a hole. */
  private free(me: Being, at: { x: number; y: number }): boolean {
    for (const [other, hole] of this.holes)
      if (other !== me && Math.hypot(hole.x - at.x, hole.y - at.y) < 0.3) return false;
    return true;
  }

  private good(me: Being, at: { x: number; y: number }): boolean {
    return this.town.dry(at.x, at.y) && this.town.ways.open(me.kind.walker, at.x, at.y);
  }

  /** The hole it has; another near by when the water has come over it or somebody has built there. */
  private holeOf(me: Being): Hole | null {
    const hole = this.holes.get(me);
    if (hole && this.good(me, hole)) return hole;
    const next = this.holeNear(me, me.x, me.y, 9);
    if (next) this.holes.set(me, next);
    else this.holes.delete(me);
    return next;
  }

  /** Into the nearer of its holes: in dashes with a look round between them, or as fast as it can. */
  private *home(me: Being, why: Why): Row {
    const hole = this.holeOf(me);
    if (!hole) return;
    const nearer = nearerOf(me, hole);
    const { x, y } = nearer;
    for (let left = me.distanceTo(x, y); why !== 'flee' && left > DASH; left = me.distanceTo(x, y)) {
      const part = Math.min(me.dice.between(0.4, 0.75), DASH / left);
      const at = { x: me.x + (x - me.x) * part, y: me.y + (y - me.y) * part };
      if (!this.good(me, at)) break;
      yield go(at, why, { pace: FULL_SPEED, near: 0.03 });
      yield stay('alert', me.dice.between(0.4, 1.2), 'look');
    }
    if (me.distanceTo(x, y) > 0.03) yield go(nearer, why, { pace: FULL_SPEED, near: 0.02 });
  }

  // ---------------------------------------------------------------- its day

  override *live(me: Being): Row {
    const { habit, town } = this;
    const { dice } = me;
    const hole = this.holeOf(me);
    if (!hole) {
      yield stay('under', 6, 'den');
      return;
    }
    if (!this.out) {
      if (!me.holed) yield* this.home(me, 'den');
      yield stay('under', 40, 'den', { until: () => this.out });
      return;
    }
    // Nobody comes up at once: first it listens.
    if (me.holed) {
      const busy = within(this.clock, habit.best);
      yield stay('under', busy ? dice.between(1, 9) : dice.between(12, 40), 'den', {
        until: () => !this.out,
      });
      if (!this.out || town.taken(me.x, me.y, 0.12)) return;
      yield stay('alert', dice.between(0.8, 2.5), 'look');
    }
    if (habit.manner === 'basks') yield* this.basks(me, hole);
    else if (habit.manner === 'paths') yield* this.runsItsPaths(me, hole);
    else yield* this.alongTheWall(me, hole);
  }

  /** A point a dash away, straight on, from which it is also straight on home: along the wall if there is one, else anywhere. */
  private dash(me: Being, hole: Hole, least: number, most: number): { x: number; y: number } | null {
    const { dice } = me;
    const wall = !Number.isNaN(hole.along);
    for (let k = 0; k < 8; k++) {
      const a = wall
        ? hole.along + (dice.chance(0.5) ? Math.PI : 0) + dice.between(-0.14, 0.14)
        : dice.between(-Math.PI, Math.PI);
      const r = dice.between(least, most);
      const at = { x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r };
      if (Math.hypot(at.x - hole.x, at.y - hole.y) > ROUND || !this.good(me, at)) continue;
      const { ways } = this.town;
      const { walker } = me.kind;
      if (!ways.hop(walker, me.x, me.y, at.x, at.y) || !ways.hop(walker, at.x, at.y, hole.x, hole.y))
        continue;
      if (ways.cost(walker, at.x, at.y) < 60 && !this.town.taken(at.x, at.y, 0.06)) return at;
    }
    return null;
  }

  /** Flat on the warm ground; then one to three metres so fast that one hardly sees it, a dead stop, a look, and on. */
  private *basks(me: Being, hole: Hole): Row {
    const { dice } = me;
    yield stay('lie', dice.between(5, 16), 'sun', { until: () => !this.out });
    for (let k = 1 + Math.floor(dice.roll() * 4); k > 0 && this.out; k--) {
      const to = this.dash(me, hole, 0.2, DASH);
      if (!to) break;
      yield go(to, 'dash', { pace: FULL_SPEED, near: 0.02 });
      yield stay(dice.chance(0.4) ? 'alert' : 'stand', dice.between(0.5, 2.4), 'look');
    }
    if (dice.chance(0.25)) {
      yield* this.home(me, 'den');
      yield stay('under', dice.between(4, 15), 'den');
    }
  }

  /** From one hole to the next, always the same way, with a stop to gnaw where it is covered. */
  private *runsItsPaths(me: Being, hole: Hole): Row {
    const { dice } = me;
    hole.other ??= this.otherHole(me, hole);
    const { other } = hole;
    if (dice.chance(0.6)) yield stay('graze', dice.between(3, 9), 'gnaw', { until: () => !this.out });
    if (!other) {
      const to = this.dash(me, hole, 0.2, 0.7);
      if (to) yield go(to, 'path', { pace: FULL_SPEED, near: 0.03 });
      yield stay('graze', dice.between(3, 8), 'gnaw');
      yield* this.home(me, 'path');
    } else {
      const to = me.distanceTo(hole.x, hole.y) < me.distanceTo(other.x, other.y) ? other : hole;
      const half = { x: (hole.x + other.x) / 2, y: (hole.y + other.y) / 2 };
      if (dice.chance(0.6) && this.good(me, half)) {
        yield go(half, 'path', { pace: FULL_SPEED, near: 0.08 });
        yield stay(dice.chance(0.5) ? 'alert' : 'graze', dice.between(0.8, 4), 'gnaw');
      }
      yield go(to, 'path', { pace: FULL_SPEED, near: 0.03 });
    }
    yield stay('under', dice.between(3, 14), 'den');
  }

  private otherHole(me: Being, hole: Hole): { x: number; y: number } | null {
    for (let k = 0; k < 10; k++) {
      const a = me.dice.between(-Math.PI, Math.PI);
      const r = me.dice.between(0.8, 2.2);
      const at = { x: hole.x + Math.cos(a) * r, y: hole.y + Math.sin(a) * r };
      if (this.good(me, at) && this.town.ways.cost(me.kind.walker, at.x, at.y) < 60) return at;
    }
    return null;
  }

  /** Close to the wall, a stop, a grain, on again; never over the open yard. */
  private *alongTheWall(me: Being, hole: Hole): Row {
    const { dice } = me;
    for (let k = 1 + Math.floor(dice.roll() * 4); k > 0 && this.out; k--) {
      const to = this.dash(me, hole, 0.12, 0.6);
      if (!to) break;
      yield go(to, 'wall', { pace: FULL_SPEED, near: 0.02 });
      if (dice.chance(0.6)) yield stay('graze', dice.between(1.5, 6), 'gnaw', { until: () => !this.out });
      else yield stay('alert', dice.between(0.6, 2), 'look');
    }
    yield* this.home(me, 'den');
    yield stay('under', dice.between(3, 12), 'den');
  }

  // ---------------------------------------------------------------- somebody comes

  override startled(me: Being, by: Being, alarm: number): Row | 'calm' {
    if (me.holed) return 'calm';
    if (alarm < Alarm.Go) return this.freezes(me, by);
    return this.vanishes(me, by);
  }

  private *freezes(me: Being, by: Being): Row {
    yield stay('alert', me.dice.between(1, 2.5), 'look', { face: towards(me, by) });
  }

  /** Down its hole. Where he who comes stands before it, the next crack that will do is its hole from now on. */
  private *vanishes(me: Being, by: Being): Row {
    const hole = this.holeOf(me);
    if (hole && bars(by, me, nearerOf(me, hole))) {
      const crack = this.crackAwayFrom(me, hole, by);
      if (crack) this.holes.set(me, { ...crack, along: hole.along, other: null });
    }
    yield* this.home(me, 'flee');
    yield stay('under', me.dice.between(9, 26), 'den');
  }

  /** The other mouth of its hole; else somewhere along the same wall; else wherever it is away from him. */
  private crackAwayFrom(me: Being, hole: Hole, by: Being): { x: number; y: number } | null {
    const { town } = this;
    const will = (at: { x: number; y: number }): boolean =>
      !bars(by, me, at) &&
      this.good(me, at) &&
      this.free(me, at) &&
      town.ways.hop(me.kind.walker, me.x, me.y, at.x, at.y);
    const mouths = hole.other ? [hole, hole.other] : [hole];
    if (!Number.isNaN(hole.along))
      for (let r = 0.3; r <= ROUND; r += 0.2)
        for (const way of [r, -r])
          mouths.push({
            ...hole,
            x: me.x + Math.cos(hole.along) * way,
            y: me.y + Math.sin(hole.along) * way,
          });
    const found = mouths.find(will);
    if (found) return { x: found.x, y: found.y };
    const away = town.awayFrom(me, by, 0.8);
    return away && will(away) ? away : null;
  }

  /** Each has a hole of its own, and none knows of the others. */
  override card(me: Being): Partial<BeingCard> {
    return { lines: [line('small'), ...temperAmong(me, [me], OF_THE_WILD)] };
  }
}

const nearerOf = (me: Being, hole: Hole): { x: number; y: number } =>
  hole.other && me.distanceTo(hole.other.x, hole.other.y) < me.distanceTo(hole.x, hole.y) ? hole.other : hole;

/** Whether somebody stands before a place that another wants to reach: nearer to the way there than one cares to pass. */
function bars(by: Being, me: Being, at: { x: number; y: number }): boolean {
  const far = me.distanceTo(at.x, at.y);
  if (far < 0.03) return false;
  const cos = (at.x - me.x) / far;
  const sin = (at.y - me.y) / far;
  const ahead = (by.x - me.x) * cos + (by.y - me.y) * sin;
  const beside = Math.abs((by.y - me.y) * cos - (by.x - me.x) * sin);
  return ahead > 0.02 && ahead < far + PASSES && beside < PASSES;
}

export const SMALL: readonly CompanyKind[] = HABITS.map((habit) => ({
  name: `${habit.kind}s-near`,
  sites: (town: Town): readonly number[] => (shareOf(habit.kind, town.age) > 0 ? [1] : []),
  found: (town: Town, site: number, sort: CompanyKind): Company => new Small(town, site, sort, habit),
}));
