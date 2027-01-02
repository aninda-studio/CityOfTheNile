// SPDX-License-Identifier: GPL-3.0-or-later
//
// Cattle egrets. They spend the day with a herd of cattle and live on what its feet put up out of the
// grass: each keeps by the head or the hind feet of a beast, sways along like a goose, darts, stabs, stands with
// its neck stretched. The hindmost fly over the others to the front, one or two ride on a back, and one picks
// the flies off the face of a cow that lies and chews. When the herd sets out they feed on where they are and come
// after it once it stands again; at dusk they fly to a tree together and sleep there.
//
// From the card "egret" and table 4 of docs/research/life/birds.md. No old picture of them among cattle has been
// found; how many to a herd, and how often each thing happens, is a guess.
import type { Being } from '../being';
import type { CompanyKind } from '../company';
import { Alarm } from '../needs';
import { fly, go, type Row, ride, stay } from '../steps';
import { counted, OF_A_FLOCK, temperAmong } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import type { Why } from '../whys';
import { towards } from './common';
import { Flock, type Habit } from './flock';
import { Herd } from './herd';
import { shareOf, visits } from './presence';

/** Where they are when there is no herd to be with, and how they sleep. */
export const EGRETS: Habit = {
  kind: 'egret',
  manner: 'pick',
  group: [4, 9],
  each: 90,
  most: 9,
  grounds: ['grazing', 'stubble', 'grass', 'bank'],
  quiet: 2,
  roost: ['tree', 'marsh'],
  wakes: [5.8, 17.8],
  spread: 1.5,
  stays: [60, 140],
  deep: 0.05,
  fright: 'round',
};

/** Whom they keep by: whose feet are heavy enough. */
const CATTLE: ReadonlySet<string> = new Set(['cow', 'ox', 'calf']);
/** Height of a back when it stands and when it lies, tiles, for a beast as large as its model (art/blender/live). */
const BACK = 0.287;
const BACK_LYING = 0.153;
/** So near to its beast it finds something; farther than that it runs after it, and still farther it flies. */
const BESIDE = 0.55;
const FLIES_FROM = 1.7;
/** At this height they fly over one another. */
const LOW = 0.75;
/** Seconds for which one keeps by the same beast. */
const KEEPS = [9, 30] as const;
/** From this speed on, tiles a second, nobody can stand on a back any more. */
const TOO_FAST = 0.18;

/** Pushed so far from the face of its cow, in tiles, it reaches no fly any more. */
const SHOVED = 0.08;

const LIES: ReadonlySet<string> = new Set(['lie', 'chew', 'sleep']);

/** Height of somebody's back above the ground at this moment. */
export function backOf(beast: Being): number {
  if (LIES.has(beast.actName)) return BACK_LYING;
  if (beast.actName === 'down') return BACK + (BACK_LYING - BACK) * beast.phase;
  if (beast.actName === 'up') return BACK_LYING + (BACK - BACK_LYING) * beast.phase;
  return BACK;
}

interface With {
  beast: Being;
  till: number;
}

export class Egrets extends Flock {
  private readonly by = new Map<number, With>();
  /** The change of place of the herd after which they have come. */
  private came = -1;

  private get herd(): Herd | undefined {
    return herdAt(this.town, this.site);
  }

  /** Whether they are with the beasts now, and not on ground of their own. */
  private get among(): Herd | null {
    const { herd } = this;
    return herd && !this.roosting && herd.stage !== 'pen' && this.came === herd.turn ? herd : null;
  }

  override think(): void {
    const { herd, town, clock } = this;
    if (!herd) {
      super.think();
      return;
    }
    // They get up and go to sleep with the herd.
    clock.hour = herd.clock.hour;
    clock.day = herd.clock.day;
    const [from, to] = this.habit.wakes;
    if (!clock.between(from, to) || herd.stage === 'pen' || !herd.place) {
      super.think();
      return;
    }
    if (this.came === herd.turn) return;
    // When the town is opened they have been with it since the morning.
    if (herd.settled || town.seconds < 0.05) {
      this.came = herd.turn;
      this.roosting = false;
      this.flyTo(herd.place);
    } else if (!this.place || this.roosting) super.think();
  }

