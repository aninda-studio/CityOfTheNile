// SPDX-License-Identifier: GPL-3.0-or-later
//
// The needs of homes as bits, and the patience of the people (technical design 5.9).
//
// A leaf module: the homes (housing.ts) write which needs were met each day, and the alerts
// (events.ts) and the views read them. Neither of those may import the other, so what they share
// lives here.
import { NEED_ORDER } from '../content/houses';
import { DIFF_INDEX, K } from './constants';
import type { Building, GameState, NeedId } from './types';

/** One bit for each need, in the order of `NEED_ORDER`. */
export const NEED_BIT = {} as Record<NeedId, number>;
NEED_ORDER.forEach((need, i) => {
  NEED_BIT[need] = 1 << i;
});

/** The bitmask over `NEED_ORDER` for a list of needs. */
export function needsMask(needs: readonly NeedId[]): number {
  let mask = 0;
  for (const need of needs) mask |= NEED_BIT[need];
  return mask;
}

/** True if the home had this need met on the last day worked out. */
export function needMet(b: Building, need: NeedId): boolean {
  return ((b.needsMet ?? 0) & NEED_BIT[need]) !== 0;
}

/** Days a need of the present rank may go unmet before the home declines. */
export function declinePatience(s: GameState): number {
  return K.declineDays * K.diffPatience[DIFF_INDEX[s.difficulty]];
}

/**
 * Days of going without after which a home counts as in danger: a third of the time it takes to fall
 * back. From then on the player is warned, with two thirds of the time still in hand.
 */
export function declineWarningDays(s: GameState): number {
  return declinePatience(s) / 3;
}
