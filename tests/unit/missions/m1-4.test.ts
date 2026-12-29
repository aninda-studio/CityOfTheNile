// SPDX-License-Identifier: GPL-3.0-or-later
//
// Missions 1 to 4: what each one offers belongs to its period, its valley can hold what its goals
// ask, every text it needs is there, and the steward (a player that keeps the rules and sees only
// what a player sees) can win it. Each game prints its table by year; the test runner hides what a
// passing file prints, so use `npx vitest run tests/unit/missions --reporter=verbose` to read them.
import { beforeAll, describe, expect, test } from 'vitest';
import { milestoneList, type PlayOptions, play, type Run, yearTable } from '../../../src/bots/bench';
import { bankOf } from '../../../src/bots/survey';
import { CONTENT } from '../../../src/content';
import { M1_VILLAGE } from '../../../src/content/missions/m1-village';
import { M2_NEKHEN } from '../../../src/content/missions/m2-nekhen';
import { M3_WHITE_WALLS } from '../../../src/content/missions/m3-white-walls';
import { M4_SAQQARA } from '../../../src/content/missions/m4-saqqara';
import { MISSION_SOURCES } from '../../../src/content/missions/sources';
import { SOURCES } from '../../../src/content/sources';
import { TEXT_EN } from '../../../src/content/text';
import { TEXT as MISSION_TEXT } from '../../../src/content/text/missions-a.en';
import {
  type BuildingId,
  checkPlacement,
  Feature,
  floodHeights,
  type GameState,
  type GoalDef,
  K,
  type MissionDef,
  newGame,
  type SimContext,
  seasonOf,
  Terrain,
} from '../../../src/core';
import { maatParts } from '../../../src/core/maat';

/** Whole games take seconds each, far longer than a unit test. */
const LONG = 240_000;

type Difficulty = PlayOptions['difficulty'];

interface Plan {
  mission: MissionDef;
  /** Years within which the steward must have won on standard and on gentle. */
  years: number;
  /** Buildings the period did not have and the mission must not offer. */
  never: readonly BuildingId[];
}

const PLANS: readonly Plan[] = [
  {
    mission: M1_VILLAGE,
    years: 4,
    never: ['brickyard', 'dock', 'market', 'shrine', 'cemetery', 'potter', 'well', 'bakery', 'scribes'],
  },
  {
    mission: M2_NEKHEN,
    years: 5,
    never: ['scribes', 'nilometer', 'coppersmith', 'quarry', 'temple', 'mastaba', 'expeditionOffice'],
  },
  { mission: M3_WHITE_WALLS, years: 7, never: ['quarry', 'temple', 'stepPyramid', 'physician'] },
  { mission: M4_SAQQARA, years: 9, never: ['pyramid', 'whiteWalls', 'huntersCamp'] },
];

/** Things of later ages that none of the four missions may offer. */
const LATER: readonly BuildingId[] = ['school', 'goldsmith', 'shaduf', 'pyramid'];

const has = (key: string): boolean => typeof TEXT_EN[key] === 'string';

function start(mission: MissionDef, difficulty: Difficulty = 'standard'): { s: GameState; ctx: SimContext } {
  const game = newGame(CONTENT, mission.id, difficulty);
  return { s: game.state, ctx: game.ctx };
}

/** The goals of a mission with the goal inside each time limit, mastery goals included. */
function allGoals(mission: MissionDef): GoalDef[] {
  return [...mission.goals, ...mission.mastery].map((goal) => (goal.k === 'before' ? goal.goal : goal));
}

// ---------------------------------------------------------------- what the missions are

describe('missions 1 to 4: registered and in order', () => {
  test('follow one another after the development mission', () => {
    const ids = CONTENT.missions.map((m) => m.id);
    expect(ids.slice(0, 5)).toEqual(['dev', 'm1', 'm2', 'm3', 'm4']);
    expect(PLANS.map((p) => p.mission.order)).toEqual([1, 2, 3, 4]);
    expect(PLANS.map((p) => p.mission.yearBC)).toEqual([4500, 3500, 3100, 2650]);
  });
});

