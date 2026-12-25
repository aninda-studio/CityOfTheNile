// SPDX-License-Identifier: GPL-3.0-or-later
//
// Each difficulty setting works the right way round: whatever it touches is kinder on gentle than on
// standard, and kinder on standard than on hard. Mission 6 once looked easier on hard; the cause was
// the steward, who settled fewer people on hard and so had more food for each, not a setting.
import { describe, expect, test } from 'vitest';
import { CONTENT } from '../../../src/content';
import { type Difficulty, type GameState, newGame, type SimContext } from '../../../src/core';
import { DIFF_INDEX } from '../../../src/core/constants';
import { drawPeak } from '../../../src/core/flood';
import { declinePatience } from '../../../src/core/needs';
import { poorChance } from '../../../src/core/trade';

const DIFFICULTIES = ['gentle', 'standard', 'hard'] satisfies Difficulty[] as readonly Difficulty[];

const games = (mission: string): { s: GameState; ctx: SimContext }[] =>
  DIFFICULTIES.map((difficulty) => {
    const { state, ctx } = newGame(CONTENT, mission, difficulty);
    return { s: state, ctx };
  });

/** True if every number is smaller than the one before it. */
const falling = (list: number[]): boolean => list.every((n, i) => i === 0 || n < list[i - 1]);

describe('difficulty', () => {
  test('is listed from the kindest to the hardest', () => {
    expect(DIFFICULTIES.map((d) => DIFF_INDEX[d])).toEqual([0, 1, 2]);
  });

  test.each(CONTENT.missions.map((m) => m.id))(
    '%s: the harder the game, the less there is in store at its start',
    (id) => {
      expect(falling(games(id).map(({ s }) => s.stock.grain))).toBe(true);
      // The settlement itself is the same.
      expect(new Set(games(id).map(({ s }) => s.people + s.homeless)).size).toBe(1);
    },
  );

  test('the harder the game, the sooner a home that goes without falls back a rank', () => {
    expect(falling(games('m6').map(({ s }) => declinePatience(s)))).toBe(true);
  });

  test('the harder the game, the more journeys come home with half a cargo', () => {
    const [journey] = CONTENT.missions.find((m) => m.id === 'm8')?.expeditions ?? [];
    expect(falling(games('m8').map(({ s }) => -poorChance(s, journey)))).toBe(true);
  });

  test('the harder the game, the further the floods stray from their mean', () => {
    const strays = games('free-medium').map(({ s, ctx }) => {
      let sum = 0;
      for (let n = 0; n < 400; n++) sum += Math.abs(drawPeak(s, ctx, 5) - ctx.mission.flood.mean);
      return sum;
    });
    expect(falling(strays.map((n) => -n))).toBe(true);
  });

  test('a flood that the story fixes is the same on every difficulty', () => {
    const [gentle, standard, hard] = games('m6').map(({ s, ctx }) =>
      (ctx.mission.flood.script ?? []).map((_, i) => drawPeak(s, ctx, i + 1)),
    );
    expect(gentle).toEqual(standard);
    expect(hard).toEqual(standard);
  });
});
