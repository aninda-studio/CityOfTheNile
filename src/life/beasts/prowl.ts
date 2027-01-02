// SPDX-License-Identifier: GPL-3.0-or-later
//
// Those who go about alone, and mostly at the rim of the day: the jackal that comes down to the graves at
// dusk, the fox in the gardens, the hyena that is gone before the sun, the swamp cat in the reeds, the
// ichneumon along the bank, the hare that lies flat until one nearly treads on it, the hedgehog that trots from
// beetle to beetle, the cobra that rears before one's feet. Outside their hours they are in their holes, and
// nobody sees them.
//
// From the cards and part 4 of docs/research/life/animals-wild.md; seconds and the length of a leg are guesses.
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import { kindOf } from '../kinds';
import { Alarm } from '../needs';
import type { Spot, What } from '../places';
import { scatter } from '../scatter';
import { follow, go, type Row, stay } from '../steps';
import { line, OF_THE_WILD, temperAmong } from '../telling';
import type { Town } from '../town';
import type { BeingCard } from '../types';
import {
  FIELDS,
  type Food,
  grows,
  type Hours,
  inLegs,
  isDog,
  nextBite,
  SCRUB,
  towards,
  within,
} from './common';
import { type Ground, groundNear, tilesOf } from './grounds';
import { from, inSeason, type Season, shareOf, visits } from './presence';

/**
 * How it goes about: trots from place to place and looks back; stands still, listens and leaps on a mouse;
 * creeps up on birds, low to the ground; runs along the water's edge; lies flat, and feeds when it grows dark;
 * trots along with its nose on the ground and crunches what it finds; glides, stops, tastes the air, and strikes.
 */
type Way = 'trots' | 'mouses' | 'creeps' | 'edges' | 'lies' | 'snuffles' | 'glides';

interface Prowls {
  readonly kind: string;
  readonly way: Way;
  readonly group: readonly [few: number, many: number];
  readonly each: number;
  readonly most: number;
  /** What it goes round, best first; where its hole is. */
  readonly grounds: readonly Ground[];
  readonly den: readonly What[];
  readonly quiet: number;
  /** The hours in which it is out; and the part of the year, if it is not about in all of it. */
  readonly out: readonly Hours[];
  readonly year?: readonly Season[];
}

const PROWLS: readonly Prowls[] = [
  {
    kind: 'jackal',
    way: 'trots',
    group: [1, 2],
    each: 200,
    most: 1,
    grounds: ['@cemetery', 'heap', 'rubbish', '@mastaba', 'desertEdge'],
    den: ['cliff', 'desert', 'desertEdge'],
    quiet: 1,
    out: [
      [16.4, 20.5],
      [4.2, 7],
    ],
  },
  {
    kind: 'fox',
    way: 'mouses',
    group: [1, 1],
    each: 220,
    most: 1,
    grounds: ['@garden', 'tree', 'stubble', 'heap', 'rubbish', 'desertEdge'],
    den: ['cliff', 'desertEdge', 'high'],
    quiet: 1,
    out: [
      [15.2, 20.5],
      [4.4, 9],
    ],
  },
  {
    // Strictly a beast of the night: one sees it only as it comes and as it goes.
    kind: 'hyena',
    way: 'trots',
    group: [1, 1],
    each: 300,
    most: 1,
    grounds: ['heap', 'rubbish', '@cemetery', 'desertEdge'],
    den: ['cliff', 'desert'],
    quiet: 2,
    out: [
      [19.4, 21.5],
      [3.4, 5],
    ],
  },
  {
    kind: 'junglecat',
    way: 'creeps',
    group: [1, 1],
    each: 110,
    most: 2,
    grounds: ['marsh', 'growing', 'ripe'],
    den: ['marsh', 'grass'],
    quiet: 3,
    out: [
      [16.4, 20.5],
      [4.6, 8.5],
    ],
  },
  {
    kind: 'mongoose',
    way: 'edges',
    group: [1, 2],
    each: 90,
    most: 2,
    grounds: ['bank', 'marsh'],
    den: ['marsh', 'grass', 'high'],
    quiet: 2,
    out: [
      [6.8, 11],
      [15, 19],
    ],
  },
  {
    kind: 'hare',
    way: 'lies',
    group: [1, 1],
    each: 130,
    most: 3,
    grounds: ['desertEdge', 'stubble', 'grass'],
    den: ['desertEdge', 'grass'],
    quiet: 4,
    out: [
      [17.4, 20.5],
      [4.5, 7],
    ],
  },
  {
    // "Everywhere associated with human activities": by day in a crack of the wall or a heap of bricks.
    kind: 'hedgehog',
    way: 'snuffles',
    group: [1, 1],
    each: 150,
    most: 2,
    grounds: ['tree', '@garden', '@house', '@cemetery', 'growing', 'grass'],
    den: ['heap', 'high', 'grass'],
    quiet: 0,
    out: [[19, 4]],
    year: [from(3, 1, 11, 30)],
  },
  {
    // From November until the warmth of spring it lies half stiff under the ground.
    kind: 'cobra',
    way: 'glides',
    group: [1, 1],
    each: 140,
    most: 2,
    grounds: ['growing', 'ripe', 'high', 'bank', 'stubble', 'desertEdge', '@house'],
    den: ['high', 'desertEdge', 'grass'],
    quiet: 1,
    out: [
      [6, 10],
      [17, 22],
    ],
    year: [from(3, 1, 10, 31)],
  },
];

