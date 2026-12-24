// SPDX-License-Identifier: GPL-3.0-or-later
//
// Free building: three valleys with no story and no end. Each offers everything, asks for nothing,
// has its own texts with a word for its size, and has room on its banks for a city; the steward (a
// player that keeps the rules and sees only what a player sees) raises a town in each within ten
// years on standard, and plays fifteen years on hard without a crash. Each game prints its table by
// year; the test runner hides what a passing file prints, so use
// `npx vitest run tests/unit/missions/free.test.ts --reporter=verbose` to read them.
import { beforeAll, describe, expect, test } from 'vitest';
import { milestoneList, type PlayOptions, play, type Run, yearTable } from '../../../src/bots/bench';
import { bankOf } from '../../../src/bots/survey';
import { CONTENT } from '../../../src/content';
import { BUILD_ORDER } from '../../../src/content/buildings';
import { DISCOVERY_ORDER } from '../../../src/content/discoveries';
import { FREE_LARGE, FREE_MEDIUM, FREE_SMALL, FREE_VALLEYS } from '../../../src/content/missions/free';
import { MISSION_SOURCES } from '../../../src/content/missions/sources';
import { SOURCES } from '../../../src/content/sources';
import { TEXT_EN } from '../../../src/content/text';
import { TEXT as MISSION_TEXT } from '../../../src/content/text/missions-c.en';
import {
  checkPlacement,
  Feature,
  floodHeights,
  type GameState,
  type GoodId,
  goalViews,
  K,
  type MissionDef,
  newGame,
  type SimContext,
  Terrain,
} from '../../../src/core';

/** Whole games take seconds each, far longer than a unit test. */
const LONG = 300_000;

type Difficulty = PlayOptions['difficulty'];

/** People the banks of every valley must have room for (the task's own figure). */
const PEOPLE_ON_THE_BANKS = 1500;
/** People in a home of the third rank, and its footprint (docs/design/notes/core-land.md). */
const PEOPLE_A_PLOT = 9;
/** The crest stays dry until the flood passes this height. */
const CREST_DRY = 17.5;
/** The largest valley the renderer is measured on. */
const LARGEST = { w: 96, h: 128 };

/**
 * Building plots (2 by 2) on one bank for each 100 rows of river, by the width of its plain: the
 * table in docs/design/notes/core-land.md ("The crest decides how much town fits beside the river").
 */
function plotsByTheTable(plain: number): number {
  if (plain >= 25) return 120;
  if (plain >= 22) return 90;
  if (plain >= 19) return 80;
  if (plain >= 15) return 45;
  if (plain >= 8) return 40;
  return 0;
}

const has = (key: string): boolean => typeof TEXT_EN[key] === 'string';

function start(mission: MissionDef, difficulty: Difficulty = 'standard'): { s: GameState; ctx: SimContext } {
  const game = newGame(CONTENT, mission.id, difficulty);
  return { s: game.state, ctx: game.ctx };
}

/**
 * Homes that find room side by side on soil that stays dry until the crest goes under: the crest of
 * both banks and the mound, never the sand behind the fields. Counted greedily, so the true number is
 * no smaller. Returns the plots of both banks and those of the settlement's own bank.
 */
function plotsOnTheBanks(s: GameState, ctx: SimContext): { all: number; own: number } {
  const floods = floodHeights(s.map);
  const town = bankOf(s, s.buildings[0].x, s.buildings[0].y);
  const used = new Set<number>();
  let all = 0;
  let own = 0;
  for (let y = 0; y + 2 <= s.map.h; y++) {
    for (let x = 0; x + 2 <= s.map.w; x++) {
      const tiles = [y * s.map.w + x, y * s.map.w + x + 1, (y + 1) * s.map.w + x, (y + 1) * s.map.w + x + 1];
      if (tiles.some((i) => used.has(i) || s.map.terrain[i] !== Terrain.Soil || floods[i] < CREST_DRY))
        continue;
      if (!checkPlacement(s, ctx, 'house', x, y).ok) continue;
      for (const i of tiles) used.add(i);
      all += 1;
      if (bankOf(s, x, y) === town) own += 1;
    }
  }
  return { all, own };
}

