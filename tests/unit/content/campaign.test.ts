// SPDX-License-Identifier: GPL-3.0-or-later
//
// The contract between the missions and everything they point at: the campaign's order, the valleys
// for free building, the hidden development mission, and the names a mission uses. A mission is only
// a table, so a building that was renamed, a text key that was dropped or a label that changed on
// the bottom bar shows here and not on a player's phone.
import { describe, expect, test } from 'vitest';
import { CONTENT } from '../../../src/content';
import { TEXT_EN } from '../../../src/content/text';
import {
  type BuildCategory,
  type CardDef,
  GOOD_IDS,
  type GoalDef,
  type GoodId,
  type MissionDef,
  newGame,
} from '../../../src/core';
import { TEXT as PLAY_TEXT } from '../../../src/ui/game/text';

const MISSIONS = CONTENT.missions;
const named = MISSIONS.map((m) => [m.id, m] as const);
const shown = MISSIONS.filter((m) => m.hidden !== true);
const valleys = shown.filter((m) => m.id.startsWith('free'));
const campaign = shown.filter((m) => !m.id.startsWith('free'));

/** The goal inside a goal with a time limit, or the goal itself. */
const inner = (goal: GoalDef): GoalDef => (goal.k === 'before' ? inner(goal.goal) : goal);
const goalsOf = (m: MissionDef): GoalDef[] => [...m.goals, ...m.mastery].map(inner);