/** What a hare eats: scrub, grass and corn. */
const HARES: Food = new Set([...SCRUB, ...FIELDS]);
/** Tiles of one leg, after which it stops and looks round. */
const LEG = 3.2;
/** So long one that a dog has seen off keeps to its hole, in seconds, and so far from that dog it looks for one. */
const WARY = 110;
const FAR_FROM_DOGS = 11;
const FULL_SPEED = 40;

export class Prowler extends Company {
  constructor(
    town: Town,
    site: number,
    sort: CompanyKind,
    readonly habit: Prowls,
  ) {
    super(town, site, sort);
  }

  override muster(): void {
    const { habit, seed } = this;
    const [few, many] = habit.group;
    this.keep('grown', habit.kind, few + Math.floor((many - few + 0.99) * scatter(seed, 12)));
  }

  get out(): boolean {
    return this.town.seconds >= this.waryTill && within(this.clock, this.habit.out);
  }

  /** Where a dog was that has seen them off, and until when they have had enough of it. */
  private dog = { x: -99, y: -99 };
  private waryTill = 0;

  override arrive(me: Being): void {
    const { town, dice } = this;
    const { w, h } = town.land;
    // A pair comes from one side, and so to one bank of the river.
    const mate = this.members.find((m) => m !== me && !m.leaving);
    if (mate) town.putAtEdge(me, mate.x, mate.y);
    else town.putAtEdge(me, dice.roll() * w, dice.roll() * h);
  }

  override *live(me: Being): Row {
    const { habit } = this;
    if (habit.way === 'lies') yield* this.lieLow(me);
    else if (!this.out) yield* this.inItsHole(me);
    else {
      const first = this.member('grown', 0);
      if (first && first !== me && !first.hidden) yield* this.behind(me, first);
      else if (habit.way === 'edges') yield* this.alongTheBank(me);
      else if (habit.way === 'snuffles') yield* this.snuffles(me);
      else if (habit.way === 'glides') yield* this.glides(me);
      else yield* this.round(me);
    }
  }

  /** Goes home, and down into the earth, until it is time again. */
  private *inItsHole(me: Being): Row {
    if (me.actName !== 'under') {
      const den = this.denOf(me);
      if (den) yield go(den, 'den', { near: 0.15 });
      else {
        yield go(this.town.edgeNear(me), 'den', { near: 0.3 });
        yield* this.town.over(me, 'den');
      }
    }
    yield stay('under', 40, 'den', { until: () => this.out });
  }

