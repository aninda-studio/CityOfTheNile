// SPDX-License-Identifier: GPL-3.0-or-later
//
// Those of the river. A pod of hippos lies close together in quiet water: a back, two ears, a yawn, a ring where
// one has gone under; when a boat or a man comes near all of them sink, and at dusk they go ashore to graze.
// Crocodiles lie on the bank with open mouths at the hours when the sun does them good, and slide in when
// somebody comes. The softshell turtle shows its snout, the monitor walks the water's edge.
//
// From the cards and part 4 of docs/research/life/animals-wild.md. The pool, the hours and the numbers on a
// map are drawn in to its size [guess].
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { Alarm } from '../needs';
import type { Spot } from '../places';
import { scatter } from '../scatter';
import { follow, go, type Row, stay, waitFor } from '../steps';
import { counted, kindred, OF_THE_WILD, temperAmong } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { type Hours, nextBite, towards, within } from './common';
import { tilesOf } from './grounds';
import { from, inSeason, type Season, shareOf, visits } from './presence';

const FAR = 60;
const FULL_SPEED = 40;

/** So many companies of a kind as the quiet water has room for, each for as long as it is there. */
function inTheWater(
  name: string,
  each: number,
  most: number,
  quiet: number,
  make: (town: Town, site: number, sort: CompanyKind) => Company,
  year?: readonly Season[],
): CompanyKind {
  return {
    name: `river-${name}`,
    sites: (town) => {
      if (shareOf(name, town.age) <= 0 || !inSeason(town.day, year)) return [];
      const tiles = tilesOf(town, 'deep', quiet) + tilesOf(town, 'shallows', quiet);
      if (tiles < each * 0.4) return [];
      const out: number[] = [];
      const room = Math.min(most, Math.ceil(tiles / each));
      for (let k = 1; k <= room; k++) if (visits(town, name, name, k)) out.push(k);
      return out;
    },
    found: make,
  };
}

/** Farther than this from the water none of them lies down, in tiles. */
const BY_THE_WATER = 2.5;

/**
 * A company that lives in the water. They come with the river: over the edge of the map where it flows in or out,
 * never from the desert, which may be nearer; and in water that does not reach so far they come up from below.
 */
abstract class OfTheRiver extends Company {
  /** Where they mean to live, if they have chosen it already. */
  protected get goal(): Spot | null {
    return null;
  }

  override arrive(me: Being): void {
    const { town } = this;
    const { w, h } = town.land;
    const { dice } = me;
    const x = this.goal?.x ?? dice.roll() * w;
    const y = this.goal?.y ?? dice.roll() * h;
    const wish = { reach: FAR, roam: this.goal ? 0.1 : 0.6 };
    const water =
      town.places.near('deep', x, y, dice, wish) ?? town.places.near('shallows', x, y, dice, wish);
    if (!water) {
      town.putAtEdge(me, x, y);
      return;
    }
    const at = town.edgeFrom('boat', water.x, water.y) ?? water;
    town.putUnder(me, at.x, at.y);
    // They come one by one, each with a breath of its own; in a town that is being opened they have come long ago.
    if (me.skips === 0) town.interrupt(me, rises(dice.between(0.5, 7)));
  }

  /** Out with the river, or down where no river leads out; and nobody sees it again. */
  override *depart(me: Being): Row {
    const { town } = this;
    const out = town.edgeFrom('boat', me.x, me.y) ?? nearestWater(me, town, FAR);
    if (out) yield go(out, 'away', { near: 0.3 });
    yield stay('under', 1.5, 'away');
  }

  /** Whoever lies where the water has gone down and away goes after it. */
  override think(_seconds: number): void {
    for (const me of this.members) {
      if (me.step?.do !== 'stay' || me.leaving || !this.leftDry(me)) continue;
      const water = nearestWater(me, this.town, FAR);
      if (!water) continue;
      this.town.thinkAgain(me);
      this.town.interrupt(me, after(water));
    }
  }

  protected leftDry(me: Being): boolean {
    return this.outOfDepth(me) || !waterWithin(this.town, me.x, me.y, BY_THE_WATER);
  }

  /** It floats or lies under, and there is no water about it any more. */
  protected outOfDepth(me: Being): boolean {
    return (me.actName === 'float' || me.actName === 'under') && this.town.land.depthAt(me.x, me.y) < 0.02;
  }
}

function* rises(seconds: number): Row {
  yield stay('under', seconds, 'under');
}

function* after(water: Spot): Row {
  yield go(water, 'pool', { near: 0.2, pace: 1.5 });
}