// ---------------------------------------------------------------- what the valleys are

describe('free building: three valleys', () => {
  test('are listed after the campaign, by size, and are what the menus offer as valleys', () => {
    expect(FREE_VALLEYS.map((m) => m.id)).toEqual(['free-small', 'free-medium', 'free-large']);
    expect(FREE_VALLEYS.map((m) => m.order)).toEqual([101, 102, 103]);
    expect(CONTENT.missions.slice(-3)).toEqual([FREE_SMALL, FREE_MEDIUM, FREE_LARGE]);
    // The menus take every mission that is not hidden and whose id begins with "free" as a valley.
    const offered = CONTENT.missions.filter((m) => !m.hidden && m.id.startsWith('free'));
    expect(offered).toEqual([...FREE_VALLEYS]);
    const campaign = CONTENT.missions.filter((m) => /^m\d$/.test(m.id)).map((m) => m.order);
    expect(Math.min(...FREE_VALLEYS.map((m) => m.order))).toBeGreaterThan(Math.max(...campaign));
  });

  test('grow from the small valley to the great one, none larger than the renderer is measured on', () => {
    const area = FREE_VALLEYS.map((m) => m.map.w * m.map.h);
    expect(area[0]).toBeLessThan(area[1]);
    expect(area[1]).toBeLessThan(area[2]);
    for (const { map } of FREE_VALLEYS) {
      expect(map.w).toBeLessThanOrEqual(LARGEST.w);
      expect(map.h).toBeLessThanOrEqual(LARGEST.h);
      expect(map.shape).toBe('valley');
      // The parts of the valley fit across the map.
      expect(
        map.plainWest + map.plainEast + map.desertWest + map.desertEast + map.riverWidth,
      ).toBeLessThanOrEqual(map.w);
    }
    expect(FREE_LARGE.map).toMatchObject(LARGEST);
    // Three different valleys, not one valley three times.
    expect(new Set(FREE_VALLEYS.map((m) => m.seed)).size).toBe(3);
  });
});

