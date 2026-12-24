// SPDX-License-Identifier: GPL-3.0-or-later
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { COMMON_CARDS } from '../../../src/content/cards';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { TEXT } from '../../../src/content/text/core-world.en';
import { K } from '../../../src/core/constants';
import { updateEvents } from '../../../src/core/events';
import { MAAT_PARTS, productivity, updateMaat } from '../../../src/core/maat';
import { updateObjectives } from '../../../src/core/objectives';
import {
  cardView,
  goalViews,
  knowledgeView,
  maatView,
  requestViews,
  tradeView,
  tutorialView,
} from '../../../src/core/selectors2';
import { setOrder, startExpedition, updateTrade } from '../../../src/core/trade';
import type { DiscoveryId, GameState, GoalDef } from '../../../src/core/types';
import { add, addHome, runDays, type World, world } from './helpers2';

/** Everything in the state except the map; a view must leave all of it as it was. */
function snapshot(s: GameState): string {
  return JSON.stringify({ ...s, map: null });
}

describe("ma'at view", () => {
  it('lists the eight parts in panel order, adding up to the target', () => {
    const w = world();
    addHome(w, 0, 0, 30);
    w.s.stock.grain = 200;
    runDays(w, 1, updateMaat);
    const v = maatView(w.s, w.ctx);
    expect(v.parts.map((p) => p.id)).toEqual([...MAAT_PARTS]);
    expect(50 + v.parts.reduce((sum, p) => sum + p.amount, 0)).toBeCloseTo(v.target);
    expect(v.value).toBe(w.s.maat.value);
    expect(v.strike).toBe(0);
    expect(v.productivity).toBeCloseTo(productivity(w.s));
    expect(v.productivity).toBeGreaterThanOrEqual(K.productivityMin);
    expect(v.productivity).toBeLessThanOrEqual(K.productivityMax);
  });

  it('says whether a festival can be held, why not, and what it costs', () => {
    const w = world();
    addHome(w, 0, 0, 30);
    expect(maatView(w.s, w.ctx).festival).toEqual({
      possible: false,
      why: 'noShrine',
      costRations: 8,
      daysUntil: 0,
    });
    add(w, 'shrine', 4, 0);
    expect(maatView(w.s, w.ctx).festival).toMatchObject({ possible: false, why: 'noGoods' });
    w.s.stock.rations = 10;
    expect(maatView(w.s, w.ctx).festival).toMatchObject({ possible: true, why: 'ok' });
    w.s.acc.festivalDay = w.s.day - 30;
    expect(maatView(w.s, w.ctx).festival).toMatchObject({
      possible: false,
      why: 'tooSoon',
      daysUntil: K.festivalGap - 30,
    });
  });

  it('shows a stoppage', () => {
    const w = world();
    w.s.maat.strike = 7;
    expect(maatView(w.s, w.ctx).strike).toBe(7);
  });
});