describe.each(PLANS)('mission $mission.id: what it offers', ({ mission, never }) => {
  const offered = mission.allowed.buildings;

  test('offers nothing that its period did not have', () => {
    for (const type of [...never, ...LATER]) expect(offered, type).not.toContain(type);
    // Granite comes into the game with Giza (designer's ruling 13).
    expect(mission.map.granite).toBe(0);
    for (const journey of mission.expeditions) expect(journey.returns.granite ?? 0).toBe(0);
    for (const partner of mission.partners) {
      for (const good of ['limestone', 'granite', 'copper', 'gold', 'cedar', 'incense'] as const) {
        expect(partner.sells[good], `${partner.id} sells ${good}`).toBeUndefined();
      }
    }
  });

  test('can build everything it offers: each discovery needed is known or can be learnt', () => {
    const reachable = new Set([...mission.start.known, ...mission.allowed.discoveries]);
    for (const type of offered) {
      const needs = CONTENT.buildings[type].needsDiscovery;
      if (needs) expect(reachable.has(needs), `${type} needs ${needs}`).toBe(true);
    }
    for (const d of reachable) {
      for (const need of CONTENT.discoveries[d].needs)
        expect(reachable.has(need), `${d} needs ${need}`).toBe(true);
    }
  });

  test('has three to five goals of different kinds, and two or three mastery goals', () => {
    expect(mission.goals.length).toBeGreaterThanOrEqual(3);
    expect(mission.goals.length).toBeLessThanOrEqual(5);
    expect(new Set(mission.goals.map((g) => g.k)).size).toBeGreaterThanOrEqual(3);
    expect(mission.goals.some((g) => g.k !== 'population')).toBe(true);
    expect(mission.mastery.length).toBeGreaterThanOrEqual(2);
    expect(mission.mastery.length).toBeLessThanOrEqual(3);
  });

  test('asks only for what it offers', () => {
    for (const goal of allGoals(mission)) {
      if (goal.k === 'have' || goal.k === 'monument') expect(offered).toContain(goal.b);
      if (goal.k === 'homes') expect(goal.level).toBeLessThanOrEqual(mission.allowed.maxHouseLevel);
      if (goal.k === 'deliver') expect(mission.requests.map((r) => r.id)).toContain(goal.request);
      if (goal.k === 'exports') expect(mission.partners.length).toBeGreaterThan(0);
      if (goal.k === 'fields') expect(mission.allowed.paint).toContain('grain');
    }
    if (mission.expeditions.length > 0) expect(offered).toContain('expeditionOffice');
    if (mission.partners.length > 0) expect(offered).toContain('dock');
  });
});

// ---------------------------------------------------------------- text

describe.each(PLANS)('mission $mission.id: text', ({ mission }) => {
  const keys = (): string[] => {
    const root = mission.text;
    const list = ['title', 'place', 'date', 'brief', 'known', 'unsure', 'changed', 'after', 'sources'].map(
      (part) => `${root}.${part}`,
    );
    for (const step of mission.tutorial ?? []) list.push(`${step.id}.title`, `${step.id}.text`);
    for (const card of mission.cards) {
      list.push(`card.${card.id}.title`, `card.${card.id}.text`, ...card.options.map((o) => o.key));
    }
    for (const request of mission.requests) list.push(`req.${request.id}.title`, `req.${request.id}.text`);
    for (const partner of mission.partners) list.push(`partner.${partner.id}`);
    for (const journey of mission.expeditions) list.push(`exp.${journey.id}`);
    list.push(...mission.historyCards);
    return list;
  };

  test('has every text the interface will ask for', () => {
    for (const key of keys()) {
      expect(has(key), key).toBe(true);
      expect(TEXT_EN[key].trim().length, key).toBeGreaterThan(0);
    }
  });

  test('gives its date as an estimate and lists its sources', () => {
    expect(TEXT_EN[`${mission.text}.date`]).toMatch(/^c\. \d+ BC$/);
    const cited = MISSION_SOURCES[mission.id];
    expect(cited.length).toBeGreaterThan(0);
    // Every citation is a work that was opened for the game and stands in the list of the About screen.
    const works = new Set(SOURCES.flatMap((group) => group.works));
    for (const line of cited) expect(works.has(line), line).toBe(true);
    expect(TEXT_EN[`${mission.text}.sources`].split('\n')).toEqual([...cited]);
  });
});

