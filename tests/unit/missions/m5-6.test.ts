// SPDX-License-Identifier: GPL-3.0-or-later
//
// Missions 5 and 6 (Giza under Khufu; Upper Egypt in the lean years): what each one offers belongs
// to its period, its valley can hold what its goals ask, every text it needs is there and keeps to
// the designer's rulings, and the steward (a player that keeps the rules and sees only what a player
// sees) can win it. Each game prints its table by year; the test runner hides what a passing file
// prints, so use `npx vitest run tests/unit/missions --reporter=verbose` to read them.
import { beforeAll, describe, expect, test } from 'vitest';
import { milestoneList, type PlayOptions, play, type Run, yearTable } from '../../../src/bots/bench';
import { bankOf } from '../../../src/bots/survey';
import { CONTENT } from '../../../src/content';
import { M5_GIZA } from '../../../src/content/missions/m5-giza';
import { M6_LEAN_YEARS } from '../../../src/content/missions/m6-lean-years';
import { MISSION_SOURCES } from '../../../src/content/missions/sources';
import { SOURCES } from '../../../src/content/sources';
import { TEXT_EN } from '../../../src/content/text';
import { TEXT as MISSION_TEXT } from '../../../src/content/text/missions-b.en';
import {
  type BuildingId,
  checkPlacement,
  type DiscoveryId,
  Feature,
  floodHeights,
  type GameState,
  type GoalDef,
  type GoodId,
  K,
  type MissionDef,
  newGame,
  type SimContext,
  Terrain,
} from '../../../src/core';

/** Whole games take seconds each, far longer than a unit test. */
const LONG = 240_000;

type Difficulty = PlayOptions['difficulty'];

interface Plan {
  mission: MissionDef;
  /** Years within which the steward must have won on standard and on gentle. */
  years: number;
  /** Years played on hard, where the game need only be sound. */
  hardYears: number;
  /** Buildings the period did not have, or that belong to another mission, and must not be offered. */
  never: readonly BuildingId[];
}

const PLANS: readonly Plan[] = [
  {
    mission: M5_GIZA,
    years: 9,
    hardYears: 4,
    never: ['whiteWalls', 'stepPyramid', 'rockTomb', 'huntersCamp'],
  },
  {
    // Ten years must pass, so the win falls on the first day of the eleventh. On hard the game is
    // played through the leanest floods (years 4 to 8).
    mission: M6_LEAN_YEARS,
    years: 11,
    hardYears: 8,
    never: ['pyramid', 'stepPyramid', 'whiteWalls', 'mastaba', 'huntersCamp'],
  },
];

/** Things of later ages that neither mission may offer. */
const LATER: readonly BuildingId[] = [
  'school',
  'goldsmith',
  'shaduf',
  'sunTemple',
  'greatTemple',
  'obelisks',
];
const LATER_DISCOVERIES: readonly DiscoveryId[] = ['shaduf', 'bronze'];
/** What the king's expeditions fetched and no market sold (designer's ruling on trade). */
const BY_EXPEDITION: readonly GoodId[] = ['limestone', 'granite', 'copper', 'gold', 'cedar', 'incense'];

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

describe('missions 5 and 6: registered and in order', () => {
  test('the campaign lists missions 5 and 6 in their places, after the development mission and missions 1 to 4', () => {
    expect(CONTENT.missions.map((m) => m.id).slice(0, 7)).toEqual([
      'dev',
      'm1',
      'm2',
      'm3',
      'm4',
      'm5',
      'm6',
    ]);
    expect(PLANS.map((p) => p.mission.order)).toEqual([5, 6]);
    expect(PLANS.map((p) => p.mission.yearBC)).toEqual([2570, 2150]);
  });
});