describe('goal views', () => {
  const goals: GoalDef[] = [
    { k: 'population', n: 100 },
    { k: 'stock', good: 'grain', n: 500 },
    { k: 'before', year: 2, goal: { k: 'monument', b: 'mastaba' } },
    { k: 'rank', n: 1 },
  ];
  const mastery: GoalDef[] = [{ k: 'maat', n: 50, days: 30 }];

  function playing(): World {
    const w = world({ goals, mastery });
    addHome(w, 0, 0, 25);
    w.s.stock.grain = 600.9;
    runDays(w, 3, updateObjectives);
    return w;
  }

  it('gives a sentence, progress and state for each goal, mastery goals last', () => {
    const w = playing();
    const v = goalViews(w.s, w.ctx);
    expect(v.map((g) => g.line.key)).toEqual([
      'goal.population',
      'goal.stock',
      'goal.before.monument',
      'goal.rank',
      'goal.maat',
    ]);
    expect(v.map((g) => g.mastery)).toEqual([false, false, false, false, true]);
    expect(v[0]).toMatchObject({
      done: false,
      progress: 0.25,
      line: { args: { n: 100, have: 25 }, tone: 'plain' },
    });
    expect(v[1]).toMatchObject({
      done: true,
      progress: 1,
      line: { args: { n: 500, good: 'good.grain', have: 600 }, tone: 'good' },
    });
    expect(v[2]?.line.args).toEqual({ name: 'b.mastaba', year: 2 });
    expect(v[3]?.line.args).toEqual({ n: 1, rank: 'rank.1', have: 'rank.0' });
    expect(v[4]).toMatchObject({
      done: false,
      progress: 3 / 30,
      line: { args: { n: 50, days: 30, have: 3 } },
    });
  });

  it('marks a goal whose time has passed', () => {
    const w = playing();
    w.s.day = K.daysPerYear * 2;
    runDays(w, 1, updateObjectives);
    const late = goalViews(w.s, w.ctx)[2];
    expect(late).toMatchObject({ done: false, failed: true, line: { tone: 'bad' } });
    expect(goalViews(w.s, w.ctx).map((g) => g.failed)).toEqual([false, false, true, false, false]);
  });

  it('copes with a save that has no state yet for a goal', () => {
    const w = world({ goals, mastery });
    w.s.goals = [];
    w.s.mastery = [];
    const v = goalViews(w.s, w.ctx);
    expect(v).toHaveLength(5);
    expect(v.every((g) => !g.done && g.progress === 0)).toBe(true);
  });

  it('uses the earlier year when one time limit is wrapped in another', () => {
    const inner: GoalDef = { k: 'before', year: 4, goal: { k: 'population', n: 50 } };
    const w = world({ goals: [{ k: 'before', year: 6, goal: inner }] });
    expect(goalViews(w.s, w.ctx)[0]?.line).toMatchObject({
      key: 'goal.before.population',
      args: { n: 50, year: 4 },
    });
  });

  it('has a sentence for every kind of goal, alone and with a time limit', () => {
    const kinds: GoalDef[] = [
      { k: 'population', n: 1 },
      { k: 'rank', n: 1 },
      { k: 'stock', good: 'grain', n: 1 },
      { k: 'foodDays', n: 1 },
      { k: 'surviveYears', n: 1 },
      { k: 'maat', n: 1, days: 1 },
      { k: 'monument', b: 'mastaba' },
      { k: 'homes', level: 2, n: 1 },
      { k: 'fields', n: 1 },
      { k: 'have', b: 'granary', n: 1 },
      { k: 'deliver', request: 'residence' },
      { k: 'discover', d: 'nilometer' },
      { k: 'exports', n: 1 },
      { k: 'noFamine', years: 1 },
    ];
    const timed: GoalDef[] = kinds.map((goal) => ({ k: 'before', year: 5, goal }));
    const w = world({ goals: [...kinds, ...timed] });
    for (const v of goalViews(w.s, w.ctx)) {
      const text = TEXT[v.line.key];
      expect(text, v.line.key).toBeTruthy();
      for (const [, name] of (text ?? '').matchAll(/\{(\w+)\}/g)) {
        expect(v.line.args, `${v.line.key} {${name}}`).toHaveProperty(name ?? '');
      }
    }
  });
});

describe('knowledge view', () => {
  it('lists what the mission offers, with what is known, affordable and needed', () => {
    const offered: DiscoveryId[] = ['nilometer', 'recordKeeping', 'granaryDesign', 'starCalendar'];
    const w = world({
      start: { people: 0, stock: {}, known: ['basinIrrigation', 'nilometer'], deben: 0 },
      allowed: { ...DEV_MISSION.allowed, discoveries: offered },
    });
    addHome(w, 0, 0, 30);
    w.s.knowledge.points = 28;
    const v = knowledgeView(w.s, w.ctx);
    expect(v.points).toBe(28);
    expect(v.perDay).toBeCloseTo(K.knowledgeBase + 30 * K.knowledgePerHead);
    // Known from the start but not on the mission's list comes first; then the list in its order.
    expect(v.items.map((i) => i.id)).toEqual(['basinIrrigation', ...offered]);
    expect(v.items.map((i) => i.known)).toEqual([true, true, false, false, false]);
    expect(v.items.map((i) => i.offered)).toEqual([false, true, true, true, true]);
    expect(v.items.map((i) => i.ready)).toEqual([false, false, true, false, false]);
    expect(v.items[3]).toMatchObject({ cost: 30, needs: ['recordKeeping'] });
    expect(v.admin.capacity).toBe(K.adminBase);
    expect(v.admin.load).toBeCloseTo(0.25);
  });

  it('counts schools towards the points gained', () => {
    const w = world();
    add(w, 'school', 0, 0);
    expect(knowledgeView(w.s, w.ctx).perDay).toBeCloseTo(K.knowledgeBase + K.knowledgePerSchool);
  });
});

