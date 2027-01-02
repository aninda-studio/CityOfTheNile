// SPDX-License-Identifier: GPL-3.0-or-later
//
// The cats of the town: none about the houses before the seventh mission, one here and there in it, some in
// the eighth, at the granaries most of all. By day a cat lies curled at the foot of the wall or indoors,
// washes, and lies down again somewhere else. When the sun is down it goes from the granary to the heap and
// along the gardens, stands, listens, creeps with its belly to the ground, waits like stone and springs.
// Before a dog it is in at the door at once.
//
// From the card of the cat in docs/research/life/animals-kept.md; seconds and distances are guesses.
import type { Building } from '../../core/types';
import type { Being } from '../being';
import type { Clock } from '../clock';
import { Company, type CompanyKind } from '../company';
import { Alarm } from '../needs';
import type { Spot } from '../places';
import { go, goInto, type Row, stay } from '../steps';
import { ageOfOne, line, placeOf, temperOf } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import { type Hours, inLegs, isDog, towards, within } from './common';
import { atTheWall, type Ground, groundNear } from './grounds';
import { chosen, homes, kept } from './keeps';

/** Out and about from sunset until the sun has warmed the walls. */
const UP: readonly Hours[] = [[18, 7]];
const HEAT: readonly Hours[] = [[11, 16]];

/** Where there are mice, best first; and how far from its door it goes for them. */
const HUNTS: readonly Ground[] = ['@granary', 'heap', '@bakery', 'ripe', 'stubble', 'grass', 'rubbish'];
const RANGE = [6, 12] as const;
/** When it wakes and its bed is still in the shade it mostly turns round once and lies down again. */
const STAYS = 0.75;
/** It goes where people go, and does not swim. */
const DRY = 'person';

/** The share of homes and of granaries that have one, by the letter of the table: [guess]. */
const HOMES: Readonly<Record<string, number>> = { r: 0.02, s: 0.08 };
const GRANARIES: Readonly<Record<string, number>> = { r: 0.04, s: 0.12 };
/** The first age with cats about the houses: before it there is one great man's cemetery, and no home. */
const FIRST = 7;

export class Cats extends Company {
  override muster(): void {
    const b = this.building;
    this.keep('cat', 'cat', b && b.built >= 1 ? 1 : 0);
  }

  /** Its rounds are part of its nights, and the days that it sleeps through are longer than they. */
  override readonly goesOn = 0.6;
  override haste(clock: Clock): number {
    return within(clock, UP) ? 0.8 : 0.4;
  }

  get up(): boolean {
    return within(this.clock, UP);
  }

  override *live(me: Being): Row {
    const b = this.building;
    if (!b) return;
    // One cat is out every night, another hardly leaves its doorstep.
    const lazy = 1 - me.temper.lively;
    if (!this.up) yield* this.dozes(me, b);
    else if (me.dice.chance(0.05 + 0.85 * lazy * lazy)) yield* this.sits(me, b);
    else yield* this.hunts(me, b);
  }

  // ---------------------------------------------------------------- by day

  private *dozes(me: Being, b: Building): Row {
    const { dice } = me;
    const until = (): boolean => this.up;
    if (dice.chance(within(this.clock, HEAT) ? 0.55 : 0.2)) {
      if (!me.hidden) yield goInto(b, 'home');
      yield stay('sleep', dice.between(30, 70), 'sleep', { until });
      return;
    }
    yield* this.toBed(me, b);
    yield stay('curl', dice.between(20, 55), 'sleep', { until });
    yield* this.washes(me);
  }

  /** At the foot of the wall, not always at the same place. */
  private *toBed(me: Being, b: Building): Row {
    const beds = atTheWall(this.town, b, DRY);
    const lies = !me.hidden && beds.some((at) => me.distanceTo(at.x, at.y) < 0.3);
    if (lies && me.dice.chance(STAYS)) return;
    const bed = beds.length > 0 ? me.dice.pick(beds) : null;
    if (bed && (me.hidden || me.distanceTo(bed.x, bed.y) > 0.3))
      yield go(bed, 'home', { near: 0.05, by: DRY });
  }

  private *washes(me: Being): Row {
    const { dice } = me;
    yield stay('sit', dice.between(3, 9), 'wash');
    if (dice.chance(0.4)) yield stay('scratch', dice.between(1.5, 3), 'scratch');
  }

  // ---------------------------------------------------------------- by night

  /** On the doorstep, and sees who goes by. */
  private *sits(me: Being, b: Building): Row {
    // Or wherever it is, if it has not just come out.
    if (me.hidden || me.door || me.dice.chance(0.4)) yield* this.toBed(me, b);
    yield stay('sit', me.dice.between(5, 16), 'watch');
    yield* this.washes(me);
  }

