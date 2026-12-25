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
import { type Building, Feature, floodHeights, type GameState, K, Terrain } from '../../../src/core';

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

/** The tiles that share an edge with a building. */
function doorsOf(s: GameState, b: Building): number[] {
  const doors: number[] = [];
  for (let x = b.x; x < b.x + b.w; x++) doors.push((b.y - 1) * s.map.w + x, (b.y + b.h) * s.map.w + x);
  for (let y = b.y; y < b.y + b.h; y++) {
    if (b.x > 0) doors.push(y * s.map.w + b.x - 1);
    if (b.x + b.w < s.map.w) doors.push(y * s.map.w + b.x + b.w);
  }
  return doors.filter((i) => i >= 0 && i < s.map.terrain.length);
}

/** A good flood, in cubits: the basin and every channel are under it, the crest of the bank is not. */
const GOOD_FLOOD = 16;

/**
 * Every tile that can be reached from the town centre in a good flood without wading: over ground the
 * flood leaves dry, along a road, or on top of a dike (a street that runs into the ring round a
 * building becomes one). A canal, one tile wide, is stepped across.
 */
function dryShodFromCentre(s: GameState): Set<number> {
  const { w, terrain, feature, bld } = s.map;
  const floods = floodHeights(s.map);
  const centre = s.buildings.find((b) => b.type === 'townCentre');
  const firm = (i: number): boolean =>
    terrain[i] !== Terrain.Water &&
    bld[i] === 0 &&
    (floods[i] > GOOD_FLOOD ||
      feature[i] === Feature.Road ||
      feature[i] === Feature.Dike ||
      feature[i] === Feature.Canal);
  const seen = new Set<number>(centre ? doorsOf(s, centre).filter(firm) : []);
  const queue = [...seen];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= terrain.length || seen.has(j) || !firm(j)) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen;
}

describe('a town laid out for the flood', () => {
  const homesOf = (s: GameState): Building[] => s.buildings.filter((b) => b.type === 'house');

  // Reeds under water cost twelve steps a tile and a road under water three: a quarter beyond a flood
  // channel without a road would lose its physician and its court for weeks of every year.
  test.each([
    ['dev', 4],
    ['m3', 3],
    ['m8', 2],
  ] as const)(
    '%s: in a good flood every home on the town’s bank reaches the centre dry-shod, over the channels by road',
    (mission, years) => {
      const { s } = game('standard', years, { mission, steward: {} });
      const ways = dryShodFromCentre(s);
      expect([...ways].filter((i) => s.map.terrain[i] === Terrain.Marsh).length).toBeGreaterThan(0);
      const cutOff = homesOf(s).filter((b) => !doorsOf(s, b).some((i) => ways.has(i)));
      expect(cutOff.map((b) => `${b.x}, ${b.y}`)).toEqual([]);
    },
    LONG,
  );

  test.each(['m3', 'm4', 'm5', 'free-medium'])(
    '%s: on a wide bank no home that a flood could reach stands at the water, where no dike can ring it',
    (mission) => {
      const { s } = game('standard', 3, { mission, steward: {} });
      const floods = floodHeights(s.map);
      /** The mound stands above every flood the steward builds a dike against. */
      const DIKED_BELOW = 19.5;
      const atTheWater = homesOf(s).filter((b) => {
        const corners = [0, 1, s.map.w, s.map.w + 1].map((d) => floods[b.y * s.map.w + b.x + d]);
        if (Math.min(...corners) >= DIKED_BELOW) return false;
        return doorsOf(s, b).some((i) => s.map.terrain[i] === Terrain.Water);
      });
      expect(homesOf(s).length).toBeGreaterThan(10);
      expect(atTheWater.map((b) => `${b.x}, ${b.y}`)).toEqual([]);
    },
    LONG,
  );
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
