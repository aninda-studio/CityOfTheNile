// SPDX-License-Identifier: GPL-3.0-or-later
//
// Apes from the far south, in the few great houses that could have them. A green monkey sits on the doorstep
// beside the hounds, takes an onion to pieces, looks about, and cannot leave a tail alone. And a man walks
// through the market with a pair of baboons: they go before him, sit when he stands, yawn, and the male has
// his eye on the baskets.
//
// From the cards of monkey and baboon in docs/research/life/animals-kept.md: the market scene is in a tomb of
// about 2450 BC, and whether the baboon there is a thief or the keeper's helper nobody knows, so no more is
// shown than that people know them and give them room. Seconds, distances and how many have them are guesses.
import type { Building, BuildingId } from '../../core/types';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { Alarm } from '../needs';
import type { Spot } from '../places';
import { scatter } from '../scatter';
import { follow, go, goInto, type Row, stay, waitFor } from '../steps';
import { line, placeOf } from '../telling';
import type { BeingCard } from '../types';
import { type Doing, type Hours, isDog, oneOf, towards, within } from './common';
import { atTheWall, groundNear } from './grounds';
import { chosen, homes, isGreat, kept } from './keeps';

const DRY = 'person';

// ---------------------------------------------------------------- the monkey on the doorstep

const PLAYS: readonly Hours[] = [
  [7, 11],
  [15, 18],
];
/** Of the great yards of an age that knew them, so many have one. */
const WITH_MONKEY = 0.15;
const SITS: readonly Doing[] = [
  ['sit', 4, 3, 9],
  ['eat', 4, 3, 8],
  ['scratch', 2, 1.5, 3.5],
  ['alert', 2, 1.5, 4],
  ['call', 0.5, 0.8, 1.6],
];

export class Monkeys extends Company {
  override muster(): void {
    const { building: b, seed } = this;
    this.keep('monkey', 'monkey', b && b.built >= 1 ? (scatter(seed, 81) < 0.25 ? 2 : 1) : 0);
  }

  private get up(): boolean {
    return within(this.clock, PLAYS);
  }

  override *live(me: Being): Row {
    const { town, building: b } = this;
    const { dice } = me;
    if (!b) return;
    if (!this.up) {
      if (!me.hidden) yield goInto(b, 'home');
      yield waitFor(() => this.up, 60, 'sleep', 'sleep');
      return;
    }
    const door = town.places.door(b);
    const tail = dice.chance(0.16) ? this.tailNear(me) : null;
    if (tail) {
      yield* this.pulls(me, tail);
      return;
    }
    const far = me.hidden || me.door !== null || me.distanceTo(door.outX, door.outY) > 1.6;
    if (far || dice.chance(0.4)) {
      // On the threshold as often as not, or a quick run along the wall.
      const walls = atTheWall(town, b, DRY);
      const spot =
        dice.chance(0.6) && walls.length > 0
          ? dice.pick(walls)
          : town.spotAround(me, door.outX, door.outY, 1.1, 0.02);
      if (spot) yield go(spot, 'play', { pace: dice.between(1, 3.5), near: 0.05, by: DRY });
    }
    const [act, , least, most] = oneOf(dice, SITS);
    yield stay(act, dice.between(least, most), act === 'eat' ? 'eat' : 'watch', { until: () => !this.up });
  }

  /** A hound or a crane of the house that lies or stands with its back to it. */
  private tailNear(me: Being): Being | null {
    const n = this.town.crowd.around(me.x, me.y, 3, NEAR, NEAR.length, hasTail);
    for (let k = 0; k < n; k++) {
      const m = NEAR[k] as Being;
      if (m.role !== 'puppy' && m.step?.do === 'stay' && !m.hidden && !m.door) return m;
    }
    return null;
  }

  /** On the first walls that show one it is at the tail of a hound: a pull, and away. */
  private *pulls(me: Being, whom: Being): Row {
    const { town } = this;
    const { dice } = me;
    const behind = whom.length * 0.5 + me.length * 0.5 + 0.01;
    const at = {
      x: whom.x - Math.cos(whom.heading) * behind,
      y: whom.y - Math.sin(whom.heading) * behind,
    };
    if (!town.ways.open(DRY, at.x, at.y)) return;
    yield go(at, 'play', { pace: 0.8, near: 0.05, by: DRY });
    if (!me.arrived || whom.step?.do !== 'stay') return;
    yield stay('eat', 0.8, 'tease', { face: towards(me, whom) });
    town.interrupt(whom, turnsRound(whom, me));
    const to = town.awayFrom(me, whom, 1.4);
    if (to) yield go(to, 'play', { pace: 4, near: 0.1, by: DRY });
    yield stay('alert', dice.between(1.5, 3), 'watch', { face: towards(me, whom) });
  }