/** Whether there is water within so many tiles of a point. */
function waterWithin(town: Town, x: number, y: number, far: number): boolean {
  const { land } = town;
  if (land.depthAt(x, y) > 0) return true;
  for (let r = 0.5; r <= far; r += 0.5)
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      if (land.depthAt(x + Math.cos(a) * r, y + Math.sin(a) * r) > 0) return true;
    }
  return false;
}

// ---------------------------------------------------------------- the hippos

/** Hours ashore: "most grazing falls in the hours round sunset and before sunrise". */
const ASHORE: readonly Hours[] = [
  [18.2, 21.2],
  [3.6, 5.8],
];
/** At low water the pools are crowded: more quarrels, more yawning. */
const LOW_WATER: readonly Season[] = [from(3, 1, 6, 24)];
/** How close they lie to the middle of the pod, in tiles. */
const CLOSE = 1.3;

export class Pod extends OfTheRiver {
  place: Spot | null = null;
  ashore = false;
  moves = 0;
  private downTill = -1;
  private bored = 0;
  /** Who bellowed last of itself, and when. */
  private bellow: { by: Being | null; at: number } = { by: null, at: -99 };

  override muster(): void {
    if (!this.place && !this.findPool(0)) return;
    this.keep('bull', 'hippo', 1);
    this.keep('cow', 'hippo', 2 + Math.floor(scatter(this.seed, 12) * 4));
    this.keep('calf', 'hippocalf', Math.floor(scatter(this.seed, 13) * 2.6));
  }

  private findPool(least: number): boolean {
    const { town, dice } = this;
    const { w, h } = town.land;
    const x = this.place?.x ?? dice.roll() * w;
    const y = this.place?.y ?? dice.roll() * h;
    for (const quiet of [7, 5, 3, 1]) {
      const pool = town.places.near('deep', x, y, dice, {
        reach: FAR,
        roam: 0.5,
        quiet,
        least: this.place ? least : 0,
        by: 'swimmer',
      });
      if (!pool) continue;
      this.place = pool;
      this.moves++;
      this.bored = town.seconds + dice.between(120, 240);
      return true;
    }
    return false;
  }

  protected override get goal(): Spot | null {
    return this.place;
  }

  /** At night they are ashore to graze. */
  protected override leftDry(me: Being): boolean {
    return this.ashore ? this.outOfDepth(me) : super.leftDry(me);
  }

  override think(seconds: number): void {
    super.think(seconds);
    const { town } = this;
    if (this.members.length === 0) return;
    const ashore = within(this.clock, ASHORE);
    if (ashore !== this.ashore) {
      this.ashore = ashore;
      this.moves++;
    } else if (!ashore && (town.seconds > this.bored || !this.holds())) this.findPool(3);
  }

  /** Whether there is still water enough in the pool. */
  private holds(): boolean {
    const { place, town } = this;
    return place !== null && town.land.depthAt(place.x, place.y) > 0.12;
  }

  override *live(me: Being): Row {
    const { place, moves } = this;
    if (!place) {
      yield stay('float', 5, 'float');
      return;
    }
    const same = (): boolean => this.moves === moves;
    if (me.role === 'calf') yield* this.calf(me, same);
    else if (this.ashore && scatter(me.seed, 14, me.clock.day) < 0.8) yield* this.onTheGrass(me, place, same);
    else yield* this.inThePool(me, place, same);
  }

  /** A spot of its own in the pool, near the others and in none of them. */
  private spotIn(me: Being, place: Spot): { x: number; y: number } | null {
    const { town } = this;
    for (let k = 0; k < 10; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = CLOSE * Math.sqrt(me.dice.roll()) * (1 + k * 0.08);
      const x = place.x + Math.cos(a) * r * 1.3;
      const y = place.y + Math.sin(a) * r * 0.8;
      if (town.land.depthAt(x, y) > 0.1 && !town.taken(x, y, me.room + 0.05)) return { x, y };
    }
    return null;
  }