describe('trade view', () => {
  it('shows nothing open before there is a dock or an office', () => {
    const w = world();
    w.s.trade.deben = 12.7;
    const v = tradeView(w.s, w.ctx);
    expect(v).toMatchObject({ deben: 12, hasDock: false, hasOffice: false, orders: [] });
    expect(v.partners.map((p) => p.id)).toEqual(['abu', 'delta']);
    expect(v.partners.every((p) => !p.open && p.nextVisit === -1)).toBe(true);
    expect(v.expeditions.map((e) => e.id)).toEqual(['sinai', 'nubia', 'byblos', 'punt']);
    expect(v.expeditions.every((e) => !e.open && e.why === 'noOffice' && e.daysLeft === -1)).toBe(true);
  });

  it('shows partners, prices, days to the next call and standing orders', () => {
    const w = world();
    add(w, 'dock', 0, 0);
    setOrder(w.s, w.ctx, { t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 100 });
    runDays(w, 11, updateTrade);
    const v = tradeView(w.s, w.ctx);
    const abu = v.partners[0];
    expect(v.hasDock).toBe(true);
    expect(abu).toMatchObject({ id: 'abu', open: true, nextVisit: 50 });
    expect(abu?.sells).toEqual([
      { good: 'granite', price: 6 },
      { good: 'gold', price: 72 },
    ]);
    expect(abu?.buys[0]).toEqual({ good: 'grain', price: 0.8 });
    expect(v.orders).toEqual([{ partner: 'abu', good: 'grain', mode: 'export', amount: 100, done: 0 }]);
    // The view hands out copies: changing them does not change the game.
    if (v.orders[0]) v.orders[0].amount = 0;
    expect(w.s.trade.orders[0]?.amount).toBe(100);
  });

  it('shows prices as they are with weights and measures', () => {
    const w = world();
    w.s.knowledge.known.push('weights');
    const abu = tradeView(w.s, w.ctx).partners[0];
    expect(abu?.sells[0]).toEqual({ good: 'granite', price: 5.4 });
    expect(abu?.buys[0]).toEqual({ good: 'grain', price: 0.88 });
  });

  it('shows what each expedition needs, why it cannot go, and how long one has left', () => {
    const w = world();
    add(w, 'expeditionOffice', 0, 0);
    w.s.labour.free = 100;
    Object.assign(w.s.stock, { rations: 70, wood: 10 });
    let v = tradeView(w.s, w.ctx);
    expect(v.hasOffice).toBe(true);
    expect(v.expeditions[0]).toEqual({
      id: 'sinai',
      open: true,
      why: 'ok',
      days: 120,
      workers: 30,
      rations: 60,
      cost: [{ good: 'wood', n: 10 }],
      returns: [{ good: 'copper', n: 40 }],
      daysLeft: -1,
    });
    expect(v.expeditions.map((e) => e.why)).toEqual(['ok', 'noGoods', 'needsDiscovery', 'needsDiscovery']);
    startExpedition(w.s, w.ctx, 'sinai');
    runDays(w, 20, updateTrade);
    v = tradeView(w.s, w.ctx);
    expect(v.expeditions[0]).toMatchObject({ open: false, why: 'busy', daysLeft: 100 });
  });
});

