// SPDX-License-Identifier: GPL-3.0-or-later
//
// Scribes and knowledge (technical design 5.11). PLACEHOLDER bodies; signatures are fixed.
import type { DiscoveryId, GameState, SimContext } from './types';

export function updateKnowledge(_s: GameState, _ctx: SimContext): void {}

export function knows(s: GameState, d: DiscoveryId): boolean {
  return s.knowledge.known.includes(d);
}

/** Efficiency multiplier from administration: 1 when the scribes keep up, less when over capacity. */
export function adminFactor(_s: GameState): number {
  return 1;
}

/** True when administrative load is above capacity. */
export function adminOver(_s: GameState): boolean {
  return false;
}
