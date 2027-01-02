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
import type { Clock } from '../clock';
import { Company, type CompanyKind } from '../company';
import { nearestOf } from '../crowd';
import { kindOf } from '../kinds';
import { G } from '../land';
import type { Long } from '../leeway';
import { Alarm } from '../needs';
import type { Spot } from '../places';
import { type Dice, scatter } from '../scatter';
import { follow, go, type Row, stay, waitFor } from '../steps';
import { counted, kindred, OF_THE_WILD, temperAmong } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { FIELDS, type Hours, nextBite, towards, within } from './common';
import { tilesOf } from './grounds';
import { from, inSeason, type Season, shareOf, visits, worthComing } from './presence';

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
      // Counted by the river's bed: nobody moves in for the few weeks in which the fields are a lake.
      const tiles = tilesOf(town, 'bed', quiet);
      if (tiles < each * 0.4) return [];
      const out: number[] = [];
      const room = Math.min(most, Math.ceil(tiles / each));
      const late = !worthComing(town.day, year);
      for (let k = 1; k <= room; k++) {
        if (visits(town, name, name, k) && !(late && !town.company(`river-${name}`, k))) out.push(k);
      }
      return out;
    },
    found: make,
  };
}

/** Farther than this from the water none of them lies down, in tiles. */
const BY_THE_WATER = 2.5;

/** They keep to the river when it stands on the land: whoever settled out there would lie on dry fields in some weeks. */
const BY_THE_BED = 1;
/** Water in which one of them can go down and come up without being seen, in tiles. */
const HIDES_IN = 0.2;

