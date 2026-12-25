// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the steward does in three situations that once defeated it: a flood that takes most of the
// homes, fish that the stores have no more room for, and a journey for which no hands stand free.
// Each is watched day by day in a whole game.
import { describe, expect, test } from 'vitest';
import { type PlayOptions, play, type Run } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { type GameState, K } from '../../../src/core';

/** Whole games take seconds each, far longer than a unit test. */
const LONG = 240_000;

function game(
  mission: string,
  difficulty: PlayOptions['difficulty'],
  years: number,
  eachDay: (s: GameState) => void,
): Run {
  const run = play({ content: CONTENT, mission, difficulty, years, eachDay });
  expect(run.broken).toBe('');
  expect([...run.refused]).toEqual([]);
  expect(run.lostOn).toBe(-1);
  return run;
}

describe('a flood over the bank', () => {
  /** A game in which the flood of year 6 rises to `peak` cubits, whatever the river had in mind. */
  function flooded(mission: string, difficulty: PlayOptions['difficulty'], peak: number, years: number) {
    let homesAfter = Number.POSITIVE_INFINITY;
    const run = game(mission, difficulty, years, (s) => {
      if (s.day === 5 * K.daysPerYear) s.flood.peak = peak;
      if (s.day < 5 * K.daysPerYear || s.day > 5.5 * K.daysPerYear) return;
      homesAfter = Math.min(homesAfter, s.buildings.filter((b) => b.type === 'house' && b.built >= 1).length);
    });
    return { run, homesAfter };
  }

  // Before the steward knew how to free hands for its builders, each of these towns ended with fewer
  // than thirty people in a ruin, every one of them tied to a granary or a market.
  test.each([
    ['free-small', 'hard', 18.6],
    ['free-small', 'hard', 20.8],
    ['free-small', 'standard', 20.5],
  ] as const)(
    '%s on %s, %s cubits: most homes are lost, and within four years the town is as large as it was',
    (mission, difficulty, peak) => {
      const { run, homesAfter } = flooded(mission, difficulty, peak, 9);
      const before = run.rows[4];
      const homesBefore = before.homes.reduce((a, b) => a + b, 0);
      expect(homesAfter).toBeLessThan(homesBefore / 2);
      expect(run.rows[8].people).toBeGreaterThanOrEqual(before.people);
      // The workplaces that were closed to free the hands are open again.
      expect(run.s.buildings.filter((b) => b.type === 'market' && b.paused)).toEqual([]);
    },
    LONG,
  );
});

describe('fishing wharves', () => {
  test.each(['dev', 'm2', 'm7'])(
    '%s: no third wharf, nor any after it, is begun while the stores hold all the fish they may',
    (mission) => {
      let fullOn = Number.NEGATIVE_INFINITY;
      let wharves = 0;
      const tooMany: string[] = [];
      game(mission, 'standard', 5, (s) => {
        const now = s.buildings.filter((b) => b.type === 'fishery').length;
        if (now > wharves && now > 2 && s.day - fullOn < K.seasonDays / 2)
          tooMany.push(`day ${s.day}: wharf ${now}, stores full of fish on day ${fullOn}`);
        wharves = now;
        if (s.stock.fish >= s.capacity.food * K.madeFoodShareMax * 0.96) fullOn = s.day;
      });
      expect(wharves).toBeGreaterThanOrEqual(3);
      expect(fullOn).toBeGreaterThan(0);
      expect(tooMany).toEqual([]);
    },
    LONG,
  );
});

describe('hands for a journey', () => {
  test(
    'm8: when a great work waits for a cargo and nobody stands free, workshops close for a day and open again',
    () => {
      /** Workplaces at rest at the end of each day, and the days on which a party set out. */
      const resting: Set<number>[] = [];
      const setOut: number[] = [];
      let away = 0;
      game('m8', 'standard', 5, (s) => {
        resting[s.day] = new Set(s.buildings.filter((b) => b.paused).map((b) => b.id));
        const now = s.trade.expeditions.length;
        if (now > away) setOut.push(s.day);
        away = now;
      });
      expect(setOut.length).toBeGreaterThanOrEqual(3);
      // Closed the day before the party went, open on the day it went.
      const gathered = setOut.filter(
        (day) => [...resting[day - 1]].filter((id) => !resting[day].has(id)).length >= 5,
      );
      expect(gathered.length).toBeGreaterThanOrEqual(1);
    },
    LONG,
  );
});
