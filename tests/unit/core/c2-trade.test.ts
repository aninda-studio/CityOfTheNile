// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { rand } from '../../../src/core/rng';
import {
  buyPrice,
  checkExpedition,
  checkOrder,
  daysToVisit,
  expeditionCargo,
  handsForExpedition,
  newYearTrade,
  poorChance,
  sellPrice,
  setOrder,
  startExpedition,
  updateTrade,
  visitBudget,
  workersAway,
} from '../../../src/core/trade';
import type { Building, ExpeditionDef, GoodId, PartnerDef } from '../../../src/core/types';
import { add, runDays, type World, world } from './helpers2';

/** Upriver traders: they sell granite (6 deben) and gold (72), and buy grain (0.8) and linen (5). */
const ABU: PartnerDef = {
  id: 'abu',
  sells: { granite: 1, gold: 1.2 },
  buys: { grain: 0.8, linen: 1 },
  every: 60,
  capacity: 400,
};
/** Sea traders, who come only once plank boats are known. */
const COAST: PartnerDef = {
  id: 'coast',
  sells: { cedar: 1 },
  buys: { papyrus: 1 },
  every: 90,
  capacity: 300,
  needsDiscovery: 'plankBoats',
};
const SINAI: ExpeditionDef = {
  id: 'sinai',
  days: 120,
  workers: 30,
  rations: 60,
  cost: { wood: 10 },
  returns: { copper: 40 },
  risk: 0.5,
};
const PUNT: ExpeditionDef = {
  id: 'punt',
  days: 240,
  workers: 60,
  rations: 200,
  cost: { wood: 40, linen: 20 },
  returns: { incense: 40, gold: 5 },
  risk: 0.3,
  needsDiscovery: 'plankBoats',
};

/** The boats that bring a tomb's bricks: they are not sent before its builders come to its walls. */
const TURA: ExpeditionDef = {
  id: 'tura',
  days: 20,
  workers: 10,
  rations: 10,
  cost: {},
  returns: { mudbrick: 200 },
  risk: 0,
  needsStage: { b: 'mastaba', stage: 'superstructure' },
};

interface Port extends World {
  dock: Building;
}

/** A settlement with a working dock, roomy stores and the two partners. */
function port(): Port {
  const w = world({ partners: [ABU, COAST], expeditions: [SINAI, PUNT, TURA] });
  w.s.capacity = { food: 100000, goods: 100000, bulk: 100000 };
  return { ...w, dock: add(w, 'dock', 0, 0) };
}

function order(w: World, good: GoodId, mode: 'import' | 'export', amount: number, partner = 'abu'): void {
  expect(setOrder(w.s, w.ctx, { t: 'order', partner, good, mode, amount })).toEqual({ ok: true, why: 'ok' });
}

/** Runs the days up to and including the partner's next call. */
function untilVisit(w: World, partner = ABU): void {
  updateTrade(w.s, w.ctx);
  runDays(w, (w.s.trade.nextVisit[partner.id] ?? 0) - w.s.day, updateTrade);
}

const lastLog = (w: World) => w.s.events.log.at(-1);

describe('trade: visits', () => {
  it('first calls one interval after a dock is working, then at every interval', () => {
    const w = port();
    w.s.stock.grain = 1000;
    order(w, 'grain', 'export', 0);
    updateTrade(w.s, w.ctx);
    expect(w.s.trade.nextVisit.abu).toBe(ABU.every);
    expect(daysToVisit(w.s, ABU)).toBe(ABU.every);
    runDays(w, ABU.every - 1, updateTrade);
    expect(w.s.stock.grain).toBe(1000);
    expect(daysToVisit(w.s, ABU)).toBe(1);
    runDays(w, 1, updateTrade);
    expect(w.s.stock.grain).toBe(500);
    expect(w.s.trade.nextVisit.abu).toBe(ABU.every * 2);
    runDays(w, ABU.every, updateTrade);
    expect(w.s.stock.grain).toBe(0);
  });

  it('never calls without a dock', () => {
    const w = world({ partners: [ABU] });
    runDays(w, 200, updateTrade);
    expect(w.s.trade.nextVisit.abu).toBeUndefined();
    expect(daysToVisit(w.s, ABU)).toBe(-1);
  });

  it('waits for the discovery a partner needs', () => {
    const w = port();
    runDays(w, 10, updateTrade);
    expect(w.s.trade.nextVisit.coast).toBeUndefined();
    w.s.knowledge.known.push('plankBoats');
    runDays(w, 1, updateTrade);
    expect(w.s.trade.nextVisit.coast).toBe(w.s.day + COAST.every);
  });

  it('makes a call that fell due at an idle dock on the first day the dock works again', () => {
    const w = port();
    w.s.stock.grain = 100;
    order(w, 'grain', 'export', 0);
    updateTrade(w.s, w.ctx);
    w.dock.active = false;
    runDays(w, ABU.every + 10, updateTrade);
    expect(w.s.stock.grain).toBe(100);
    w.dock.active = true;
    runDays(w, 1, updateTrade);
    expect(w.s.stock.grain).toBe(0);
    expect(w.s.trade.nextVisit.abu).toBe(w.s.day + ABU.every);
  });

  it('says nothing in the log when no orders stand', () => {
    const w = port();
    untilVisit(w);
    expect(w.s.events.log).toEqual([]);
  });
});

