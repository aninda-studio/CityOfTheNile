// SPDX-License-Identifier: GPL-3.0-or-later
//
// Wild birds on the ground and on the water, alone or in flocks. One comes in over the edge of the map with
// its company, settles where its kind feeds, keeps to its place in the loose flock that drifts on over the
// ground and goes to another when this one is done. When somebody comes it lifts its head, then walks or
// swims away; only from one who is very near does it go up, and all the others with it: they sweep round once
// and come down a little way off. It sleeps where its kind sleeps, and flies on when its time in the valley is over.
//
// What a kind does there: manners.ts. Which kind, where, how many and when: habits.ts.
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { G, TRUNK } from '../land';
import { Alarm } from '../needs';
import { OFF_THE_BRINK, type Spot, type What } from '../places';
import { scatter } from '../scatter';
import { fly, go, type Row, soar, stay, waitFor } from '../steps';
import { OF_A_FLOCK, temperAmong, together } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { atHomeOnWater } from '../walk';
import { type Ground, groundNear, tilesOf } from './grounds';
import { MANNERS, type Manner } from './manners';
import { inSeason, type Season, shareOf, visits, worthComing } from './presence';

/** How one kind lives in the valley. */
export interface Habit {
  /** Its name among the kinds (kinds/birds.ts), and in the table of which kind is met when, if that is another. */
  readonly kind: string;
  readonly met?: string;
  /** The same kind may have two ways to live: pairs all the year, and flocks in winter. */
  readonly name?: string;
  readonly manner: Manner;
  /** So many together. */
  readonly group: readonly [few: number, many: number];
  /** Tiles of its ground that one group wants, and the most groups on a map. */
  readonly each: number;
  readonly most: number;
  /** Where it feeds, best first; at least and at most so far from houses, in tiles. */
  readonly grounds: readonly Ground[];
  readonly quiet: number;
  readonly close?: number;
  /** Where it sleeps, best first; not given: where it is. */
  readonly roost?: readonly What[];
  /** Hours between which it is about; and whether it rests through the heat of noon. */
  readonly wakes: readonly [from: number, to: number];
  readonly siesta?: boolean;
  /** The times of the year in which it is in the valley; not given: all the year. */
  readonly year?: readonly Season[];
  /** How far they stand from the middle of the flock, in tiles, and seconds on one ground before they fly to another. */
  readonly spread: number;
  readonly stays: readonly [least: number, most: number];
  /** Depth of water in which it stands, in tiles. Swimmers go on any water. */
  readonly deep: number;
  /** After a fright they come down again a little way off, or go far away. */
  readonly fright: 'round' | 'away';
}

/** Tiles to look for ground in: over the whole of any map. */
const FAR = 60;
/** Seconds between two times that the flock as a whole moves on by a step or two. */
const DRIFTS = 11;
/** Tiles that the shy would rather fly than have one person more about their ground. */
const CALM = 14;
/** Seconds on the wing for which a flock changes its ground when nothing presses it. */
const IN_ONE_FLIGHT = 4;
/** Water that wets no more than the toes, in tiles. */
const FILM = 0.012;
/** So far apart, in tiles, the points of a way are looked at. What is narrower than that among the reeds is a puddle. */
const STRIDE = 0.04;
/** And so far to either side of it. */
const BESIDE = 0.03;
/** Water that bears a duck, in tiles: a hand deep. */
const BEARS = 0.03;
/** Water over the fields on which a flock comes down although it will be gone in some weeks: a man's knee and more. */
const BASIN = 0.12;
/** Whoever is put up again within so many seconds goes far away. */
const AGAIN = 80;
/** The round that a flock flies over the water or the field before it comes down: how wide, how high, how long. */
const ROUND = { radius: 3.6, high: 2.2, least: 3, most: 6 } as const;

