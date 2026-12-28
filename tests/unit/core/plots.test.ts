// SPDX-License-Identifier: GPL-3.0-or-later
//
// The plots that fields are laid out in: closed, side by side, of the size that the evidence gives, and
// worked one after the other.
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { updateFarming } from '../../../src/core/farming';
import { ensureCache } from '../../../src/core/pathing';
import { type Plots, plotsOf } from '../../../src/core/plots';
import { CropStage } from '../../../src/core/types';
import { addBuilding, flatMap, land, setFields } from './helpers';

interface Shape {
  wide: number;
  high: number;
  tiles: number;
}

function shapes(plots: Plots, w: number): Shape[] {
  const box = Array.from({ length: plots.count }, () => ({ x0: 1e9, y0: 1e9, x1: -1, y1: -1, tiles: 0 }));
  plots.of.forEach((n, i) => {
    const b = box[n];
    if (!b) throw new Error(`tile ${i} lies in plot ${n}, which does not exist`);
    const x = i % w;
    const y = (i - x) / w;
    b.x0 = Math.min(b.x0, x);
    b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, y);
    b.y1 = Math.max(b.y1, y);
    b.tiles++;
  });
  return box.map((b) => ({ wide: b.x1 - b.x0 + 1, high: b.y1 - b.y0 + 1, tiles: b.tiles }));
}

const SIZE = { w: 88, h: 104 };

describe('the plots of the fields', () => {
  for (const [mission, name] of [
    ['m1', 'the first village'],
    ['m5', 'Giza'],
  ] as const) {
    it(`cover the land of ${name} without a gap, each a plain rectangle`, () => {
      const plots = plotsOf(SIZE, mission);
      expect(plots.of.length).toBe(SIZE.w * SIZE.h);
      for (const s of shapes(plots, SIZE.w)) expect(s.tiles).toBe(s.wide * s.high);
    });

    it(`are worked one after the other in ${name}, every tile once`, () => {
      const plots = plotsOf(SIZE, mission);
      expect(new Set(plots.order).size).toBe(SIZE.w * SIZE.h);
      let changes = 0;
      for (let k = 1; k < plots.order.length; k++) {
        const [a, b] = [plots.order[k - 1] as number, plots.order[k] as number];
        if (plots.of[a] !== plots.of[b]) changes++;
      }
      expect(changes).toBe(plots.count - 1);
    });
  }

  it('are narrow strips from the first towns on, most of them running from the river to the desert', () => {
    const all = shapes(plotsOf(SIZE, 'm5'), SIZE.w);
    const long = all.map((s) => Math.max(s.wide, s.high));
    const narrow = all.map((s) => Math.min(s.wide, s.high));
    expect(Math.min(...narrow)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...narrow)).toBeLessThanOrEqual(5);
    expect(Math.max(...long)).toBeLessThanOrEqual(15);
    const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
    // About 52 by 11 metres.
    expect(mean(long)).toBeGreaterThan(8);
    expect(mean(narrow)).toBeLessThan(3);
    const across = all.filter((s) => s.wide > s.high).length / all.length;
    expect(across).toBeGreaterThan(0.6);
    expect(across).toBeLessThan(0.95);
  });

  it('are small patches of uneven size in the two oldest villages', () => {
    const all = shapes(plotsOf(SIZE, 'm2'), SIZE.w);
    expect(Math.max(...all.map((s) => s.wide))).toBeLessThanOrEqual(5);
    expect(Math.max(...all.map((s) => s.high))).toBeLessThanOrEqual(4);
    expect(new Set(all.map((s) => `${s.wide} by ${s.high}`)).size).toBeGreaterThan(6);
  });

  it('are worked from north to south, but never in one straight line', () => {
    for (const mission of ['m1', 'm5']) {
      const plots = plotsOf(SIZE, mission);
      const south = new Float64Array(plots.count);
      const tiles = new Float64Array(plots.count);
      plots.of.forEach((n, i) => {
        south[n] = (south[n] as number) + Math.floor(i / SIZE.w);
        tiles[n] = (tiles[n] as number) + 1;
      });
      const middle = south.map((sum, n) => sum / (tiles[n] as number));
      // The plots in the order in which they are worked.
      const turns = [...new Set([...plots.order].map((i) => plots.of[i] as number))];
      for (const share of [0.25, 0.5, 0.75]) {
        const at = Math.round(turns.length * share);
        const done = turns.slice(0, at).map((n) => middle[n] as number);
        const waiting = turns.slice(at).map((n) => middle[n] as number);
        const overlap = Math.max(...done) - Math.min(...waiting);
        // Some plot already worked lies well south of one that still waits ...
        expect(overlap).toBeGreaterThan(12);
        // ... but nobody carries grain from the far end of the valley while the near end stands ripe.
        expect(overlap).toBeLessThan(24);
      }
    }
  });

  it('are dug with the hoe in the two oldest villages, and nowhere else', () => {
    const hoed = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'free-large'].filter(
      (m) => plotsOf(SIZE, m).hoed,
    );
    expect(hoed).toEqual(['m1', 'm2']);
  });

  it('stay the same for the same land', () => {
    expect(plotsOf({ ...SIZE }, 'm5')).toBe(plotsOf(SIZE, 'm8'));
    expect(plotsOf(SIZE, 'm1')).not.toBe(plotsOf(SIZE, 'm5'));
  });

  it('are reaped plot after plot: while hands are few, one plot at most stands half cut', () => {
    const l = land(flatMap(40, 30, 30));
    addBuilding(l, 'granary', 0, 0);
    setFields(l.s.map, 4, 6, 35, 27);
    l.s.map.cropStage.forEach((_, i) => {
      if (!l.s.map.crop[i]) return;
      l.s.map.cropStage[i] = CropStage.Ripe;
      l.s.map.cropAge[i] = K.growDays;
      l.s.map.cropYield[i] = 42;
    });
    l.s.capacity = { food: 20000, goods: 2000, bulk: 2000 };
    l.s.day = 250;
    ensureCache(l.s, l.ctx);
    const { of } = plotsOf(l.s.map, l.s.missionId);
    let days = 0;
    for (; days < 60; days++) {
      l.s.day += 1;
      l.s.labour.farmHands = 90;
      updateFarming(l.s, l.ctx);
      const stood = new Set<number>();
      const cut = new Set<number>();
      l.s.map.cropStage.forEach((stage, i) => {
        if (stage === CropStage.Ripe) stood.add(of[i] as number);
        if (stage === CropStage.Stubble) cut.add(of[i] as number);
      });
      expect([...stood].filter((n) => cut.has(n)).length).toBeLessThanOrEqual(1);
      if (stood.size === 0) break;
    }
    expect(days).toBeGreaterThan(5);
    expect(days).toBeLessThan(60);
  });
});