describe.each(FREE_VALLEYS.map((mission) => ({ mission })))('$mission.id: what it offers', ({ mission }) => {
  test('everything: every building, every discovery, homes of every rank, every painting tool', () => {
    expect([...mission.allowed.buildings].sort()).toEqual([...BUILD_ORDER].sort());
    expect([...mission.allowed.discoveries].sort()).toEqual([...DISCOVERY_ORDER].sort());
    expect(mission.allowed.maxHouseLevel).toBe(CONTENT.houseLevels.length);
    expect(mission.allowed.paint).toEqual(
      expect.arrayContaining(['road', 'grain', 'flax', 'dike', 'canal', 'erase']),
    );
    // The shaduf is offered in free building, and only there (designer's ruling).
    expect(mission.allowed.buildings).toContain('shaduf');
    expect(mission.allowed.discoveries).toContain('shaduf');
    for (const other of CONTENT.missions) {
      if (!/^m\d$/.test(other.id)) continue;
      expect(other.allowed.buildings, other.id).not.toContain('shaduf');
      expect(other.allowed.discoveries, other.id).not.toContain('shaduf');
    }
    // Nothing is known at the start: the discoveries are part of the climb.
    expect(mission.start.known).toEqual([]);
  });

  test('asks for nothing and never ends: no main goal, no time limit, no request', () => {
    expect(mission.goals).toEqual([]);
    expect(mission.lastYear).toBe(0);
    expect(mission.requests).toEqual([]);
    expect(mission.tutorial ?? []).toEqual([]);
    // A valley of one's own is not lost through ma'at (the designer's answer); a story mission is.
    expect(mission.maatNeverLoses).toBe(true);
    for (const other of CONTENT.missions) {
      if (!other.id.startsWith('free')) expect(other.maatNeverLoses, other.id).toBeUndefined();
    }
    // With no main goal the game is never won, so it is never closed.
    const { s, ctx } = start(mission);
    expect(s.outcome).toBe('playing');
    expect(goalViews(s, ctx).every((goal) => goal.mastery)).toBe(true);
  });

  test('has a ladder of mastery goals: a town, a city, a royal city and each great work', () => {
    const ranks = mission.mastery.filter((g) => g.k === 'rank').map((g) => (g.k === 'rank' ? g.n : 0));
    expect(ranks).toEqual([2, 3, 4]);
    const works = mission.mastery
      .filter((g) => g.k === 'monument')
      .map((g) => (g.k === 'monument' ? g.b : ''));
    expect([...works].sort()).toEqual(Object.keys(CONTENT.monuments).sort());
    expect(mission.mastery.length).toBe(ranks.length + works.length);
    // The first rung is the nearest.
    expect(mission.mastery[0]).toEqual({ k: 'rank', n: 2 });
  });

  test('can get every material its great works need, the rare ones by expedition only', () => {
    const made = new Set<GoodId>(Object.keys(mission.start.stock) as GoodId[]);
    for (const type of mission.allowed.buildings) {
      for (const good of Object.keys(CONTENT.buildings[type].production?.outputs ?? {}))
        made.add(good as GoodId);
    }
    for (const journey of mission.expeditions) {
      for (const good of Object.keys(journey.returns)) made.add(good as GoodId);
      if (journey.needsDiscovery) expect(mission.allowed.discoveries).toContain(journey.needsDiscovery);
    }
    for (const work of Object.values(CONTENT.monuments)) {
      for (const stage of work.stages) {
        for (const good of Object.keys(stage.materials)) expect(made.has(good as GoodId), good).toBe(true);
      }
    }
    const rare: readonly GoodId[] = ['granite', 'copper', 'gold', 'cedar', 'incense'];
    for (const partner of mission.partners) {
      for (const good of rare) expect(partner.sells[good], `${partner.id} sells ${good}`).toBeUndefined();
    }
    for (const good of rare) {
      expect(
        mission.expeditions.some((journey) => (journey.returns[good] ?? 0) > 0),
        good,
      ).toBe(true);
    }
  });

  test('has its own texts, with a word for its size', () => {
    const root = mission.text;
    expect(root).toBe(`mission.${mission.id}`);
    expect(root).not.toBe('mission.free');
    for (const part of ['title', 'place', 'date', 'size', 'line', 'brief', 'changed', 'after']) {
      expect(has(`${root}.${part}`), part).toBe(true);
      expect(MISSION_TEXT[`${root}.${part}`].trim().length, part).toBeGreaterThan(0);
    }
    for (const partner of mission.partners) expect(has(`partner.${partner.id}`), partner.id).toBe(true);
    for (const journey of mission.expeditions) expect(has(`exp.${journey.id}`), journey.id).toBe(true);
    for (const key of mission.historyCards) expect(has(key), key).toBe(true);
    // The briefing says what is open, what the goals are, and the only ways the valley is lost.
    const brief = TEXT_EN[`${root}.brief`];
    expect(brief.split(/[.!?](?:\s|$)/).length - 1).toBeGreaterThanOrEqual(3);
    expect(brief.split(/[.!?](?:\s|$)/).length - 1).toBeLessThanOrEqual(4);
    expect(brief).toMatch(/Nothing is asked of you here and no year is the last/);
    expect(brief).toMatch(
      /lost only if its last people leave it, or if ma'at lies at its lowest for three months/,
    );
    // No real place and no real date: the card says so, and words the shaduf as the ruling asks.
    expect(TEXT_EN[`${root}.changed`]).toMatch(/no real place and belongs to no single age/);
    expect(TEXT_EN[`${root}.changed`]).toContain(
      "appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time",
    );
    expect(TEXT_EN[`${root}.date`]).not.toMatch(/\d/);
    for (const part of ['brief', 'changed', 'after', 'line', 'title']) {
      expect(TEXT_EN[`${root}.${part}`], part).not.toMatch(/deben|pharaoh/i);
    }
    // No date of its own anywhere: the card says that the game mixes the things of many ages, and
    // the only years it speaks of are a distance between two missions.
    expect(TEXT_EN[`${root}.changed`]).toMatch(/the game mixes the things of many ages/);
    for (const part of ['title', 'place', 'date', 'size', 'line', 'brief', 'changed', 'after']) {
      expect(TEXT_EN[`${root}.${part}`], part).not.toMatch(/\bBC\b|\d{3}/);
    }
    expect(TEXT_EN[`${root}.after`]).not.toMatch(/^Every town on the river lived/);
  });

  test('lists at least two sources, each a work the research documents list', () => {
    const cited = MISSION_SOURCES[mission.id];
    expect(cited.length).toBeGreaterThanOrEqual(2);
    const works = new Set(SOURCES.flatMap((group) => group.works));
    const articles = new Set(SOURCES.flatMap((group) => group.wikipedia));
    for (const line of cited) {
      const article = /^Wikipedia, "(.+)"$/.exec(line)?.[1];
      expect(article ? articles.has(article) : works.has(line), line).toBe(true);
    }
    expect(new Set(cited).size).toBe(cited.length);
    expect(TEXT_EN[`${mission.text}.sources`].split('\n')).toEqual([...cited]);
  });
});

