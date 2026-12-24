// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it, vi } from 'vitest';
import { K } from '../../../src/core/constants';
import { productivity } from '../../../src/core/maat';
import {
  crewsToday,
  deliveredShare,
  haulRate,
  updateMonuments,
  worksDemand,
} from '../../../src/core/monuments';
import type { Building, BuildingId } from '../../../src/core/types';
import { add, fxCount, OUT, runDays, setReach, type World, world } from './helpers2';

vi.mock('../../../src/core/pathing', async (real) =>
  (await import('./helpers2')).fakePathing(await real<typeof import('../../../src/core/pathing')>()),
);

/** The mastaba's stages: pit (no materials), chamber (bricks and wood), superstructure, facade. */
const PIT = 0;
const CHAMBER = 1;
const FACADE = 3;
const MASTABA_CREW = 40;
const WALLS_CREW = 120;

/** A great work just begun, with a store next door unless the test moves it. */
function site(
  w: World,
  type: BuildingId = 'mastaba',
  x = 10,
  y = 10,
  over: Partial<Building> = {},
): Building {
  const b = add(w, type, x, y, { built: 0, staff: 0, stage: 0, stageWork: 0, delivered: {}, ...over });
  setReach(b, 'store', 0);
  return b;
}

/** A settlement with rations to spare and a crew for the great works. */
function works(hands = MASTABA_CREW): World {
  const w = world();
  w.s.labour.worksHands = hands;
  w.s.stock.rations = 5000;
  return w;
}

const day = (w: World) => runDays(w, 1, updateMonuments);

describe('great works: hands', () => {
  it('asks for the full crew of every work under way', () => {
    const w = works();
    expect(worksDemand(w.s, w.ctx)).toBe(0);
    site(w, 'mastaba', 0, 0);
    site(w, 'whiteWalls', 10, 0);
    expect(worksDemand(w.s, w.ctx)).toBe(MASTABA_CREW + WALLS_CREW);
  });

  it('asks for nobody at a work that is switched off or finished', () => {
    const w = works();
    site(w, 'mastaba', 0, 0, { paused: true });
    site(w, 'whiteWalls', 10, 0, { built: 1 });
    add(w, 'storehouse', 20, 0);
    expect(worksDemand(w.s, w.ctx)).toBe(0);
  });

  it('shares the hands between two works by the size of their crews', () => {
    const w = works(80);
    const small = site(w, 'mastaba', 0, 0);
    const large = site(w, 'whiteWalls', 10, 0, { delivered: { mudbrick: 600 } });
    expect(crewsToday(w.s, w.ctx)).toEqual([20, 60]);
    day(w);
    expect(small.staff).toBeCloseTo(20);
    expect(large.staff).toBeCloseTo(60);
    // Both are on a stage with everything on site, so the work done follows the hands.
    expect(small.stageWork).toBeCloseTo(20 * productivity(w.s));
    expect(large.stageWork).toBeCloseTo(60 * productivity(w.s));
  });

  it('never gives a work more than its full crew', () => {
    const w = works(1000);
    site(w, 'mastaba', 0, 0);
    site(w, 'whiteWalls', 10, 0);
    expect(crewsToday(w.s, w.ctx)).toEqual([MASTABA_CREW, WALLS_CREW]);
  });

  it('does nothing without hands', () => {
    const w = works(0);
    const b = site(w);
    day(w);
    expect(b.stageWork).toBe(0);
    expect(w.s.stock.rations).toBe(5000);
    expect(w.s.events.flags.unpaidDay).toBeUndefined();
  });
});