  override startled(_me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (by.company.site === this.site || isDog(by)) return 'calm';
    return alarm >= Alarm.Flee ? null : 'calm';
  }

  override *depart(me: Being): Row {
    const b = this.building;
    if (b) yield goInto(b, 'home');
    else yield* super.depart(me);
  }

  override card(): Partial<BeingCard> {
    const b = this.building;
    return { lines: b ? [line('monkey', placeOf(b))] : [] };
  }
}

const NEAR: Being[] = new Array(8);
const hasTail = (m: Being): boolean => m.kind.name === 'hound' || m.kind.name === 'tamecrane';

/** What has pulled there? */
function* turnsRound(me: Being, by: Being): Row {
  yield stay('alert', 0.5, 'alert', { face: towards(me, by) });
  yield stay('call', me.dice.between(0.8, 1.5), 'call', { face: towards(me, by) });
  yield stay('stand', me.dice.between(1, 3), 'watch', { face: towards(me, by) });
}

export const MONKEYS: CompanyKind = {
  name: 'monkeys',
  ofBuildings: true,
  sites: (town) =>
    kept('monkey', town.age) === '-'
      ? []
      : homes(town)
          .filter((b) => isGreat(town, b) && chosen(town, b, 'monkey', WITH_MONKEY))
          .map((b) => b.id),
  found: (town, site, sort) => new Monkeys(town, site, sort),
};

// ---------------------------------------------------------------- the man with the baboons

const WALKS: readonly Hours[] = [
  [8, 10.5],
  [16, 18],
];
/** Where he walks with them in which age, and in what share of the towns: [guess]. */
const WALKED: Readonly<Record<number, readonly [at: BuildingId, share: number]>> = {
  // The market of the tomb pictures of the fifth mission; and the quay to which ships from Punt come.
  5: ['market', 0.35],
  8: ['dock', 0.2],
};
/** So long he stands at each stop, in seconds, and so far he goes to the next at most, in tiles: [guess]. */
const STANDS: readonly [least: number, most: number] = [22, 45];
const ONWARDS = 2.6;
/** What they do meanwhile: they sit. */
const HALTS: readonly Doing[] = [
  ['sit', 9, 6, 14],
  ['scratch', 2, 1.5, 3],
  ['yawn', 1.2, 1.4, 2],
  ['alert', 0.8, 1.5, 3],
  ['call', 0.25, 0.8, 1.4],
];

/** In the house, in its yard or in the gate. */
const indoors = (m: Being): boolean => m.hidden || m.door !== null;

export class Baboons extends Company {
  /** Rises whenever he goes on or stands still. */
  turn = 0;
  private halts = false;

  override muster(): void {
    const all = this.building ? 1 : 0;
    this.keep('keeper', 'man', all);
    this.keep('male', 'baboon', all);
    this.keep('female', 'baboon', all);
  }

  private get out(): boolean {
    return within(this.clock, WALKS);
  }

  /** They belong to the great house of the town: from there they come, and there they go again. */
  private get house(): Building | undefined {
    return this.town.buildings('townCentre').find((b) => b.built >= 1) ?? this.building;
  }

  override arrive(me: Being): void {
    const b = this.house;
    if (b) this.town.putInside(me, b);
    else super.arrive(me);
  }

  override *live(me: Being): Row {
    if (me.role === 'keeper') yield* this.keeper(me);
    else yield* this.baboon(me);
  }

  private set(halts: boolean): void {
    this.halts = halts;
    this.turn++;
  }

