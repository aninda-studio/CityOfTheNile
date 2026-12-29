// SPDX-License-Identifier: GPL-3.0-or-later
//
// Missions 7 and 8 (the lake country under Senusret II; Waset under Hatshepsut): what each one
// offers belongs to its period, its valley can hold what its goals ask, every text it needs is there
// and keeps to the designer's rulings, and the steward (a player that keeps the rules and sees only
// what a player sees) can win it. Each game prints its table by year; the test runner hides what a
// passing file prints, so use `npx vitest run tests/unit/missions --reporter=verbose` to read them.
import { beforeAll, describe, expect, test } from 'vitest';
import { milestoneList, type PlayOptions, play, type Run, yearTable } from '../../../src/bots/bench';
import { bankOf } from '../../../src/bots/survey';
import { CONTENT } from '../../../src/content';
import { M7_FAIYUM } from '../../../src/content/missions/m7-faiyum';
import { M8_WASET } from '../../../src/content/missions/m8-waset';
import { MISSION_SOURCES } from '../../../src/content/missions/sources';
import { SOURCES } from '../../../src/content/sources';
import { TEXT_EN } from '../../../src/content/text';
import { TEXT as MISSION_TEXT } from '../../../src/content/text/missions-c.en';
import {
  applyCommand,
  type Building,
  type BuildingId,
  checkPlacement,
  type DiscoveryId,
  Feature,
  floodHeights,
  type GameState,
  GOOD_IDS,
  type GoalDef,
  type GoodId,
  goalViews,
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
  /** Discoveries that must be neither known nor offered. */
  neverLearnt: readonly DiscoveryId[];
}

const PLANS: readonly Plan[] = [
  {
    // No great work: the king's pyramid beside the town is not in the game. No goldsmith and no
    // temple of the later kind: the homes of the fifth rank first appear in mission 8.
    mission: M7_FAIYUM,
    years: 5,
    hardYears: 6,
    never: [
      'mastaba',
      'stepPyramid',
      'pyramid',
      'whiteWalls',
      'sunTemple',
      'greatTemple',
      'obelisks',
      'goldsmith',
      'shaduf',
      'huntersCamp',
    ],
    neverLearnt: ['bronze', 'shaduf'],
  },
  {
    mission: M8_WASET,
    years: 9,
    hardYears: 9,
    never: ['mastaba', 'stepPyramid', 'pyramid', 'whiteWalls', 'sunTemple', 'shaduf', 'huntersCamp'],
    neverLearnt: ['shaduf'],
  },
];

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

/** All of one good that the stages of a great work take. */
function worksNeed(works: readonly BuildingId[], good: GoodId): number {
  let n = 0;
  for (const type of works) {
    for (const stage of CONTENT.monuments[type]?.stages ?? []) n += stage.materials[good] ?? 0;
  }
  return n;
}

// ---------------------------------------------------------------- what the missions are

describe('missions 7 and 8: registered and in order', () => {
  test('the content lists the development mission, missions 1 to 8 and the three valleys', () => {
    expect(CONTENT.missions.map((m) => m.id)).toEqual([
      'dev',
      'm1',
      'm2',
      'm3',
      'm4',
      'm5',
      'm6',
      'm7',
      'm8',
      'free-small',
      'free-medium',
      'free-large',
    ]);
    expect(PLANS.map((p) => p.mission.order)).toEqual([7, 8]);
    expect(PLANS.map((p) => p.mission.yearBC)).toEqual([1875, 1470]);
    for (const { mission } of PLANS) expect(mission.hidden ?? false).toBe(false);
  });
});

