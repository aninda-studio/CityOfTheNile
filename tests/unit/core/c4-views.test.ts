// SPDX-License-Identifier: GPL-3.0-or-later
//
// The views added for the panels: the past floods, the log, what a call-up costs, why a trade
// partner does not call, and the two things "busy" can mean for an expedition.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { tr } from '../../../src/content/text';
import { applyCommand, checkCommand } from '../../../src/core/commands';
import { K } from '../../../src/core/constants';
import { labourView } from '../../../src/core/selectors';
import { floodBand, floodRecord, logView, tradeView } from '../../../src/core/selectors2';
import type { GameState } from '../../../src/core/types';
import { add, type World, world } from './helpers2';

/** Everything in the state except the map; a view must leave all of it as it was. */
function snapshot(s: GameState): string {
  return JSON.stringify({ ...s, map: null });
}

/** A town with a dock and an office, hands to spare and all that the Sinai expedition asks for. */
function ready(): World {
  const w = world();
  add(w, 'dock', 0, 0);
  add(w, 'expeditionOffice', 10, 0);
  w.s.labour.free = 50;
  w.s.labour.workers = 80;
  Object.assign(w.s.stock, { rations: 1000, wood: 100, linen: 100 });
  return w;
}

describe('flood bands', () => {
  it('names a height by its whole cubits', () => {
    expect([9, 11.99, 12, 12.9, 13.5, 14, 15.2, 16.99, 17, 20].map(floodBand)).toEqual([
      'low',
      'low',
      12,
      12,
      13,
      14,
      15,
      16,
      'high',
      'high',
    ]);
  });

  it('has English for every band', () => {
    for (const band of ['low', 12, 13, 14, 15, 16, 'high']) {
      expect(tr(`flood.band.${band}`)).not.toBe(`flood.band.${band}`);
    }
  });
});

describe('the record of floods', () => {
  it('lists each year that has ended, oldest first, with its band and tone', () => {
    const w = world();
    w.s.flood.history = [11, 13.2, 15.5, 17.4];
    w.s.day = 4 * K.daysPerYear + 5;
    w.s.flood.peak = 14;
    const before = snapshot(w.s);
    expect(floodRecord(w.s, w.ctx)).toEqual([
      { year: 1, peak: 11, band: 'low', tone: 'bad' },
      { year: 2, peak: 13.2, band: 13, tone: 'warn' },
      { year: 3, peak: 15.5, band: 15, tone: 'good' },
      { year: 4, peak: 17.4, band: 'high', tone: 'bad' },
    ]);
    expect(snapshot(w.s)).toBe(before);
  });

  it("keeps this year's height back until the river has reached it", () => {
    const w = world();
    w.s.flood.history = [15];
    w.s.flood.peak = 16.3;
    w.s.day = K.daysPerYear + K.riseEnd - 1;
    expect(floodRecord(w.s, w.ctx).map((f) => f.year)).toEqual([1]);
    w.s.day = K.daysPerYear + K.riseEnd;
    expect(floodRecord(w.s, w.ctx)[1]).toEqual({ year: 2, peak: 16.3, band: 16, tone: 'good' });
    // Long after the water has gone the year still counts, and is never listed twice.
    w.s.day = 2 * K.daysPerYear - 1;
    expect(floodRecord(w.s, w.ctx)).toHaveLength(2);
    w.s.flood.history.push(16.3);
    expect(floodRecord(w.s, w.ctx)).toHaveLength(2);
  });

  it('is filled in by a real game from its first flood on', () => {
    const w = world();
    expect(floodRecord(w.s, w.ctx)).toEqual([]);
  });
});

describe('the log view', () => {
  it('gives the newest events first, each with its date, and counts the older ones', () => {
    const w = world();
    w.s.events.log = [
      { day: 3, key: 'log.one' },
      { day: K.daysPerYear + 40, key: 'log.two', args: { n: 4, good: 'good.grain' } },
      { day: K.daysPerYear + 41, key: 'log.three' },
    ];
    const before = snapshot(w.s);
    const v = logView(w.s, w.ctx, 2);
    expect(v.older).toBe(1);
    expect(v.entries.map((e) => e.line.key)).toEqual(['log.three', 'log.two']);
    expect(v.entries[1].line).toEqual({ key: 'log.two', args: { n: 4, good: 'good.grain' } });
    expect(v.entries[1].date).toMatchObject({ year: 2, month: 1, dayOfMonth: 11 });
    expect(snapshot(w.s)).toBe(before);
  });

  it('hands out copies: changing a line does not change the game', () => {
    const w = world();
    w.s.events.log = [{ day: 1, key: 'log.one', args: { n: 1 } }];
    const line = logView(w.s, w.ctx).entries[0].line;
    if (line.args) line.args.n = 99;
    expect(w.s.events.log[0].args).toEqual({ n: 1 });
  });

  it('lists everything when there is little, and nothing when asked for nothing', () => {
    const w = world();
    w.s.events.log = [{ day: 1, key: 'log.one' }];
    expect(logView(w.s, w.ctx)).toMatchObject({ older: 0, entries: [{ line: { key: 'log.one' } }] });
    expect(logView(w.s, w.ctx, 0)).toEqual({ entries: [], older: 1 });
  });
});

