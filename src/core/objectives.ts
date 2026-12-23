// SPDX-License-Identifier: GPL-3.0-or-later
//
// Goals, standing and the end of a mission (technical design 5.14). PLACEHOLDER bodies; signatures are fixed.
import type { GameState, SimContext } from './types';

export function updateObjectives(_s: GameState, _ctx: SimContext): void {}

/** Standing of the settlement: 0 hamlet, 1 village, 2 town, 3 city, 4 royal city. */
export function rankOf(_s: GameState, _ctx: SimContext): number {
  return 0;
}

export function prestigeOf(_s: GameState, _ctx: SimContext): number {
  return 0;
}