describe('trade: selling', () => {
  it('sells everything above the level to keep', () => {
    const w = port();
    w.s.stock.grain = 300;
    order(w, 'grain', 'export', 100);
    untilVisit(w);
    expect(w.s.stock.grain).toBe(100);
    expect(w.s.trade.deben).toBeCloseTo(160);
    expect(w.s.trade.exported).toBeCloseTo(160);
    expect(w.s.trade.orders[0]?.done).toBe(200);
    expect(lastLog(w)).toMatchObject({ key: 'log.tradeSold', args: { name: 'partner.abu', sold: 160 } });
  });

  it('sells nothing when the stores are at or below the level to keep', () => {
    const w = port();
    w.s.stock.grain = 80;
    order(w, 'grain', 'export', 100);
    untilVisit(w);
    expect(w.s.stock.grain).toBe(80);
    expect(w.s.trade.deben).toBe(0);
    expect(lastLog(w)?.key).toBe('log.tradeNone');
  });

  it('sells no more than the trader can carry', () => {
    const w = port();
    w.s.stock.grain = 5000;
    order(w, 'grain', 'export', 0);
    untilVisit(w);
    expect(w.s.trade.deben).toBeCloseTo(ABU.capacity);
    expect(w.s.stock.grain).toBe(5000 - ABU.capacity / 0.8);
  });

  it('ignores an order for something the partner does not buy', () => {
    const w = port();
    w.s.stock.fish = 100;
    w.s.trade.orders.push({ partner: 'abu', good: 'fish', mode: 'export', amount: 0, done: 0 });
    untilVisit(w);
    expect(w.s.stock.fish).toBe(100);
  });

  it('gets a tenth more with weights and measures', () => {
    const w = port();
    expect(sellPrice(w.s, w.ctx, ABU, 'linen')).toBeCloseTo(5);
    expect(buyPrice(w.s, w.ctx, ABU, 'granite')).toBeCloseTo(6);
    w.s.knowledge.known.push('weights');
    expect(sellPrice(w.s, w.ctx, ABU, 'linen')).toBeCloseTo(5.5);
    expect(buyPrice(w.s, w.ctx, ABU, 'granite')).toBeCloseTo(5.4);
    expect(sellPrice(w.s, w.ctx, ABU, 'granite')).toBe(0);
  });

  it('trades half as much again with plank boats', () => {
    const w = port();
    expect(visitBudget(w.s, ABU)).toBe(400);
    w.s.knowledge.known.push('plankBoats');
    expect(visitBudget(w.s, ABU)).toBe(600);
  });
});