describe('card view', () => {
  const offer = {
    id: 'offer',
    day: 0,
    options: [
      { key: 'card.offer.o1', cost: { grain: 20, linen: 2 }, goods: { copper: 3 }, maat: 2 },
      { key: 'card.offer.o2', deben: -10, people: 4, knowledge: 5 },
      { key: 'card.offer.o3', maat: -3, people: -2, deben: 6 },
      { key: 'card.offer.o4' },
    ],
  };

  function waiting(): World {
    const w = world({ cards: [offer] });
    w.s.stock.grain = 100;
    runDays(w, 1, updateEvents);
    return w;
  }

  it('is null when no card waits', () => {
    const w = world();
    expect(cardView(w.s, w.ctx)).toBeNull();
  });

  it('shows the waiting card with what each choice costs and gives', () => {
    const w = waiting();
    const v = cardView(w.s, w.ctx);
    expect(v).toMatchObject({ uid: 1, id: 'offer' });
    expect(v?.options.map((o) => o.key)).toEqual(offer.options.map((o) => o.key));
    expect(v?.options.map((o) => o.possible)).toEqual([false, false, true, true]);
    expect(v?.options[0]?.effects).toEqual([
      { key: 'line.card.cost', args: { n: 20, good: 'good.grain' }, tone: 'warn' },
      { key: 'line.card.cost', args: { n: 2, good: 'good.linen' }, tone: 'bad' },
      { key: 'line.card.gain', args: { n: 3, good: 'good.copper' }, tone: 'good' },
      { key: 'line.card.maatUp', args: { n: 2 }, tone: 'good' },
    ]);
    expect(v?.options[1]?.effects).toEqual([
      { key: 'line.card.debenCost', args: { n: 10 }, tone: 'bad' },
      { key: 'line.card.peopleCome', args: { n: 4 }, tone: 'good' },
      { key: 'line.card.knowledgeUp', args: { n: 5 }, tone: 'good' },
    ]);
    expect(v?.options[2]?.effects).toEqual([
      { key: 'line.card.debenGain', args: { n: 6 }, tone: 'good' },
      { key: 'line.card.maatDown', args: { n: 3 }, tone: 'bad' },
      { key: 'line.card.peopleLeave', args: { n: 2 }, tone: 'bad' },
    ]);
    expect(v?.options[3]?.effects).toEqual([{ key: 'line.card.nothing', tone: 'plain' }]);
  });

  it('opens a choice once the stores can pay for it', () => {
    const w = waiting();
    w.s.stock.linen = 2;
    w.s.trade.deben = 10;
    const v = cardView(w.s, w.ctx);
    expect(v?.options.map((o) => o.possible)).toEqual([true, true, true, true]);
    expect(v?.options[0]?.effects[1]?.tone).toBe('warn');
    expect(v?.options[1]?.effects[0]?.tone).toBe('warn');
  });
});

describe('request and tutorial views', () => {
  it('lists requests with what is in store and the days left', () => {
    const w = world({
      requests: [{ id: 'residence', day: 0, good: 'grain', n: 50, days: 40, reward: {}, penalty: {} }],
    });
    w.s.stock.grain = 20.6;
    expect(requestViews(w.s, w.ctx)).toEqual([]);
    runDays(w, 11, updateEvents);
    expect(requestViews(w.s, w.ctx)).toEqual([
      { id: 'residence', good: 'grain', n: 50, have: 20, daysLeft: 30, state: 'open' },
    ]);
    runDays(w, 31, updateEvents);
    expect(requestViews(w.s, w.ctx)[0]).toMatchObject({ daysLeft: 0, state: 'missed' });
  });

  it('shows the tutorial step, or null when there is none', () => {
    const bare = world();
    expect(tutorialView(bare.s, bare.ctx)).toBeNull();
    const w = world({
      tutorial: [
        { id: 'hello', done: { k: 'tap' } },
        { id: 'homes', done: { k: 'built', b: 'house', n: 2 }, point: 'build.housing' },
      ],
    });
    expect(tutorialView(w.s, w.ctx)).toEqual({ step: 0, steps: 2, id: 'hello', point: null, tap: true });
    w.s.tutorial = 1;
    expect(tutorialView(w.s, w.ctx)).toEqual({
      step: 1,
      steps: 2,
      id: 'homes',
      point: 'build.housing',
      tap: false,
    });
    w.s.tutorial = -1;
    expect(tutorialView(w.s, w.ctx)).toBeNull();
  });
});

describe('views', () => {
  it('never change the state', () => {
    const w = world({
      goals: [{ k: 'population', n: 10 }],
      cards: [{ id: 'offer', day: 0, options: [{ key: 'card.offer.o1' }] }],
      requests: [{ id: 'residence', day: 0, good: 'grain', n: 50, days: 40, reward: {}, penalty: {} }],
      tutorial: [{ id: 'hello', done: { k: 'tap' } }],
    });
    add(w, 'dock', 0, 0);
    add(w, 'shrine', 6, 0);
    addHome(w, 10, 0, 20);
    runDays(w, 2, (s, ctx) => {
      updateMaat(s, ctx);
      updateTrade(s, ctx);
      updateEvents(s, ctx);
      updateObjectives(s, ctx);
    });
    const before = snapshot(w.s);
    maatView(w.s, w.ctx);
    goalViews(w.s, w.ctx);
    knowledgeView(w.s, w.ctx);
    tradeView(w.s, w.ctx);
    cardView(w.s, w.ctx);
    requestViews(w.s, w.ctx);
    tutorialView(w.s, w.ctx);
    expect(snapshot(w.s)).toBe(before);
  });
});

