// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the lives of many beasts have in common: hours of the day, the next mouthful, the way in legs of
// one that has time, and the file in which a herd or a flock goes.
import type { Being } from '../being';
import type { Clock } from '../clock';
import { G } from '../land';
import type { Spot } from '../places';
import type { Dice } from '../scatter';
import { follow, go, type Row, type Step, waitFor } from '../steps';
import type { Town } from '../town';
import type { WayOf } from '../ways';
import type { Why } from '../whys';

/** From one hour of the day to another; it may go over midnight. */
export type Hours = readonly [from: number, to: number];

export const within = (clock: Clock, times: readonly Hours[]): boolean =>
  times.some(([from, to]) => clock.between(from, to));

/** Something that a kind does while it stands about: how often beside the others, and for how many seconds. */
export type Doing = readonly [act: Why, often: number, least: number, most: number];

/** One of several things to do, each as often as the list says. */
export function oneOf(dice: Dice, list: readonly Doing[]): Doing {
  let left = dice.roll() * list.reduce((sum, [, often]) => sum + often, 0);
  for (const doing of list) {
    left -= doing[1];
    if (left < 0) return doing;
  }
  return list[0] as Doing;
}

const DOGS: ReadonlySet<string> = new Set(['dog', 'cur', 'hound']);
export const isDog = (m: Being): boolean => DOGS.has(m.kind.name);

/** Ground up to this cost can be stood on without wading or trampling a crop. */
const GOOD = 60;

/** Ground by what there is on it to eat. */
export type Food = ReadonlySet<number>;
/** Grass, stubble and the edge of the marsh: what a beast that grazes wants under its mouth. */
export const GREEN: Food = new Set([G.Grass, G.Stubble, G.Marsh]);
/** The corn too, for whoever steals it. */
export const FIELDS: Food = new Set([...GREEN, G.Sown, G.Growing, G.Ripe]);
/** The scattered scrub of the desert too, for whoever browses there. */
export const SCRUB: Food = new Set([...GREEN, G.Sand]);
/** Whatever is soft: there grain was strewn, or there is something to root for, as in the mud of a dry reed bed. */
export const SOFT: Food = new Set([...GREEN, G.Bare, G.Sand, G.Parched]);
/** Not a ground of its own: the ash and rubbish of the town, whatever they lie on. */
export const HEAP = 99;

/** Whether there is anything of it to eat at a point. The river may stand, or soon come, over a corner of a green tile. */
export const grows = (town: Town, food: Food, x: number, y: number): boolean =>
  (food.has(town.land.groundAt(x, y)) || (food.has(HEAP) && town.places.heapAt(x, y))) && town.dry(x, y);

/** Whether there is anything of it under somebody's mouth. */
export function hasABite(me: Being, town: Town, food: Food): boolean {
  // Whoever has just arrived glides on for as long as its legs need to come to a stand.
  const far = me.mouth + me.speed * me.kind.ease;
  return grows(town, food, me.x + Math.cos(me.heading) * far, me.y + Math.sin(me.heading) * far);
}

/** For a meal on one spot: true as soon as a neighbour has shoved it off what it eats. Asked at every look. */
export function shoved(me: Being, town: Town, food: Food): () => boolean {
  let { x, y } = me;
  return () => {
    if (me.x === x && me.y === y) return false;
    x = me.x;
    y = me.y;
    return !hasABite(me, town, food);
  };
}

/** Points at which `shareWith` looks at the ground. */
const LOOKS = 24;

/** The share of the ground round a point on which something of it grows. */
export function shareWith(
  town: Town,
  food: Food,
  at: { readonly x: number; readonly y: number },
  radius: number,
): number {
  let n = 0;
  for (let k = 0; k < LOOKS; k++) {
    const r = radius * Math.sqrt((k + 0.5) / LOOKS);
    if (grows(town, food, at.x + Math.cos(k * 2.4) * r, at.y + Math.sin(k * 2.4) * r)) n++;
  }
  return n / LOOKS;
}

/** One comes to a stand up to a hand's breadth beside where one meant to: at the edge of the flood that ground is dry too. */
const BESIDE = 0.05;

/** The next mouthful lies a little before it, rarely behind; and only where there is something to eat and room to stand on dry ground. */
export function nextBite(
  me: Being,
  town: Town,
  food: Food | null,
  least = me.length * 0.5 + 0.05,
  most = me.length * 0.5 + 0.35,
): { x: number; y: number } | null {
  for (let k = 0; k < 4; k++) {
    const a = me.heading + (me.dice.roll() - 0.5) * (1.2 + k);
    const r = me.dice.between(least, most);
    const x = me.x + Math.cos(a) * r;
    const y = me.y + Math.sin(a) * r;
    const [bx, by] = [x + Math.cos(a) * me.mouth, y + Math.sin(a) * me.mouth];
    if (food && !grows(town, food, bx, by)) continue;
    const [sx, sy] = [Math.sin(a) * BESIDE, -Math.cos(a) * BESIDE];
    if (!town.dry(x, y) || !town.dry(x + sx, y + sy) || !town.dry(x - sx, y - sy)) continue;
    const cost = town.ways.cost(me.kind.walker, x, y);
    if (cost > 0 && cost < GOOD && !town.taken(x, y, me.room, me) && town.hasRoom(me, x, y, a))
      return { x, y };
  }
  return null;
}

/** So many of the young find room side by side at a mother's belly, between her legs; the next lie behind those. */
const IN_A_ROW = 3;
/** Where the belly of a mother is that lies flat on her side: so far from her middle line and behind her middle, in shares of her length. */
const HER_BELLY = { off: 0.34, back: 0.15 };

