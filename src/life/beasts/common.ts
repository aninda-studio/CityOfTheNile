// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the lives of many beasts have in common: hours of the day, the next mouthful, and where the band is
// that they come from.
import type { Being } from '../being';
import type { Clock } from '../clock';
import type { Town } from '../town';

/** From one hour of the day to another; it may go over midnight. */
export type Hours = readonly [from: number, to: number];

export const within = (clock: Clock, times: readonly Hours[]): boolean =>
  times.some(([from, to]) => clock.between(from, to));

/** Ground up to this cost can be stood on without wading or trampling a crop. */
const GOOD = 60;

/** The next mouthful lies a little before it, rarely behind. */
export function nextBite(me: Being, town: Town): { x: number; y: number } | null {
  for (let k = 0; k < 4; k++) {
    const a = me.heading + (me.dice.roll() - 0.5) * (1.2 + k);
    const r = me.length * 0.5 + me.dice.between(0.05, 0.35);
    const x = me.x + Math.cos(a) * r;
    const y = me.y + Math.sin(a) * r;
    const cost = town.ways.cost(me.kind.walker, x, y);
    if (cost > 0 && cost < GOOD && !town.taken(x, y, me.room)) return { x, y };
  }
  return null;
}

/** The way from somebody to a point, as an angle. */
export const towards = (me: Being, to: { x: number; y: number }): number =>
  Math.atan2(to.y - me.y, to.x - me.x);