  /** Always the same hole, as long as nobody builds over it, and on this side of the river. */
  private den: Spot | null = null;
  private denOf(me: Being): Spot | null {
    const { town, den, habit } = this;
    const good = (at: Spot): boolean =>
      Math.hypot(at.x - this.dog.x, at.y - this.dog.y) > FAR_FROM_DOGS &&
      town.dry(at.x, at.y) &&
      town.reaches(me, at.x, at.y);
    if (den && good(den) && town.ways.open(me.kind.walker, den.x, den.y)) return den;
    this.den = null;
    for (const what of habit.den) {
      for (let k = 0; k < 4 && !this.den; k++) {
        const at = town.places.near(what, me.x, me.y, this.dice, {
          reach: 50,
          by: me.kind.walker,
          quiet: Math.max(2, habit.quiet),
          roam: 0.25 + k * 0.2,
        });
        if (!at) break;
        if (good(at)) this.den = at;
      }
      if (this.den) break;
    }
    return this.den;
  }

  /** The second one of a pair keeps a little behind and to the side. */
  private *behind(me: Being, first: Being): Row {
    const { dice } = me;
    yield follow(first, dice.between(5, 14), 'pair', {
      behind: dice.between(0.35, 0.8),
      side: dice.between(-0.5, 0.5),
      until: () => !this.out || first.hidden || first.actName === 'under',
    });
    if (dice.chance(0.4)) yield stay('sniff', dice.between(1, 3), 'sniff');
  }

  /** From one place to the next in legs: it trots, stops with a paw in the air, looks back, trots on. */
  private *round(me: Being): Row {
    const { habit, town } = this;
    const { dice } = me;
    const goal = this.goal(me);
    if (!goal) {
      yield stay('sit', 6, 'sit', { until: () => !this.out });
      return;
    }
    const creeps = habit.way === 'creeps';
    yield* inLegs(me, town, goal, {
      why: creeps ? 'creep' : 'prowl',
      pace: creeps ? 0.45 : 1,
      ...(creeps ? { gait: 'creep' } : {}),
      leg: LEG,
      goes: () => this.out,
      stop: () => {
        const act = creeps ? 'crouch' : dice.chance(0.55) ? 'alert' : 'sniff';
        // Now and then it looks back over its shoulder.
        const back = !creeps && dice.chance(0.3) ? { face: me.heading + Math.PI * 0.8 } : {};
        return stay(act, dice.between(1, creeps ? 6 : 3), act, back);
      },
    });
    if (!this.out) return;
    if (habit.way === 'trots') {
      yield stay('dig', dice.between(2, 5), 'dig');
      yield stay('eat', dice.between(3, 8), 'eat');
      if (dice.chance(0.2)) yield stay('howl', 4, 'howl');
      return;
    }
    // It stands like stone, listens, and springs with all four feet off the ground.
    for (let k = 1 + Math.floor(dice.roll() * 3); k > 0 && this.out; k--) {
      yield stay(creeps ? 'crouch' : 'listen', dice.between(2, 6), 'listen');
      yield stay('pounce', 0.9, 'pounce');
      if (dice.chance(0.35)) yield stay('eat', dice.between(2, 4), 'eat');
      const next = nextBite(me, town, null);
      if (next) yield go(next, 'prowl', { near: 0.05, pace: 0.6 });
    }
  }

  private goal(me: Being): Spot | null {
    const { habit, town } = this;
    const from = Math.floor(me.dice.roll() ** 1.6 * habit.grounds.length);
    for (let k = 0; k < habit.grounds.length; k++) {
      const ground = habit.grounds[(from + k) % habit.grounds.length];
      const spot = groundNear(town, ground, me.x, me.y, me.dice, {
        reach: 26,
        by: me.kind.walker,
        quiet: habit.quiet,
        roam: 0.6,
        least: 2,
        room: me.room,
      });
      if (spot) return spot;
    }
    return null;
  }

