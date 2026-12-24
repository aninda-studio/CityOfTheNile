// SPDX-License-Identifier: GPL-3.0-or-later
//
// Whole games of the development mission under the steward, a player that follows the rules and sees
// only what a player sees. Each game prints its table by year and the day each milestone was reached;
// the balance notes (docs/design/notes/balance.md) quote these tables. The test runner hides what a
// passing file prints: `npx vitest run tests/unit/bots --reporter=verbose` shows the tables.
import { beforeAll, describe, expect, test } from 'vitest';
import {
  deadEnd,
  milestoneList,
  type PlayOptions,
  play,
  type Run,
  seasonTable,
  yearTable,
} from '../../../src/bots/bench';
import { CARELESS } from '../../../src/bots/sight';
import { CONTENT } from '../../../src/content';
import { K } from '../../../src/core';

const YEARS = 15;
/** Whole games take seconds each, far longer than a unit test. */
const LONG = 240_000;
/** Standing as the yearly table holds it: 0 hamlet, 1 village, 2 town. */
const TOWN = 2;

type Difficulty = PlayOptions['difficulty'];

function game(difficulty: Difficulty, years: number, more: Partial<PlayOptions> = {}): Run {
  return play({
    content: CONTENT,
    mission: 'dev',
    difficulty,
    years,
    steward: { greatWork: 'mastaba' },
    ...more,
  });
}

function show(title: string, run: Run): void {
  console.log(`\n${title}\n${yearTable(run.rows)}\n${seasonTable(run.rows)}\n${milestoneList(run)}\n`);
}

/** The year, counted from 1, in which a milestone was reached; infinity if it never was. */
function yearOf(run: Run, milestone: string): number {
  const day = run.milestones.get(milestone);
  return day === undefined ? Number.POSITIVE_INFINITY : Math.floor(day / K.daysPerYear) + 1;
}

/** Days of the game on which an alert of this kind was showing. */
function alertDays(run: Run, kind: keyof Run['rows'][number]['alertDays']): number {
  return run.rows.reduce((sum, row) => sum + (row.alertDays[kind] ?? 0), 0);
}

/** What must hold of every game: the rules were kept, the state stayed whole, and play can go on. */
function expectSoundGame(run: Run, years: number): void {
  expect(run.rows.length).toBe(years);
  expect(run.broken).toBe('');
  expect([...run.refused]).toEqual([]);
  expect(run.lostOn).toBe(-1);
  expect(deadEnd(run.s, run.ctx)).toBe('');
}

/** The fifteen-year game on each difficulty, played once and read by every test that asks about it. */
const played = new Map<Difficulty, Run>();
function fifteenYears(difficulty: Difficulty): Run {
  let run = played.get(difficulty);
  if (!run) {
    run = game(difficulty, YEARS);
    played.set(difficulty, run);
    show(`The steward on ${difficulty}, ${YEARS} years`, run);
  }
  return run;
}

describe.each<Difficulty>(['gentle', 'standard', 'hard'])(
  'fifteen years of the development mission on %s',
  (difficulty) => {
    let run: Run;

    beforeAll(() => {
      run = fifteenYears(difficulty);
    }, LONG);

    test('the game is played by the rules and can go on at the end', () => {
      expectSoundGame(run, YEARS);
    });

    test('the "no workers" alert is not noise: it shows on few days of the first two years', () => {
      // It showed on about half of them (124 to 142 days of year 1, 171 to 210 of year 2) while it
      // spoke of every thin crew; now it waits for a workplace that has stood idle ten days running.
      const shown = (run.rows[0].alertDays.noWorkers ?? 0) + (run.rows[1].alertDays.noWorkers ?? 0);
      const days = 2 * K.daysPerYear - (run.ctx.mission.start.startDay ?? 95);
      console.log(`"no workers" on ${difficulty}: ${shown} of the first ${days} days`);
      expect(shown).toBeLessThan(days / 5);
    });

    test('the town grows and its homes improve', () => {
      expect(run.rows[YEARS - 1].people).toBeGreaterThanOrEqual(200);
      expect(yearOf(run, 'a home of rank 2')).toBeLessThanOrEqual(2);
      expect(yearOf(run, 'a home of rank 3')).toBeLessThanOrEqual(4);
    });
  },
);