describe('missions 1 to 4: wording', () => {
  test('never says "deben" or "pharaoh"', () => {
    for (const [key, text] of Object.entries(MISSION_TEXT)) {
      expect(text, key).not.toMatch(/deben|pharaoh/i);
    }
  });

  test('prefixes every key, so that no other table can define it differently', () => {
    for (const key of Object.keys(MISSION_TEXT)) {
      expect(key, key).toMatch(/^(mission|card|req|partner|exp)\.m[1-4]\./);
    }
  });
});

// ---------------------------------------------------------------- the valley

/** Tiles of soil that a flood of this many cubits covers: the land that can be sown. */
function floodedSoil(s: GameState, cubits: number): number {
  const floods = floodHeights(s.map);
  let n = 0;
  for (let i = 0; i < floods.length; i++) {
    if (s.map.terrain[i] === Terrain.Soil && s.map.feature[i] === Feature.None && floods[i] <= cubits) n += 1;
  }
  return n;
}

/**
 * How many buildings of a kind find room side by side on ground that a flood below `dry` cubits
 * leaves alone, on the town's own bank. Counted greedily, so the true number is no smaller.
 */
function roomFor(s: GameState, ctx: SimContext, type: BuildingId, dry: number): number {
  const { w, h } = ctx.content.buildings[type];
  const floods = floodHeights(s.map);
  const town = bankOf(s, s.buildings[0].x, s.buildings[0].y);
  const used = new Set<number>();
  let n = 0;
  for (let y = 0; y + h <= s.map.h; y++) {
    for (let x = 0; x + w <= s.map.w; x++) {
      if (bankOf(s, x, y) !== town) continue;
      let free = true;
      for (let ty = y; ty < y + h && free; ty++) {
        for (let tx = x; tx < x + w && free; tx++) {
          const i = ty * s.map.w + tx;
          free = !used.has(i) && floods[i] >= dry;
        }
      }
      if (!free || !checkPlacement(s, ctx, type, x, y).ok) continue;
      for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) used.add(ty * s.map.w + tx);
      n += 1;
    }
  }
  return n;
}

/** Ground that the highest flood of an ordinary run of years leaves dry. */
const DRY = 18;

describe('missions 1 to 4: the valley can hold what the goals ask', () => {
  test('mission 1: fields for the harvest goal even in the poor year, and room for a village', () => {
    const { s, ctx } = start(M1_VILLAGE);
    const poorest = Math.min(...(M1_VILLAGE.flood.script ?? []));
    // Forty tiles harvested in one year; three times that are wet even in the poorest scripted year.
    expect(floodedSoil(s, Math.floor(poorest))).toBeGreaterThanOrEqual(120);
    // A village is 60 people, five to a reed hut; the mastery goal is 100.
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(30);
    expect(roomFor(s, ctx, 'granary', DRY)).toBeGreaterThanOrEqual(4);
  });

  test('mission 2: fields and dry ground for a town', () => {
    const { s, ctx } = start(M2_NEKHEN);
    expect(floodedSoil(s, 15)).toBeGreaterThanOrEqual(500);
    // A town is 200 people and 200 prestige: about forty homes of rank 3 and their services.
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(120);
  });

  test('mission 3: dry ground wide enough for the White Walls, and fields for a town', () => {
    const { s, ctx } = start(M3_WHITE_WALLS);
    expect(roomFor(s, ctx, 'whiteWalls', DRY)).toBeGreaterThanOrEqual(2);
    expect(floodedSoil(s, 15)).toBeGreaterThanOrEqual(900);
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(150);
    // The high flood is higher than the bank's crest but lower than a dike on it can hold.
    const peak = Math.max(...(M3_WHITE_WALLS.flood.script ?? []));
    expect(peak).toBeGreaterThanOrEqual(17.5);
    expect(peak).toBeLessThan(K.floodMax);
  });

  test('mission 4: ground for the pyramid, stone on the town bank, and fields for the crews', () => {
    const { s, ctx } = start(M4_SAQQARA);
    expect(roomFor(s, ctx, 'stepPyramid', DRY)).toBeGreaterThanOrEqual(2);
    expect(roomFor(s, ctx, 'quarry', 0)).toBeGreaterThanOrEqual(1);
    expect(floodedSoil(s, 15)).toBeGreaterThanOrEqual(900);
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(150);
  });
});