  /** Back and ears, a yawn, a ring in the water; and minutes later the head comes up again. */
  private *inThePool(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const { dice } = me;
    const until = (): boolean => !same() || this.hides || this.answers(me);
    if (me.distanceTo(place.x, place.y) > CLOSE * 1.6) {
      const spot = this.spotIn(me, place) ?? place;
      yield go(spot, 'pool', { near: 0.15 });
    }
    const crowded = inSeason(town.day, LOW_WATER);
    while (same()) {
      const roll = dice.roll();
      if (!this.hides && this.answers(me)) yield stay('call', 2.8, 'call');
      else if (this.hides || roll > 0.72) {
        yield stay('under', dice.between(10, 28), this.hides ? 'hide' : 'under');
        // It bellows when the head comes up, most often the bull, and most of all where many share little water.
        if (!this.hides && same() && dice.chance((me.role === 'bull' ? 0.5 : 0.1) * (crowded ? 1.7 : 1))) {
          this.bellow = { by: me, at: town.seconds };
          yield stay('call', 2.8, 'call');
        }
        // Up again: two nostrils, two eyes, two ears, and a while of looking round.
        yield stay('float', dice.between(5, 11), 'float', { until });
      } else if (roll < 0.45) yield stay('float', dice.between(6, 20), 'float', { until });
      else if (roll < (crowded ? 0.6 : 0.52)) yield stay('yawn', 3.4, 'yawn', { until });
      else {
        const spot = this.spotIn(me, place);
        if (spot) yield go(spot, 'pool', { near: 0.1, pace: 0.6 });
      }
    }
  }

  private get hides(): boolean {
    return this.town.seconds < this.downTill;
  }

  /** Whether it is its turn to answer: most of the others do, one after another within some four seconds. */
  private answers(me: Being): boolean {
    const { by, at } = this.bellow;
    const since = this.town.seconds - at;
    if (me === by || since < 1 || since > 6) return false;
    const which = Math.floor(at * 10);
    const turn = 1 + 3.5 * scatter(me.seed, 16, which);
    return scatter(me.seed, 15, which) < 0.7 && since >= turn && since < turn + 1.2;
  }

  /** One after another up the bank, each by itself, always by the same trodden way; and back in the same file. */
  private *onTheGrass(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const { dice } = me;
    yield waitFor(() => !same(), this.members.indexOf(me) * 2.5 + 1, 'float', 'float');
    if (!same()) return;
    const wish = { reach: 14, by: 'swimmer' as const, quiet: 3, roam: 0.35, room: me.room };
    const grass =
      town.places.near('grazing', place.x, place.y, dice, wish) ??
      town.places.near('stubble', place.x, place.y, dice, wish);
    if (!grass) {
      yield* this.inThePool(me, place, same);
      return;
    }
    yield go(grass, 'graze', { near: 0.3 });
    while (same()) {
      yield stay('graze', dice.between(6, 16), 'graze', { until: () => !same() });
      const next = nextBite(me, town);
      if (next && same()) yield go(next, 'graze', { near: 0.08, pace: 0.6 });
    }
  }

  /** The calf keeps beside its mother's head, and stays in the water while she is ashore. */
  private *calf(me: Being, same: () => boolean): Row {
    const { dice } = me;
    const mother = this.member('cow', me.n) ?? this.member('bull');
    if (!mother || this.town.land.depthAt(mother.x, mother.y) < 0.05) {
      if (me.sunk < 0.02 && this.place) yield go(this.place, 'pool', { near: 0.3 });
      yield stay(dice.chance(0.3) ? 'under' : 'float', dice.between(4, 10), 'float', {
        until: () => !same(),
      });
      return;
    }
    if (this.hides || mother.actName === 'under') yield stay('under', dice.between(4, 9), 'under');
    yield follow(mother, dice.between(5, 12), 'mother', {
      behind: -0.28,
      side: dice.chance(0.5) ? 0.3 : -0.3,
    });
    if (dice.chance(0.3)) yield stay('under', dice.between(3, 7), 'under');
  }

  /** The whole pod sinks, and only minutes later do flat heads come up. Whoever is ashore trots to the water. */
  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (me.actName === 'under') return 'calm';
    if (alarm < Alarm.Go) return this.ashore ? null : 'calm';
    this.downTill = this.town.seconds + 14;
    if (me.sunk > 0.05) return down(me);
    const { place } = this;
    return place ? this.toThePool(me, by, place) : null;
  }

  private *toThePool(me: Being, _by: Being, place: Spot): Row {
    yield go(this.spotIn(me, place) ?? place, 'flee', { pace: FULL_SPEED, near: 0.3 });
    yield stay('under', me.dice.between(6, 14), 'hide');
  }

  override card(me: Being): Partial<BeingCard> {
    const lines = [
      counted(
        'pool',
        this.count(() => true),
      ),
    ];
    if (me.role !== 'calf') lines.push(...temperAmong(me, this.members, OF_THE_WILD));
    return { lines };
  }
}

