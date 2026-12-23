// SPDX-License-Identifier: GPL-3.0-or-later
//
// Ma'at (technical design 5.10). PLACEHOLDER bodies; signatures are fixed.
import type { GameState, SimContext } from './types';

export function updateMaat(_s: GameState, _ctx: SimContext): void {}

/** Multiplier on all work from the present ma'at. */
export function productivity(_s: GameState): number {
  return 1;
}

/** Adds a temporary change to the ma'at target. */
export function addMaatMod(s: GameState, amount: number, days: number): void {
  s.maat.mods.push({ amount, days });
}