describe.each(PLANS)('mission $mission.id: what it offers', ({ mission, never, neverLearnt }) => {
  const offered = mission.allowed.buildings;

  test('offers nothing that its period did not have', () => {
    for (const type of never) expect(offered, type).not.toContain(type);
    for (const d of neverLearnt) {
      expect(mission.allowed.discoveries, d).not.toContain(d);
      expect(mission.start.known, d).not.toContain(d);
    }
    for (const partner of mission.partners) {
      for (const good of BY_EXPEDITION)
        expect(partner.sells[good], `${partner.id} sells ${good}`).toBeUndefined();
    }
    // Dikes and canals need no discovery: a mission allows them by listing the tools.
    expect(mission.allowed.paint).toEqual(expect.arrayContaining(['dike', 'canal']));
    // The school of scribes is known from the Middle Kingdom on, and copper tools are old by now.
    expect(offered).toEqual(expect.arrayContaining(['scribes', 'school']));
    expect(mission.start.known).toContain('copperTools');
    // Mission 8 shows its great temple under its own name, the temple of Amun (ruling 1 of the
    // historians' reports). Nothing else is read otherwise. Mission 7 shows its temple in the form of its age.
    if (mission.id === 'm8') {
      expect(Object.keys(mission.readAs ?? {}).sort()).toEqual([
        'b.greatTemple',
        'b.greatTemple.d',
        'b.greatTemple.h',
      ]);
    } else expect(mission.readAs).toBeUndefined();
    expect(mission.drawAs).toEqual(mission.id === 'm7' ? { temple: 'templeEarly' } : undefined);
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
      if (goal.k === 'fields') expect(mission.allowed.paint).toContain('grain');
      if (goal.k === 'stock') {
        const fetched = mission.expeditions.some((journey) => (journey.returns[goal.good] ?? 0) > 0);
        const made = offered.some((type) => goal.good in (CONTENT.buildings[type].production?.outputs ?? {}));
        expect(fetched || made, `nothing brings ${goal.good}`).toBe(true);
      }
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

  test('has requests, partners, journeys and three cards of its own, and a tutorial for what is new', () => {
    expect(mission.requests.length).toBeGreaterThanOrEqual(1);
    expect(mission.partners.length).toBe(2);
    expect(mission.expeditions.length).toBeGreaterThanOrEqual(1);
    expect(mission.cards.filter((card) => card.id.startsWith(`${mission.id}.`)).length).toBe(3);
    for (const card of mission.cards) {
      // Every card can be answered without paying: no choice is forced on a town that has nothing.
      expect(
        card.options.some((option) => !option.cost),
        card.id,
      ).toBe(true);
      if (card.needsBuilding) expect(offered, card.id).toContain(card.needsBuilding);
    }
    expect(mission.tutorial?.length).toBe(3);
    // A request falls due inside the years in which the mission is played.
    for (const request of mission.requests)
      expect(request.day + request.days).toBeLessThan(3 * K.daysPerYear);
  });
});

describe('mission 7: what is new in the lake country', () => {
  const mission = M7_FAIYUM;

  test('a lake basin behind the plain, a school, and copper still the everyday metal', () => {
    expect(mission.map.shape).toBe('lake');
    expect(mission.goals).toContainEqual({ k: 'have', b: 'school', n: 1 });
    expect(mission.goals.some((g) => g.k === 'fields')).toBe(true);
    expect(mission.goals.some((g) => g.k === 'monument')).toBe(false);
    expect(mission.start.known).toContain('recordKeeping');
    // The steps of the tutorial: look at the basin, cut the ridge, build the school.
    expect(mission.tutorial?.map((step) => step.done.k)).toEqual(['tap', 'painted', 'built']);
  });

  test('fetches nothing from Punt, Byblos or Nubia, and has no homes of the fifth rank', () => {
    for (const journey of mission.expeditions) {
      for (const good of ['incense', 'gold', 'cedar', 'granite'] as const)
        expect(journey.returns[good], `${journey.id}: ${good}`).toBeUndefined();
    }
    expect(mission.expeditions.map((journey) => journey.id)).toEqual(['m7.sinai']);
    // The fifth rank wants incense or jewellery, which nothing here can bring.
    expect(mission.allowed.maxHouseLevel).toBe(4);
    expect(mission.historyCards).not.toContain('good.incense.h');
  });

  test('the seven homes of the mastery goal recall the row of great houses along the north wall of the town', () => {
    expect(mission.mastery).toContainEqual({ k: 'homes', level: 4, n: 7 });
    expect(mission.mastery).toContainEqual({ k: 'deliver', request: 'm7.residence' });
  });
});

describe('mission 8: what is new at Waset', () => {
  const mission = M8_WASET;
  const works: readonly BuildingId[] = ['greatTemple', 'obelisks'];

  test('two great works that overlap, incense from Punt, and bronze to learn', () => {
    expect(
      mission.goals.filter((g) => g.k === 'monument').map((g) => (g.k === 'monument' ? g.b : '')),
    ).toEqual(['greatTemple', 'obelisks']);
    expect(mission.goals.some((g) => g.k === 'stock' && g.good === 'incense')).toBe(true);
    expect(mission.allowed.discoveries).toContain('bronze');
    expect(mission.start.known).not.toContain('bronze');
    expect(mission.allowed.buildings).toEqual(expect.arrayContaining(['goldsmith', 'temple', 'school']));
    expect(mission.allowed.maxHouseLevel).toBe(5);
  });

  test('the mastery goal for speed ends in year 16 of the reign, when the later obelisks stood', () => {
    const speed = mission.mastery.find((g) => g.k === 'before');
    expect(speed).toEqual({ k: 'before', year: 7, goal: { k: 'monument', b: 'obelisks' } });
  });

  test('the journey to Abu takes seven months and one cargo is the granite of both works', () => {
    const abu = mission.expeditions.find((journey) => journey.id === 'm8.abu');
    expect(abu?.days).toBe(210);
    expect(abu?.returns.granite ?? 0).toBeGreaterThanOrEqual(worksNeed(works, 'granite'));
    // Granite comes from nowhere else, and the valley has none.
    expect(mission.map.granite).toBe(0);
    expect(mission.expeditions.filter((journey) => journey.returns.granite).length).toBe(1);
  });

  test('one cargo of cedar is enough, and half a cargo from Punt meets the incense goal', () => {
    const byblos = mission.expeditions.find((journey) => journey.id === 'm8.byblos');
    expect(byblos?.returns.cedar ?? 0).toBeGreaterThanOrEqual(worksNeed(works, 'cedar'));
    const punt = mission.expeditions.find((journey) => journey.id === 'm8.punt');
    const asked = mission.goals.find((g) => g.k === 'stock' && g.good === 'incense');
    expect((punt?.returns.incense ?? 0) / 2).toBeGreaterThanOrEqual(asked?.k === 'stock' ? asked.n : 0);
    // Gold for the last stages comes from Nubia and from Punt.
    const gold = mission.expeditions.reduce((sum, journey) => sum + (journey.returns.gold ?? 0), 0);
    expect(gold).toBeGreaterThanOrEqual(worksNeed(works, 'gold'));
  });

  test('the bread and beer for Opet fall due in the second month of the flood season', () => {
    const [opet] = mission.requests;
    expect(opet.good).toBe('rations');
    const due = (opet.day + opet.days) % K.daysPerYear;
    expect(due).toBeGreaterThanOrEqual(30);
    expect(due).toBeLessThan(60);
  });
});

// ---------------------------------------------------------------- text

describe.each(PLANS)('mission $mission.id: text', ({ mission }) => {
  const root = mission.text;

  const keys = (): string[] => {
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
    expect(root).toBe(`mission.${mission.id}`);
    for (const key of keys()) {
      expect(has(key), key).toBe(true);
      expect(TEXT_EN[key].trim().length, key).toBeGreaterThan(0);
    }
    for (const request of mission.requests) {
      expect(TEXT_EN[`req.${request.id}.text`]).toContain('{n} measures of {good}');
    }
    // A text the mission shows in place of another is one of its own, and it exists.
    for (const [key, other] of Object.entries(mission.readAs ?? {})) {
      expect(other, key).toBe(`${root}.as.${key}`);
      expect(has(key), key).toBe(true);
      expect(has(other), other).toBe(true);
      expect(TEXT_EN[other].trim().length, other).toBeGreaterThan(0);
    }
  });

  test('gives its date as an estimate and lists its sources', () => {
    expect(TEXT_EN[`${root}.date`]).toBe(`c. ${mission.yearBC} BC`);
    const cited = MISSION_SOURCES[mission.id];
    expect(cited.length).toBeGreaterThanOrEqual(2);
    // Every citation is a work that was opened for the game and stands in the list of the About screen.
    const works = new Set(SOURCES.flatMap((group) => group.works));
    for (const line of cited) expect(works.has(line), line).toBe(true);
    expect(new Set(cited).size).toBe(cited.length);
    expect(TEXT_EN[`${root}.sources`].split('\n')).toEqual([...cited]);
  });

  test('keeps the briefing, the history card and the afterword short enough for a phone', () => {
    // "c." before a date is not the end of a sentence.
    const sentences = (key: string): number =>
      TEXT_EN[`${root}.${key}`].replace(/\bc\. /g, '').split(/[.!?]["')]?(?:\s|$)/).length - 1;
    expect(sentences('brief')).toBeGreaterThanOrEqual(3);
    expect(sentences('brief')).toBeLessThanOrEqual(4);
    expect(sentences('after')).toBeGreaterThanOrEqual(3);
    expect(sentences('after')).toBeLessThanOrEqual(4);
    for (const part of ['known', 'unsure', 'changed']) {
      expect(TEXT_EN[`${root}.${part}`].split('\n').length, part).toBeGreaterThanOrEqual(2);
      expect(TEXT_EN[`${root}.${part}`].split('\n').length, part).toBeLessThanOrEqual(4);
    }
    expect(TEXT_EN[`${root}.line`].length).toBeLessThanOrEqual(110);
  });
});

describe('missions 7 and 8: wording', () => {
  const m7 = (part: string): string => MISSION_TEXT[`mission.m7.${part}`];
  const m8 = (part: string): string => MISSION_TEXT[`mission.m8.${part}`];
  const textsOf = (id: string): [string, string][] =>
    Object.entries(MISSION_TEXT).filter(([key]) => new RegExp(`^[a-z]+\\.${id}\\.`).test(key));

  test('never says "deben" or "pharaoh", and speaks of the shaduf only in the words of the ruling', () => {
    for (const [key, text] of Object.entries(MISSION_TEXT)) {
      expect(text, key).not.toMatch(/deben|pharaoh|slave/i);
      if (/shaduf/i.test(text)) {
        expect(text, key).toContain(
          "appears in Egypt in the New Kingdom, and its pictures are later than Hatshepsut's time",
        );
      }
    }
    for (const [key, text] of textsOf('m7')) expect(text, key).not.toMatch(/shaduf/i);
  });

  test('prefixes every key, so that no other table can define it differently', () => {
    for (const key of Object.keys(MISSION_TEXT)) {
      expect(key, key).toMatch(
        /^(mission\.(m7|m8|free-small|free-medium|free-large)|(card|req|partner|exp)\.(m7|m8|free))\./,
      );
    }
  });

  test('mission 7 keeps to the rulings on the lake country', () => {
    // The credit to Senusret II is the usual one, not a proven fact.
    expect(m7('unsure')).toMatch(/usually credited with/);
    expect(m7('unsure')).toMatch(/not proven/);
    expect(m7('unsure')).toMatch(/no text of his time/);
    // The dike and the land gained are not known, and both schemes of dates are given.
    expect(m7('unsure')).toMatch(/dike .* what historians usually suppose/);
    expect(m7('unsure')).toMatch(/How much land was gained is not known/);
    expect(m7('unsure')).toContain('c. 1877 to 1870 BC');
    expect(m7('unsure')).toContain('c. 1897 to 1878 BC');
    // Egyptian names; the Greek ones only to say that they are later.
    for (const name of ['Ta-she', 'Mer-wer', 'Ra-henet', 'Hetep-Senusret'])
      expect(m7('known'), name).toContain(name);
    expect(m7('known')).toMatch(/"Moeris", the later, Greek name for the lake/);
    for (const [key, text] of textsOf('m7')) {
      // A citation carries the title of the work it cites, whatever names that uses.
      if (key.endsWith('.sources')) continue;
      expect(text, key).not.toMatch(/Kahun|Labyrinth|Crocodilopolis|Senusret III|Hawara|Biahmu/);
      if (!/\.(known|after|place)$/.test(key)) expect(text, key).not.toMatch(/Moeris|Faiyum|Lahun/);
    }
    // Copper, not bronze; the town and the pyramid are new, and the pyramid is not built.
    expect(m7('known')).toContain('Copper, not bronze, was still the everyday metal');
    expect(m7('changed')).toMatch(/king's pyramid beside it is not built in the game/);
    // Most of the papers are later than the mission, and the game's own works are called so.
    expect(m7('known')).toMatch(
      /Most of them are later than this mission: the temple's papers belong mostly to the next two reigns/,
    );
    expect(m7('changed')).toMatch(/are the game's own/);
    // The harbour for Punt was his too, but nothing says that he sent ships there.
    expect(m7('changed')).toMatch(
      /the inscribed stone of his first year, from a valley near by, does not speak of Punt, so there is no voyage/,
    );
    // What is known of the age and not of this town or this party is said to be so.
    expect(m7('changed')).toMatch(/Sinai is the game's own, but such parties went in this age/);
    expect(m7('changed')).toMatch(
      /such schools are first known from this age\. That Hetep-Senusret had one is not/,
    );
    // The excavator's plan settles the count of the great houses; which name was whose part is a late finding.
    expect(m7('known')).toMatch(/ten great houses of about 2,500 square metres/);
    expect(m7('unsure')).toMatch(
      /The papyri use two names\. By the latest study Hetep-Senusret was the larger/,
    );
    // The local court is a guess for this date, as the cards of missions 5 and 6 say of theirs.
    expect(m7('changed')).toMatch(/The local court is our guess for this date/);
    expect(m7('unsure')).toMatch(/estimates run from about 3,000 to 9,000/);
    expect(m7('known')).not.toMatch(/seven great houses/);
    // The picture of the measuring rope is five centuries later, and nothing dates it to the sowing.
    expect(m7('changed')).toMatch(/shown in a tomb of c\. 1400 BC, long after this mission/);
    expect(MISSION_TEXT['card.m7.ropes.text']).not.toMatch(/sowing/);
  });

  test('mission 8 keeps to the rulings on Waset', () => {
    // The great temple is Amun's at Ipet-sut and is never called hers (ruling 1 of 24 December 2026).
    expect(m8('changed')).toMatch(/Amun's temple at Ipet-sut, not the terraced temple/);
    expect(m8('changed')).toMatch(/as the great temples of later reigns came to look/);
    expect(m8('changed')).toMatch(/Ipet-sut in her day was smaller/);
    expect(m8('brief')).toMatch(/Amun's own temple at Ipet-sut/);
    for (const [key, text] of textsOf('m8')) {
      expect(text, key).not.toMatch(/(her|Hatshepsut's) (great )?temple at (Ipet-sut|Karnak)/i);
      // A citation carries the title of the work it cites, whatever names that uses.
      if (key.endsWith('.sources')) continue;
      expect(text, key).not.toMatch(/Hypostyle|Luxor|Memnon|Ramesseum|Medinet|Deir el-/);
    }
    // Seven months, in the words the ruling asks for. Of the years of the terraced temple only what the
    // builders' own dated notes give, and "about" before the year in which it was begun.
    expect(m8('known')).toMatch(
      /the inscription on its base says that the work in the quarry took seven months/,
    );
    expect(m8('unsure')).toMatch(/begun by about year 7 of the reign/);
    expect(m8('unsure')).toMatch(/the builders' own dated notes run from year 10 to year 20/);
    for (const [key, text] of textsOf('m8')) {
      expect(text, key).not.toMatch(/1460|years 7|(?<!by about )year 7 /);
    }
    // The obelisk left in the quarry is not said to be hers.
    expect(m8('unsure')).toMatch(/often linked with her, but that is not proven/);
    for (const [key, text] of textsOf('m8')) {
      if (!key.endsWith('.sources')) expect(text, key).not.toMatch(/Unfinished Obelisk/i);
    }
    // Where the evidence is thin, the card says so.
    expect(m8('unsure')).toMatch(/Where Punt lay is still argued/);
    expect(m8('unsure')).toMatch(
      /often called its designer too, but we found no text of the time that says so/,
    );
    expect(m8('unsure')).toMatch(
      /perhaps 20 metres long and nearly 5 wide: a copy built after the reliefs is of that size, and it sailed/,
    );
    expect(m8('unsure')).toMatch(
      /may be of about her time, though the harbour is said to have been no longer usable by then/,
    );
    expect(m8('unsure')).toMatch(/How many men they carried is not known/);
    // The king's fleet came home before the mission begins: the player's voyage is the game's own.
    expect(m8('changed')).toMatch(/c\. 1471 BC, the year before this mission begins/);
    expect(m8('changed')).toMatch(/are the game's own/);
    // Bronze and the shaduf.
    expect(m8('changed')).toMatch(
      /In the New Kingdom, the age of this mission, bronze became common beside copper/,
    );
    expect(m8('changed')).toMatch(/The shaduf is left out/);
    // The gold of the obelisks' last stage: electrum on their upper parts, by the inscription on the
    // base and by two pictures of the time, and never a gilded shaft (ruling 3 of the historians' reports).
    expect(m8('changed')).toMatch(/by the inscription on its base, the upper parts of the standing obelisk/);
    expect(m8('changed')).toMatch(/Two tombs of the time show such obelisks red below and yellow above/);
    expect(m8('changed')).toMatch(/How far down the shafts the metal went is not known/);
    expect(m8('changed')).toMatch(/upper parts .* were of electrum, a natural mix of gold and silver/);
    for (const [key, text] of textsOf('m8')) expect(text, key).not.toMatch(/gild|gilt/i);
    // Whose widow she was, and what nobody found: where she lived, what the city looked like, its courts.
    expect(m8('known')).toMatch(/the widow of her half-brother Thutmose II/);
    expect(m8('unsure')).toMatch(/how many people lived in it, we did not find/);
    expect(m8('unsure')).toMatch(/where she mostly lived we did not find/);
    expect(m8('unsure')).toMatch(/What is known of local courts comes from two to three centuries after her/);
    expect(M8_WASET.historyCards).toContain('b.rockTomb.h');
    expect(m8('known')).not.toMatch(/one barge/);
    expect(m8('after')).toMatch(/24 days or more/);
    // She is the king.
    expect(m8('brief')).toMatch(/Hatshepsut rules as king/);
    for (const [key, text] of textsOf('m8')) expect(text, key).not.toMatch(/\bqueen\b/i);
  });

  test('every date in a history text carries "c." or is a span of years', () => {
    for (const [key, text] of Object.entries(MISSION_TEXT)) {
      if (!/^mission\.m[78]\.(brief|known|unsure|changed|after|date)$/.test(key)) continue;
      for (const found of text.matchAll(/(\S+) (\d{4})(?: to \d{4})? BC/g)) {
        expect(['c.', 'about'], `${key}: ${found[0]}`).toContain(found[1]);
      }
    }
  });

  test('a tutorial step names things as the interface does', () => {
    for (const [key, text] of Object.entries(MISSION_TEXT)) {
      if (!/\.tut\.\w+\.text$/.test(key)) continue;
      for (const [, name] of text.matchAll(
        /\b(School of scribes|Expedition office|Great temple|Pair of obelisks)\b/g,
      )) {
        const labels = ['b.school', 'b.expeditionOffice', 'b.greatTemple', 'b.obelisks'].map(
          (k) => TEXT_EN[k],
        );
        expect(labels, key).toContain(name);
      }
    }
    expect(MISSION_TEXT['mission.m7.tut.school.text']).toContain(TEXT_EN['b.school']);
    expect(MISSION_TEXT['mission.m7.tut.school.text']).toContain(TEXT_EN['cat.civic']);
    expect(MISSION_TEXT['mission.m8.tut.punt.text']).toContain(TEXT_EN['b.expeditionOffice']);
    expect(MISSION_TEXT['mission.m8.tut.temple.text']).toContain(TEXT_EN['cat.works']);
    // Mission 8 shows the great temple under its own name, and its tutorial uses that name.
    expect(M8_WASET.readAs?.['b.greatTemple']).toBe('mission.m8.as.b.greatTemple');
    expect(TEXT_EN['mission.m8.as.b.greatTemple']).toBe('Temple of Amun');
    expect(MISSION_TEXT['mission.m8.tut.temple.text']).toContain('The Temple of Amun is under');
    expect(MISSION_TEXT['mission.m8.tut.temple.text']).not.toContain(TEXT_EN['b.greatTemple']);
    expect(MISSION_TEXT['mission.m8.tut.obelisks.text']).toContain(TEXT_EN['b.obelisks']);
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
 * Tiles of soil that lie lower than `cubits` and yet stay dry until the flood tops the ridge: the
 * hollow behind it, which no ordinary flood reaches until a canal is cut.
 */
function dryHollow(s: GameState, cubits: number): number {
  const floods = floodHeights(s.map);
  let n = 0;
  for (let i = 0; i < floods.length; i++) {
    const soil = s.map.terrain[i] === Terrain.Soil && s.map.feature[i] === Feature.None;
    if (soil && s.map.elev[i] / 4 <= cubits && floods[i] >= RIDGE) n += 1;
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
/** The height of the ridge of sand: a flood below it does not reach the hollow behind. */
const RIDGE = 17.5;
/** An ordinary flood. */
const ORDINARY = 15;
/** Grain one person eats in a year, and the fields that grow it when the soil is wet through. */
const GRAIN_A_HEAD = K.foodPerPersonDay * K.daysPerYear;
const fieldsFor = (people: number): number => Math.ceil((people * GRAIN_A_HEAD) / K.grainYield);

describe('missions 7 and 8: the valley can hold what the goals ask', () => {
  test('mission 7: the plain alone cannot bear the harvest asked, and the basin behind the ridge can', () => {
    const { s, ctx } = start(M7_FAIYUM);
    const asked = M7_FAIYUM.goals.find((g) => g.k === 'fields');
    const more = M7_FAIYUM.mastery.find((g) => g.k === 'fields');
    const goal = asked?.k === 'fields' ? asked.n : 0;
    const mastery = more?.k === 'fields' ? more.n : 0;
    const plain = floodedSoil(s, ORDINARY);
    const basin = dryHollow(s, ORDINARY - 2);
    // Both banks of the plain together fall short of the goal: the canal must be cut.
    expect(plain).toBeLessThan(goal);
    expect(basin).toBeGreaterThanOrEqual(600);
    expect(plain + basin).toBeGreaterThanOrEqual(mastery * 1.1);
    // The basin lies west of the river, and the town on the same bank: no ferry is needed to farm it.
    expect(M7_FAIYUM.map.riverAt).toBeGreaterThan(0.5);
    expect(s.buildings[0].x).toBeLessThan(M7_FAIYUM.map.w * M7_FAIYUM.map.riverAt);
    // Room for a town and its granaries on ground that stays dry (the school needs a town first). The plain is narrow:
    // most of the homes stand on the sand behind it, as the real town stood on the desert's edge.
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(150);
    expect(roomFor(s, ctx, 'granary', DRY)).toBeGreaterThanOrEqual(30);
    // The fields asked for feed more people than a town needs: the surplus is the point of the works.
    expect(goal).toBeGreaterThan(fieldsFor(K.rankPeople[2]));
  });

  test('mission 8: a wide east bank for a city, ground for both great works, and stone beside it', () => {
    const { s, ctx } = start(M8_WASET);
    // The city stands on the east bank, where the plain is wide.
    expect(M8_WASET.map.plainEast).toBeGreaterThanOrEqual(25);
    expect(M8_WASET.map.plainEast).toBeGreaterThan(2 * M8_WASET.map.plainWest);
    expect(s.buildings[0].x).toBeGreaterThan(M8_WASET.map.w * M8_WASET.map.riverAt);
    expect(roomFor(s, ctx, 'greatTemple', DRY)).toBeGreaterThanOrEqual(2);
    expect(roomFor(s, ctx, 'obelisks', DRY)).toBeGreaterThanOrEqual(2);
    expect(roomFor(s, ctx, 'quarry', DRY)).toBeGreaterThanOrEqual(2);
    expect(roomFor(s, ctx, 'house', DRY)).toBeGreaterThanOrEqual(150);
    // Fields on the city's own bank for a city, in an ordinary flood.
    expect(floodedSoil(s, ORDINARY)).toBeGreaterThanOrEqual(fieldsFor(K.rankPeople[3]) * 2);
    let limestone = 0;
    for (let i = 0; i < s.map.feature.length; i++) if (s.map.feature[i] === Feature.Limestone) limestone += 1;
    expect(limestone).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------- the steward plays

/**
 * Games already played, by mission, difficulty, length and start: a game is played once and read by
 * several tests. Without a `seed` it is the mission's own valley, which every player gets.
 */
const played = new Map<string, Run>();

function game(mission: MissionDef, difficulty: Difficulty, years: number, seed?: number): Run {
  const key = `${mission.id} ${difficulty} ${years} ${seed ?? 'own'}`;
  let run = played.get(key);
  if (!run) {
    run = play({ content: CONTENT, mission: mission.id, difficulty, years, seed });
    played.set(key, run);
  }
  return run;
}

function show(title: string, run: Run): void {
  console.log(`\n${title}\n${yearTable(run.rows)}\n${milestoneList(run)}\n`);
}

/** The year, counted from 1, in which something happened; infinity if it did not. */
function yearOf(run: Run, milestone: string): number {
  const day = run.milestones.get(milestone);
  return day === undefined ? Number.POSITIVE_INFINITY : Math.floor(day / K.daysPerYear) + 1;
}

const wonInYear = (run: Run): number => yearOf(run, 'mission won');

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
    const main = goalViews(standard.s, standard.ctx).filter((goal) => !goal.mastery);
    expect(main.length).toBe(mission.goals.length);
    expect(main.every((goal) => goal.done)).toBe(true);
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

describe('mission 7: how the steward won the new land', () => {
  test(
    'by cutting through the ridge, raising a town with its school, and sending grain to the Residence',
    () => {
      const run = game(M7_FAIYUM, 'standard', PLANS[0].years);
      // The ridge is two tiles wide: no shorter canal opens the basin.
      expect(run.steward.deeds.canalTiles).toBeGreaterThanOrEqual(2);
      expect(yearOf(run, 'town')).toBeLessThanOrEqual(3);
      expect(yearOf(run, 'school')).toBeLessThanOrEqual(3);
      // The Residence was sent its grain: the request falls inside the mission and can be met.
      expect(run.s.events.requests.map((r) => r.state)).toEqual(['met']);
    },
    LONG,
  );

  test(
    'on hard too, and later than on standard, taken over four valleys',
    () => {
      const [{ years, hardYears }] = PLANS;
      const [standard, hard] = [
        wonInYear(game(M7_FAIYUM, 'standard', years)),
        wonInYear(game(M7_FAIYUM, 'hard', hardYears)),
      ];
      expect(hard).toBeLessThanOrEqual(hardYears);
      expect(hard).toBeGreaterThanOrEqual(standard);
      // One game says little: a change of a day anywhere moves the end by months either way.
      const days = (difficulty: Difficulty): number[] =>
        [undefined, 11, 12, 13].map(
          (seed) => game(M7_FAIYUM, difficulty, hardYears, seed).milestones.get('mission won') ?? -1,
        );
      const all = { standard: days('standard'), hard: days('hard') };
      // A game that is not won has no day to compare.
      expect([...all.standard, ...all.hard].filter((day) => day < 0)).toEqual([]);
      const mean = (of: number[]): number => of.reduce((sum, day) => sum + day, 0) / of.length;
      expect(mean(all.hard)).toBeGreaterThan(mean(all.standard));
    },
    LONG,
  );
});

describe('mission 8: how the steward built at Waset', () => {
  test(
    'the temple was begun first, the obelisks rose while it was building, in the time the record gives',
    () => {
      const run = game(M8_WASET, 'standard', PLANS[1].years);
      const gentle = game(M8_WASET, 'gentle', PLANS[1].years);
      const day = (of: Run, milestone: string): number =>
        of.milestones.get(milestone) ?? Number.POSITIVE_INFINITY;
      for (const one of [run, gentle]) {
        // The two works overlap: the temple is begun first, and the obelisks while it is building.
        expect(day(one, 'greatTemple begun')).toBeLessThanOrEqual(day(one, 'obelisks begun'));
        expect(day(one, 'obelisks begun')).toBeLessThan(day(one, 'greatTemple finished'));
        expect(day(one, 'greatTemple begun')).toBeLessThan(day(one, 'obelisks finished'));
      }
      // The mastery goal for speed can be met: the obelisks stand before the end of the seventh year.
      // Which work is finished first depends on when the granite comes home, and a journey can fail.
      const speed = M8_WASET.mastery.find((g) => g.k === 'before');
      const within = speed?.k === 'before' ? speed.year : 0;
      expect(
        Math.min(yearOf(run, 'obelisks finished'), yearOf(gentle, 'obelisks finished')),
      ).toBeLessThanOrEqual(within);
      // Granite, cedar, incense and gold each took a journey.
      expect(run.steward.deeds.expeditions).toBeGreaterThanOrEqual(4);
      // The temple was sent its bread and beer for Opet.
      expect(run.s.events.requests.map((r) => r.state)).toEqual(['met']);
    },
    LONG,
  );
});

/**
 * The two things a player adds to the steward's town in the scripted game below: a small temple beside
 * as many good homes as it can stand near, and a school beside the same homes. The steward puts each
 * where it first finds room, never by the same homes, and so its homes of the fourth rank wait for ever.
 * The school is begun on the first morning its goods are in store, for papyrus is scarce here and the
 * steward gives up a site that has waited for five months.
 */
function templeAndSchool(from: number, schoolBegun: () => void): (s: GameState, ctx: SimContext) => void {
  const near = (home: Building, x: number, y: number, steps: number): boolean =>
    Math.abs(home.x + 1 - x) + Math.abs(home.y + 1 - y) <= steps;
  /** Places the building by the most of `homes`, on ground that all but the highest floods spare. Returns those near it. */
  const placeBy = (s: GameState, ctx: SimContext, b: BuildingId, homes: Building[], steps: number) => {
    const { w, h } = CONTENT.buildings[b];
    const floods = floodHeights(s.map);
    let best = { x: -1, y: -1, served: [] as Building[] };
    for (let y = 0; y < s.map.h - h; y++) {
      for (let x = 0; x < s.map.w - w; x++) {
        if (floods[y * s.map.w + x] < 17 || !checkPlacement(s, ctx, b, x, y).ok) continue;
        const served = homes.filter((home) => near(home, x + w / 2, y + h / 2, steps));
        if (served.length > best.served.length) best = { x, y, served };
      }
    }
    expect(applyCommand(s, ctx, { t: 'place', b, x: best.x, y: best.y })).toMatchObject({ ok: true });
    return best.served;
  };
  const { cost } = CONTENT.buildings.school;
  const inStore = (s: GameState) => GOOD_IDS.every((g) => s.stock[g] >= (cost[g] ?? 0));
  let served: Building[] = [];
  let begun = false;
  return (s, ctx) => {
    const good = s.buildings.filter((b) => b.type === 'house' && (b.level ?? 1) >= 3);
    if (s.day === from) served = placeBy(s, ctx, 'temple', good, 14);
    if (s.day <= from || begun || !inStore(s)) return;
    begun = true;
    placeBy(s, ctx, 'school', served, 12);
    schoolBegun();
  };
}

describe('mission 8: homes of the fifth rank', () => {
  test('are asked for as a mastery goal', () => {
    expect(M8_WASET.mastery).toContainEqual({ k: 'homes', level: 5, n: 4 });
  });

  // `every`: whether the same game also meets the other two mastery goals, the obelisks in time and the
  // city. On hard no starting day does. Which days succeed is in the notes (`missions.md`, 12.1): they
  // change with every small change of the rules, so look for others there before you doubt the goal.
  test.each([
    ['gentle', 875, 10, true],
    ['standard', 1375, 10, true],
    ['hard', 1375, 11, false],
  ] as const)(
    'a scripted game on %s: with a temple and a school beside the same homes from day %i, the goal is met and the mission won within %i years',
    (difficulty, from, years, every) => {
      let schools = 0;
      const run = play({
        content: CONTENT,
        mission: M8_WASET.id,
        difficulty,
        years,
        eachDay: templeAndSchool(from, () => {
          schools += 1;
        }),
      });
      // Without it the script would prove nothing: whatever came of the homes, the steward did alone.
      expect(schools).toBe(1);
      expect(run.broken).toBe('');
      expect(run.lostOn).toBe(-1);
      expect(wonInYear(run)).toBeLessThanOrEqual(years);
      const mastery = goalViews(run.s, run.ctx).filter((g) => g.mastery);
      const fifthRank = M8_WASET.mastery.findIndex((g) => g.k === 'homes');
      expect(mastery[fifthRank].done).toBe(true);
      if (every) expect(mastery.filter((g) => !g.done)).toEqual([]);
      // The best homes did not eat the works' share: both stand, and there is incense to spare.
      expect(run.s.stock.incense).toBeGreaterThan(0);
    },
    LONG,
  );
});
