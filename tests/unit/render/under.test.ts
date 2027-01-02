// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the flood stands under a building: all over it, not at all, or on one side only, where the painter of the water
// lets it end. What stands on the dry side of a wharf must not seem to float.
import { describe, expect, it } from 'vitest';
import { QC } from '../../../src/core/constants';
import { floodReachAt } from '../../../src/core/flood';
import { createMap } from '../../../src/core/map';
import { type Building, type MapState, Terrain } from '../../../src/core/types';
import { WaterEdge } from '../../../src/render/land/edge';
import { CUBIT } from '../../../src/render/land/form';
import {
  DEEP_STEP,
  DEEPEST,
  deepOver,
  depthAt,
  FILM,
  type Flood,
  Footing,
  mostlyDry,
  type Shore,
} from '../../../src/render/scene/under';
import { openTown } from '../life/towns';

const W = 24;

/** The river along the west side; north of row 12 the land lies at 17 cubits, south of it at 9. */
function step(): MapState {
  const map = createMap(W, W);
  for (let y = 0; y < W; y++) map.terrain[y * W] = Terrain.Water;
  for (let i = 0; i < W * W; i++) map.elev[i] = (i < 12 * W ? 17 : 9) * QC;
  map.rev++;
  return map;
}

/** Lets the river stand at a level, as the rules do it. */
function rise(map: MapState, level: number): void {
  map.water.set(floodReachAt(map, level));
  map.waterRev++;
}

const plot = (x: number, y: number, w = 2, h = 2) => ({ x, y, w, h });

/** One footprint, looked at from day to day; `measured` counts how often the ground under it was measured. */
function watched(map: MapState, b: ReturnType<typeof plot>) {
  const footing = new Footing();
  const turns = { left: 100 };
  return {
    footing,
    at(level: number): Flood {
      rise(map, level);
      return footing.look(map, b, level, 0, turns);
    },
    get measured() {
      return 100 - turns.left;
    },
  };
}