/**
 * The place of the k-th of the young in the heap at a mother that lies, nose to her belly: on the side to which her legs
 * point when she lies flat, so that she never rolls on them. Where a wall or water is on that side she cannot lie flat
 * at all, and they lie on the other. Null where there is no room for this one.
 */
export function atTheBelly(me: Being, mother: Being, town: Town, k: number): Spot | null {
  const flat = mother.actName === 'sleep' ? mother.sprawl() : null;
  const [off, back] = flat
    ? [flat.length * HER_BELLY.off, flat.length * HER_BELLY.back]
    : [mother.breadth / 2, 0];
  const [c, s] = [Math.cos(mother.heading), Math.sin(mother.heading)];
  const place = (n: number, side: number): Spot => {
    const row = Math.floor(n / IN_A_ROW);
    const along = ((n % IN_A_ROW) - 1 + (row % 2) / 2) * (me.breadth + 0.008) - back;
    const out = (off + me.length * (0.7 + row * 0.8)) * side;
    return {
      x: mother.x + c * along - s * out,
      y: mother.y + s * along + c * out,
      face: mother.heading - (Math.PI / 2) * side,
    };
  };
  const open = ({ x, y }: Spot): boolean => town.ways.open(me.kind.walker, x, y) && town.dry(x, y);
  const legs = mother.mirrored ? 1 : -1;
  const at = place(k, open(place(0, legs)) ? legs : -legs);
  return open(at) ? at : null;
}

/**
 * To her belly, or beside her where that is elsewhere. Whoever comes from behind her back goes round her first, past her
 * rump or her nose, whichever is nearer, and does not crawl over her.
 */
export function* toTheBelly(me: Being, mother: Being, at: Spot, pace: number): Row {
  const [c, s] = [Math.cos(mother.heading), Math.sin(mother.heading)];
  const out = (x: number, y: number): number => c * (y - mother.y) - s * (x - mother.x);
  const along = c * (me.x - mother.x) + s * (me.y - mother.y);
  const end = (mother.length + me.length) / 2 + 0.02;
  if (
    me.distanceTo(mother.x, mother.y) < mother.length * 2 &&
    out(me.x, me.y) * out(at.x, at.y) < 0 &&
    Math.abs(along) < end
  ) {
    const past = along < 0 ? -end : end;
    yield go({ x: mother.x + c * past, y: mother.y + s * past }, 'heap', { near: 0.02, pace });
  }
  yield go(at, 'heap', { near: 0.015, pace });
}

/** The way from somebody to a point, as an angle. */
export const towards = (me: Being, to: { x: number; y: number }): number =>
  Math.atan2(to.y - me.y, to.x - me.x);

/** On its feet and under way: whoever goes behind it can set out. */
export const setsOut = (m: Being): boolean => m.step !== null && m.step.do !== 'stay';

interface Legs {
  why: Why;
  pace: number;
  /** Tiles of one leg; every one is a little longer or shorter. */
  leg: number;
  /** What it does between two legs. */
  stop(): Step;
  /** As long as this is so it goes on. */
  goes(): boolean;
  /** Whose ways it takes, when not those of its own kind. */
  by?: WayOf;
  /** How it goes, when not as its speed has it: `creep`. */
  gait?: string;
}

/** From one place to another as one goes that has time: a leg, a stop to look or to sniff, another leg. */
export function* inLegs(me: Being, town: Town, goal: { x: number; y: number }, how: Legs): Row {
  const by = how.by ?? me.kind.walker;
  while (how.goes() && me.distanceTo(goal.x, goal.y) > 0.4) {
    const part = Math.min(1, (how.leg * me.dice.between(0.6, 1.4)) / me.distanceTo(goal.x, goal.y));
    const x = me.x + (goal.x - me.x) * part;
    const y = me.y + (goal.y - me.y) * part;
    const leg = town.ways.open(by, x, y) && part < 1 ? { x, y } : goal;
    yield go(leg, how.why, { near: 0.2, pace: how.pace, by, gait: how.gait });
    if (!me.arrived) return;
    yield how.stop();
  }
}

/** Whom one goes behind, how far behind, and how far to the right. */
export interface Before {
  whom: Being;
  behind: number;
  side: number;
}

/**
 * Keeps its place in a file until it is nearly there. Who goes before it is asked anew every few steps, so
 * that nobody waits for one that has been left behind. The first of all finds the way, and so does whoever
 * is left when the row is done. `stops` is what holds somebody up now and then, before it hurries after the others.
 */
export function* inFile(
  me: Being,
  why: Why,
  there: () => boolean,
  before: () => Before | null,
  loose = 1,
  stops?: () => Step | null,
): Row {
  const { dice } = me;
  for (let k = 0; k < 60 && !there(); k++) {
    const next = before();
    if (!next) return;
    const { whom } = next;
    if (whom.leaving || whom.gone) return;
    if (!setsOut(whom)) {
      // The one before it has stopped, and so does it. When that lasts it goes on by itself.
      yield waitFor(() => there() || setsOut(whom), 4);
      if (!setsOut(whom)) return;
      continue;
    }
    const stop = stops?.();
    if (stop) yield stop;
    // Never as in step: a little nearer, a little farther.
    yield follow(whom, dice.between(1.5, 4), why, {
      behind: next.behind + dice.between(-0.06, 0.1) * loose,
      side: next.side + dice.between(-0.05, 0.05) * loose,
      until: () => there() || !setsOut(whom),
    });
  }
}