export class Flock extends Company {
  /** The middle of the flock, or of the ground to which it is flying. */
  place: Spot | null = null;
  /** The way in which it drifts over its ground while it feeds. */
  drift = 0;
  /** Rises each time all of them fly to another place. */
  moves = 0;
  roosting = false;
  resting = false;
  protected movedAt = 0;
  private driftedAt = 0;
  private bored = 60;
  /** When they were last put up, and the round that they fly now before they come down, if any. */
  private fledAt = Number.NEGATIVE_INFINITY;
  private round: { x: number; y: number; seconds: number } | null = null;

  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: Habit,
  ) {
    super(town, site, sort);
    this.drift = scatter(this.seed, 11) * Math.PI * 2;
  }

  override muster(): void {
    const { habit, seed } = this;
    const [few, many] = habit.group;
    // Small groups are commoner than large ones.
    this.keep(habit.kind, habit.kind, few + Math.floor((many - few + 0.99) * scatter(seed, 12) ** 1.4));
    // They know where they are going when they come.
    if (!this.place) this.think();
  }

  // ---------------------------------------------------------------- the flock as a whole

  override think(): void {
    const { habit, town, clock } = this;
    const [from, to] = habit.wakes;
    const night = !clock.between(from, to);
    if (!this.place) {
      this.roosting = night;
      this.moveOn(0);
      return;
    }
    // Nobody who cannot swim walks on through what has risen about it.
    if (!this.floats && !this.swims)
      for (const m of this.members)
        if (m.step?.do === 'go' && m.z === 0 && !m.air && this.lost(m.x, m.y)) town.thinkAgain(m);
    if (night !== this.roosting) {
      this.roosting = night;
      // To the trees, or out to feed. Whoever sleeps where it stands only does something else there.
      if (!habit.roost || !(this.moveOn(0, this.range * 2) || this.moveOn(0))) this.moves++;
      return;
    }
    if (this.misplaced()) {
      if (!this.moveOn(night ? 0 : 3, this.range) && !this.moveOn(3)) this.takeRefuge();
      return;
    }
    if (night) return;
    this.resting = habit.siesta === true && town.weather.heat > 0.35 && clock.between(11.5, 15);
    if (this.resting) return;
    if (town.seconds > this.movedAt + this.bored) this.moveOn(5, this.range);
    else if (town.seconds > this.driftedAt + DRIFTS) this.wander();
  }

  /** Tiles to which they go of themselves: a hoopoe from one garden to the next, a duck to another reach of the river. */
  private get range(): number {
    return Math.max(6, (this.members[0]?.kind.flight?.speed ?? 2) * IN_ONE_FLIGHT);
  }

  /**
   * The water has grown too deep where they stand, or has run away from under those who swim: not where one of
   * them has strayed, who walks back by itself, but where the flock is.
   */
  private misplaced(): boolean {
    const { town, place } = this;
    if (!place || this.inTrees) return false;
    // The flood may have it before they are there.
    if (this.lost(place.x, place.y)) return true;
    if (town.seconds < this.movedAt + 3) return false;
    let down = 0;
    let lost = 0;
    for (const m of this.members) {
      if (m.air || m.z > 0) continue;
      down++;
      if (this.lost(m.x, m.y)) lost++;
    }
    return lost > down / 2;
  }

  /** Whether one of them has the wrong ground at a point: a duck none that is wet, a plover water up to its breast. */
  private lost(x: number, y: number): boolean {
    const depth = this.town.land.depthAt(x, y);
    if (this.swims) return depth < BEARS / 3;
    return !this.floats && depth > Math.max(FILM, this.habit.deep * 1.3);
  }

  /** When one of them leaves off what it does on the spot: they all go elsewhere, or the water has risen about it. */
  leavesOff(me: Being, same: () => boolean): () => boolean {
    return () => !same() || (me.z === 0 && !me.air && this.lost(me.x, me.y));
  }

  /** Back to the water on foot, if it has run away from under a duck; and out of it, if it has risen about a plover. */
  *finds(me: Being): Row {
    const footing = this.lost(me.x, me.y) ? this.footing(me) : null;
    if (!footing) return;
    // Whoever cannot swim does not wade through what is too deep for it: a few strokes, and it is out.
    if (this.swims || this.floats) yield go(footing, 'pool', { near: 0.06 });
    else yield fly({ ...footing, z: 0 }, 'fly');
  }

  /** The nearest point that will do, towards the others. */
  private footing(me: Being): { x: number; y: number } | null {
    const { place } = this;
    if (!place) return null;
    const home = Math.atan2(place.y - me.y, place.x - me.x);
    for (const r of [0.2, 0.4, 0.7, 1.1, 1.6]) {
      for (let k = 0; k < 9; k++) {
        const a = home + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.7;
        const x = me.x + Math.cos(a) * r;
        const y = me.y + Math.sin(a) * r;
        if (this.stands(x, y) && !this.town.taken(x, y, me.room)) return { x, y };
      }
    }
    return place;
  }

  /** Their own ground is under water everywhere: any that is dry will do. */
  private takeRefuge(): void {
    const { town, place, dice } = this;
    const dry =
      place && town.places.near('high', place.x, place.y, dice, { reach: FAR, quiet: 1, roam: 0.3 });
    if (dry) this.flyTo(dry);
  }

  /** Whether it is day. */
  private get light(): boolean {
    return this.clock.between(5.8, 18.2);
  }

  /** Whether the water bears them. */
  private get floats(): boolean {
    const kind = this.members[0]?.kind;
    return kind !== undefined && atHomeOnWater(kind);
  }

  /** Whether they feed on the water, as ducks do. Geese swim too, but graze on land. */
  get swims(): boolean {
    const { manner } = this.habit;
    return manner === 'swim' || manner === 'dive';
  }

  /** A step or two on over the same ground; along its edge when it ends there. */
  private wander(): void {
    const { place, town } = this;
    const dice = this.members[0]?.dice;
    if (!place || !dice) return;
    this.driftedAt = town.seconds + dice.between(-3, 3);
    for (let k = 0; k < 6; k++) {
      const a = this.drift + (dice.roll() - 0.5) * (0.6 + k * 0.9);
      const r = dice.between(0.5, 1.3);
      const x = place.x + Math.cos(a) * r;
      const y = place.y + Math.sin(a) * r;
      if (!this.stands(x, y) || this.crowded(x, y)) continue;
      this.drift = a;
      this.place = { x, y, face: a };
      return;
    }
    this.drift += Math.PI * dice.between(0.6, 1.4);
  }

  /** Houses or a man at work lie in the way of the flock. */
  private crowded(x: number, y: number): boolean {
    const i = this.town.land.tile(x, y);
    return i < 0 || this.town.land.quiet[i] < this.habit.quiet;
  }

  /**
   * Chooses other ground, at least so far off, and not towards whoever has frightened them; each of them flies
   * there when it is next asked what it does.
   */
  moveOn(least: number, reach = FAR, from?: Being): boolean {
    const { habit, town } = this;
    const dice = this.members[0]?.dice;
    if (!dice) return false;
    const { w, h } = town.land;
    // When the town is opened they are anywhere; later they go on from where they are.
    const x = this.place?.x ?? dice.between(0.1, 0.9) * w;
    const y = this.place?.y ?? dice.between(0.1, 0.9) * h;
    const night = this.roosting;
    const list: readonly Ground[] = night ? (habit.roost ?? habit.grounds) : habit.grounds;
    const wish = {
      reach,
      roam: night ? 0.15 : 0.4,
      // At night nobody is about; whoever sleeps by day wants peace for it.
      quiet: this.light ? habit.quiet : Math.min(2, habit.quiet),
      close: night ? undefined : habit.close,
      least: this.place ? least : 0,
      soon: this.floats ? undefined : Math.max(0.03, habit.deep),
      calm: habit.quiet > 1 ? CALM : 0,
      deep: this.swims && !(night && habit.roost) ? BEARS : 0,
      brink: night ? OFF_THE_BRINK : 0,
    };
    for (const ground of list) {
      let best: Spot | null = null;
      let most = Number.NEGATIVE_INFINITY;
      const basin = ground === 'basin';
      for (let k = from || basin ? 5 : 3; k > 0; k--) {
        const spot = groundNear(town, ground, x, y, dice, basin ? { ...wish, deep: 0 } : wish);
        if (!spot) break;
        // Shallow by the count of the tiles, but not where the painted water is.
        const good =
          night && habit.roost
            ? this.sleepsAt(spot.x, spot.y)
            : this.stands(spot.x, spot.y) && this.lasts(spot);
        if (this.members.length > 0 && !good) continue;
        if (basin && town.land.depthAt(spot.x, spot.y) < BASIN) continue;
        const value = from ? from.distanceTo(spot.x, spot.y) - Math.hypot(spot.x - x, spot.y - y) * 0.4 : 0;
        if (value <= most) continue;
        most = value;
        best = spot;
        if (!from) break;
      }
      if (!best) continue;
      this.flyTo(best);
      return true;
    }
    this.movedAt = town.seconds;
    return false;
  }

  /** Whether the flood will not have a place before those who cannot swim have come down there. */
  private lasts({ x, y }: Spot): boolean {
    return this.swims || this.floats || this.town.land.soonAt(x, y) <= Math.max(FILM, this.habit.deep);
  }

  /** All of them go up, one after another, and over to a place. */
  protected flyTo(place: Spot): void {
    const { habit, town, dice } = this;
    const drowned = this.place !== null && this.lost(this.place.x, this.place.y);
    this.place = place;
    this.moves++;
    this.movedAt = town.seconds;
    this.driftedAt = town.seconds + dice.between(4, 9);
    this.drift = dice.roll() * Math.PI * 2;
    this.bored = dice.between(habit.stays[0], habit.stays[1]);
    this.round = null;
    // Whoever is on the wing comes down first, unless there is only water left below it.
    for (const m of this.members) if (!m.air || drowned) town.thinkAgain(m);
  }

  /** The whole flock gives way on foot, or paddles off: its middle shifts to the side turned away from somebody. */
  private giveWay(by: Being): void {
    const { place, town, dice } = this;
    if (!place || this.inTrees) return;
    const away = Math.atan2(place.y - by.y, place.x - by.x);
    for (let k = 0; k < 6; k++) {
      const a = away + (dice.roll() - 0.5) * (0.5 + k * 0.4);
      const r = dice.between(0.7, 1.4);
      const x = place.x + Math.cos(a) * r;
      const y = place.y + Math.sin(a) * r;
      if (!this.stands(x, y)) continue;
      this.drift = a;
      this.place = { x, y, face: a };
      this.driftedAt = town.seconds;
      return;
    }
  }

  // ---------------------------------------------------------------- one of them

  override *live(me: Being): Row {
    const { place, moves, habit } = this;
    if (!place) {
      // No ground for them today: they stay over the edge of the map until there is some.
      if (me.air) yield soar({ ...this.beyond(21), z: 3 }, 8, 'fly', { until: () => this.place !== null });
      else yield stay('stand', 3, 'stand');
      return;
    }
    const same = (): boolean => this.moves === moves;
    // The tree may be the very one under which it has been feeding: then it flies up.
    const up = this.inTrees ? me.z === 0 : me.z > 0;
    // Those who were put up just now all fly, however near their new ground is, and may go round together first.
    const moved = this.town.seconds < this.movedAt + 2;
    const flees = moved && this.fledAt === this.movedAt;
    const round = moved ? this.round : null;
    if (me.air || up || flees || round || me.distanceTo(place.x, place.y) > habit.spread + 2) {
      // They do not go up at one stroke, but one after another within a second, the quick ones first.
      if (!me.air) {
        const late = 0.75 * (1 - me.temper.lively) + me.dice.between(0, 0.15);
        yield waitFor(() => false, late, 'alert', 'alert');
      }
      if (round && !me.air) {
        const { radius, high } = ROUND;
        yield soar({ x: round.x, y: round.y, z: high }, round.seconds, 'fly', {
          radius,
          side: this.seed % 2 === 0 ? 1 : -1,
          until: () => !same(),
        });
        if (!same()) return;
      }
      const spot = this.spotFor(me, place);
      yield fly(this.roosting && habit.roost ? this.perch(me, spot) : spot, this.roosting ? 'roost' : 'fly');
    }
    if (this.roosting) {
      while (same()) {
        if (me.z === 0) yield* this.finds(me);
        const until = this.leavesOff(me, same);
        // Those who are out by night doze by day: one looks up, one shifts its feet, one is at its feathers.
        const roll = this.light && me.z === 0 ? me.dice.roll() : 0;
        if (roll < 0.6) yield stay('sleep', me.dice.between(10, 25), 'roost', { until });
        else if (roll < 0.75) yield stay('preen', me.dice.between(4, 9), 'preen', { until });
        else if (roll < 0.85) yield stay('alert', me.dice.between(2, 5), 'watch', { until });
        else yield stay('stand', me.dice.between(6, 14), 'roost', { until });
      }
      return;
    }
    yield* this.feed(me, same);
  }

  /** What it does on its ground, until the flock flies on. */
  protected feed(me: Being, same: () => boolean): Row {
    return MANNERS[this.habit.manner](me, this, same);
  }

  /** Whether they are asleep, or about to be, in the crown of a tree. */
  private get inTrees(): boolean {
    const { place, town, roosting, habit } = this;
    if (!place || !roosting || !habit.roost) return false;
    return town.places.fits('tree', town.land.tile(place.x, place.y));
  }

  /** In the crown of a tree, round its trunk, or on whatever ground it is. */
  private perch(me: Being, spot: { x: number; y: number }): { x: number; y: number; z: number } {
    const at = this.place;
    if (!at || !this.inTrees) return { ...spot, z: 0 };
    let bough = { ...spot, z: 0 };
    // Not on a bough where another sits already.
    for (let k = 0; k < 8; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = 0.34 * Math.sqrt(me.dice.roll());
      bough = {
        x: Math.floor(at.x) + TRUNK.x + Math.cos(a) * r,
        y: Math.floor(at.y) + TRUNK.y + Math.sin(a) * r * 0.6,
        z: me.dice.between(0.5, 0.85),
      };
      if (!this.town.taken(bough.x, bough.y, me.room)) break;
    }
    return bough;
  }

  /** Whether the straight way there is one for it all along: a crane walks round the pools, a duck does not cross the reeds. */
  passes(me: Being, x: number, y: number): boolean {
    const far = me.distanceTo(x, y);
    const n = Math.ceil(far / STRIDE);
    // It does not walk as straight as a line: whoever cannot swim keeps clear of a pool beside its way too.
    const aside = this.swims || far === 0 ? 0 : BESIDE / far;
    const [dx, dy] = [x - me.x, y - me.y];
    for (let k = 1; k <= n; k++) {
      const [at, on] = [me.x + (dx * k) / n, me.y + (dy * k) / n];
      if (!this.stands(at, on)) return false;
      if (
        aside &&
        !(this.stands(at - dy * aside, on + dx * aside) && this.stands(at + dy * aside, on - dx * aside))
      )
        return false;
    }
    return true;
  }

  /** How deep the water may be at most into which one of them steps on its feet. */
  get brink(): number {
    return this.swims ? Number.POSITIVE_INFINITY : this.habit.deep;
  }

  /** Whether one of them can stand there, or swim there. */
  stands(x: number, y: number): boolean {
    const { town, habit } = this;
    const kind = this.members[0]?.kind;
    if (!kind || !town.ways.open(kind.walker, x, y)) return false;
    const depth = town.land.depthAt(x, y);
    return this.swims ? depth > BEARS : depth <= habit.deep;
  }

  /**
   * Its own place in the flock as it lies now: each keeps to its side and its distance, so that a flock that
   * drifts on stays the same flock. Lines are wider than deep.
   */
  ownPlace(me: Being): { x: number; y: number } {
    const { place, habit, drift } = this;
    if (!place) return me;
    const a = scatter(me.seed, 41) * Math.PI * 2;
    const r = habit.spread * Math.sqrt(scatter(me.seed, 42));
    const across = Math.cos(a) * r;
    const along = Math.sin(a) * r * 0.55;
    const c = Math.cos(drift);
    const s = Math.sin(drift);
    return { x: place.x + c * along - s * across, y: place.y + s * along + c * across };
  }

  /** Where it comes down: its own place, or a free one near it. */
  protected spotFor(me: Being, place: Spot): { x: number; y: number } {
    const { town, habit } = this;
    const sleeps = this.roosting && habit.roost !== undefined;
    const own = sleeps ? place : this.ownPlace(me);
    const reach = sleeps ? 0.35 : habit.spread * 0.6;
    const room = Math.max(me.room + 0.02, me.length * 0.5);
    for (let k = 0; k < 12; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = k === 0 && !sleeps ? 0 : reach * Math.sqrt(me.dice.roll()) * (0.4 + k * 0.1);
      const x = own.x + Math.cos(a) * r;
      const y = own.y + Math.sin(a) * r;
      if (town.taken(x, y, room)) continue;
      if (sleeps ? this.sleepsAt(x, y) : this.stands(x, y)) return { x, y };
    }
    if (sleeps) return place;
    // A pool is smaller than the flock is wide: then the nearest free water round its middle.
    return this.nearestTo(place, room) ?? place;
  }

  /** The nearest point round another on which one of them can come down, if there is any within its ground. */
  private nearestTo({ x, y }: Spot, room: number): { x: number; y: number } | null {
    const turn = this.dice.roll() * Math.PI * 2;
    for (let k = 1; k <= 60; k++) {
      // Each point a golden angle on and a little farther out: they fill a round evenly.
      const a = turn + k * 2.39996;
      const r = this.habit.spread * Math.sqrt(k / 60);
      const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
      if (this.stands(px, py) && !this.town.taken(px, py, room)) return { x: px, y: py };
    }
    return null;
  }

  /** Ducks and geese sleep on the water too, all others where they can stand, or on a bough above it. */
  private sleepsAt(x: number, y: number): boolean {
    const { land } = this.town;
    if (land.groundAt(x, y) === G.Closed) return false;
    return this.floats || this.inTrees || land.depthAt(x, y) <= Math.max(FILM, this.habit.deep);
  }

  /** The nearest steps aside, and the others drift after it; from one who is very near one goes up, and all go up. */
  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (this.roosting && me.z > 0.3) return 'calm';
    // They are about to go up, or going up, already.
    const { habit, town, moves, place } = this;
    if (town.seconds < this.movedAt + 3) return 'calm';
    if (alarm < Alarm.Flee) {
      if (alarm === Alarm.Go) this.giveWay(by);
      return null;
    }
    const again = town.seconds < this.fledAt + AGAIN;
    this.fledAt = town.seconds;
    const near = habit.fright === 'round' && !again && this.moveOn(3, 10, by);
    // With nowhere else to go they only step aside.
    if (!(near || this.moveOn(9, FAR, by) || this.moveOn(3, FAR, by)) || this.moves === moves) return null;
    if (near && place && this.members.length > 2) {
      const { least, most } = ROUND;
      const to = this.place ?? place;
      const seconds = this.dice.between(least, most);
      this.round = { x: (place.x + to.x) / 2, y: (place.y + to.y) / 2, seconds };
    }
    return 'again';
  }

  /** The point in the haze beyond the edge of the map from which this company comes and to which it goes: the nearest of three. */
  private beyond(way: number): { x: number; y: number } {
    const { w, h } = this.town.land;
    const { x, y } = this.place ?? { x: w / 2, y: h / 2 };
    const out = 3;
    let best = { x, y: -out };
    let least = Number.POSITIVE_INFINITY;
    for (let k = 0; k < 3; k++) {
      const along = scatter(this.seed, way, k * 2 + 2);
      const side = Math.floor(scatter(this.seed, way, k * 2 + 1) * 4);
      const at =
        side < 2
          ? { x: along * w, y: side === 0 ? -out : h + out }
          : { x: side === 2 ? -out : w + out, y: along * h };
      const d = Math.hypot(at.x - x, at.y - y);
      if (d >= least) continue;
      least = d;
      best = at;
    }
    return best;
  }

  override arrive(me: Being): void {
    const at = this.beyond(21);
    me.x = at.x + me.dice.between(-1.5, 1.5);
    me.y = at.y + me.dice.between(-1.5, 1.5);
    me.z = me.kind.flight?.height ?? 2;
    me.air = true;
  }

  override *depart(me: Being): Row {
    if (!me.air) yield waitFor(() => false, me.dice.between(0, 1.2), 'alert', 'alert');
    const to = this.beyond(22);
    yield fly({ x: to.x + me.dice.between(-1.5, 1.5), y: to.y + me.dice.between(-1.5, 1.5), z: 2 }, 'away', {
      through: true,
    });
  }

  override card(me: Being): Partial<BeingCard> {
    const n = this.count(() => true);
    return { lines: [together('flock', n), ...temperAmong(me, this.members, OF_A_FLOCK)] };
  }
}

/** How many groups of a kind find room in a town now. */
export function roomFor(town: Town, habit: Habit): number {
  let tiles = 0;
  for (const ground of habit.grounds) tiles += tilesOf(town, ground, habit.quiet, habit.close);
  // A small piece of ground is enough for one, if it is there at all.
  return tiles < habit.each * 0.12 ? 0 : Math.min(habit.most, Math.ceil(tiles / habit.each));
}

/** The company kind of a habit: so many groups as find room, each for as long as it stays in the valley. */
export function flocksOf(habit: Habit): CompanyKind {
  const name = habit.name ?? habit.kind;
  const met = habit.met ?? habit.kind;
  return {
    name,
    sites: (town) => {
      if (shareOf(met, town.age) <= 0 || !inSeason(town.day, habit.year, town.age)) return [];
      const out: number[] = [];
      const room = roomFor(town, habit);
      const late = !worthComing(town.day, habit.year, town.age);
      for (let k = 1; k <= room; k++) {
        if (visits(town, name, met, k) && !(late && !town.company(name, k))) out.push(k);
      }
      return out;
    },
    found: (town, site, sort) => new Flock(town, site, sort, habit),
  };
}