  private *keeper(me: Being): Row {
    const { dice, house, building: b } = this;
    if (!house || !b) return;
    if (!this.out) {
      this.set(false);
      if (!me.hidden) yield goInto(house, 'home');
      yield waitFor(() => this.out, 60, 'sit', 'home');
      return;
    }
    const spot = this.halt(me, b);
    if (!spot) {
      yield waitFor(() => !this.out, 20, 'stand', 'watch');
      return;
    }
    this.set(false);
    yield go(spot, 'baboons', { pace: 0.75, near: 0.15, waits: () => this.lag(me) });
    this.set(true);
    let left = dice.between(...STANDS);
    while (left > 0 && this.out) {
      const seconds = dice.between(6, 14);
      yield stay(dice.pick(['stand', 'stand', 'talk']), seconds, 'baboons');
      left -= seconds;
    }
  }

  /** They stop where they like, and come out of the gate after him: he waits for them. */
  private lag(me: Being): boolean {
    return (
      !me.door &&
      me.stepTime > 1 &&
      this.members.some((m) => m !== me && (indoors(m) || m.distanceTo(me.x, me.y) > 0.9))
    );
  }

  /** The next corner of the place, not far from where he stands. */
  private halt(me: Being, b: Building): Spot | null {
    const [x, y] = [b.x + b.w / 2, b.y + b.h / 2];
    const wish = { reach: 6, by: DRY, room: 0.2, roam: 0.5 } as const;
    let best: Spot | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let k = 0; k < 5; k++) {
      const spot = groundNear(this.town, `@${b.type}`, x, y, me.dice, wish);
      const far = spot ? me.distanceTo(spot.x, spot.y) : 0;
      if (!spot || far < 0.7 || far >= least) continue;
      if (far < ONWARDS) return spot;
      best = spot;
      least = far;
    }
    return best;
  }

  /** Before him, one to the left and one to the right, as on two short cords. */
  private *baboon(me: Being): Row {
    const { dice } = me;
    const man = this.member('keeper');
    if (!man || man.leaving) return;
    const { turn } = this;
    const same = (): boolean => this.turn === turn && !man.door && !man.hidden;
    // Through the gate they go one behind the other: he, then the male, then the female.
    const before = me.role === 'male' ? man : (this.member('male') ?? man);
    if (man.hidden) {
      const { house } = this;
      if (!me.hidden && !before.hidden) {
        yield waitFor(() => before.hidden || !man.hidden, 20, 'sit', 'home');
        return;
      }
      if (!me.hidden && house) yield goInto(house, 'home');
      yield waitFor(() => !man.hidden, 60, 'sit', 'home');
      return;
    }
    if (indoors(me) ? indoors(man) || indoors(before) : man.door) {
      const inside = indoors(me);
      yield waitFor(
        () => (inside ? !indoors(man) && !indoors(before) : man.hidden || !man.door),
        20,
        'sit',
        'home',
      );
      return;
    }
    const side = me.role === 'male' ? 0.17 : -0.17;
    if (!this.halts) {
      yield follow(man, dice.between(3, 7), 'stroll', { behind: -0.3, side, until: () => !same() });
      return;
    }
    const at = {
      x: man.x + Math.cos(man.heading) * 0.3 - Math.sin(man.heading) * side,
      y: man.y + Math.sin(man.heading) * 0.3 + Math.cos(man.heading) * side,
    };
    if (me.distanceTo(at.x, at.y) > 0.2 && this.town.ways.open(DRY, at.x, at.y))
      yield go(at, 'stroll', { near: 0.05, by: DRY });
    const [act, , least, most] = oneOf(dice, HALTS);
    yield stay(act, dice.between(least, most), 'watch', { until: () => !same() });
  }

  override startled(_me: Being, _by: Being, _alarm: number): 'calm' {
    return 'calm';
  }

  override *depart(me: Being): Row {
    const { house } = this;
    if (house) yield goInto(house, 'home');
    else yield* super.depart(me);
  }

  override card(me: Being): Partial<BeingCard> {
    const { house } = this;
    return { lines: house ? [line(me.role === 'keeper' ? 'baboons.man' : 'baboons', placeOf(house))] : [] };
  }
}

export const BABOONS: CompanyKind = {
  name: 'baboons',
  ofBuildings: true,
  sites: (town) => {
    const walked = WALKED[town.age];
    if (!walked || kept('baboon', town.age) === '-') return [];
    const [at, share] = walked;
    const first = town.buildings(at).find((b) => b.built >= 1);
    return first && scatter(town.seed, 82) < share ? [first.id] : [];
  },
  found: (town, site, sort) => new Baboons(town, site, sort),
};