  /** The ichneumon: low and quick from tuft to tuft along the edge, nose to the ground; and now and then it swims. */
  private *alongTheBank(me: Being): Row {
    const { town, habit } = this;
    const { dice } = me;
    if (dice.chance(0.2) && this.clock.between(6.8, 9)) yield stay('lie', dice.between(6, 14), 'sun');
    const next = town.places.near(dice.chance(0.8) ? 'bank' : 'marsh', me.x, me.y, dice, {
      reach: 7,
      by: me.kind.walker,
      quiet: habit.quiet,
      roam: 0.7,
      least: 1,
    });
    const to = next ?? this.goal(me);
    if (to) yield go(to, 'prowl', { near: 0.08, pace: dice.chance(0.3) ? 3 : 1.1 });
    yield stay(dice.pick(['sniff', 'dig', 'alert']), dice.between(1.2, 4), 'sniff');
    if (dice.chance(0.15)) yield stay('eat', dice.between(3, 7), 'eat');
  }

  /** The hedgehog: at a quick trot from one bush to the next; every few steps the nose goes down, and a beetle cracks. */
  private *snuffles(me: Being): Row {
    const { town } = this;
    const { dice } = me;
    const goal = this.goal(me);
    if (goal)
      yield* inLegs(me, town, goal, {
        why: 'prowl',
        pace: 2.6,
        leg: 0.9,
        goes: () => this.out,
        stop: () =>
          dice.chance(0.6)
            ? stay('sniff', dice.between(1, 3), 'sniff')
            : stay('eat', dice.between(2, 5), 'eat'),
      });
    yield stay('dig', dice.between(2, 6), 'dig');
  }

  /** The cobra: without haste along the edge of the corn, a stop with the tongue out, on; a toad, and it strikes. */
  private *glides(me: Being): Row {
    const { town } = this;
    const { dice } = me;
    // Before it hunts it lies in the first sun.
    if (this.clock.between(6, 8) && dice.chance(0.6)) yield stay('lie', dice.between(12, 30), 'sun');
    const goal = this.goal(me);
    if (goal)
      yield* inLegs(me, town, goal, {
        why: 'glide',
        pace: 1,
        leg: 1.7,
        goes: () => this.out,
        stop: () => stay('stand', dice.between(1.5, 5), 'taste'),
      });
    if (!this.out || dice.chance(0.4)) return;
    yield stay('stand', dice.between(4, 10), 'lurk');
    yield stay('pounce', 0.76, 'strike');
    if (dice.chance(0.5)) yield stay('stand', dice.between(6, 12), 'swallow');
  }

  /** By day it is a clod among clods. At dusk it hops about and feeds. */
  private *lieLow(me: Being): Row {
    const { town, habit } = this;
    const { dice } = me;
    const until = (): boolean => this.out;
    if (!this.out) {
      const form = this.denOf(me);
      if (form && (me.distanceTo(form.x, form.y) > 6 || !town.dry(me.x, me.y)))
        yield go(form, 'form', { near: 0.1 });
      yield stay('crouch', 60, 'lie', { until });
      return;
    }
    // It has the scrub of the desert's edge, the grass and the corn; on bare rock it only sits and looks about.
    const eats = grows(town, HARES, me.x, me.y);
    if (eats) yield stay('graze', dice.between(3, 9), 'graze');
    if (!eats || dice.chance(0.25)) yield stay('sit', dice.between(1.5, 4), 'sit');
    const near = nextBite(me, town, HARES);
    const far =
      !near || dice.chance(0.15)
        ? groundNear(town, habit.grounds[0], me.x, me.y, dice, { reach: 9, by: 'wild', roam: 0.8 })
        : null;
    if (far ?? near) yield go((far ?? near) as Spot, 'graze', { near: 0.05, pace: far ? 6 : 1 });
  }

  // ---------------------------------------------------------------- a stranger comes

