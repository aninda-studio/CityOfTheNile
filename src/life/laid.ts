// SPDX-License-Identifier: GPL-3.0-or-later
//
// Things without life that come and go: a heap of fodder that somebody has put down, a stake that a crew has driven
// into the bank, the rope from it to their boat. They are drawn as the living are, but they do nothing and take no
// room, they are nobody of whom a card could tell, and they do not count among those in sight. Nobody walks round
// them, so they have to be low (art/blender/live/laid.py).
import type { Ids } from './ids';
import { scatter } from './scatter';
import type { ActRef, BodyRef } from './types';

export interface Laid {
  body: BodyRef;
  readonly act: ActRef;
  x: number;
  y: number;
  /** How high over the ground its own point is; and how deep it stands in water, 0 on dry land. */
  z: number;
  sunk: number;
  /** The way it points; how steeply it goes up on that way, and down on its right side, in radians. */
  heading: number;
  pitch: number;
  roll: number;
  size: number;
  readonly colours: [number, number, number, number];
  readonly seed: number;
  /** It stands in the ground, and of what is below nothing is seen. */
  rooted: boolean;
  /** What does not lie still is put where it belongs at every look; false: nothing is seen of it just now. */
  readonly moves?: (thing: Laid) => boolean;
}

/** One thing as it has been made, coloured by chance, at a point; null as long as nobody has made it. */
export function thingAt(
  ids: Ids,
  thing: string,
  age: number,
  x: number,
  y: number,
  seed: number,
  moves?: (thing: Laid) => boolean,
): Laid | null {
  const body = ids.bodyOf(thing, 'stand');
  if (!body) return null;
  const coat = ids.coatOf(thing, age, scatter(seed, 1));
  return {
    body,
    act: ids.actOf(body, 'stand'),
    ...{ x, y, z: 0, sunk: 0, heading: 0, pitch: 0, roll: 0, size: 1, rooted: false },
    colours: coat ? [...coat.colours] : [0x9d8550, 0xc4ad73, 0x8b884d, 0x8b884d],
    seed,
    moves,
  };
}

/** One thing on the ground, turned by chance too, large or small. */
export function laidDown(
  ids: Ids,
  thing: string,
  age: number,
  x: number,
  y: number,
  seed: number,
  size = 1,
): Laid | null {
  const laid = thingAt(ids, thing, age, x, y, seed);
  if (!laid) return null;
  laid.heading = scatter(seed, 2) * Math.PI * 2;
  laid.size = size * (0.85 + 0.3 * scatter(seed, 3));
  return laid;
}