describe('the water under a building', () => {
  it('is none where all is dry round it, and nothing has to be measured for that', () => {
    const t = watched(step(), plot(10, 4));
    expect(t.at(12)).toMatchObject({ wet: false, deep: 0, shore: null });
    expect(t.measured).toBe(0);
  });

  it('is one depth where the flood stands well over it and all that is round it', () => {
    const map = step();
    const t = watched(map, plot(10, 18));
    expect(t.at(13)).toMatchObject({ wet: true, deep: deepOver(map, plot(10, 18), 13), shore: null });
    expect(t.measured).toBe(0);
  });

  it('is measured point by point where a side of it stays dry, and lies where it is painted', () => {
    const map = step();
    const b = plot(10, 10, 3, 4);
    const flood = watched(map, b).at(14);
    const { shore } = flood;
    if (!shore) throw new Error('no shore');
    expect(flood.wet).toBe(true);
    expect(shore.dry).toBeGreaterThan(0.3);
    expect(shore.dry).toBeLessThan(0.7);
    const edge = new WaterEdge(map);
    const deep: number[] = [];
    let whole = 0;
    for (let y = 0.125; y < b.h; y += 0.25) {
      for (let x = 0.125; x < b.w; x += 0.25) {
        const painted = Math.min(DEEPEST * DEEP_STEP, edge.depth(b.x + x, b.y + y, 14));
        const shown = depthAt(shore, x, y);
        // Dry where it is painted dry, and nowhere deeper than it is painted.
        expect(shown > 0).toBe(painted >= FILM);
        expect(shown).toBeLessThanOrEqual(Math.max(0, painted) + 1e-6);
        if (shown > 0) deep.push(shown);
        if (y > 3) whole = Math.max(whole, painted - shown);
      }
    }
    // Farther out it is as deep as it is painted.
    expect(whole).toBeLessThan(1e-6);
    expect(flood.deep).toBe(Math.round(deep.reduce((sum, n) => sum + n, 0) / deep.length / DEEP_STEP));
    // The step in the land runs across the middle of it: dry at the northern end, deep at the southern one.
    for (let x = 0.1; x < b.w; x += 0.2) {
      expect(depthAt(shore, x, 0.5)).toBe(0);
      expect(depthAt(shore, x, 3.6)).toBeGreaterThan(3 * CUBIT);
    }
  });

  it('grows deep slowly from the brink, so that it does not cut across what stands there', () => {
    const map = step();
    const b = plot(10, 10, 3, 4);
    const { shore } = watched(map, b).at(14);
    if (!shore) throw new Error('no shore');
    for (let x = 0.125; x < b.w; x += 0.25) {
      const column = Array.from({ length: 16 }, (_, k) => depthAt(shore, x, k / 4 + 0.125));
      const brink = column.findIndex((n) => n > 0);
      expect(brink).toBeGreaterThan(0);
      column.slice(brink).forEach((n, k) => {
        expect(n).toBeLessThanOrEqual((k + 0.5) / 8 + 1e-6);
      });
    }
  });

  it('stands under a half of the dock at Giza in the flood, and leaves the other dry', () => {
    const { state } = openTown('m5');
    const { map } = state;
    const dock = state.buildings.find((b) => b.type === 'dock') as Building;
    const flood = watched(map, dock).at(16.2);
    if (!flood.shore) throw new Error('no shore');
    // Its northern row lies on the bank, where jars and grain are stored; the southern one over the mouth of a side arm.
    expect(depthAt(flood.shore, 1.4, 0.1)).toBe(0);
    expect(depthAt(flood.shore, 1.5, 1.5)).toBeGreaterThan(2 * CUBIT);
    expect(flood.shore.dry).toBeGreaterThan(0.1);
  });

  it('stays in the bed of the river beside a building on the bank until the flood comes', () => {
    const map = step();
    const row = Array.from({ length: 9 }, (_, y) => watched(map, plot(1, y)));
    for (const t of row) {
      for (const level of [3, 6, 8]) expect(t.at(level)).toMatchObject({ wet: false, shore: null });
      expect(t.measured).toBe(0);
    }
    // The bank lies at 17 cubits. Where its edge is hollow the high river wets the side of a building, and no more.
    const wet = row.map((t) => t.at(16.5)).filter((flood) => flood.wet);
    expect(wet.length).toBeGreaterThan(1);
    for (const flood of wet) {
      expect(mostlyDry(flood)).toBe(true);
      for (let y = 0.1; y < 2; y += 0.2) expect(depthAt(flood.shore as Shore, 1.6, y)).toBe(0);
    }
  });

  it('is measured once, however often the river rises and falls, and shown in stages of half a cubit', () => {
    const t = watched(step(), plot(10, 11));
    const names = [12, 12.2, 12.3, 13, 12.2, 12].map((level) => t.at(level).shore?.name);
    expect(t.measured).toBe(1);
    const [low, still, next, high] = names;
    expect(low).toBeDefined();
    expect(still).toBe(low);
    expect(next).not.toBe(low);
    expect(high).not.toBe(next);
    // On the way back the same pictures serve again.
    expect(names.slice(4)).toEqual([still, low]);
  });

  it('is measured again when something was built, and keeps its name where that changed nothing', () => {
    const map = step();
    const t = watched(map, plot(10, 11));
    const before = t.at(13).shore?.name;
    map.rev++;
    expect(t.at(13).shore?.name).toBe(before);
    expect(t.measured).toBe(2);
    for (let x = 0; x < W; x++) map.elev[12 * W + x] = 11 * QC;
    map.rev++;
    const after = t.at(13).shore?.name;
    expect(after).toBeDefined();
    expect(after).not.toBe(before);
  });

  it('waits for its turn to be measured again, but not to be measured at all', () => {
    const map = step();
    rise(map, 13);
    const footing = new Footing();
    const none = { left: 0 };
    const first = { ...footing.look(map, plot(10, 11), 13, 0, none) };
    expect(first.shore).not.toBeNull();
    for (let x = 0; x < W; x++) map.elev[12 * W + x] = 11 * QC;
    map.rev++;
    expect(footing.look(map, plot(10, 11), 13, 0, { left: 0 })).toEqual(first);
    expect(footing.look(map, plot(10, 11), 13, 0, { left: 1 })).not.toEqual(first);
  });

  it('has no two names alike, so that no building is shown with the shore of another', () => {
    const map = step();
    const names = Array.from({ length: 8 }, (_, k) => watched(map, plot(3 + 2 * k, 11)).at(13).shore?.name);
    expect(names).not.toContain(undefined);
    expect(new Set(names).size).toBe(8);
  });
});
