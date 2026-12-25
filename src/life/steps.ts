// SPDX-License-Identifier: GPL-3.0-or-later
//
// The plain steps of which every life is made: go there, stay and do this, follow that one, fly over to
// there. A company writes a life as a row of them, in the order in which they happen:
//
//   *live(dog) {
//     yield goInto(home, 'home');
//     yield stayTill('sleep', 5.5);
//     yield go(bank, 'water');
//     yield stay('drink', 4);
//   }
//
// Each `yield` comes back when the step is done, with true if it went as wanted and false if not (the
// way was closed, the one to be followed has gone).
import type { Building } from '../core/types';
import type { Being } from './being';
import type { Spot } from './places';
import type { WayOf } from './ways';

/** A life, or a part of one. */
export type Row = Generator<Step, void, boolean>;

interface Told {
  /** One word for what it is about: `water`, `home`, `graze`. The diary and the card are made of it. */
  why: string;
}

export interface Go extends Told {
  do: 'go';
  x: number;
  y: number;
  /** Height at the end, for a place on a roof or a stair. */
  z: number;
  /** Turns so when it has come there; null: stays as it came. */
  face: number | null;
  /** Share of its own pace; above 1 it hurries, trots, runs. */
  pace: number;
  /** Near enough: tiles from the goal at which the step is done. */
  near: number;
  /** Which ways it may take, when not those of its kind. */
  by: WayOf | null;
  /** The building in which the goal lies: it is entered by its door. */
  into: Building | null;
  /** Out of sight at the end: indoors. */
  hide: boolean;
}

export interface Stay extends Told {
  do: 'stay';
  act: string;
  /** Ends when the first of these is so: seconds of the town's time, an hour of its clock, or the test. */
  seconds: number;
  hour: number;
  until: (() => boolean) | null;
  face: number | null;
}

export interface Follow extends Told {
  do: 'follow';
  whom: Being;
  /** Where it keeps, seen from the one it follows: so far behind, and so far to the right. */
  behind: number;
  side: number;
  seconds: number;
  until: (() => boolean) | null;
}

export interface Fly extends Told {
  do: 'fly';
  x: number;
  y: number;
  /** Height at which it settles: 0 the ground, a bough, a roof. */
  z: number;
}

export type Step = Go | Stay | Follow | Fly;

interface Point {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly face?: number;
}

export type GoWish = Partial<Pick<Go, 'pace' | 'near' | 'by' | 'into' | 'face'>>;

/** Goes to a point or place. With `into` the place lies in a building, and it goes in by the door. */
export function go(to: Point, why: string, wish: GoWish = {}): Go {
  return {
    do: 'go',
    why,
    x: to.x,
    y: to.y,
    z: to.z ?? 0,
    face: wish.face === undefined ? (to.face ?? null) : wish.face,
    pace: wish.pace ?? 1,
    near: wish.near ?? 0.05,
    by: wish.by ?? null,
    into: wish.into ?? null,
    hide: false,
  };
}

/** Goes into a building and out of sight. Whatever step comes next begins at its door. */
export function goInto(building: Building, why: string, pace = 1): Go {
  const middle = { x: building.x + building.w / 2, y: building.y + building.h / 2 };
  return { ...go(middle, why, { into: building, pace }), hide: true };
}

/** Does something on the spot for so many seconds of the town's time. An hour of its day is about ten. */
export function stay(
  act: string,
  seconds: number,
  why = act,
  more: { face?: number; until?: () => boolean } = {},
): Stay {
  return { do: 'stay', why, act, seconds, hour: -1, until: more.until ?? null, face: more.face ?? null };
}

/** Does something on the spot until its clock shows an hour: `stayTill('sleep', 5.5)`. */
export function stayTill(act: string, hour: number, why = act): Stay {
  return { do: 'stay', why, act, seconds: Number.POSITIVE_INFINITY, hour, until: null, face: null };
}

/** Waits until something is so, but no longer than so many seconds. */
export function waitFor(until: () => boolean, most: number, act = 'stand', why = 'wait'): Stay {
  return { do: 'stay', why, act, seconds: most, hour: -1, until, face: null };
}

/** Keeps near somebody for so many seconds. */
export function follow(
  whom: Being,
  seconds: number,
  why = 'follow',
  more: { behind?: number; side?: number; until?: () => boolean } = {},
): Follow {
  const { behind = 0.4, side = 0, until = null } = more;
  return { do: 'follow', why, whom, behind, side, seconds, until };
}

/** Takes wing, and settles at a place, coming down against the wind. */
export function fly(to: Point, why: string): Fly {
  return { do: 'fly', why, x: to.x, y: to.y, z: to.z ?? 0 };
}

export type { Spot };
