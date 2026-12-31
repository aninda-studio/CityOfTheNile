// SPDX-License-Identifier: GPL-3.0-or-later
//
// Taking up a load and setting it down, as one does it with a straight back: down with bent knees, the hands at it,
// and up again (`lift`, art/blender/live/craft.py). And how a piece of work ends.
import type { Being } from './being';
import { type Step, stay } from './steps';
import type { Why } from './whys';

/** How a piece of work ended: as wanted, because no way led there, or because there was nothing to do. */
export type Ended = 'done' | 'cutOff' | 'nothing';
/** A piece of work: a row of steps that says at last how it ended. */
export type Work = Generator<Step, Ended, boolean>;

/** Seconds until the hands are at the load, and from there until one stands upright again. */
export const DOWN = 1.2;
export const UP = 2.1;

/** Bends down to a load and comes up with it. */
export function* takesUp(me: Being, load: string, bears: string, why: Why): Generator<Step, void, boolean> {
  me.hold('');
  me.putDown();
  yield stay('lift', DOWN, why);
  me.carry(load, bears);
  yield stay('lift', UP, why);
}

/** Bends down with a load and comes up without it. */
export function* setsDown(me: Being, why: Why): Generator<Step, void, boolean> {
  yield stay('lift', DOWN, why);
  me.putDown();
  yield stay('lift', UP, why);
}