describe('the list of missions', () => {
  test('the campaign is eight missions, in order, and none of them is hidden', () => {
    expect(campaign.map((m) => m.id)).toEqual(['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8']);
    expect(campaign.map((m) => m.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const m of campaign) expect(m.hidden, m.id).toBeUndefined();
  });

  test('there are three valleys for free building', () => {
    expect(valleys.map((m) => m.id)).toEqual(['free-small', 'free-medium', 'free-large']);
  });

  test('the development mission is there for the tests and is the only hidden one', () => {
    expect(MISSIONS.filter((m) => m.hidden === true).map((m) => m.id)).toEqual(['dev']);
  });

  test('no two missions share an id or a place in the order', () => {
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    expect(new Set(MISSIONS.map((m) => m.order)).size).toBe(MISSIONS.length);
  });
});

/** The goods named anywhere in a mission: stores, partners, journeys, requests, cards and goals. */
function goodsNamed(m: MissionDef): string[] {
  const tables: (Partial<Record<GoodId, number>> | undefined)[] = [
    m.start.stock,
    ...m.partners.flatMap((p) => [p.sells, p.buys]),
    ...m.expeditions.flatMap((e) => [e.cost, e.returns]),
    ...m.requests.map((r) => r.reward.goods),
    ...m.cards.flatMap((c) => c.options.flatMap((o) => [o.cost, o.goods])),
  ];
  const goods = tables.flatMap((table) => Object.keys(table ?? {}));
  goods.push(...m.requests.map((r) => r.good));
  for (const goal of goalsOf(m)) if (goal.k === 'stock') goods.push(goal.good);
  for (const step of m.tutorial ?? []) if (step.done.k === 'stock') goods.push(step.done.good);
  return goods;
}

/** The buildings a mission asks the player for: its goals, its tutorial and its cards. */
function buildingsNamed(m: MissionDef): string[] {
  const names: string[] = [];
  for (const goal of goalsOf(m)) if (goal.k === 'monument' || goal.k === 'have') names.push(goal.b);
  for (const { done } of m.tutorial ?? []) if (done.k === 'built' || done.k === 'placed') names.push(done.b);
  for (const card of m.cards) if (card.needsBuilding) names.push(card.needsBuilding);
  return names;
}

describe.each(named)('%s names only what exists', (_id, m) => {
  test('buildings, goods and discoveries', () => {
    for (const b of m.allowed.buildings) expect(CONTENT.buildings[b], b).toBeDefined();
    for (const d of m.allowed.discoveries) expect(CONTENT.discoveries[d], d).toBeDefined();
    for (const g of goodsNamed(m)) expect(GOOD_IDS as readonly string[], g).toContain(g);
    expect(new Set(m.allowed.buildings).size).toBe(m.allowed.buildings.length);
    expect(new Set(m.allowed.discoveries).size).toBe(m.allowed.discoveries.length);
    expect(m.allowed.maxHouseLevel).toBeLessThanOrEqual(CONTENT.houseLevels.length);
  });

  test('what it asks for, it allows', () => {
    for (const b of buildingsNamed(m)) expect(m.allowed.buildings as readonly string[], b).toContain(b);
    // What the people know already need not be offered for learning.
    const learnable: readonly string[] = [...m.allowed.discoveries, ...m.start.known];
    for (const d of m.start.known) expect(CONTENT.discoveries[d], d).toBeDefined();
    for (const b of m.allowed.buildings) {
      const needs = CONTENT.buildings[b].needsDiscovery;
      if (needs) expect(learnable, `${b} needs ${needs}`).toContain(needs);
    }
    for (const d of m.allowed.discoveries)
      for (const need of CONTENT.discoveries[d].needs)
        expect(learnable, `${d} needs ${need}`).toContain(need);
    for (const x of [...m.partners, ...m.expeditions])
      if (x.needsDiscovery) expect(learnable, x.id).toContain(x.needsDiscovery);
    // A journey that waits for a stage waits for one there is, of a work that can be built here.
    for (const { id, needsStage } of m.expeditions) {
      if (!needsStage) continue;
      expect(m.allowed.buildings, id).toContain(needsStage.b);
      const stages = CONTENT.monuments[needsStage.b]?.stages.map((stage) => stage.key);
      expect(stages, id).toContain(needsStage.stage);
    }
    for (const goal of goalsOf(m)) {
      if (goal.k === 'discover') expect(learnable).toContain(goal.d);
      if (goal.k === 'homes') expect(goal.level).toBeLessThanOrEqual(m.allowed.maxHouseLevel);
      if (goal.k === 'deliver') expect(m.requests.map((r) => r.id)).toContain(goal.request);
    }
  });

  test('every text it points at', () => {
    const keys = ['title', 'brief'].map((part) => `${m.text}.${part}`);
    if (!m.hidden) keys.push(...['place', 'date', 'changed'].map((part) => `${m.text}.${part}`));
    for (const step of m.tutorial ?? []) keys.push(`${step.id}.title`, `${step.id}.text`);
    for (const p of m.partners) keys.push(`partner.${p.id}`);
    for (const e of m.expeditions) keys.push(`exp.${e.id}`);
    for (const r of m.requests) keys.push(`req.${r.id}.title`, `req.${r.id}.text`);
    for (const c of m.cards)
      keys.push(`card.${c.id}.title`, `card.${c.id}.text`, ...c.options.map((o) => o.key));
    for (const b of m.allowed.buildings) keys.push(`b.${b}`, `b.${b}.d`);
    for (const d of m.allowed.discoveries) keys.push(`disc.${d}`, `disc.${d}.d`);
    keys.push(...m.historyCards, ...Object.keys(m.readAs ?? {}), ...Object.values(m.readAs ?? {}));
    // A mission may also read one of the play screen's own words otherwise.
    for (const key of keys) expect(TEXT_EN[key] ?? PLAY_TEXT[key], key).toBeTruthy();
  });

  test('a game of it begins', () => {
    const { state } = newGame(CONTENT, m.id, 'standard');
    expect(state.people).toBe(m.start.people);
  });
});

// ---------------------------------------------------------------- the labels of the bottom bar

const CATEGORIES: readonly BuildCategory[] = [
  'housing',
  'food',
  'water',
  'materials',
  'crafts',
  'storage',
  'civic',
  'religion',
  'works',
];
/** The word under a button of the bottom bar, by the name a tutorial step points at it with. */
const barLabel = (point: string): string | undefined =>
  point.startsWith('cat.') ? PLAY_TEXT[`play.short.${point.slice(4)}`] : PLAY_TEXT[`play.bar.${point}`];
const BAR_POINTS = [...CATEGORIES.map((c) => `cat.${c}`), 'tools', 'more'];

describe('what a tutorial calls the buttons', () => {
  test('the bottom bar has the eleven labels the tutorials use', () => {
    expect(BAR_POINTS.map(barLabel)).toEqual([
      'Homes',
      'Food',
      'Water',
      'Materials',
      'Crafts',
      'Stores',
      'Town',
      'Gods',
      'Works',
      'Tools',
      'More',
    ]);
  });

  const steps = MISSIONS.flatMap((m) => m.tutorial ?? []);
  /** Names after "Open" and "under": where the text sends the player's finger. */
  const placesNamed = (text: string): string[] =>
    [...text.matchAll(/\b(?:[Oo]pen|[Uu]nder) ([A-Z][a-z]+(?: works)?)\b/g)].map((found) => found[1]);
  /** A sheet may also be called by its own heading, which is longer for some ("Great works"). */
  const headingOf = (point: string): string | undefined =>
    point.startsWith('cat.') ? TEXT_EN[point] : undefined;

  test('every place a tutorial text sends the player to is a button there is', () => {
    const known = BAR_POINTS.flatMap((point) => [barLabel(point), headingOf(point)]);
    let found = 0;
    for (const step of steps) {
      for (const name of placesNamed(TEXT_EN[`${step.id}.text`] ?? '')) {
        found += 1;
        expect(known, `${step.id}: ${name}`).toContain(name);
      }
    }
    // The pattern still finds them: about two in three of the steps name a button.
    expect(found).toBeGreaterThanOrEqual(20);
  });

  test('a step that points at a button names that button and no other', () => {
    for (const step of steps) {
      if (!step.point || !BAR_POINTS.includes(step.point)) continue;
      const names = placesNamed(TEXT_EN[`${step.id}.text`] ?? '');
      if (names.length === 0) continue;
      const right = [barLabel(step.point), headingOf(step.point)];
      expect(
        names.some((name) => right.includes(name)),
        `${step.id} points at ${step.point} and names ${names.join(', ')}`,
      ).toBe(true);
    }
  });
});

// ---------------------------------------------------------------- the common cards and the great works

/** The common cards that can turn up in a mission: those whose building, if any, it allows. */
const cardsOf = (m: MissionDef): CardDef[] =>
  CONTENT.cards.filter((c) => !c.needsBuilding || m.allowed.buildings.includes(c.needsBuilding));
const wordsOf = (card: CardDef): string =>
  [
    TEXT_EN[`card.${card.id}.title`],
    TEXT_EN[`card.${card.id}.text`],
    ...card.options.map((o) => TEXT_EN[o.key]),
  ].join(' ');

describe('the common cards', () => {
  const trader = CONTENT.cards.find((c) => c.id === 'copperTrader');

  test('no card gives copper, gold or anything else that comes only by expedition', () => {
    for (const card of CONTENT.cards) {
      for (const o of card.options)
        for (const good of ['copper', 'tools', 'gold', 'jewellery', 'incense', 'granite', 'cedar'] as const)
          expect(o.goods?.[good], `${card.id} ${good}`).toBeUndefined();
    }
  });

  test("the trader's card: a trader in the service of a temple who gives linen for grain", () => {
    expect(trader?.options.map((o) => o.goods)).toEqual([{ linen: 14 }, { linen: 14 }, undefined]);
    expect(trader?.options[0].cost).toEqual({ grain: 60 });
    if (!trader) return;
    expect(wordsOf(trader)).toMatch(/in the service of a temple/);
    expect(wordsOf(trader)).toMatch(/linen/i);
    expect(wordsOf(trader)).not.toMatch(/copper/i);
  });

  test('every mission that can draw the trader has a use for linen', () => {
    const where = MISSIONS.filter((m) => trader && cardsOf(m).includes(trader));
    expect(where.map((m) => m.id)).toEqual(expect.arrayContaining(['m3', 'm4', 'm5', 'm6', 'm7', 'm8']));
    // Homes of the third rank ask for linen, and a weaver makes it: it is an everyday good there.
    for (const m of where) {
      expect(m.allowed.maxHouseLevel, m.id).toBeGreaterThanOrEqual(3);
      expect(m.allowed.buildings, m.id).toContain('weaver');
    }
    // Traders of temples are not attested for the first towns.
    expect(where.map((m) => m.id)).not.toContain('m1');
    expect(where.map((m) => m.id)).not.toContain('m2');
  });

  test('no card that the first village can draw brings a boat, a trader or a later thing', () => {
    const village = MISSIONS.find((m) => m.id === 'm1');
    const cards = village ? cardsOf(village) : [];
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards)
      expect(wordsOf(card), card.id).not.toMatch(
        /\b(boats?|ships?|traders?|trade|sail\w*|tied up|copper|scribes?|papyrus|market|dock)\b/i,
      );
  });
});

