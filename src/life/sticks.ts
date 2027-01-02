// SPDX-License-Identifier: GPL-3.0-or-later
//
// The stick that a herdsman has with him, whoever minds the geese, and an old man. On the way he sets it down before
// him; when he watches he leans on it, or squats and lays it on the ground; and behind beasts he takes it near its foot
// and holds it out over their backs (docs/research/life/work-steps.md 3, "Drive out at dawn").
import type { Being } from './being';
import { type Row, stay } from './steps';
import type { Why } from './whys';

/** The stick by its name among the tools (art/blender/live/things.py); `crook` is the same one held near its foot. */
export const STICK = 'cane';

/** Has the stick at hand from now on, walking or standing, until the hands are empty again. */
export function takesStick(me: Being): void {
  me.hold(STICK);
  me.bearing = 'staff';
}

/** A boy and the driver of donkeys have a shorter one, and take it only to drive. */
const SHORT: ReadonlySet<string> = new Set(['boy', 'driver']);

/** Holds it out over those who go before. */
export function drivesWithStick(me: Being): void {
  me.hold(SHORT.has(me.kind.name) ? 'stick' : 'crook');
  me.bearing = 'drive';
}

/** The last of them is there. */
export function lowersStick(me: Being): void {
  if (SHORT.has(me.kind.name)) me.empties();
  else takesStick(me);
}

/** Watches for a while: bent over the stick, or on the heels beside it. */
export function* watches(me: Being, leans: boolean, seconds: number, why: Why, until: () => boolean): Row {
  if (leans) takesStick(me);
  else me.empties();
  yield stay(leans ? 'lean' : 'squat', seconds, why, { until });
  takesStick(me);
}