describe('free building: the words for the sizes', () => {
  test('are three different words, and the three valleys tell themselves apart', () => {
    expect(FREE_VALLEYS.map((m) => TEXT_EN[`${m.text}.size`])).toEqual([
      'Small valley',
      'Wide valley',
      'Great valley',
    ]);
    for (const part of ['title', 'line', 'brief']) {
      expect(new Set(FREE_VALLEYS.map((m) => TEXT_EN[`${m.text}.${part}`])).size, part).toBe(3);
    }
    // The line on the card says which bank is the wide one, as the map has it.
    expect(TEXT_EN['mission.free-small.line']).toMatch(/wide bank to the west/);
    expect(FREE_SMALL.map.plainWest).toBeGreaterThan(FREE_SMALL.map.plainEast);
    expect(TEXT_EN['mission.free-medium.line']).toMatch(/broad plain on the east bank/);
    expect(FREE_MEDIUM.map.plainEast).toBeGreaterThan(FREE_MEDIUM.map.plainWest);
    expect(TEXT_EN['mission.free-large.line']).toMatch(/broad banks on both sides/);
    expect(Math.min(FREE_LARGE.map.plainWest, FREE_LARGE.map.plainEast)).toBeGreaterThanOrEqual(25);
  });
});

// ---------------------------------------------------------------- the valley

