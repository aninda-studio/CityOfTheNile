// SPDX-License-Identifier: GPL-3.0-or-later
//
// Trade and expeditions (technical design 5.12). PLACEHOLDER bodies; signatures are fixed.
import type { GameState, SimContext } from './types';

export function updateTrade(_s: GameState, _ctx: SimContext): void {}

/** Workers away on expeditions today. */
export function workersAway(s: GameState): number {
  let n = 0;
  for (const e of s.trade.expeditions) n += e.workers;
  return n;
}

/** New-year bookkeeping: yearly order counters start again. */
export function newYearTrade(s: GameState): void {
  for (const o of s.trade.orders) o.done = 0;
}
