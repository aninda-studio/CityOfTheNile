// SPDX-License-Identifier: GPL-3.0-or-later
//
// What lies on the ground for a while because somebody put it down: a heap of fodder. It is drawn as the living are,
// but it does nothing and takes no room, it is nobody of whom a card could tell, and it does not count among those
// in sight. Nobody walks round it, so it has to be low (art/blender/live/laid.py).
import type { Ids } from './ids';
import { scatter } from './scatter';
import type { ActRef, BodyRef } from './types';

export interface Laid {
  readonly body: BodyRef;
  readonly act: ActRef;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly size: number;
  readonly colours: [number, number, number, number];
  readonly seed: number;
}

/** One thing on the ground, turned and coloured by chance, large or small; null as long as nobody has made it. */
export function laidDown(
  ids: Ids,
  thing: string,
  age: number,
  x: number,
  y: number,
  seed: number,
  size = 1,
): Laid | null {
  const body = ids.bodyOf(thing, 'stand');
  if (!body) return null;
  const coat = ids.coatOf(thing, age, scatter(seed, 1));
  return {
    body,
    act: ids.actOf(body, 'stand'),
    x,
    y,
    heading: scatter(seed, 2) * Math.PI * 2,
    size: size * (0.85 + 0.3 * scatter(seed, 3)),
    colours: coat ? [...coat.colours] : [0x9d8550, 0xc4ad73, 0x8b884d, 0x8b884d],
    seed,
  };
}