describe('trade: buying', () => {
  it('buys up to the yearly amount and no more until the new year', () => {
    const w = port();
    w.s.trade.deben = 10000;
    order(w, 'granite', 'import', 20);
    untilVisit(w);
    expect(w.s.stock.granite).toBe(20);
    expect(w.s.trade.deben).toBeCloseTo(10000 - 120);
    expect(lastLog(w)).toMatchObject({ key: 'log.tradeBought', args: { bought: 120 } });
    untilVisit(w);
    expect(w.s.stock.granite).toBe(20);
    newYearTrade(w.s);
    expect(w.s.trade.orders[0]?.done).toBe(0);
    untilVisit(w);
    expect(w.s.stock.granite).toBe(40);
  });

  it('buys only what the deben in hand will pay for', () => {
    const w = port();
    w.s.trade.deben = 32;
    order(w, 'granite', 'import', 100);
    untilVisit(w);
    expect(w.s.stock.granite).toBe(5);
    expect(w.s.trade.deben).toBeCloseTo(2);
  });

  it('buys no more than the trader carries', () => {
    const w = port();
    w.s.trade.deben = 10000;
    order(w, 'granite', 'import', 1000);
    untilVisit(w);
    expect(w.s.stock.granite).toBe(Math.floor(ABU.capacity / 6));
  });

  it('buys only what the stores have room for', () => {
    const w = port();
    w.s.trade.deben = 10000;
    w.s.stock.limestone = 90;
    w.s.capacity.bulk = 97;
    order(w, 'granite', 'import', 50);
    untilVisit(w);
    expect(w.s.stock.granite).toBe(7);
    expect(w.s.trade.deben).toBeCloseTo(10000 - 42);
  });

  it('sells first, and can buy with what the sale brought in', () => {
    const w = port();
    w.s.stock.linen = 50;
    order(w, 'linen', 'export', 10);
    order(w, 'granite', 'import', 100);
    untilVisit(w);
    // Forty linen bring 200 deben; the other 200 of the trader's load buy 33 blocks of granite.
    expect(w.s.stock.linen).toBe(10);
    expect(w.s.stock.granite).toBe(33);
    expect(w.s.trade.deben).toBeCloseTo(200 - 33 * 6);
    expect(w.s.trade.exported).toBeCloseTo(200);
    expect(lastLog(w)).toMatchObject({ key: 'log.trade', args: { sold: 200, bought: 198 } });
  });

  it('never leaves the stores or the treasury below nothing', () => {
    const w = port();
    w.s.stock.grain = 0.4;
    w.s.trade.deben = 5.9;
    order(w, 'grain', 'export', 0);
    order(w, 'granite', 'import', 10);
    untilVisit(w);
    expect(w.s.stock.grain).toBe(0.4);
    expect(w.s.stock.granite).toBe(0);
    expect(w.s.trade.deben).toBe(5.9);
  });
});

describe('trade: standing orders', () => {
  it('needs a dock, a known partner and a good the partner deals in', () => {
    const w = world({ partners: [ABU, COAST] });
    const cmd = { t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 50 } as const;
    expect(checkOrder(w.s, w.ctx, cmd).why).toBe('noDock');
    add(w, 'dock', 0, 0);
    expect(checkOrder(w.s, w.ctx, cmd).ok).toBe(true);
    expect(checkOrder(w.s, w.ctx, { ...cmd, partner: 'nowhere' }).why).toBe('unknown');
    expect(checkOrder(w.s, w.ctx, { ...cmd, mode: 'import' }).why).toBe('notAllowed');
    expect(checkOrder(w.s, w.ctx, { ...cmd, good: 'granite' }).why).toBe('notAllowed');
    expect(checkOrder(w.s, w.ctx, { ...cmd, amount: -1 }).why).toBe('unknown');
    expect(checkOrder(w.s, w.ctx, { ...cmd, amount: Number.NaN }).why).toBe('unknown');
    expect(checkOrder(w.s, w.ctx, { ...cmd, partner: 'coast', good: 'papyrus' }).why).toBe('needsDiscovery');
    expect(w.s.trade.orders).toEqual([]);
  });

  it('keeps one order for each partner and good, and takes it away with mode none', () => {
    const w = port();
    order(w, 'grain', 'export', 50);
    order(w, 'grain', 'export', 80.7);
    order(w, 'granite', 'import', 10);
    expect(w.s.trade.orders).toEqual([
      { partner: 'abu', good: 'grain', mode: 'export', amount: 80, done: 0 },
      { partner: 'abu', good: 'granite', mode: 'import', amount: 10, done: 0 },
    ]);
    expect(
      setOrder(w.s, w.ctx, { t: 'order', partner: 'abu', good: 'grain', mode: 'none', amount: 0 }).ok,
    ).toBe(true);
    expect(w.s.trade.orders.map((o) => o.good)).toEqual(['granite']);
  });

  it("keeps the year's count when only the amount changes", () => {
    const w = port();
    w.s.trade.deben = 1000;
    order(w, 'granite', 'import', 10);
    untilVisit(w);
    order(w, 'granite', 'import', 15);
    expect(w.s.trade.orders[0]?.done).toBe(10);
    untilVisit(w);
    expect(w.s.stock.granite).toBe(15);
  });
});