// ---------------------------------------------------------------- the steward plays

function game(
  mission: MissionDef,
  difficulty: Difficulty,
  years: number,
  eachDay?: (s: GameState) => void,
): Run {
  return play({ content: CONTENT, mission: mission.id, difficulty, years, eachDay });
}

/** The number of Shemu among the seasons: the one in which the grain was cut. */
const SHEMU = 2;

/** Counts the field tiles reaped in each game day by day, and those of them that were reaped in Shemu. */
class Reaping {
  all = 0;
  inShemu = 0;
  private soFar = 0;
  readonly look = (s: GameState): void => {
    const now = s.stats.fieldsHarvestedThisYear;
    const today = Math.max(0, now - this.soFar);
    this.soFar = now;
    this.all += today;
    if (seasonOf(s.day) >= SHEMU) this.inShemu += today;
  };
}

function show(title: string, run: Run): void {
  console.log(`\n${title}\n${yearTable(run.rows)}\n${milestoneList(run)}\n`);
}

/** The year, counted from 1, in which the mission was won; infinity if it was not. */
function wonInYear(run: Run): number {
  const day = run.milestones.get('mission won');
  return day === undefined ? Number.POSITIVE_INFINITY : Math.floor(day / K.daysPerYear) + 1;
}

describe.each(PLANS)('mission $mission.id: the steward plays', ({ mission, years }) => {
  let standard: Run;
  let gentle: Run;
  let hard: Run;
  const reaping = new Reaping();

  beforeAll(() => {
    standard = game(mission, 'standard', years, reaping.look);
    gentle = game(mission, 'gentle', years);
    // On hard the game need only be sound: three years show that, and four cover mission 1's poor flood.
    hard = game(mission, 'hard', Math.min(years, 4));
    show(`${mission.id} standard`, standard);
    show(`${mission.id} gentle`, gentle);
    show(`${mission.id} hard`, hard);
  }, LONG);

  test('wins on standard within its time, keeping the rules', () => {
    expect(standard.lostOn).toBe(-1);
    expect(wonInYear(standard)).toBeLessThanOrEqual(years);
    expect(standard.broken).toBe('');
    expect([...standard.refused]).toEqual([]);
  });

  test('wins on gentle', () => {
    expect(gentle.lostOn).toBe(-1);
    expect(wonInYear(gentle)).toBeLessThanOrEqual(years);
    expect(gentle.broken).toBe('');
  });

  test('plays hard without a crash or a broken state', () => {
    expect(hard.rows.length).toBe(Math.min(years, 4));
    expect(hard.broken).toBe('');
    expect([...hard.refused]).toEqual([]);
  });

  test('cuts its grain in the season of the harvest', () => {
    // Only the flax and the first fields to dry after the flood are ripe before Shemu.
    expect(reaping.all).toBeGreaterThan(500);
    expect(reaping.inShemu / reaping.all).toBeGreaterThan(0.8);
  });

  test('is won neither at once nor by one goal alone', () => {
    // A mission should last a player 20 to 50 minutes; a year is about five and a half at normal speed.
    expect(wonInYear(standard)).toBeGreaterThanOrEqual(3);
  });
});

// ---------------------------------------------------------------- the fault found in the rules

describe("ma'at where a mission offers no shrine and no cemetery", () => {
  test('a village is not blamed for lacking what it cannot build', () => {
    const run = game(M1_VILLAGE, 'standard', 2);
    expect(run.rows[1].rank).toBeGreaterThanOrEqual(1);
    run.s.maat.festival = 0;
    const parts = maatParts(run.s, run.ctx);
    expect(parts.gods).toBe(0);
    expect(parts.burial).toBe(0);

    // The same village in a mission that does offer them is held to account as before.
    const offered: MissionDef = {
      ...M1_VILLAGE,
      allowed: { ...M1_VILLAGE.allowed, buildings: [...M1_VILLAGE.allowed.buildings, 'shrine', 'cemetery'] },
    };
    const blamed = maatParts(run.s, { ...run.ctx, mission: offered });
    expect(blamed.gods).toBe(-6);
    expect(blamed.burial).toBe(-5);
  });
});