describe.each(FREE_VALLEYS.map((mission) => ({ mission })))('$mission.id: the land', ({ mission }) => {
  test('the settlement stands on the wide bank, which has the widest crest the land gives', () => {
    const { s } = start(mission);
    const west = s.buildings[0].x < mission.map.w * mission.map.riverAt;
    const own = west ? mission.map.plainWest : mission.map.plainEast;
    const other = west ? mission.map.plainEast : mission.map.plainWest;
    expect(own).toBeGreaterThanOrEqual(25);
    expect(own).toBeGreaterThan(other);
    // The other bank is worth a ferry: wide enough for two rows of buildings.
    expect(other).toBeGreaterThanOrEqual(19);
  });

  test(`the banks have room for at least ${PEOPLE_ON_THE_BANKS} people, by the table and by count`, () => {
    const { map } = mission;
    const byTable = ((plotsByTheTable(map.plainWest) + plotsByTheTable(map.plainEast)) * map.h) / 100;
    expect(byTable * PEOPLE_A_PLOT).toBeGreaterThanOrEqual(PEOPLE_ON_THE_BANKS);
    const { s, ctx } = start(mission);
    const plots = plotsOnTheBanks(s, ctx);
    console.log(
      `${mission.id}: ${map.w} by ${map.h}; plots by the table ${Math.round(byTable)}, counted ${plots.all} ` +
        `(${plots.own} on the settlement's bank): room for ${plots.all * PEOPLE_A_PLOT} people at the third rank`,
    );
    expect(plots.all * PEOPLE_A_PLOT).toBeGreaterThanOrEqual(PEOPLE_ON_THE_BANKS);
    // The count agrees with the table to within a quarter: the table is a fair guide for this valley.
    expect(plots.all).toBeGreaterThanOrEqual(byTable * 0.75);
    // The settlement's own bank alone holds a city (600 people).
    expect(plots.own * PEOPLE_A_PLOT).toBeGreaterThanOrEqual(K.rankPeople[3]);
  });

  test("has stone to cut in the desert and a water's edge for wharves", () => {
    const { s, ctx } = start(mission);
    expect(mission.map.limestone).toBeGreaterThanOrEqual(4);
    let stone = 0;
    for (let i = 0; i < s.map.feature.length; i++) if (s.map.feature[i] === Feature.Limestone) stone += 1;
    expect(stone).toBeGreaterThan(0);
    // A quarry wants a discovery first; a wharf can be placed on the first day.
    const { w, h } = ctx.content.buildings.fishery;
    let wharf = false;
    for (let y = 0; y + h <= s.map.h && !wharf; y++) {
      for (let x = 0; x + w <= s.map.w && !wharf; x++) wharf = checkPlacement(s, ctx, 'fishery', x, y).ok;
    }
    expect(wharf).toBe(true);
  });
});

// ---------------------------------------------------------------- the steward plays

function show(title: string, run: Run): void {
  console.log(`\n${title}\n${yearTable(run.rows)}\n${milestoneList(run)}\n`);
}

/** The year, counted from 1, in which something happened; infinity if it did not. */
function yearOf(run: Run, milestone: string): number {
  const day = run.milestones.get(milestone);
  return day === undefined ? Number.POSITIVE_INFINITY : Math.floor(day / K.daysPerYear) + 1;
}

const TOWN_WITHIN = 10;
const HARD_YEARS = 15;

describe.each(FREE_VALLEYS.map((mission) => ({ mission })))(
  '$mission.id: the steward plays',
  ({ mission }) => {
    let standard: Run;
    let hard: Run;

    beforeAll(() => {
      standard = play({ content: CONTENT, mission: mission.id, difficulty: 'standard', years: TOWN_WITHIN });
      hard = play({ content: CONTENT, mission: mission.id, difficulty: 'hard', years: HARD_YEARS });
      show(`${mission.id} standard`, standard);
      show(`${mission.id} hard`, hard);
    }, LONG);

    test(`reaches a town within ${TOWN_WITHIN} years on standard, keeping the rules`, () => {
      expect(yearOf(standard, 'town')).toBeLessThanOrEqual(TOWN_WITHIN);
      expect(standard.lostOn).toBe(-1);
      expect(standard.broken).toBe('');
      expect([...standard.refused]).toEqual([]);
      // The first rung of the ladder is taken, and the game goes on: there is nothing to win.
      const [town] = goalViews(standard.s, standard.ctx);
      expect(town.done).toBe(true);
      expect(standard.s.outcome).toBe('playing');
      expect(standard.milestones.has('mission won')).toBe(false);
    });

    test(`plays ${HARD_YEARS} years on hard without a crash, a broken state or a loss`, () => {
      expect(hard.rows.length).toBe(HARD_YEARS);
      expect(hard.broken).toBe('');
      expect([...hard.refused]).toEqual([]);
      expect(hard.lostOn).toBe(-1);
      expect(hard.s.outcome).toBe('playing');
    });
  },
);