describe('great works: rations', () => {
  it('feeds the crew from the stores', () => {
    const w = works();
    site(w);
    day(w);
    expect(w.s.stock.rations).toBeCloseTo(5000 - MASTABA_CREW * K.rationsPerWorksDay);
    expect(w.s.events.flags.unpaidDay).toBeUndefined();
  });

  it('slows the work and notes the day when there are no rations at all', () => {
    const paid = works();
    const full = site(paid);
    day(paid);
    const unpaid = works();
    unpaid.s.stock.rations = 0;
    const slow = site(unpaid);
    day(unpaid);
    expect(slow.stageWork).toBeCloseTo((full.stageWork ?? 0) * K.unpaidWorkFactor);
    expect(unpaid.s.events.flags.unpaidDay).toBe(unpaid.s.day);
  });

  it('slows the work in step with the share of rations that was paid', () => {
    const w = works();
    w.s.stock.rations = (MASTABA_CREW * K.rationsPerWorksDay) / 2;
    const b = site(w);
    day(w);
    const factor = K.unpaidWorkFactor + (1 - K.unpaidWorkFactor) * 0.5;
    expect(b.stageWork).toBeCloseTo(MASTABA_CREW * productivity(w.s) * factor);
    expect(w.s.stock.rations).toBe(0);
    expect(w.s.events.flags.unpaidDay).toBe(w.s.day);
  });
});

describe('great works: hauling', () => {
  it('cannot haul more than the stores hold', () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER });
    w.s.stock.mudbrick = 5;
    day(w);
    expect(b.delivered?.mudbrick).toBeCloseTo(5);
    expect(w.s.stock.mudbrick).toBe(0);
    expect(b.delivered?.wood ?? 0).toBe(0);
  });

  it('moves so many units for each labour-day when the store is next door', () => {
    const w = works(10);
    const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER });
    w.s.stock.mudbrick = 1000;
    day(w);
    expect(b.delivered?.mudbrick).toBeCloseTo(10 * productivity(w.s) * K.haulPerDay);
  });

  it('hauls less from a distant store, and least with no store in reach', () => {
    const hauled = (dist: number): number => {
      const w = works(10);
      const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER });
      setReach(b, 'store', dist);
      w.s.stock.mudbrick = 1000;
      day(w);
      return b.delivered?.mudbrick ?? 0;
    };
    const near = hauled(0);
    expect(hauled(K.storeNear * 2)).toBeCloseTo(near);
    expect(hauled(K.storeFar * 2)).toBeCloseTo(near * K.storeFarFactor);
    expect(hauled((K.storeNear + K.storeFar) * 2 * 0.5)).toBeCloseTo((near * (1 + K.storeFarFactor)) / 2);
    expect(hauled(OUT)).toBeCloseTo(near * K.storeNone);
  });

  it('hauls faster once the sledge is known', () => {
    const w = works();
    const b = site(w);
    const before = haulRate(w.s, w.ctx, b);
    w.s.knowledge.known.push('sledge');
    expect(haulRate(w.s, w.ctx, b)).toBeCloseTo(before * (1 + K.sledgeBonus));
  });

  it('builds only with the labour left over from hauling', () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER, delivered: { mudbrick: 190, wood: 10 } });
    w.s.stock.mudbrick = 500;
    day(w);
    const labour = MASTABA_CREW * productivity(w.s);
    expect(b.delivered?.mudbrick).toBeCloseTo(200);
    expect(w.s.stock.mudbrick).toBeCloseTo(490);
    expect(b.stageWork).toBeCloseTo(labour - 10 / K.haulPerDay);
  });
});

