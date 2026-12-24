// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { applyWorldCommand } from '../../../src/core/commands2';
import { updateEvents } from '../../../src/core/events';
import type { Command, ExpeditionDef, GameState, PartnerDef, Verdict } from '../../../src/core/types';
import { add, addHome, runDays, type World, world } from './helpers2';

const ABU: PartnerDef = { id: 'abu', sells: { granite: 1 }, buys: { grain: 0.8 }, every: 60, capacity: 400 };
const SINAI: ExpeditionDef = {
  id: 'sinai',
  days: 120,
  workers: 30,
  rations: 60,
  cost: { wood: 10 },
  returns: { copper: 40 },
  risk: 0.2,
};

/**
 * A town in which every command of this file can succeed: a dock, an office and a shrine, people,
 * stores and knowledge points, an open request, a card waiting and a tutorial step to acknowledge.
 */
function town(): World {
  const w = world({
    partners: [ABU],
    expeditions: [SINAI],
    requests: [
      {
        id: 'residence',
        day: 0,
        good: 'grain',
        n: 50,
        days: 100,
        reward: { maat: 4, deben: 20 },
        penalty: { maat: 6 },
      },
    ],
    cards: [
      {
        id: 'offer',
        day: 0,
        options: [{ key: 'card.offer.o1', cost: { linen: 5 }, maat: 2 }, { key: 'card.offer.o2' }],
      },
    ],
    tutorial: [
      { id: 'hello', done: { k: 'tap' } },
      { id: 'store', done: { k: 'built', b: 'granary', n: 1 } },
    ],
  });
  add(w, 'dock', 0, 0);
  add(w, 'expeditionOffice', 6, 0);
  add(w, 'shrine', 12, 0);
  addHome(w, 16, 0, 40);
  Object.assign(w.s.stock, { grain: 500, rations: 200, wood: 30, linen: 10 });
  w.s.knowledge.points = 100;
  w.s.labour.free = 40;
  w.s.labour.workers = 60;
  runDays(w, 1, updateEvents);
  return w;
}

/** A hamlet with nothing: no buildings, no stores, no points, no request, card or tutorial. */
function bare(): World {
  return world({ partners: [ABU], expeditions: [SINAI] });
}

/** Everything in the state except the map, whose arrays these commands never touch. */
function snapshot(s: GameState): string {
  return JSON.stringify({ ...s, map: null });
}

const yes: Verdict = { ok: true, why: 'ok' };

interface Case {
  name: string;
  cmd: Command;
  /** Where to try it. */
  in: () => World;
  verdict: Verdict;
}

const CASES: Case[] = [
  { name: 'research', cmd: { t: 'research', d: 'nilometer' }, in: town, verdict: yes },
  {
    name: 'research without points',
    cmd: { t: 'research', d: 'nilometer' },
    in: bare,
    verdict: { ok: false, why: 'noPoints' },
  },
  {
    name: 'research without what comes before',
    cmd: { t: 'research', d: 'ramps' },
    in: town,
    verdict: { ok: false, why: 'needsDiscovery' },
  },
  {
    name: 'order',
    cmd: { t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 100 },
    in: town,
    verdict: yes,
  },
  {
    name: 'order for imports',
    cmd: { t: 'order', partner: 'abu', good: 'granite', mode: 'import', amount: 20 },
    in: town,
    verdict: yes,
  },
  {
    name: 'order without a dock',
    cmd: { t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 100 },
    in: bare,
    verdict: { ok: false, why: 'noDock' },
  },
  {
    name: 'order the partner will not take',
    cmd: { t: 'order', partner: 'abu', good: 'fish', mode: 'export', amount: 0 },
    in: town,
    verdict: { ok: false, why: 'notAllowed' },
  },
  { name: 'expedition', cmd: { t: 'expedition', dest: 'sinai' }, in: town, verdict: yes },
  {
    name: 'expedition without an office',
    cmd: { t: 'expedition', dest: 'sinai' },
    in: bare,
    verdict: { ok: false, why: 'noOffice' },
  },
  {
    name: 'expedition to nowhere',
    cmd: { t: 'expedition', dest: 'nowhere' },
    in: town,
    verdict: { ok: false, why: 'unknown' },
  },
  { name: 'festival', cmd: { t: 'festival' }, in: town, verdict: yes },
  {
    name: 'festival without a shrine',
    cmd: { t: 'festival' },
    in: bare,
    verdict: { ok: false, why: 'noShrine' },
  },
  { name: 'card, the choice that costs', cmd: { t: 'card', uid: 1, option: 0 }, in: town, verdict: yes },
  { name: 'card, the free choice', cmd: { t: 'card', uid: 1, option: 1 }, in: town, verdict: yes },
  {
    name: 'card that is not waiting',
    cmd: { t: 'card', uid: 99, option: 0 },
    in: town,
    verdict: { ok: false, why: 'unknown' },
  },
  {
    name: 'card with no card',
    cmd: { t: 'card', uid: 1, option: 0 },
    in: bare,
    verdict: { ok: false, why: 'unknown' },
  },
  { name: 'request', cmd: { t: 'request', id: 'residence' }, in: town, verdict: yes },
  {
    name: 'request nobody made',
    cmd: { t: 'request', id: 'residence' },
    in: bare,
    verdict: { ok: false, why: 'unknown' },
  },
  { name: 'tutorialNext', cmd: { t: 'tutorialNext' }, in: town, verdict: yes },
  {
    name: 'tutorialNext without a tutorial',
    cmd: { t: 'tutorialNext' },
    in: bare,
    verdict: { ok: false, why: 'unknown' },
  },
];