describe('gold in the great works', () => {
  test("the sun temple's altar and obelisk are masonry: no stage of it takes metal", () => {
    for (const stage of CONTENT.monuments.sunTemple?.stages ?? [])
      for (const good of ['gold', 'copper', 'jewellery'] as const)
        expect(stage.materials[good], stage.key).toBeUndefined();
  });

  test("the obelisks' last stage keeps its gold", () => {
    expect(CONTENT.monuments.obelisks?.stages.at(-1)?.materials).toEqual({ gold: 6 });
  });

  test('every material of a great work can be had in each mission that offers it', () => {
    for (const m of MISSIONS) {
      const had = new Set<string>(Object.keys(m.start.stock));
      for (const b of m.allowed.buildings)
        for (const g of Object.keys(CONTENT.buildings[b].production?.outputs ?? {})) had.add(g);
      for (const p of m.partners) for (const g of Object.keys(p.sells)) had.add(g);
      for (const e of m.expeditions) for (const g of Object.keys(e.returns)) had.add(g);
      for (const b of m.allowed.buildings)
        for (const stage of CONTENT.monuments[b]?.stages ?? [])
          for (const g of Object.keys(stage.materials)) expect(had, `${m.id}: ${b} needs ${g}`).toContain(g);
    }
  });
});