describe('expeditions: setting out', () => {
  /** An office, free hands and everything the Sinai expedition needs. */
  function ready(): World {
    const w = port();
    add(w, 'expeditionOffice', 10, 0);
    w.s.labour.free = 50;
    w.s.labour.workers = 80;
    Object.assign(w.s.stock, { rations: 100, wood: 20 });
    return w;
  }

  it('needs the office, the discovery, free workers, rations and gear', () => {
    const w = port();
    w.s.labour.free = 50;
    Object.assign(w.s.stock, { rations: 100, wood: 20 });
    expect(checkExpedition(w.s, w.ctx, 'atlantis').why).toBe('unknown');
    expect(checkExpedition(w.s, w.ctx, 'sinai').why).toBe('noOffice');
    add(w, 'expeditionOffice', 10, 0);
    expect(checkExpedition(w.s, w.ctx, 'punt').why).toBe('needsDiscovery');
    expect(checkExpedition(w.s, w.ctx, 'sinai')).toEqual({ ok: true, why: 'ok' });
    w.s.labour.free = 29;
    expect(checkExpedition(w.s, w.ctx, 'sinai').why).toBe('busy');
    w.s.labour.free = 50;
    w.s.stock.rations = 59;
    expect(checkExpedition(w.s, w.ctx, 'sinai').why).toBe('noGoods');
    w.s.stock.rations = 100;
    w.s.stock.wood = 9;
    expect(checkExpedition(w.s, w.ctx, 'sinai').why).toBe('noGoods');
  });

  it('waits for the stage of the great work that it serves', () => {
    const w = ready();
    const why = (): string => checkExpedition(w.s, w.ctx, 'tura').why;
    // No such work has been begun, and another one does not count.
    expect(why()).toBe('needsStage');
    add(w, 'whiteWalls', 30, 0, { built: 0, stage: 3 });
    expect(why()).toBe('needsStage');
    const tomb = add(w, 'mastaba', 20, 0, { built: 0, stage: 0 });
    expect(why()).toBe('needsStage');
    expect(startExpedition(w.s, w.ctx, 'tura').ok).toBe(false);
    tomb.stage = 1;
    expect(why()).toBe('needsStage');
    // The stage itself opens the way, and so do those after it and the finished work.
    for (const [stage, built] of [
      [2, 0.6],
      [3, 0.9],
      [3, 1],
    ]) {
      Object.assign(tomb, { stage, built });
      expect(why()).toBe('ok');
    }
  });

  it('counts hands at the great works as free to go', () => {
    const w = ready();
    w.s.labour.free = 10;
    w.s.labour.worksHands = 25;
    w.s.labour.assigned.works = 25;
    expect(handsForExpedition(w.s)).toBe(35);
    expect(startExpedition(w.s, w.ctx, 'sinai').ok).toBe(true);
    expect(w.s.labour.free).toBe(0);
    expect(w.s.labour.worksHands).toBe(5);
    expect(w.s.labour.assigned.works).toBe(5);
  });

  it('takes the workers, the rations and the gear when it leaves', () => {
    const w = ready();
    expect(startExpedition(w.s, w.ctx, 'sinai')).toEqual({ ok: true, why: 'ok' });
    expect(w.s.stock.rations).toBe(40);
    expect(w.s.stock.wood).toBe(10);
    expect(workersAway(w.s)).toBe(30);
    expect(w.s.labour.free).toBe(20);
    expect(w.s.labour.workers).toBe(50);
    expect(w.s.trade.expeditions).toMatchObject([{ dest: 'sinai', daysLeft: 120, workers: 30 }]);
    expect(lastLog(w)).toMatchObject({ key: 'log.expeditionOut', args: { name: 'exp.sinai', days: 120 } });
  });

  it('will not send a second expedition to the same place, or the same workers twice', () => {
    const w = ready();
    w.s.knowledge.known.push('plankBoats');
    Object.assign(w.s.stock, { rations: 1000, wood: 100, linen: 100 });
    startExpedition(w.s, w.ctx, 'sinai');
    w.s.labour.free = 200;
    expect(checkExpedition(w.s, w.ctx, 'sinai').why).toBe('busy');
    w.s.labour.free = 80;
    expect(startExpedition(w.s, w.ctx, 'punt').ok).toBe(true);
    expect(w.s.labour.free).toBe(20);
    expect(workersAway(w.s)).toBe(90);
  });

  it('changes nothing when it cannot go', () => {
    const w = ready();
    w.s.stock.wood = 0;
    const before = JSON.stringify([w.s.stock, w.s.trade, w.s.labour, w.s.rng]);
    expect(startExpedition(w.s, w.ctx, 'sinai').ok).toBe(false);
    expect(JSON.stringify([w.s.stock, w.s.trade, w.s.labour, w.s.rng])).toBe(before);
  });

  describe('coming home', () => {
    /** A generator seed whose first draw falls below (poor) or at or above (full) the chance of a poor return. */
    function seedFor(poor: boolean, chance: number): number {
      for (let seed = 1; seed < 1000; seed++) {
        if (rand({ rng: seed }) < chance === poor) return seed;
      }
      throw new Error('no such seed');
    }

    it('stays away for its days, then brings the workers and the goods home', () => {
      const w = ready();
      w.s.rng = seedFor(false, poorChance(w.s, SINAI));
      startExpedition(w.s, w.ctx, 'sinai');
      runDays(w, SINAI.days - 1, updateTrade);
      expect(workersAway(w.s)).toBe(30);
      expect(w.s.stock.copper).toBe(0);
      expect(w.s.trade.expeditions[0]?.daysLeft).toBe(1);
      runDays(w, 1, updateTrade);
      expect(workersAway(w.s)).toBe(0);
      expect(w.s.trade.expeditions).toEqual([]);
      expect(w.s.stock.copper).toBe(40);
      expect(w.s.events.log.slice(-2)).toMatchObject([
        { key: 'log.expeditionBack', args: { name: 'exp.sinai' } },
        { key: 'log.cargo', args: { n: 40, good: 'good.copper' } },
      ]);
    });

    it('brings half the goods when the journey goes badly', () => {
      const w = ready();
      w.s.rng = seedFor(true, poorChance(w.s, SINAI));
      startExpedition(w.s, w.ctx, 'sinai');
      expect(w.s.trade.expeditions[0]?.outcome).toBe(0.5);
      runDays(w, SINAI.days, updateTrade);
      expect(w.s.stock.copper).toBe(20);
      expect(w.s.events.log.slice(-2)).toMatchObject([
        { key: 'log.expeditionPoor' },
        { key: 'log.cargo', args: { n: 20 } },
      ]);
    });

    it('settles the outcome on the day it leaves, from the seed alone', () => {
      const outcome = (seed: number): number => {
        const w = ready();
        w.s.rng = seed;
        startExpedition(w.s, w.ctx, 'sinai');
        return w.s.trade.expeditions[0]?.outcome ?? 0;
      };
      const chance = SINAI.risk * K.diffFloodSpread[1];
      expect(outcome(seedFor(true, chance))).toBe(0.5);
      expect(outcome(seedFor(false, chance))).toBe(1);
      expect(outcome(12345)).toBe(outcome(12345));
    });

    it('is riskier on hard and safer on gentle', () => {
      const w = ready();
      expect(poorChance(w.s, SINAI)).toBeCloseTo(0.5);
      w.s.difficulty = 'gentle';
      expect(poorChance(w.s, SINAI)).toBeCloseTo(0.3);
      w.s.difficulty = 'hard';
      expect(poorChance(w.s, SINAI)).toBeCloseTo(0.65);
      expect(poorChance(w.s, { ...SINAI, risk: 0.9 })).toBe(1);
    });

    it('counts a poor cargo in whole units', () => {
      expect(expeditionCargo(PUNT, 1)).toEqual([
        ['incense', 40],
        ['gold', 5],
      ]);
      expect(expeditionCargo(PUNT, 0.5)).toEqual([
        ['incense', 20],
        ['gold', 3],
      ]);
    });
  });
});
