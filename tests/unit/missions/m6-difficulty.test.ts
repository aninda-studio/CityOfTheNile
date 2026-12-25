// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 6 on its three difficulties. The floods of the story are the same on all of them; what
// differs is the first stores and how soon homes fall back. One game proves little here: a small
// change of the rules sends the steward down another path, and its lowest store of food moves by
// weeks. So each difficulty is played six times, from different starting numbers, and the averages
// are compared. (Measured on 25 December 2026: 94, 88 and 64 days.) The file stands alone so that
// it runs beside the other mission tests and not after them.
import { describe, expect, test } from 'vitest';
import { play } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import type { Difficulty } from '../../../src/core/types';

/** The mission's own starting number first, then five others. */
const SEEDS = [undefined, 11, 12, 13, 14, 15];
const YEARS: Record<Difficulty, number> = { gentle: 11, standard: 11, hard: 8 };

/** The fewest days of food the steward's town ever had, on average over the six games. */
function leanest(difficulty: Difficulty): number {
  const least = SEEDS.map((seed) => {
    const run = play({ content: CONTENT, mission: 'm6', difficulty, years: YEARS[difficulty], seed });
    return Math.min(...run.rows.map((row) => row.leastFoodDays));
  });
  return least.reduce((sum, days) => sum + days, 0) / least.length;
}

describe('mission 6: difficulty', () => {
  test('hard is no easier than standard, and standard no easier than gentle: the stores run lower', () => {
    const [gentle, standard, hard] = (['gentle', 'standard', 'hard'] as const).map(leanest);
    expect(standard).toBeLessThanOrEqual(gentle);
    expect(hard).toBeLessThanOrEqual(standard);
  }, 600_000);
});
