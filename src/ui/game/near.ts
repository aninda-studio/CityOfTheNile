// SPDX-License-Identifier: GPL-3.0-or-later
//
// Whom or what a tap on the map means. People and beasts are everywhere in a town, and most taps would hit
// somebody by accident if a finger could be as clumsy everywhere: so the more the place itself has to tell, the
// nearer to a body the tap must be. A house opens its card though the yard before it is full of geese.
import { Feature, type GameState } from '../../core';

/** How far a tap may miss a body, in CSS pixels at a scale at which bodies stand clear of each other. */
export const NEAR = { building: 6, work: 12, wild: 20 } as const;

/** How far a tap on this tile may miss somebody and still mean them (`MapRenderer.beingAt`). */
export function nearnessAt(map: GameState['map'], tx: number, ty: number): number {
  if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return NEAR.wild;
  const tile = ty * map.w + tx;
  if (map.bld[tile] > 0) return NEAR.building;
  const feature = map.feature[tile];
  const plain = feature === Feature.None || feature === Feature.Road || feature === Feature.Trees;
  return plain && map.crop[tile] === 0 && map.plan[tile] === 0 ? NEAR.wild : NEAR.work;
}