  // ---------------------------------------------------------------- one of them at its beast

  /** The beast it keeps by for a while: the one that has the fewest of them. */
  private hostOf(me: Being): Being | null {
    const { herd } = this;
    if (!herd || !this.among) return null;
    const { seconds } = this.town;
    const now = this.by.get(me.who);
    if (now && now.till > seconds && !now.beast.leaving && !now.beast.hidden) return now.beast;
    const beast = this.fewest(me, herd);
    if (!beast) return null;
    this.by.set(me.who, { beast, till: seconds + me.dice.between(KEEPS[0], KEEPS[1]) });
    return beast;
  }

  private fewest(me: Being, herd: Herd, not?: Being): Being | null {
    let best: Being | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const m of herd.members) {
      if (!CATTLE.has(m.role) || m.leaving || m.hidden || m.door || m === not) continue;
      let n = 0;
      for (const [who, { beast }] of this.by) if (beast === m && who !== me.who) n++;
      const value = n + me.distanceTo(m.x, m.y) * 0.2 + me.dice.roll() * 0.8 + (m.role === 'calf' ? 0.8 : 0);
      if (value >= least) continue;
      least = value;
      best = m;
    }
    return best;
  }

  /** Beside the head of its beast, where the grass moves, or at its hind feet; null while the beast stands in water. */
  private beside(me: Being, beast: Being): { x: number; y: number } | null {
    const { dice } = me;
    const { town } = this;
    const c = Math.cos(beast.heading);
    const s = Math.sin(beast.heading);
    for (let k = 0; k < 8; k++) {
      const ahead = (dice.chance(0.65) ? dice.between(0.35, 0.8) : dice.between(-0.7, -0.2)) * beast.length;
      const side = (dice.chance(0.5) ? 1 : -1) * (beast.breadth * 0.5 + dice.between(0.07, 0.24));
      const x = beast.x + c * ahead - s * side;
      const y = beast.y + s * ahead + c * side;
      if (this.stands(x, y) && !town.taken(x, y, me.room + 0.02)) return { x, y };
    }
    const flank = { x: beast.x - s * 0.4, y: beast.y + c * 0.4 };
    return this.stands(flank.x, flank.y) ? flank : null;
  }

  /** Where it comes down by its beast; on the bank if that one stands in water. */
  private downBy(me: Being, beast: Being): { x: number; y: number } {
    return this.beside(me, beast) ?? (this.place ? this.spotFor(me, this.place) : me);
  }

  override ownPlace(me: Being): { x: number; y: number } {
    const host = this.hostOf(me);
    return (host && this.beside(me, host)) ?? super.ownPlace(me);
  }

  protected override *feed(me: Being, same: () => boolean): Row {
    while (same()) {
      const host = this.hostOf(me);
      if (host) yield* this.atItsBeast(me, host, same);
      else yield* super.feed(me, () => same() && !this.among);
      // The herd is there, but no beast in it that it could keep by.
      if (!host && this.among) yield stay('alert', 3, 'look');
    }
  }

  /** One thing after another beside its beast; it is asked again after each few of them. */
  private *atItsBeast(me: Being, host: Being, same: () => boolean): Row {
    const { dice } = me;
    const until = this.leavesOff(me, same);
    yield* this.finds(me);
    const far = me.distanceTo(host.x, host.y);
    if (far > BESIDE + host.length * 0.5) {
      const to = this.beside(me, host);
      if (!to) {
        // It waits on the bank while its beast drinks or bathes, and looks out for another.
        this.by.delete(me.who);
        yield stay('alert', dice.between(1.5, 4), 'look', { until });
      } else if (far > FLIES_FROM) yield fly(to, 'follow', { high: LOW });
      else yield go(to, 'follow', { pace: 2.6, near: 0.06, deep: this.brink });
      return;
    }
    const roll = dice.roll();
    if (LIES.has(host.actName) && roll < 0.14 && this.alone(me, 'flies', host)) {
      yield* this.fliesOf(me, host, same);
      return;
    }
    if (roll > 0.975 && this.canRide(me, host)) {
      yield* this.onItsBack(me, host, same);
      return;
    }
    if (roll > 0.9 && this.isHindmost(me)) {
      yield* this.overTheOthers(me);
      return;
    }
    if (host.actName === 'sleep' || (LIES.has(host.actName) && dice.chance(0.5))) {
      // Nothing stirs in the grass while the beasts lie.
      yield stay(dice.chance(0.6) ? 'preen' : 'stand', dice.between(4, 12), 'rest', { until });
      return;
    }
    // A step or two, the neck swaying; then a dart, and the stab.
    const darts = dice.chance(0.4);
    const next = this.stepBy(me, host, darts);
    const pace = darts ? 3.2 : 0.8;
    if (next) yield go(next, darts ? 'dart' : 'strut', { pace, near: 0.03, deep: this.brink });
    if (!same()) return;
    if (dice.chance(darts ? 0.85 : 0.35)) yield stay('peck', dice.between(0.7, 1.3), 'stab', { until });
    else yield stay('alert', dice.between(0.5, 2.2), 'look', { until });
  }

  /** A step that keeps it beside its beast. */
  private stepBy(me: Being, host: Being, darts: boolean): { x: number; y: number } | null {
    const { dice } = me;
    const to = this.downBy(me, host);
    for (let k = 0; k < 4; k++) {
      const a = towards(me, to) + (dice.roll() - 0.5) * (0.8 + k * 0.6);
      const r = darts ? dice.between(0.12, 0.3) : dice.between(0.05, 0.16);
      const x = me.x + Math.cos(a) * r;
      const y = me.y + Math.sin(a) * r;
      if (this.stands(x, y) && !this.town.taken(x, y, me.room)) return { x, y };
    }
    return null;
  }

  /** Whether nobody else does the same thing at the same beast. */
  private alone(me: Being, why: Why, host: Being): boolean {
    return !this.members.some(
      (m) => m !== me && m.step?.why === why && (m.bearer === host || this.by.get(m.who)?.beast === host),
    );
  }

  /** It stands before the face of a cow that lies, and picks the flies off, one by one; the cow holds still. */
  private *fliesOf(me: Being, host: Being, same: () => boolean): Row {
    const { dice } = me;
    const side = dice.chance(0.5) ? 1 : -1;
    const c = Math.cos(host.heading);
    const s = Math.sin(host.heading);
    const ahead = host.length * 0.5 + 0.02;
    const at = { x: host.x + c * ahead - s * side * 0.12, y: host.y + s * ahead + c * side * 0.12 };
    if (!this.stands(at.x, at.y)) return;
    // Somebody bigger may shove it aside, and there are no flies to be had from the air.
    const until = (): boolean => !same() || !LIES.has(host.actName) || me.distanceTo(at.x, at.y) > SHOVED;
    yield go(at, 'flies', { near: 0.03, pace: 0.9, deep: this.brink });
    // Another beast lies in the way.
    if (!me.arrived) return;
    const face = Math.atan2(host.y + s * host.length * 0.4 - at.y, host.x + c * host.length * 0.4 - at.x);
    for (let k = 0; k < 4 && !until(); k++) {
      yield stay('peck', dice.between(0.6, 1), 'flies', { face, until });
      yield stay('alert', dice.between(0.5, 1.6), 'flies', { face, until });
    }
  }

  // ---------------------------------------------------------------- on a back, and over the others

  private canRide(me: Being, host: Being): boolean {
    if (host.role === 'calf' || host.step?.do !== 'stay' || host.actName === 'drink') return false;
    return this.count((m) => m !== me && (m.bearer !== null || m.step?.why === 'back')) < 2;
  }

  private *onItsBack(me: Being, host: Being, same: () => boolean): Row {
    const { dice } = me;
    // Between the shoulders and the hips, or right on the shoulders.
    const ahead = dice.between(-0.12, 0.04);
    const c = Math.cos(host.heading) * host.scale;
    const s = Math.sin(host.heading) * host.scale;
    yield fly(
      { x: host.x + c * ahead, y: host.y + s * ahead, z: backOf(host) * host.scale - host.sunk },
      'back',
      { high: LOW },
    );
    const turn = dice.pick([0, 0.5, -0.5, Math.PI]);
    const height = (): number => backOf(host);
    const until = (): boolean => !same() || host.speed > TOO_FAST;
    for (let k = 1 + Math.floor(dice.roll() * 4); k > 0 && !until(); k--) {
      const act = dice.pick(['stand', 'alert', 'peck', 'preen']);
      const seconds = act === 'peck' ? dice.between(0.8, 1.6) : dice.between(4, 14);
      yield ride(host, act, seconds, 'back', { ahead, height, turn, until });
    }
    yield fly(this.downBy(me, host), 'follow', { high: LOW });
  }

  /** Whether all the others are farther on in the way in which they work through the herd. */
  private isHindmost(me: Being): boolean {
    const c = Math.cos(this.drift);
    const s = Math.sin(this.drift);
    const along = (m: Being): number => m.x * c + m.y * s;
    const mine = along(me);
    return this.members.every((m) => m === me || m.air || along(m) >= mine);
  }

  /** The hindmost flies over the others to the front, and keeps by the foremost beast from then on. */
  private *overTheOthers(me: Being): Row {
    const { herd, town } = this;
    if (!herd) return;
    const c = Math.cos(this.drift);
    const s = Math.sin(this.drift);
    let first: Being | null = null;
    let most = Number.NEGATIVE_INFINITY;
    for (const m of herd.members) {
      if (!CATTLE.has(m.role) || m.leaving || m.hidden || m.door) continue;
      const along = m.x * c + m.y * s;
      if (along <= most) continue;
      most = along;
      first = m;
    }
    if (!first || first === this.by.get(me.who)?.beast) return;
    this.by.set(me.who, { beast: first, till: town.seconds + me.dice.between(KEEPS[0], KEEPS[1]) });
    yield fly(this.downBy(me, first), 'front', { high: LOW });
  }

  // ---------------------------------------------------------------- a man comes

  /** Among cattle they mind a man little: one goes up when he is a few steps off, and comes down by another beast. */
  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    const herd = this.among;
    if (!herd) return super.startled(me, by, alarm);
    if (alarm < Alarm.Go || me.bearer) return 'calm';
    const other = this.fewest(me, herd, this.by.get(me.who)?.beast);
    if (!other || other.distanceTo(by.x, by.y) < 1) return 'calm';
    this.by.set(me.who, { beast: other, till: this.town.seconds + KEEPS[1] });
    return this.flitTo(me, other);
  }

  private *flitTo(me: Being, beast: Being): Row {
    yield fly(this.downBy(me, beast), 'follow', { high: LOW });
  }

  override card(me: Being): Partial<BeingCard> {
    if (!this.herd) return super.card(me);
    const n = this.count(() => true);
    return { lines: [counted('egrets', n), ...temperAmong(me, this.members, OF_A_FLOCK)] };
  }
}

const herdAt = (town: Town, site: number): Herd | undefined =>
  town.companies.find((c): c is Herd => c instanceof Herd && c.site === site);

/** With every herd of cattle that has any, at the times when they are in the valley. */
export const FOLLOWERS: readonly CompanyKind[] = [
  {
    name: 'egrets',
    sites: (town) => {
      if (shareOf('egret', town.age) <= 0) return [];
      const out: number[] = [];
      for (const c of town.companies)
        if (c instanceof Herd && !c.closing && c.ofCattle && c.members.length > 3)
          if (visits(town, 'egrets', 'egret', c.site)) out.push(c.site);
      return out;
    },
    found: (town, site, sort) => new Egrets(town, site, sort, EGRETS),
  },
];