describe('great works: building', () => {
  it('cannot get ahead of the materials on site', () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER, delivered: { mudbrick: 100, wood: 10 } });
    expect(deliveredShare(b, w.ctx.content.monuments.mastaba!.stages[CHAMBER]!)).toBeCloseTo(0.5);
    runDays(w, 30, updateMonuments);
    // Half the bricks are on site, so half the chamber's 600 labour-days can be done and no more.
    expect(b.stageWork).toBeCloseTo(300);
    expect(b.stage).toBe(CHAMBER);
  });

  it('waits at the end of a stage until everything is delivered', () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER, delivered: { mudbrick: 200 } });
    runDays(w, 30, updateMonuments);
    expect(b.stageWork).toBe(0);
    w.s.stock.wood = 10;
    runDays(w, 30, updateMonuments);
    expect(b.stage).toBe(CHAMBER + 1);
  });

  it('works faster with tools in store, and wears them out', () => {
    const plain = works();
    const a = site(plain);
    day(plain);
    const tooled = works();
    tooled.s.stock.tools = 10;
    const b = site(tooled);
    day(tooled);
    expect(b.stageWork).toBeCloseTo((a.stageWork ?? 0) * (1 + K.toolsBonus));
    expect(tooled.s.stock.tools).toBeCloseTo(10 - K.toolWear * MASTABA_CREW);
  });

  it('builds faster once ramps are known', () => {
    const plain = works();
    const a = site(plain);
    day(plain);
    const ramped = works();
    ramped.s.knowledge.known.push('ramps');
    const b = site(ramped);
    day(ramped);
    expect(b.stageWork).toBeCloseTo((a.stageWork ?? 0) * (1 + K.rampsBonus));
  });

  it('shows overall progress by labour-days', () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, { stage: CHAMBER, delivered: { mudbrick: 200, wood: 10 } });
    day(w);
    // 300 labour-days of pit are behind it, out of 3000 for the whole tomb.
    expect(b.built).toBeCloseTo((300 + (b.stageWork ?? 0)) / 3000);
  });
});

describe('great works: stages and completion', () => {
  it('moves on to the next stage when the work is done', () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, { stage: PIT, stageWork: 290 });
    day(w);
    expect(b.stage).toBe(CHAMBER);
    expect(b.stageWork).toBe(0);
    expect(b.delivered).toEqual({});
    expect(b.built).toBeLessThan(1);
    expect(fxCount(w.s, 'stage')).toBe(1);
    expect(w.s.events.log.at(-1)).toMatchObject({
      key: 'log.stage',
      args: { name: 'b.mastaba', stage: 'stage.mastaba.pit' },
    });
  });

  it("finishes after the last stage and lifts ma'at for good", () => {
    const w = works();
    const b = site(w, 'mastaba', 10, 10, {
      stage: FACADE,
      stageWork: 590,
      delivered: { mudbrick: 200, limestone: 20 },
    });
    expect(w.s.maat.lasting).toBe(0);
    day(w);
    expect(b.built).toBe(1);
    expect(w.s.maat.lasting).toBe(w.ctx.content.monuments.mastaba?.maat);
    expect(fxCount(w.s, 'monument')).toBe(1);
    expect(fxCount(w.s, 'stage')).toBe(0);
    expect(w.s.events.log.at(-1)?.key).toBe('log.monument');
    expect(worksDemand(w.s, w.ctx)).toBe(0);
  });

  it('leaves a finished work alone', () => {
    const w = works();
    site(w, 'mastaba', 10, 10, {
      stage: FACADE,
      stageWork: 590,
      delivered: { mudbrick: 200, limestone: 20 },
    });
    day(w);
    const rations = w.s.stock.rations;
    runDays(w, 5, updateMonuments);
    expect(w.s.maat.lasting).toBe(w.ctx.content.monuments.mastaba?.maat);
    expect(w.s.stock.rations).toBe(rations);
    expect(fxCount(w.s, 'monument')).toBe(1);
  });

  it('builds a whole mastaba from a full store', () => {
    const w = works();
    Object.assign(w.s.stock, { mudbrick: 1000, wood: 10, limestone: 20 });
    const b = site(w);
    let days = 0;
    while (b.built < 1 && days < 400) {
      day(w);
      days += 1;
    }
    expect(b.built).toBe(1);
    expect(fxCount(w.s, 'stage')).toBe(3);
    expect(w.s.stock.mudbrick).toBeCloseTo(0);
    // 3000 labour-days of building and 1030 units to haul, with forty hands.
    expect(days).toBeGreaterThan(3000 / MASTABA_CREW);
    expect(days).toBeLessThan(120);
  });
});