describe.each(PLANS)('mission $mission.id: what it offers', ({ mission, never }) => {
  const offered = mission.allowed.buildings;

  test('offers nothing that its period did not have', () => {
    for (const type of [...never, ...LATER]) expect(offered, type).not.toContain(type);
    for (const d of LATER_DISCOVERIES) {
      expect(mission.allowed.discoveries, d).not.toContain(d);
      expect(mission.start.known, d).not.toContain(d);
    }
    for (const partner of mission.partners) {
      for (const good of BY_EXPEDITION)
        expect(partner.sells[good], `${partner.id} sells ${good}`).toBeUndefined();
    }
    // Dikes and canals need no discovery: a mission allows them by listing the tools.
    expect(mission.allowed.paint).toEqual(expect.arrayContaining(['dike', 'canal']));
    // The scribes' office is offered from mission 3 on, and copper tools are old by now.
    expect(offered).toContain('scribes');
    expect(mission.start.known).toContain('copperTools');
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
    for (const journey of mission.expeditions) {
      if (journey.needsDiscovery) expect(reachable.has(journey.needsDiscovery), journey.id).toBe(true);
    }
  });

  test('has three to five goals of different kinds, and two or three mastery goals', () => {
    expect(mission.goals.length).toBeGreaterThanOrEqual(3);
    expect(mission.goals.length).toBeLessThanOrEqual(5);
    expect(new Set(mission.goals.map((g) => g.k)).size).toBeGreaterThanOrEqual(3);
    expect(mission.goals.some((g) => g.k !== 'population')).toBe(true);
    expect(mission.mastery.length).toBeGreaterThanOrEqual(2);
    expect(mission.mastery.length).toBeLessThanOrEqual(3);
    // Neither story needs a time limit, and a request that can be missed is never a main goal.
    expect(mission.lastYear).toBe(0);
    expect(mission.goals.some((g) => g.k === 'deliver')).toBe(false);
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

  test('can get every material its great works need', () => {
    const made = new Set<GoodId>(Object.keys(mission.start.stock) as GoodId[]);
    for (const type of offered) {
      for (const good of Object.keys(CONTENT.buildings[type].production?.outputs ?? {}))
        made.add(good as GoodId);
    }
    for (const journey of mission.expeditions) {
      for (const good of Object.keys(journey.returns)) made.add(good as GoodId);
    }
    for (const goal of allGoals(mission)) {
      if (goal.k !== 'monument') continue;
      for (const stage of CONTENT.monuments[goal.b]?.stages ?? []) {
        for (const good of Object.keys(stage.materials))
          expect(made.has(good as GoodId), `${goal.b}: ${good}`).toBe(true);
      }
    }
  });
});

describe('mission 5: what is new at Giza', () => {
  test('granite comes only by expedition from Abu, and one journey meets the granite goal', () => {
    expect(M5_GIZA.map.granite).toBe(0);
    const carriers = M5_GIZA.expeditions.filter((journey) => (journey.returns.granite ?? 0) > 0);
    expect(carriers.map((journey) => journey.id)).toEqual(['m5.abu']);
    const goal = M5_GIZA.goals.find((g) => g.k === 'stock' && g.good === 'granite');
    // A poor return is half a load: even that must reach the goal, or a run of bad luck could hold it back.
    expect(goal?.k === 'stock' ? goal.n : 0).toBeLessThanOrEqual((carriers[0].returns.granite ?? 0) / 2);
    const chamber = CONTENT.monuments.pyramid?.stages.find((stage) => stage.key === 'chamber');
    expect(chamber?.materials.granite ?? 0).toBeGreaterThan(0);
  });

  test('the boat crews come late in the work: they wait for the casing stones and for a discovery', () => {
    const tura = M5_GIZA.expeditions.find((journey) => journey.id === 'm5.tura');
    // The designer's ruling 10: the boats bring stone for the casing, the last stage of the work.
    expect(tura?.needsStage).toEqual({ b: 'pyramid', stage: 'casing' });
    expect(CONTENT.monuments.pyramid?.stages.at(-1)?.key).toBe('casing');
    expect(tura?.needsDiscovery).toBe('plankBoats');
    expect(M5_GIZA.start.known).not.toContain('plankBoats');
    expect(M5_GIZA.allowed.discoveries).toContain('plankBoats');
    // Merer's crew was about 40 (research document 7, section 3.2).
    expect(tura?.workers).toBe(40);
  });

  test('offers the great pyramid, has a mastery goal for speed and no gold in the work', () => {
    expect(M5_GIZA.goals).toContainEqual({ k: 'monument', b: 'pyramid' });
    expect(M5_GIZA.mastery.some((g) => g.k === 'before' && g.goal.k === 'monument')).toBe(true);
    for (const stage of CONTENT.monuments.pyramid?.stages ?? []) expect(stage.materials.gold).toBeUndefined();
  });
});

describe('mission 6: the river of the lean years', () => {
  const floods = M6_LEAN_YEARS.flood.script ?? [];

  test('two good years, a run of at least five poor floods, and a return', () => {
    expect(floods.length).toBe(10);
    expect(Math.min(...floods)).toBeGreaterThanOrEqual(K.floodMin);
    expect(floods[0]).toBeGreaterThanOrEqual(14);
    expect(floods[1]).toBeGreaterThanOrEqual(14);
    // Pliny's scale, which the game uses: 13 cubits is hunger and 12 famine.
    const poor = floods.map((peak) => peak < 13);
    expect(poor.filter(Boolean).length).toBeGreaterThanOrEqual(5);
    expect(poor.slice(3, 8).every(Boolean)).toBe(true);
    expect(floods[9]).toBeGreaterThanOrEqual(15);
  });

  test('ten years, no king to ask, and neighbours who may be helped or refused', () => {
    expect(M6_LEAN_YEARS.goals).toContainEqual({ k: 'surviveYears', n: 10 });
    expect(M6_LEAN_YEARS.goals.some((g) => g.k === 'noFamine')).toBe(true);
    expect(M6_LEAN_YEARS.goals.some((g) => g.k === 'maat')).toBe(true);
    // Every request is for grain, comes in a poor year, and costs only some ma'at if it is refused.
    expect(M6_LEAN_YEARS.requests.length).toBeGreaterThanOrEqual(2);
    for (const request of M6_LEAN_YEARS.requests) {
      expect(request.good).toBe('grain');
      expect(floods[Math.floor(request.day / K.daysPerYear)]).toBeLessThan(13);
      expect(request.penalty.maat ?? 0).toBeGreaterThanOrEqual(-4);
    }
    // Grain can be bought, but dearly: the town stands on its own granaries.
    const dearest = Math.min(...M6_LEAN_YEARS.partners.map((p) => p.sells.grain ?? Number.POSITIVE_INFINITY));
    expect(dearest).toBeGreaterThanOrEqual(1.5);
  });
});

// ---------------------------------------------------------------- text

describe.each(PLANS)('mission $mission.id: text', ({ mission }) => {
  const keys = (): string[] => {
    const root = mission.text;
    const list = [
      'title',
      'place',
      'date',
      'line',
      'brief',
      'known',
      'unsure',
      'changed',
      'after',
      'sources',
    ].map((part) => `${root}.${part}`);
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
    expect(TEXT_EN[`${mission.text}.date`]).toBe(`c. ${mission.yearBC} BC`);
    const cited = MISSION_SOURCES[mission.id];
    expect(cited.length).toBeGreaterThan(0);
    // Every citation is one the research documents list: a work, or a Wikipedia article they read.
    const works = new Set(SOURCES.flatMap((group) => group.works));
    const articles = new Set(SOURCES.flatMap((group) => group.wikipedia));
    for (const line of cited) {
      const article = /^Wikipedia, "(.+)"$/.exec(line)?.[1];
      expect(article ? articles.has(article) : works.has(line), line).toBe(true);
    }
    expect(TEXT_EN[`${mission.text}.sources`].split('\n')).toEqual([...cited]);
  });

  test('keeps the briefing and the history card short enough for a phone', () => {
    const sentences = (key: string): number =>
      TEXT_EN[`${mission.text}.${key}`].split(/[.!?](?:\s|$)/).length - 1;
    expect(sentences('brief')).toBeGreaterThanOrEqual(3);
    expect(sentences('brief')).toBeLessThanOrEqual(4);
    for (const part of ['known', 'unsure', 'changed']) {
      expect(TEXT_EN[`${mission.text}.${part}`].split('\n').length, part).toBeGreaterThanOrEqual(2);
      expect(TEXT_EN[`${mission.text}.${part}`].split('\n').length, part).toBeLessThanOrEqual(5);
    }
  });
});

describe('missions 5 and 6: wording', () => {
  const m5 = (part: string): string => MISSION_TEXT[`mission.m5.${part}`];
  const m6 = (part: string): string => MISSION_TEXT[`mission.m6.${part}`];

  test('never says "deben" or "pharaoh", and speaks of slaves only to say the builders were not', () => {
    for (const [key, text] of Object.entries(MISSION_TEXT)) {
      expect(text, key).not.toMatch(/deben|pharaoh|shaduf/i);
      // A citation may carry the word in the title of the work it cites.
      if (!key.endsWith('.sources') && /slave/i.test(text)) expect(text, key).toMatch(/not slaves/);
    }
  });

  test('prefixes every key, so that no other table can define it differently', () => {
    for (const key of Object.keys(MISSION_TEXT)) {
      expect(key, key).toMatch(/^(mission|card|req|partner|exp)\.m[56]\./);
    }
  });

  test('mission 5 keeps to the rulings on Giza', () => {
    // No Sphinx in the briefing; where it is named, the card says its maker is not settled.
    expect(m5('brief')).not.toMatch(/Sphinx/);
    expect(m5('unsure')).toMatch(/Sphinx is attributed to Khafre or to Khufu/);
    // The workers' town is inferred from the later one, and the card says so.
    expect(m5('unsure')).toMatch(/Where Khufu's own builders lived has not been found/);
    expect(m5('changed')).toMatch(/modelled on the later workers' town/);
    // The dates are those of one scheme, and the card names the other.
    expect(m5('unsure')).toMatch(/c\. 2589 to 2566 BC/);
    expect(m5('unsure')).toMatch(/c\. 2509 to 2483 BC/);
    // The reign's length is unsure too, and the builders' food is a reckoning, not a record.
    expect(m5('unsure')).toMatch(/length of his reign is unsure/);
    expect(m5('unsure')).toMatch(/How much food each builder was given is a modern reckoning/);
    // Abu is Elephantine, the island beside modern Aswan.
    expect(m5('changed')).toMatch(/Abu \(Elephantine\), the island in the river beside modern Aswan/);
    // Learning plank boats is the game's device for bringing the boat crews late. The research found
    // no first date for plank boats, so the card gives none: it says only what the annals of the king
    // before Khufu record, a ship of 100 cubits.
    expect(m5('changed')).toMatch(/learn Plank boats first only so that the boat crews come late/);
    expect(m5('changed')).toMatch(/annals of Sneferu, the king before Khufu/);
    expect(m5('changed')).not.toMatch(/planks were older/);
    // The stone from Tura was probably casing: the research says "probably".
    expect(m5('changed')).toMatch(/probably for the casing/);
    // Figures the fact-check ruled out are not given: a rate of blocks a day, and the meat.
    for (const part of ['brief', 'known', 'unsure', 'changed', 'after']) {
      expect(m5(part), part).not.toMatch(/blocks a day|cattle|\bmeat\b/);
    }
  });

  test('mission 6 keeps to the rulings on the lean years', () => {
    // The briefing: the kingdom has come apart, governors rule, the causes are argued over, and the
    // run of poor floods is the game's test. It does not say that the floods ended the kingdom.
    expect(m6('brief')).toMatch(/has come apart/);
    expect(m6('brief')).toMatch(/governors rule their own districts/);
    expect(m6('brief')).toMatch(/argue/);
    expect(m6('brief')).toMatch(/sets you a run of poor floods as the test/);
    expect(m6('brief')).not.toMatch(/because|caused|ended|destroyed|brought down/);
    expect(m6('changed')).toMatch(/run of poor floods is the game's own test/);
    // The famine texts are self-praise, and the card says so.
    expect(m6('unsure')).toMatch(/self-praise/);
    // The afterword gives no year for the reunion: c. 2055 BC is when Mentuhotep II became king.
    expect(m6('after')).toMatch(/became king c\. 2055 BC/);
    expect(m6('after')).toMatch(/the year is not known/);
    expect(m6('after')).not.toMatch(/reunited (Egypt |the country )?(in|c\.)/);
    // Egyptian names first.
    expect(m6('known')).toMatch(/Nen-nesu \(later called Herakleopolis\)/);
    // The tomb is a governor's, in his own district: not one of the kings' hidden tombs.
    expect(m6('changed')).toMatch(/a governor's own tomb in his district/);
    expect(m6('changed')).toMatch(/not a king's tomb/);
    // The town is not named, and what its daily life was like was not found.
    expect(m6('changed')).toMatch(/The town has no name/);
    expect(m6('unsure')).toMatch(/daily life .* was not found/);
    for (const part of ['brief', 'known', 'unsure', 'changed', 'after']) {
      expect(m6(part), part).not.toMatch(/Ipuwer/);
    }
  });

  test('every date in a history text carries "c." or is a span of years', () => {
    for (const [key, text] of Object.entries(MISSION_TEXT)) {
      if (!/^mission\.m[56]\.(brief|known|unsure|changed|after|date)$/.test(key)) continue;
      for (const found of text.matchAll(/(\S+) (\d{4})(?: to \d{4})? BC/g)) {
        expect(['c.', 'about'], `${key}: ${found[0]}`).toContain(found[1]);
      }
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
/** Grain one person eats in a year, and the fields that grow it when the soil is wet through. */
const GRAIN_A_HEAD = K.foodPerPersonDay * K.daysPerYear;
const fieldsFor = (people: number): number => Math.ceil((people * GRAIN_A_HEAD) / K.grainYield);

describe('missions 5 and 6: the valley can hold what the goals ask', () => {
  test('mission 5: the west bank, ground for the pyramid, stone beside it, and fields for the crews', () => {
    const { s, ctx } = start(M5_GIZA);
    // Giza lies west of the river: the town, the quarries and the pyramid share that bank.
    expect(s.buildings[0].x).toBeLessThan(s.map.w * M5_GIZA.map.riverAt);
    expect(roomFor(s, ctx, 'pyramid', DRY)).toBeGreaterThanOrEqual(2);
    expect(roomFor(s, ctx, 'quarry', 0)).toBeGreaterThanOrEqual(4);
    // Forty homes of the third rank are a town of 360; the mastery goal is a city of 600. An
    // ordinary flood must water fields for a city, and half as many again for the bakeries that pay
    // the crews.
    expect(floodedSoil(s, 15)).toBeGreaterThanOrEqual(1.5 * fieldsFor(K.rankPeople[3]));
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(300);
    expect(roomFor(s, ctx, 'granary', DRY)).toBeGreaterThanOrEqual(30);
  });

  test('mission 6: fields for a town even at the lowest flood, and rock for the tomb', () => {
    const { s, ctx } = start(M6_LEAN_YEARS);
    const lowest = Math.min(...(M6_LEAN_YEARS.flood.script ?? []));
    // A town is 200 people. Even the lowest flood of the ten years waters fields for more than that
    // (fish and gardens come on top), and an ordinary one for three times as many.
    expect(floodedSoil(s, Math.floor(lowest))).toBeGreaterThanOrEqual(fieldsFor(K.rankPeople[2]));
    expect(floodedSoil(s, 12)).toBeGreaterThanOrEqual(900);
    expect(floodedSoil(s, 15)).toBeGreaterThanOrEqual(fieldsFor(3 * K.rankPeople[2]));
    // A lean flood misses a third of the fields or more, so that canals and stores earn their keep.
    expect(floodedSoil(s, 11) / floodedSoil(s, 15)).toBeLessThan(0.67);
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(150);
    expect(roomFor(s, ctx, 'granary', DRY)).toBeGreaterThanOrEqual(30);
    expect(roomFor(s, ctx, 'rockTomb', DRY)).toBeGreaterThanOrEqual(1);
  });
});

// ---------------------------------------------------------------- the steward plays

/** Games already played, by mission, difficulty and length: a game is played once and read by several tests. */
const played = new Map<string, Run>();

function game(mission: MissionDef, difficulty: Difficulty, years: number): Run {
  const key = `${mission.id} ${difficulty} ${years}`;
  let run = played.get(key);
  if (!run) {
    run = play({ content: CONTENT, mission: mission.id, difficulty, years });
    played.set(key, run);
  }
  return run;
}

function show(title: string, run: Run): void {
  console.log(`\n${title}\n${yearTable(run.rows)}\n${milestoneList(run)}\n`);
}

/** The year, counted from 1, in which the mission was won; infinity if it was not. */
function wonInYear(run: Run): number {
  const day = run.milestones.get('mission won');
  return day === undefined ? Number.POSITIVE_INFINITY : Math.floor(day / K.daysPerYear) + 1;
}

describe.each(PLANS)('mission $mission.id: the steward plays', ({ mission, years, hardYears }) => {
  let standard: Run;
  let gentle: Run;
  let hard: Run;

  beforeAll(() => {
    standard = game(mission, 'standard', years);
    gentle = game(mission, 'gentle', years);
    hard = game(mission, 'hard', hardYears);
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
    expect(hard.rows.length).toBe(hardYears);
    expect(hard.lostOn).toBe(-1);
    expect(hard.broken).toBe('');
    expect([...hard.refused]).toEqual([]);
  });

  test('is won neither at once nor by one goal alone', () => {
    // A mission should last a player 20 to 50 minutes; a year is about five and a half at normal speed.
    expect(wonInYear(standard)).toBeGreaterThanOrEqual(3);
  });
});

describe('mission 5: how the steward built the pyramid', () => {
  test(
    'with journeys for granite and stone, and inside the time of the mastery goal',
    () => {
      const run = game(M5_GIZA, 'standard', PLANS[0].years);
      // At least two journeys to Abu for the chamber's granite, and one more for stone or copper.
      expect(run.steward.deeds.expeditions).toBeGreaterThanOrEqual(3);
      const finished = run.milestones.get('pyramid finished') ?? Number.POSITIVE_INFINITY;
      const speed = M5_GIZA.mastery.find((g) => g.k === 'before');
      expect(Math.floor(finished / K.daysPerYear) + 1).toBeLessThanOrEqual(
        speed?.k === 'before' ? speed.year : 0,
      );
      // The harbour was sent its bread and beer: the request can be met while the pyramid is building.
      expect(run.s.events.requests.map((r) => r.state)).toEqual(['met']);
    },
    LONG,
  );
});

describe('mission 6: how the steward came through the lean years', () => {
  test(
    'a town all the way, fed in every year, with poorer harvests in the lean ones',
    () => {
      const run = game(M6_LEAN_YEARS, 'standard', PLANS[1].years);
      // The lean floods bite: the worst harvest is under two thirds of that of the tenth, ordinary year.
      const harvests = run.rows.map((row) => row.harvest);
      expect(Math.min(...harvests.slice(3, 8))).toBeLessThan(harvests[9] * 0.67);
      // The careful steward keeps a town fed through all of it: the mission can be won without hunger,
      // and its stores are drawn down to less than a season of food on the way.
      expect(run.rows.every((row) => row.hungerDays === 0)).toBe(true);
      expect(Math.min(...run.rows.slice(3, 8).map((row) => row.leastFoodDays))).toBeLessThan(K.seasonDays);
      expect(run.rows.slice(2).every((row) => row.rank >= 2)).toBe(true);
      // It could spare the grain both times its neighbours asked.
      expect(run.s.events.requests.map((r) => r.state)).toEqual(['met', 'met']);
    },
    LONG,
  );
});

describe('mission 6: difficulty', () => {
  test(
    'hard is no easier than standard, and standard no easier than gentle: the stores run lower',
    () => {
      // The floods of the story are the same on every difficulty; what differs is the first stores and
      // how soon homes fall back. An earlier steward settled fewer people on hard and never came under
      // 109 days of food there, while on standard it came down to 29.
      const least = (['gentle', 'standard', 'hard'] as const).map((difficulty) => {
        const run = game(
          M6_LEAN_YEARS,
          difficulty,
          difficulty === 'hard' ? PLANS[1].hardYears : PLANS[1].years,
        );
        return Math.min(...run.rows.map((row) => row.leastFoodDays));
      });
      expect(least[1]).toBeLessThanOrEqual(least[0]);
      expect(least[2]).toBeLessThanOrEqual(least[1]);
    },
    LONG,
  );
});