describe('world commands', () => {
  it.each(CASES)('$name: checking changes nothing and gives the verdict of doing', (c) => {
    const w = c.in();
    const before = snapshot(w.s);
    expect(applyWorldCommand(w.s, w.ctx, c.cmd, true)).toEqual(c.verdict);
    expect(snapshot(w.s)).toBe(before);
    // Asking twice gives the same answer: the check leaves nothing behind.
    expect(applyWorldCommand(w.s, w.ctx, c.cmd, true)).toEqual(c.verdict);
    expect(applyWorldCommand(w.s, w.ctx, c.cmd, false)).toEqual(c.verdict);
    if (c.verdict.ok) expect(snapshot(w.s)).not.toBe(before);
    else expect(snapshot(w.s)).toBe(before);
  });

  it('refuses a card choice the stores cannot pay for, while the free one stays open', () => {
    const w = town();
    w.s.stock.linen = 0;
    expect(applyWorldCommand(w.s, w.ctx, { t: 'card', uid: 1, option: 0 }, true)).toEqual({
      ok: false,
      why: 'noGoods',
    });
    expect(applyWorldCommand(w.s, w.ctx, { t: 'card', uid: 1, option: 1 }, true)).toEqual(yes);
  });

  it('refuses a request the stores cannot meet', () => {
    const w = town();
    w.s.stock.grain = 49;
    const before = snapshot(w.s);
    expect(applyWorldCommand(w.s, w.ctx, { t: 'request', id: 'residence' }, false)).toEqual({
      ok: false,
      why: 'noGoods',
    });
    expect(snapshot(w.s)).toBe(before);
  });

  it('leaves commands of other files alone', () => {
    const w = town();
    const before = snapshot(w.s);
    const others: Command[] = [
      { t: 'place', b: 'granary', x: 20, y: 20 },
      { t: 'paint', tool: 'road', tiles: [0] },
      { t: 'demolish', id: 1 },
      { t: 'pause', id: 1, paused: true },
      { t: 'priority', order: ['food', 'services', 'crafts', 'building', 'works'] },
      { t: 'callUp', mode: 'always' },
    ];
    for (const cmd of others) {
      expect(applyWorldCommand(w.s, w.ctx, cmd, true)).toBeNull();
      expect(applyWorldCommand(w.s, w.ctx, cmd, false)).toBeNull();
    }
    expect(snapshot(w.s)).toBe(before);
  });
});

describe('world commands: what doing them does', () => {
  it('research spends the points and adds the discovery', () => {
    const w = town();
    applyWorldCommand(w.s, w.ctx, { t: 'research', d: 'nilometer' }, false);
    expect(w.s.knowledge.known).toContain('nilometer');
    expect(w.s.knowledge.points).toBe(100 - w.ctx.content.discoveries.nilometer.cost);
  });

  it('order sets, changes and removes a standing order', () => {
    const w = town();
    const cmd = { t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 100 } as const;
    applyWorldCommand(w.s, w.ctx, cmd, false);
    applyWorldCommand(w.s, w.ctx, { ...cmd, amount: 150 }, false);
    expect(w.s.trade.orders).toEqual([
      { partner: 'abu', good: 'grain', mode: 'export', amount: 150, done: 0 },
    ]);
    applyWorldCommand(w.s, w.ctx, { ...cmd, mode: 'none' }, false);
    expect(w.s.trade.orders).toEqual([]);
  });

  it('expedition sends the workers away', () => {
    const w = town();
    applyWorldCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' }, false);
    expect(w.s.trade.expeditions).toHaveLength(1);
    expect(w.s.stock.rations).toBe(140);
    expect(applyWorldCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' }, true)).toEqual({
      ok: false,
      why: 'busy',
    });
  });

  it('festival takes the rations and cannot be held again at once', () => {
    const w = town();
    applyWorldCommand(w.s, w.ctx, { t: 'festival' }, false);
    expect(w.s.stock.rations).toBeLessThan(200);
    expect(w.s.maat.festival).toBeGreaterThan(0);
    expect(applyWorldCommand(w.s, w.ctx, { t: 'festival' }, true)).toEqual({ ok: false, why: 'tooSoon' });
  });

  it('card applies the choice and clears the card', () => {
    const w = town();
    applyWorldCommand(w.s, w.ctx, { t: 'card', uid: 1, option: 0 }, false);
    expect(w.s.stock.linen).toBe(5);
    expect(w.s.events.cards).toEqual([]);
    expect(w.s.maat.mods).toHaveLength(1);
  });

  it('request hands over the goods and pays the reward', () => {
    const w = town();
    applyWorldCommand(w.s, w.ctx, { t: 'request', id: 'residence' }, false);
    expect(w.s.stock.grain).toBe(450);
    expect(w.s.trade.deben).toBe(20);
    expect(w.s.events.requests[0]?.state).toBe('met');
  });

  it('tutorialNext moves on from a step that waits for a tap, and only from such a step', () => {
    const w = town();
    expect(w.s.tutorial).toBe(0);
    applyWorldCommand(w.s, w.ctx, { t: 'tutorialNext' }, false);
    expect(w.s.tutorial).toBe(1);
    expect(applyWorldCommand(w.s, w.ctx, { t: 'tutorialNext' }, false)).toEqual({
      ok: false,
      why: 'unknown',
    });
    expect(w.s.tutorial).toBe(1);
  });
});