describe('what a call-up costs', () => {
  it('counts the hands at the great works and the rations they eat today', () => {
    const w = world();
    w.s.labour.worksHands = 40;
    const cost = labourView(w.s, w.ctx).callUpCost;
    expect(cost.hands).toBe(40);
    expect(cost.rations).toBeCloseTo(40 * K.rationsPerWorksDay);
    expect(cost.handsPerRation).toBeCloseTo(1 / K.rationsPerWorksDay);
    expect(cost.maatAllYear).toBe(K.callUpAlwaysMaat);
    expect(cost.maatAllYear).toBeLessThan(0);
  });

  it('costs nothing while nobody is called', () => {
    const w = world();
    expect(labourView(w.s, w.ctx).callUpCost).toMatchObject({ hands: 0, rations: 0 });
  });
});

describe('why a trade partner does not call', () => {
  const COAST = { ...CONTENT.missions[0].partners[0], id: 'coast', needsDiscovery: 'plankBoats' as const };
  const coastWorld = (): World => world({ partners: [COAST] });

  it('says there is no dock', () => {
    const w = coastWorld();
    expect(tradeView(w.s, w.ctx).partners[0]).toMatchObject({ open: false, closed: 'noDock', needs: null });
  });

  it('says which boats are not known yet, once a dock stands', () => {
    const w = coastWorld();
    add(w, 'dock', 0, 0);
    expect(tradeView(w.s, w.ctx).partners[0]).toMatchObject({
      open: false,
      closed: 'needsDiscovery',
      needs: 'plankBoats',
    });
  });

  it('says the dock has no workers today', () => {
    const w = coastWorld();
    add(w, 'dock', 0, 0, { active: false });
    w.s.knowledge.known.push('plankBoats');
    expect(tradeView(w.s, w.ctx).partners[0]).toMatchObject({ open: false, closed: 'dockIdle', needs: null });
  });

  it('says nothing of a partner that calls', () => {
    const w = coastWorld();
    add(w, 'dock', 0, 0);
    w.s.knowledge.known.push('plankBoats');
    expect(tradeView(w.s, w.ctx).partners[0]).toMatchObject({ open: true, closed: null, needs: null });
  });
});

describe('an expedition that cannot leave because of its people', () => {
  it('is told apart: too few free workers', () => {
    const w = ready();
    w.s.labour.free = 29;
    expect(checkCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' })).toEqual({
      ok: false,
      why: 'busy',
      busyWith: 'noHands',
    });
    expect(tradeView(w.s, w.ctx).expeditions[0]).toMatchObject({ why: 'busy', busyWith: 'noHands' });
  });

  it('is told apart: already away, however many are free', () => {
    const w = ready();
    expect(applyCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' })).toEqual({ ok: true, why: 'ok' });
    w.s.labour.free = 0;
    const again = { ok: false, why: 'busy', busyWith: 'away' };
    expect(checkCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' })).toEqual(again);
    expect(applyCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' })).toEqual(again);
    expect(tradeView(w.s, w.ctx).expeditions[0]).toMatchObject({ why: 'busy', busyWith: 'away' });
    expect(w.s.trade.expeditions).toHaveLength(1);
  });

  it('leaves every other verdict as it was', () => {
    const w = ready();
    w.s.stock.rations = 0;
    expect(checkCommand(w.s, w.ctx, { t: 'expedition', dest: 'sinai' })).toEqual({
      ok: false,
      why: 'noGoods',
    });
    const view = tradeView(w.s, w.ctx).expeditions[0];
    expect(view.why).toBe('noGoods');
    expect(view.busyWith).toBeUndefined();
    expect(checkCommand(w.s, w.ctx, { t: 'expedition', dest: 'atlantis' })).toEqual({
      ok: false,
      why: 'unknown',
    });
  });

  it('is the same from the check and from the deed', () => {
    const w = ready();
    w.s.labour.free = 10;
    const cmd = { t: 'expedition', dest: 'sinai' } as const;
    expect(applyCommand(w.s, w.ctx, cmd)).toEqual(checkCommand(w.s, w.ctx, cmd));
  });
});