/** They go down one after another, within a second or two. */
function* down(me: Being): Row {
  yield waitFor(() => false, me.dice.between(0, 1.4), 'float', 'alert');
  yield stay('under', me.dice.between(9, 18), 'hide');
}

// ---------------------------------------------------------------- the crocodiles

/** Hours in the sun by the season: in winter round noon, in the hot months only early and late. */
const NOON: readonly Hours[] = [[10, 15]];
const EARLY_AND_LATE: readonly Hours[] = [
  [6, 9.2],
  [15.8, 18.2],
];
const WINTER: readonly Season[] = [from(11, 1, 3, 10)];

export class Crocodiles extends OfTheRiver {
  /** Each lies at its own hour: they do not come out in step. */
  protected override readonly ownHours = true;

  override muster(): void {
    this.keep('crocodile', 'crocodile', 1 + Math.floor(scatter(this.seed, 12) * 2.6));
  }

  private suns(me: Being): boolean {
    return within(me.clock, inSeason(this.town.day, WINTER) ? NOON : EARLY_AND_LATE);
  }

  override *live(me: Being): Row {
    const { town } = this;
    const { dice } = me;
    if (this.suns(me) && !town.weather.dust) {
      const bank = town.places.near('bank', me.x, me.y, dice, {
        reach: 24,
        by: 'swimmer',
        quiet: 5,
        roam: 0.3,
        room: me.length * 0.4,
      });
      if (bank) {
        yield* this.inTheSun(me, bank);
        return;
      }
    }
    const water = town.places.near('deep', me.x, me.y, dice, {
      reach: 14,
      by: 'swimmer',
      quiet: 3,
      roam: 0.8,
      least: 2,
    });
    if (water) yield go(water, 'swim', { near: 0.2, pace: dice.between(0.6, 1) });
    // Eyes and nostrils, and the water runs past them; or nothing at all.
    if (dice.chance(0.7)) yield stay('float', dice.between(8, 24), 'lurk', { until: () => this.suns(me) });
    else yield stay('under', dice.between(8, 20), 'under');
  }

  private *inTheSun(me: Being, bank: Spot): Row {
    const { dice } = me;
    // It lies along the water or with its head towards it, never with its tail in the way of its flight.
    const face = bank.face + dice.between(-1.1, 1.1);
    yield go({ ...bank, face }, 'sun', { near: 0.1, pace: 0.9 });
    while (this.suns(me)) {
      const act = dice.chance(0.55) ? 'gape' : 'lie';
      yield stay(act, dice.between(12, 40), 'sun', { face, until: () => !this.suns(me) });
    }
  }

  /** Over the edge in one glide, and it is gone. In the water it sinks backwards without a ripple. */
  override startled(me: Being, _by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (me.actName === 'under' || alarm < Alarm.Go) return 'calm';
    if (me.sunk > 0.05) return sinks(me);
    return this.slides(me);
  }

  private *slides(me: Being): Row {
    const water = nearestWater(me, this.town, 6);
    if (water) yield go(water, 'flee', { pace: 4, near: 0.3 });
    yield stay('under', me.dice.between(10, 22), 'hide');
  }

  override card(me: Being): Partial<BeingCard> {
    return inTheseWaters(me, this.members);
  }
}

/** How many of its kind there are in the river here, and whether this one lets people come near. */
const inTheseWaters = (me: Being, all: readonly Being[]): Partial<BeingCard> => ({
  lines: [counted('waters', kindred(me)), ...temperAmong(me, all, OF_THE_WILD)],
});

/** The water that is quickest reached, shallow or deep. */
function nearestWater(me: Being, town: Town, reach: number): Spot | null {
  let best: Spot | null = null;
  for (const what of ['shallows', 'deep'] as const) {
    const spot = town.places.near(what, me.x, me.y, me.dice, { reach, by: me.kind.walker, roam: 0 });
    if (!spot) continue;
    if (!best || me.distanceTo(spot.x, spot.y) < me.distanceTo(best.x, best.y)) best = spot;
  }
  return best;
}

function* sinks(me: Being): Row {
  yield stay('under', me.dice.between(8, 18), 'hide');
}

// ---------------------------------------------------------------- the turtle

/** In April the turtle comes ashore to lay. */
const LAYS: readonly Season[] = [from(4, 1, 5, 5)];

export class Turtle extends OfTheRiver {
  override muster(): void {
    this.keep('turtle', 'turtle', 1);
  }