describe('what each difficulty asks of a careful steward', () => {
  test(
    'gentle: nobody goes hungry in any year',
    () => {
      const run = fifteenYears('gentle');
      expect(run.rows.map((row) => row.hungerDays)).toEqual(new Array(YEARS).fill(0));
    },
    LONG,
  );

  test(
    'standard: the settlement becomes a town and finishes a mastaba',
    () => {
      const run = fifteenYears('standard');
      expect(Math.max(...run.rows.map((row) => row.rank))).toBeGreaterThanOrEqual(TOWN);
      expect(run.milestones.has('mastaba finished')).toBe(true);
      expect(run.s.outcome).toBe('won');
    },
    LONG,
  );

  test(
    'hard: the town outlives lean floods and a flood over the bank',
    () => {
      const run = fifteenYears('hard');
      expect(Math.min(...run.rows.map((row) => row.people))).toBeGreaterThanOrEqual(50);
      expect(run.rows[YEARS - 1].leastFoodDays).toBeGreaterThan(0);
    },
    LONG,
  );
});

describe('a careless steward: homes first, food late', () => {
  const CARELESS_YEARS = 1;
  /** Newcomers stay away while the stores hold less than a month of food: the town has stopped growing. */
  const A_MONTH = 30;
  const AFTER = 10;
  let careless: Run;
  let mended: Run;
  let wonAtHandover = false;

  beforeAll(() => {
    careless = game('standard', CARELESS_YEARS, { steward: { ...CARELESS, greatWork: null } });
    show('A careless steward on standard, its first year', careless);
    // The careful steward carries on with the same game, so what the careless one left is read here.
    wonAtHandover = careless.s.outcome === 'won';
    mended = game('standard', AFTER, { from: { s: careless.s, ctx: careless.ctx } });
    show(`The same town under a careful steward, to year ${AFTER}`, mended);
  }, LONG);

  test('the town suffers for it: food runs short, the people lose heart and the mission is not won', () => {
    expect(careless.broken).toBe('');
    expect(Math.min(...careless.rows.map((row) => row.leastFoodDays))).toBeLessThan(A_MONTH);
    expect(alertDays(careless, 'lowFood')).toBeGreaterThanOrEqual(14);
    expect(Math.min(...careless.rows.map((row) => row.leastMaat))).toBeLessThan(40);
    expect(wonAtHandover).toBe(false);
  });

  test('the game can still be won afterwards', () => {
    expect(mended.broken).toBe('');
    expect(mended.lostOn).toBe(-1);
    expect(deadEnd(mended.s, mended.ctx)).toBe('');
    const last = mended.rows[mended.rows.length - 1];
    expect(last.hungerDays).toBe(0);
    expect(alertDays(mended, 'lowFood')).toBe(0);
    expect(last.rank).toBeGreaterThanOrEqual(TOWN);
    expect(mended.milestones.has('mastaba finished')).toBe(true);
    expect(mended.s.outcome).toBe('won');
  });
});

describe('the steward itself', () => {
  const SHORT = 2;

  test(
    'plays the same game twice from the same seed',
    () => {
      const first = game('standard', SHORT);
      const second = game('standard', SHORT);
      expect(second.rows).toEqual(first.rows);
      expect(second.steward.deeds).toEqual(first.steward.deeds);
      expect(second.s.buildings.length).toBe(first.s.buildings.length);
    },
    LONG,
  );

  test(
    'builds no great work unless it is told of one',
    () => {
      const run = game('standard', SHORT, { steward: {} });
      expectSoundGame(run, SHORT);
      expect(run.steward.deeds.placed.mastaba ?? 0).toBe(0);
      expect(run.steward.deeds.placed.house ?? 0).toBeGreaterThan(0);
    },
    LONG,
  );
});