describe('common decision cards', () => {
  it('are ten to twelve small situations with two or three choices each', () => {
    expect(COMMON_CARDS.length).toBeGreaterThanOrEqual(10);
    expect(COMMON_CARDS.length).toBeLessThanOrEqual(12);
    expect(new Set(COMMON_CARDS.map((c) => c.id)).size).toBe(COMMON_CARDS.length);
    for (const card of COMMON_CARDS) {
      expect(card.options.length, card.id).toBeGreaterThanOrEqual(2);
      expect(card.options.length, card.id).toBeLessThanOrEqual(3);
      expect(card.day, card.id).toBeUndefined();
      expect(card.chance, card.id).toBeGreaterThan(0);
      expect(card.chance, card.id).toBeLessThanOrEqual(0.3);
      if (card.needsBuilding) expect(CONTENT.buildings[card.needsBuilding], card.id).toBeDefined();
    }
  });

  it('name their choices by the text key convention and offer no two alike', () => {
    for (const card of COMMON_CARDS) {
      card.options.forEach((opt, i) => {
        expect(opt.key).toBe(`card.${card.id}.o${i + 1}`);
      });
      const effects = card.options.map((opt) => JSON.stringify({ ...opt, key: '' }));
      expect(new Set(effects).size, card.id).toBe(card.options.length);
    }
  });

  it('can always be answered: the last choice asks for nothing but grain', () => {
    for (const card of COMMON_CARDS) {
      const last = card.options.at(-1);
      const asks = Object.keys(last?.cost ?? {}).filter((good) => good !== 'grain');
      expect(asks, card.id).toEqual([]);
      expect(last?.deben ?? 0, card.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('use only goods that exist, in whole amounts', () => {
    for (const card of COMMON_CARDS) {
      for (const opt of card.options) {
        for (const [good, n] of [...Object.entries(opt.cost ?? {}), ...Object.entries(opt.goods ?? {})]) {
          expect(CONTENT.goods, `${opt.key} ${good}`).toHaveProperty(good);
          expect(Number.isInteger(n) && n > 0, `${opt.key} ${good}`).toBe(true);
        }
      }
    }
  });
});

describe('English text for the world systems', () => {
  const has = (key: string) => expect(TEXT[key]?.trim(), key).toBeTruthy();

  it('names and explains every discovery', () => {
    for (const id of Object.keys(CONTENT.discoveries)) {
      has(`disc.${id}`);
      has(`disc.${id}.d`);
    }
  });

  it('names every stage of every great work', () => {
    for (const def of Object.values(CONTENT.monuments)) {
      for (const stage of def.stages) has(`stage.${def.id}.${stage.key}`);
    }
  });

  it("names the parts of ma'at, the trade partners and the expeditions", () => {
    for (const part of MAAT_PARTS) has(`maat.${part}`);
    for (const p of DEV_MISSION.partners) has(`partner.${p.id}`);
    for (const e of DEV_MISSION.expeditions) has(`exp.${e.id}`);
  });

  it('has a title, a text and every choice of every common card', () => {
    for (const card of COMMON_CARDS) {
      has(`card.${card.id}.title`);
      has(`card.${card.id}.text`);
      for (const opt of card.options) has(opt.key);
    }
  });

  it('has every log and line key the world systems emit', () => {
    const files = [
      'maat',
      'knowledge',
      'objectives',
      'events',
      'monuments',
      'trade',
      'commands2',
      'selectors2',
    ];
    const keys = new Set<string>();
    for (const file of files) {
      const source = readFileSync(`src/core/${file}.ts`, 'utf8');
      for (const [, key] of source.matchAll(/['`]((?:log|line)\.[\w.]+)/g)) keys.add(key ?? '');
    }
    // The reason for a loss is put into its key when the mission ends.
    keys.delete('log.lost.');
    for (const why of ['empty', 'time', 'maat']) keys.add(`log.lost.${why}`);
    expect(keys.size).toBeGreaterThan(25);
    for (const key of keys) has(key);
  });

  it('has no key outside the agreed families and no sentence too long for a phone', () => {
    for (const [key, text] of Object.entries(TEXT)) {
      expect(key).toMatch(/^(disc|stage|maat|goal|partner|exp|card|line|log)\./);
      expect(text.length, key).toBeLessThanOrEqual(120);
    }
  });
});
