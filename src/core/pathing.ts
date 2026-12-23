// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reach: walking-distance fields (technical design 5.3). PLACEHOLDER bodies: everything counts as next
// door until the core work replaces them. Signatures are fixed.
import { K } from './constants';
import type { Building, GameState, ReachId, SimContext } from './types';

/** Rebuilds the distance fields in ctx.cache if the map, the water or the active sources changed. */
export function ensureCache(_s: GameState, _ctx: SimContext): void {}

/** Least walking cost from the tiles around a building to the nearest source of `id`; 65535 if none. */
export function reachOfBuilding(_s: GameState, _ctx: SimContext, _b: Building, _id: ReachId): number {
  return 0;
}

/** Walking cost from a tile to the nearest source of `id`; 65535 if none. */
export function reachOfTile(_s: GameState, _ctx: SimContext, _tile: number, _id: ReachId): number {
  return 0;
}

/** True if a distance-field value counts as "within reach" for this kind of source. */
export function inReach(_ctx: SimContext, _id: ReachId, value: number): boolean {
  return value < 65535;
}

/** Efficiency of hauling over a store distance given in half ground tiles (technical design 5.3). */
export function reachFactor(dist: number): number {
  if (dist >= 65535) return K.storeNone;
  const g = dist / 2;
  if (g <= K.storeNear) return 1;
  if (g >= K.storeFar) return K.storeFarFactor;
  return 1 - ((g - K.storeNear) / (K.storeFar - K.storeNear)) * (1 - K.storeFarFactor);
}