  private *hunts(me: Being, b: Building): Row {
    const { town } = this;
    const { dice } = me;
    const goal = this.goal(b);
    if (!goal) {
      yield* this.sits(me, b);
      return;
    }
    yield* inLegs(me, town, goal, {
      why: 'prowl',
      by: DRY,
      pace: 1,
      leg: 1.7,
      goes: () => this.up,
      stop: () => stay(dice.pick(['sit', 'alert', 'listen']), dice.between(0.8, 4), 'listen'),
    });
    for (let k = 1 + Math.floor(dice.roll() * 3); k > 0 && this.up && me.arrived; k--) yield* this.stalks(me);
  }

  /** It has heard something: down, step by step up to it, still as a stone, and all four feet off the ground. */
  private *stalks(me: Being): Row {
    const { dice } = me;
    yield stay('listen', dice.between(1.5, 4), 'listen');
    const mouse = this.prey(me);
    if (!mouse) return;
    const far = me.distanceTo(mouse.x, mouse.y);
    const part = Math.max(0, 1 - 0.24 / far);
    const near = { x: me.x + (mouse.x - me.x) * part, y: me.y + (mouse.y - me.y) * part };
    yield go(near, 'creep', { gait: 'creep', pace: 0.4, near: 0.04, by: DRY });
    if (!me.arrived) return;
    const face = towards(me, mouse);
    yield stay('crouch', dice.between(4, 12), 'crouch', { face });
    yield stay('pounce', 0.9, 'pounce', { face });
    // More often than not it was too late.
    if (dice.chance(0.35)) yield stay('eat', dice.between(4, 9), 'eat', { face });
    else yield stay('sit', dice.between(1.5, 4), 'wash');
  }

  /** Where something rustles, a few steps before it. */
  private prey(me: Being): { x: number; y: number } | null {
    const { town } = this;
    for (let k = 0; k < 6; k++) {
      const a = me.heading + me.dice.between(-1.3, 1.3);
      const r = me.dice.between(0.4, 0.85);
      const [x, y] = [me.x + Math.cos(a) * r, me.y + Math.sin(a) * r];
      if (town.ways.open(DRY, x, y) && town.dry(x, y) && !town.taken(x, y, 0.12)) return { x, y };
    }
    return null;
  }

  private goal(b: Building): Spot | null {
    const { town, dice } = this;
    const { outX, outY } = town.places.door(b);
    const first = Math.floor(dice.roll() ** 1.5 * HUNTS.length);
    for (const reach of RANGE)
      for (let k = 0; k < HUNTS.length; k++) {
        const spot = groundNear(town, HUNTS[(first + k) % HUNTS.length] as Ground, outX, outY, dice, {
          reach,
          by: DRY,
          roam: 0.7,
          room: 0.05,
          least: 1,
          afoot: true,
        });
        if (spot) return spot;
      }
    return null;
  }

  // ---------------------------------------------------------------- others

  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    // Its own people may step over it.
    if (by.company.site === this.site) return 'calm';
    if (isDog(by)) return alarm >= Alarm.Go ? this.flees(me, by) : null;
    if (me.actName === 'curl' || me.actName === 'crouch')
      return alarm >= Alarm.Flee ? makesOff(this.town, me, by) : 'calm';
    return alarm >= Alarm.Go ? makesOff(this.town, me, by) : null;
  }

  /** Like an arrow to its door, and stays indoors until all is quiet. */
  private *flees(me: Being, by: Being): Row {
    const { dice } = me;
    const b = this.building;
    if (!b) return;
    const { outX, outY } = this.town.places.door(b);
    if (me.distanceTo(outX, outY) > 9) {
      yield* makesOff(this.town, me, by);
      return;
    }
    yield goInto(b, 'home', dice.between(8, 11));
    yield stay('alert', dice.between(15, 40), 'home');
  }

  override *depart(me: Being): Row {
    const b = this.building;
    if (b) yield goInto(b, 'home');
    else yield* super.depart(me);
  }

  override card(me: Being): Partial<BeingCard> {
    const b = this.building;
    const lines = b ? [line('cat', placeOf(b))] : [];
    return {
      lines: [...lines, ...ageOfOne(me), ...temperOf(me, { lively: 'lively.cat', lazy: 'lazy.cat' })],
    };
  }
}

/** A few bounds away, and a look back. */
function* makesOff(town: Town, me: Being, by: Being): Row {
  const to = town.awayFrom(me, by, 1.6);
  if (to) yield go(to, 'aside', { pace: me.dice.between(4, 7), near: 0.1 });
  me.gotAway();
  yield stay('alert', me.dice.between(1.5, 3), 'alert', { face: towards(me, by) });
}

export const CATS: CompanyKind = {
  name: 'cats',
  ofBuildings: true,
  sites: (town) => {
    if (town.age < FIRST) return [];
    const letter = kept('cat', town.age);
    const some = (all: readonly Building[], share: number): number[] =>
      all.filter((b) => b.built >= 1 && chosen(town, b, 'cat', share)).map((b) => b.id);
    return [
      ...some(homes(town), HOMES[letter] ?? 0),
      ...some(town.buildings('granary'), GRANARIES[letter] ?? 0),
    ];
  },
  found: (town, site, sort) => new Cats(town, site, sort),
};