  override *live(me: Being): Row {
    const { town } = this;
    const { dice } = me;
    if (inSeason(town.day, LAYS) && this.clock.between(6, 9)) {
      const sand = this.near(me, 'bank', 20, { quiet: 4 });
      if (sand) {
        yield go({ ...sand, face: sand.face + Math.PI }, 'lay', { near: 0.1 });
        yield stay('dig', dice.between(12, 20), 'lay');
        yield stay('lie', dice.between(6, 12), 'lay');
      }
    }
    const next = this.near(me, dice.chance(0.6) ? 'shallows' : 'deep', 8, { roam: 0.9, room: 0 });
    if (next) yield go(next, 'swim', { near: 0.15 });
    yield stay(dice.chance(0.55) ? 'float' : 'under', dice.between(6, 18), 'float');
  }

  override startled(me: Being, _by: Being, alarm: number): Row | 'again' | 'calm' | null {
    return alarm < Alarm.Go || me.actName === 'under' ? 'calm' : this.slips(me);
  }

  private *slips(me: Being): Row {
    const water = me.sunk > 0.02 ? null : this.near(me, 'shallows', 5, { roam: 0, room: 0 });
    if (water) yield go(water, 'flee', { pace: 3, near: 0.2 });
    yield stay('under', me.dice.between(12, 24), 'hide');
  }

  override card(me: Being): Partial<BeingCard> {
    return inTheseWaters(me, this.members);
  }
}

// ---------------------------------------------------------------- the monitor

export class Monitor extends OfTheRiver {
  override muster(): void {
    this.keep('monitor', 'monitor', 1);
  }

  /** Its hole may be a good way from the water, and so may the ground where it looks for eggs. */
  protected override leftDry(me: Being): boolean {
    return me.actName !== 'under' && !waterWithin(this.town, me.x, me.y, 7);
  }

  /** With its body off the ground and its tongue going in and out it walks the edge; in the morning it suns itself. */
  override *live(me: Being): Row {
    const { dice } = me;
    if (!this.clock.between(8.6, 17.4)) {
      if (me.sunk < 0.01) {
        const reeds = this.near(me, 'marsh', 20) ?? this.near(me, 'bank', 20);
        if (reeds) yield go(reeds, 'home', { near: 0.1 });
      }
      yield stay('under', 40, 'den', { until: () => this.clock.between(8.6, 17.4) });
      return;
    }
    const next = this.near(me, dice.chance(0.85) ? 'bank' : 'marsh', 9, { quiet: 2, roam: 0.6, least: 0.8 });
    if (next) yield go(next, 'prowl', { near: 0.08, pace: dice.between(0.8, 1.3) });
    if (this.clock.between(8.6, 10.6) && dice.chance(0.5)) yield stay('lie', dice.between(10, 22), 'sun');
    else yield stay(dice.chance(0.6) ? 'sniff' : 'alert', dice.between(1.5, 5), 'sniff');
    if (dice.chance(0.12)) yield stay('dig', dice.between(3, 7), 'dig');
  }

  /** Straight into the water, and across. */
  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (me.actName === 'under') return 'calm';
    return alarm < Alarm.Go ? null : this.dives(me, by);
  }

  private *dives(me: Being, by: Being): Row {
    const water =
      this.near(me, 'deep', 5, { roam: 0.2, room: 0 }) ??
      this.near(me, 'shallows', 5, { roam: 0.2, room: 0 });
    if (water) {
      yield go(water, 'flee', { pace: FULL_SPEED, near: 0.2 });
      yield stay('under', me.dice.between(4, 10), 'hide');
      return;
    }
    const to = this.town.awayFrom(me, by, 4);
    if (to) yield go(to, 'flee', { pace: FULL_SPEED, near: 0.3 });
    yield stay('alert', 3, 'alert', { face: towards(me, by) });
  }

  override card(me: Being): Partial<BeingCard> {
    return inTheseWaters(me, this.members);
  }
}

export const RIVER: readonly CompanyKind[] = [
  inTheWater('hippo', 110, 1, 5, (town, site, sort) => new Pod(town, site, sort)),
  // In the flood they are spread over the whole wide water, and few are seen.
  inTheWater('crocodile', 120, 2, 4, (town, site, sort) => new Crocodiles(town, site, sort), [
    from(10, 15, 8, 5),
  ]),
  inTheWater('turtle', 150, 2, 3, (town, site, sort) => new Turtle(town, site, sort)),
  inTheWater('monitor', 150, 2, 2, (town, site, sort) => new Monitor(town, site, sort), [from(2, 25, 12, 5)]),
];