  override startled(me: Being, by: Being, alarm: number): Row | 'again' | 'calm' | null {
    if (me.actName === 'under') return 'calm';
    if (this.habit.way === 'lies') {
      // It presses itself flat, and does not stir until it is nearly trodden on.
      if (alarm < Alarm.Flee) return me.actName === 'crouch' ? 'calm' : flat(me);
      return this.bolt(me, by);
    }
    // It does not run: a ball of spines, until all is still again.
    if (this.habit.way === 'snuffles') return rolledUp(me);
    if (this.habit.way === 'glides') return this.rears(me, by, alarm);
    if (isDog(by) && alarm >= Alarm.Go) {
      this.dog = { x: by.x, y: by.y };
      this.waryTill = this.town.seconds + WARY;
    }
    if (alarm < Alarm.Go) return me.dice.chance(0.5) ? null : 'calm';
    return this.slip(me, by, alarm);
  }

  override card(me: Being): Partial<BeingCard> {
    const { way } = this.habit;
    const alone = way === 'lies' || way === 'snuffles' ? 'lives' : 'hunts';
    const with_ = this.count(() => true) > 1 ? 'pair' : alone;
    return { lines: [line(with_), ...temperAmong(me, this.members, OF_THE_WILD)] };
  }

  /** In great leaps, now left, now right; and after a few hundred metres it lies still again. */
  private *bolt(me: Being, by: Being): Row {
    const { town } = this;
    for (let k = 0; k < 3; k++) {
      const to = town.awayFrom(me, by, 3.6);
      if (to) yield go(to, 'flee', { pace: FULL_SPEED, near: 0.7 });
    }
    me.gotAway();
    yield stay('crouch', me.dice.between(10, 20), 'lie');
  }

  /** Up with a third of its length, the hood spread, and face to face with whoever has come; then it slips away. */
  private *rears(me: Being, by: Being, alarm: number): Row {
    const { town } = this;
    const near = (): boolean => !by.gone && !by.hidden && me.distanceTo(by.x, by.y) < me.kind.shy[0] * 1.3;
    if (alarm < Alarm.Flee) {
      const until = (): boolean => !near();
      yield stay('alert', me.dice.between(3, 7), 'rear', { face: towards(me, by), until });
      if (!near()) return;
    }
    const to = town.awayFrom(me, by, 3);
    if (to) yield go(to, 'flee', { pace: FULL_SPEED, near: 0.2 });
    me.gotAway();
    yield stay('stand', me.dice.between(2, 5), 'taste');
  }

  /** Away from the man, not in great haste; a last look back from a safe distance. Off a dog it makes for its hole. */
  private *slip(me: Being, by: Being, alarm: number): Row {
    const { town } = this;
    const water = this.habit.way === 'edges' ? this.near(me, 'shallows', 4) : null;
    const hole = town.seconds < this.waryTill ? this.denOf(me) : null;
    const to = water ?? town.awayFrom(me, by, alarm === Alarm.Flee ? 7 : 4, hole);
    if (to) yield go(to, 'flee', { pace: alarm === Alarm.Flee ? FULL_SPEED : 3, near: 0.4 });
    me.gotAway();
    yield stay('alert', me.dice.between(2, 4), 'alert', { face: towards(me, by) });
  }
}

function* flat(me: Being): Row {
  yield stay('crouch', me.dice.between(6, 12), 'lie');
}

function* rolledUp(me: Being): Row {
  yield stay('curl', me.dice.between(6, 14), 'curl');
}

export const PROWLERS: readonly CompanyKind[] = PROWLS.map((habit) => ({
  name: `prowl-${habit.kind}`,
  sites: (town: Town): readonly number[] => {
    if (shareOf(habit.kind, town.age) <= 0 || !inSeason(town.day, habit.year)) return [];
    let tiles = 0;
    for (const ground of habit.grounds) tiles += tilesOf(town, ground, habit.quiet);
    if (tiles < habit.each * 0.25) return [];
    const out: number[] = [];
    const room = Math.min(habit.most, Math.ceil(tiles / habit.each));
    for (let k = 1; k <= room; k++) if (visits(town, habit.kind, habit.kind, k)) out.push(k);
    return out;
  },
  found: (town: Town, site: number, sort: CompanyKind): Company => new Prowler(town, site, sort, habit),
}));

/** Whether a kind has a body to walk about in; for tests. */
export const prowlingKinds = (): readonly string[] => PROWLS.map((p) => kindOf(p.kind).name);