/**
 * A company that lives in the water. Nobody sees them come or go: a head comes up where there was only water, and
 * one day it goes down and does not come up again.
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
    const wish = { reach: FAR, roam: this.goal ? 0.05 : 0.6, river: BY_THE_BED, room: me.room };
    const water =
      town.places.near('deep', x, y, dice, { ...wish, deep: HIDES_IN }) ??
      town.places.near('deep', x, y, dice, wish) ??
      town.places.near('shallows', x, y, dice, wish);
    if (!water) {
      town.putAtEdge(me, x, y);
      return;
    }
    town.putUnder(me, water.x, water.y);
    // They come one by one, each with a breath of its own; in a town that is being opened they have come long ago.
    if (me.skips === 0) town.interrupt(me, rises(dice.between(0.5, 7)));
  }

  override *depart(me: Being): Row {
    const { town } = this;
    if (town.land.depthAt(me.x, me.y) < HIDES_IN) {
      const wish = { reach: FAR, by: me.kind.walker, roam: 0, deep: HIDES_IN };
      const out = town.places.near('deep', me.x, me.y, me.dice, wish) ?? nearestWater(me, town, FAR);
      if (out) yield go(out, 'away', { near: 0.2, pace: 1.5 });
    }
    yield stay('under', 3, 'away');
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
/** Water in which a pod lies, in tiles: on the bottom, with folded legs, heads and a low strip of the back are out. */
const LIES_IN = 0.24;
/** Seconds in one pool before they go to another; and how far off, in tiles. */
const ONE_POOL: readonly [least: number, most: number] = [300, 600];
const NEXT_POOL = 10;
/** Tiles that they go for their grass at night, and how much faster than at leisure they trot there. */
const TO_THE_GRASS = 6;
const TROTS = 1.6;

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
    const held = this.holds();
    this.bored = town.seconds + dice.between(...ONE_POOL);
    for (const quiet of [7, 5, 3, 1]) {
      const pool = town.places.near('deep', x, y, dice, {
        reach: held ? NEXT_POOL : FAR,
        roam: this.place && !held ? 0.1 : 0.5,
        quiet,
        least: this.place ? least : 0,
        by: 'swimmer',
        deep: LIES_IN,
        river: BY_THE_BED,
      });
      if (!pool) continue;
      this.place = pool;
      this.moves++;
      return true;
    }
    return false;
  }

  /** Hours are long in the pool, and longer on the grass, for the way there takes its time too. */
  override haste(clock: Clock): number {
    if (this.ashore) return 0.35;
    return clock.between(5.8, 18.2) ? 0.7 : 1;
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
    return place !== null && town.land.depthAt(place.x, place.y) > LIES_IN - 0.04;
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
    for (let k = 0; k < 14; k++) {
      const a = me.dice.roll() * Math.PI * 2;
      const r = CLOSE * Math.sqrt(me.dice.roll()) * (1 + k * 0.08);
      const x = place.x + Math.cos(a) * r * 1.3;
      const y = place.y + Math.sin(a) * r * 0.8;
      if (this.liesWell(me, x, y)) return { x, y };
    }
    return null;
  }

  private liesWell(me: Being, x: number, y: number): boolean {
    const { town } = this;
    return town.land.depthAt(x, y) > LIES_IN - 0.04 && !town.taken(x, y, me.room + 0.05);
  }

  /** A length or so farther on, but not away from the others. */
  private *shifts(me: Being, place: Spot): Row {
    const { dice } = me;
    for (let k = 0; k < 6; k++) {
      const a = me.heading + (dice.roll() - 0.5) * (1.2 + k);
      const r = dice.between(0.35, 0.8);
      const x = me.x + Math.cos(a) * r;
      const y = me.y + Math.sin(a) * r;
      if (Math.hypot(x - place.x, y - place.y) > CLOSE * 1.4 || !this.liesWell(me, x, y)) continue;
      yield go({ x, y }, 'pool', { near: 0.1, pace: 0.8 });
      return;
    }
  }

  /** Back and ears, a yawn, a ring in the water; and minutes later the head comes up again. */
  private *inThePool(me: Being, place: Spot, same: () => boolean): Row {
    const { town } = this;
    const { dice } = me;
    const until = (): boolean => !same() || this.hides || this.answers(me);
    if (me.distanceTo(place.x, place.y) > CLOSE * 1.6) {
      const spot = this.spotIn(me, place) ?? place;
      yield go(spot, 'pool', { near: 0.15, pace: TROTS });
    }
    const crowded = inSeason(town.day, LOW_WATER);
    while (same()) {
      const roll = dice.roll();
      if (!this.hides && this.answers(me)) yield stay('call', 2.8, 'call');
      else if (this.hides || roll > 0.74) {
        yield stay('under', dice.between(10, 28), this.hides ? 'hide' : 'under');
        // It bellows when the head comes up, most often the bull, and most of all where many share little water.
        if (!this.hides && same() && dice.chance((me.role === 'bull' ? 0.5 : 0.1) * (crowded ? 1.7 : 1))) {
          this.bellow = { by: me, at: town.seconds };
          yield stay('call', 2.8, 'call');
        }
        // Up again: two nostrils, two eyes, two ears, and a while of looking round.
        yield stay('float', dice.between(6, 14), 'float', { until });
      } else if (roll < 0.52) yield stay('float', dice.between(10, 30), 'float', { until });
      else if (roll < (crowded ? 0.64 : 0.57)) yield stay('yawn', 3.4, 'yawn', { until });
      else yield* this.shifts(me, place);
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
    const wish = { reach: TO_THE_GRASS, by: 'swimmer' as const, quiet: 3, roam: 0.1, room: me.room };
    const grass =
      town.places.near('grazing', place.x, place.y, dice, wish) ??
      town.places.near('stubble', place.x, place.y, dice, wish);
    if (!grass) {
      yield* this.inThePool(me, place, same);
      return;
    }
    yield go(grass, 'graze', { near: 0.3, pace: TROTS });
    while (same()) {
      yield stay('graze', dice.between(8, 20), 'graze', { until: () => !same() });
      const next = nextBite(me, town, FIELDS, 0.1, 0.4);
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
/** Water in which it floats with nothing out but eyes, nostrils and some plates of the back, in tiles. */
const DRAWS = 0.12;
/** Tiles to either side along its own stretch of the shore, and how much faster than at leisure it swims there. */
const STRETCH = 6;
/** So far the edge of the water may move up or down the bank before it looks for another stretch, in tiles. */
const MOVES = 0.8;
const CRUISES = 2;
/** How it crosses the sand: on its four legs, no faster than a man walks at leisure. */
const HIGH_WALK = 1.15;
/** Wet sand is still sand to lie on, in tiles of water. */
const DAMP = 0.012;
/** Places on its stretch that it looks at before it comes out, and ways to lie there. */
const BEACHES = 6;
const WAYS_TO_LIE = 4;
/** Whoever is about where it would lie: so many are looked at. */
const NEAR: Being[] = new Array(16);
/** How far the crown of a tree on the bank reaches beyond its own tile on the map, to either side and to the north. */
const CROWN = { side: 0.4, north: 1.2 };

export class Crocodiles extends OfTheRiver {
  /** Each lies at its own hour: they do not come out in step. */
  protected override readonly ownHours = true;
  /** The stretch of the shore that is theirs, some fourteen tiles of it: its middle. */
  private beach: Spot | null = null;

  override muster(): void {
    if (!this.beach) this.findBeach();
    this.keep('crocodile', 'crocodile', this.beach ? 1 + Math.floor(scatter(this.seed, 12) * 2.6) : 0);
  }

  protected override get goal(): Spot | null {
    return this.beach;
  }

  override think(seconds: number): void {
    super.think(seconds);
    if (this.beach && !this.isBank(this.beach)) this.findBeach();
  }

  /** Not built over, and the edge of the water still within a few steps: the river moves it a little every day. */
  private isBank({ x, y, face }: Spot): boolean {
    const { land, ways } = this.town;
    const [c, s] = [Math.cos(face) * MOVES, Math.sin(face) * MOVES];
    return ways.open('swimmer', x, y) && land.depthAt(x + c, y + s) > 0 && land.depthAt(x - c, y - s) <= 0;
  }

  /** Sand rather than grass or reeds, far from the houses and from where people go: "sand islands rather than the bank". */
  private findBeach(): void {
    const { town, dice } = this;
    const { w, h } = town.land;
    const x = this.beach?.x ?? dice.roll() * w;
    const y = this.beach?.y ?? dice.roll() * h;
    let best: Spot | null = null;
    for (const quiet of [9, 6, 4]) {
      let least = Number.POSITIVE_INFINITY;
      const roam = this.beach ? 0.1 : 0.7;
      const wish = { reach: FAR, by: 'swimmer' as const, roam, calm: 16, quiet, river: 2, brink: 0 };
      for (let k = 0; k < 5; k++) {
        const spot = town.places.near('bank', x, y, dice, wish);
        if (!spot) break;
        const ground = town.land.groundAt(spot.x, spot.y);
        const sand = ground === G.Shelf || ground === G.Sand;
        // Where trees stand along the water, or the bank is steep, none of them would come out to lie in the sun.
        const lies = this.bedBehind(kindOf('crocodile'), spot, dice);
        const value = Math.hypot(spot.x - x, spot.y - y) + (sand ? 0 : 12) + (lies ? 0 : 30);
        if (value >= least) continue;
        least = value;
        best = spot;
      }
      if (best) break;
    }
    this.beach = best;
  }

  private suns(clock: Clock): boolean {
    return within(clock, inSeason(this.town.day, WINTER) ? NOON : EARLY_AND_LATE);
  }

  /** Half of all that are seen by day lie in the sun. */
  override haste(clock: Clock): number {
    return this.suns(clock) ? 0.4 : 1;
  }

  override *live(me: Being): Row {
    const { town, beach } = this;
    const { dice } = me;
    if (!beach) {
      yield stay('under', 10, 'under');
      return;
    }
    const suns = (): boolean => this.suns(me.clock);
    const by = 'swimmer' as const;
    if (suns() && !town.weather.dust) {
      const place = this.placeInTheSun(me, beach);
      if (place) {
        yield* this.inTheSun(me, place);
        return;
      }
    }
    // Mostly it does nothing. Now and then it is a few lengths farther on.
    const strays = me.distanceTo(beach.x, beach.y) > STRETCH + 1;
    if (strays || dice.chance(0.3) || town.land.depthAt(me.x, me.y) < DRAWS) {
      const from = strays ? beach : me;
      const wish = { reach: strays ? STRETCH : 3, by, roam: 0.8, deep: DRAWS, river: BY_THE_BED };
      const water = town.places.near('deep', from.x, from.y, dice, wish);
      if (water) yield go(water, 'swim', { near: 0.2, pace: strays ? CRUISES : dice.between(0.8, 1.2) });
    }
    // Eyes and nostrils, and the water runs past them; or nothing at all.
    if (dice.chance(0.75)) yield stay('float', dice.between(30, 75), 'lurk', { until: suns });
    else yield stay('under', dice.between(10, 24), 'under');
  }

  /**
   * Where the whole of it can lie on dry ground, a little back from the edge of the water. It lies along the water or
   * with its head towards it, never with its tail in the way of its flight.
   */
  private placeInTheSun(me: Being, beach: Spot): { edge: Spot; bed: Spot } | null {
    const { places } = this.town;
    const { dice, length } = me;
    const room = length * 0.4;
    const wish = { reach: STRETCH, by: 'swimmer', roam: 0.6, room, quiet: 3, river: 2, brink: 0 } as const;
    let best: { edge: Spot; bed: Spot } | null = null;
    let most = 0;
    for (let k = 0; k < BEACHES; k++) {
      const edge = places.near('bank', beach.x, beach.y, dice, wish);
      if (!edge) break;
      const bed = this.bedBehind(me, edge, dice);
      const free = bed && !this.lieInTheWay(me, bed) && !this.isDisturbed(me, bed);
      const worth = free ? this.worth(bed, edge) : 0;
      if (!bed || worth <= most) continue;
      most = worth;
      best = { edge, bed };
    }
    return best;
  }

  /** Where one so long and broad can lie a little back from a point at the edge of the water. */
  private bedBehind(size: Long, edge: Spot, dice: Dice): Spot | null {
    const { length, breadth } = size;
    const [c, s] = [Math.cos(edge.face), Math.sin(edge.face)];
    for (let k = 0; k < WAYS_TO_LIE; k++) {
      // On a narrow bank of sand it can only lie along it.
      const face = edge.face + (k < WAYS_TO_LIE / 2 ? dice.between(-1.1, 1.1) : dice.pick([-1.5, 1.5]));
      for (let back = breadth; back < length * 0.5 + 0.35; back += 0.07) {
        const bed = { x: edge.x - c * back, y: edge.y - s * back, face };
        if (this.liesDry(size, bed) && this.isSunny(size, bed)) return bed;
      }
    }
    return null;
  }

  /** "Sand islands in mid-river rather than the bank", and rather sand than the grass of the bank, far from the houses. */
  private worth({ x, y }: Spot, edge: Spot): number {
    const { land } = this.town;
    const ground = land.groundAt(x, y);
    let island = false;
    for (let r = 0.4; r < 2.5 && !island; r += 0.3)
      island = land.depthAt(edge.x - Math.cos(edge.face) * r, edge.y - Math.sin(edge.face) * r) > DAMP * 3;
    const quiet = Math.min(land.quiet[land.tile(x, y)], 9);
    return quiet + (ground === G.Shelf || ground === G.Sand ? 4 : 0) + (island ? 6 : 0);
  }

  /** Neither its head nor its tail under a tree. */
  private isSunny({ length }: Long, { x, y, face }: Spot): boolean {
    const [c, s] = [Math.cos(face) * length * 0.4, Math.sin(face) * length * 0.4];
    const { town } = this;
    return inTheOpen(town, x, y) && inTheOpen(town, x + c, y + s) && inTheOpen(town, x - c, y - s);
  }

  /** Whether another lies there, or is on its way there. */
  private lieInTheWay(me: Being, { x, y, face }: Spot): boolean {
    return this.town.taken(x, y, me.length * 0.4, me) || !this.town.hasRoom(me, x, y, face);
  }

  /** Whether somebody is about there before whom it would go back into the water: ships' crews camp on the banks that it likes. */
  private isDisturbed(me: Being, { x, y }: Spot): boolean {
    const goes = me.kind.shy[1];
    const n = this.town.crowd.around(x, y, goes, NEAR, NEAR.length, ({ kind }) => kind.scares > 0);
    for (let k = 0; k < n; k++) {
      const other = NEAR[k];
      const { scares, awes } = other.kind;
      if (other.company === this || me.length > awes) continue;
      const at = nearestOf(other, x, y);
      if (Math.hypot(at.x - x, at.y - y) < goes * scares) return true;
    }
    return false;
  }

  /** Whether it would lie there with nothing in the water, from the snout to the tip of the tail. */
  private liesDry({ length, breadth }: Long, { x, y, face }: Spot): boolean {
    const { land, ways } = this.town;
    const [c, s] = [Math.cos(face), Math.sin(face)];
    // The snout first, which is nearest to the water.
    for (let along = 0.5; along > -0.51; along -= 0.1) {
      for (const across of [-0.4, 0, 0.4]) {
        const px = x + c * along * length - s * across * breadth;
        const py = y + s * along * length + c * across * breadth;
        if (land.depthAt(px, py) > DAMP || !ways.open('swimmer', px, py)) return false;
      }
    }
    return true;
  }

  private *inTheSun(me: Being, { edge, bed }: { edge: Spot; bed: Spot }): Row {
    const { dice, length } = me;
    const { land } = this.town;
    const { face } = bed;
    yield go(edge, 'sun', { near: 0.2, pace: CRUISES });
    yield go(bed, 'sun', { near: 0.03, pace: HIGH_WALK });
    const [x, y] = [bed.x + Math.cos(face) * length * 0.5, bed.y + Math.sin(face) * length * 0.5];
    // It stays until the sun is no longer what it came for, or the river has come up to its snout. Whoever has been
    // driven off looks for another place later, where nobody is about.
    const enough = (): boolean =>
      !this.suns(me.clock) || land.depthAt(x, y) > DAMP || me.distanceTo(bed.x, bed.y) > 0.1;
    while (!enough() && this.liesDry(me, bed)) {
      const act = dice.chance(0.55) ? 'gape' : 'lie';
      yield stay(act, dice.between(12, 40), 'sun', { face, until: enough });
    }
  }

  /** Over the edge in one glide, and it is gone. In the water it sinks backwards without a ripple. */
  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (me.actName === 'under' || alarm < Alarm.Go) return 'calm';
    if (alarm < Alarm.Flee && this.waterBetween(me, by)) return 'calm';
    if (me.sunk > 0.05) return sinks(me);
    return this.slides(me);
  }

  /** From the other bank a man may look at it as long as he likes. */
  private waterBetween(me: Being, by: Being): boolean {
    if (me.sunk > 0.05 || by.afloat || by.kind.set === 'boats') return false;
    return this.town.land.depthAt((me.x + by.x) / 2, (me.y + by.y) / 2) > 0.2;
  }

  private *slides(me: Being): Row {
    const water = plunge(me, this.town, DRAWS, 6) ?? nearestWater(me, this.town, 6);
    if (water) yield go(water, 'flee', { pace: 4, near: 0.05 });
    yield stay('under', me.dice.between(10, 22), 'hide');
  }

  override card(me: Being): Partial<BeingCard> {
    return inTheseWaters(me, this.members);
  }
}

/** Whether the sun comes down on a point: a tree on the bank throws its crown over what lies to the north of its foot. */
function inTheOpen({ land }: Town, x: number, y: number): boolean {
  const { side, north } = CROWN;
  for (let ty = Math.floor(y); ty <= y + north; ty++)
    for (let tx = Math.floor(x - 1 - side) + 1; tx <= x + side; tx++)
      if (land.groundAt(tx + 0.5, ty + 0.5) === G.Trees) return false;
  return true;
}

/** How many of its kind there are in the river here, and whether this one lets people come near. */
const inTheseWaters = (me: Being, all: readonly Being[]): Partial<BeingCard> => ({
  lines: [counted('waters', kindred(me)), ...temperAmong(me, all, OF_THE_WILD)],
});

/**
 * The nearest place where it can go down, straight over the sand and through the shallows: on a flat shelf that may be some
 * metres from the water's edge, and nobody vanishes in water to the ankles.
 */
function plunge(me: Being, town: Town, deep: number, reach: number): { x: number; y: number } | null {
  const { land, ways } = town;
  for (let r = 0.1; r <= reach; r += 0.15) {
    let best: { x: number; y: number } | null = null;
    let most = deep;
    for (let k = 0; k < 16; k++) {
      const a = me.heading + (k * Math.PI) / 8;
      const [x, y] = [me.x + Math.cos(a) * r, me.y + Math.sin(a) * r];
      const depth = land.depthAt(x, y);
      if (depth < most || !ways.open(me.kind.walker, x, y)) continue;
      most = depth;
      best = { x, y };
    }
    if (best) return best;
  }
  return null;
}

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
/** Water in which only the snout is out, in tiles. */
const SNOUT_OUT = 0.05;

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
    const next = this.near(me, dice.chance(0.6) ? 'shallows' : 'deep', 3, {
      roam: 0.8,
      room: 0,
      deep: SNOUT_OUT,
      river: BY_THE_BED,
    });
    if (next && dice.chance(0.35)) yield go(next, 'swim', { near: 0.15, pace: dice.between(1, 1.6) });
    yield stay(dice.chance(0.55) ? 'float' : 'under', dice.between(18, 45), 'float');
  }

  override startled(me: Being, _by: Being, alarm: number): Row | 'again' | 'calm' | null {
    return alarm < Alarm.Go || me.actName === 'under' ? 'calm' : this.slips(me);
  }

  private *slips(me: Being): Row {
    const water = me.sunk > SNOUT_OUT ? null : plunge(me, this.town, SNOUT_OUT * 1.4, 5);
    if (water) yield go(water, 'flee', { pace: 3, near: 0.05 });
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
    const next = this.near(me, dice.chance(0.85) ? 'bank' : 'marsh', 5, { quiet: 2, roam: 0.6, least: 0.6 });
    if (next) yield go(next, 'prowl', { near: 0.08, pace: dice.between(0.8, 1.3) });
    if (this.clock.between(8.6, 11.6) && dice.chance(0.7)) yield stay('lie', dice.between(14, 32), 'sun');
    else yield stay(dice.chance(0.6) ? 'sniff' : 'alert', dice.between(2, 6), 'sniff');
    if (dice.chance(0.25)) yield stay('dig', dice.between(4, 10), 'dig');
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
    me.gotAway();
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
