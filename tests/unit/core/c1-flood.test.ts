// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dayOfYear } from '../../../src/core/calendar';
import { K, QC } from '../../../src/core/constants';
import { drawPeak, floodHeights, floodReachAt, newYearFlood, riverLevel } from '../../../src/core/flood';
import { standsInFlood } from '../../../src/core/map';
import { generateMap } from '../../../src/core/mapgen';
import { CropStage, Feature, type MapState, Terrain } from '../../../src/core/types';
import {
  addBuilding,
  addHome,
  bestTime,
  coveredLand,
  FULL_VALLEY,
  flatMap,
  floodDay,
  floodUntil,
  type Land,
  land,
  landMission,
  riverPlain,
  scriptedFlood,
  setFeature,
  setFields,
  setGround,
  startFlood,
  touch,
} from './helpers';

const at = (map: MapState, x: number, y: number): number => y * map.w + x;

/** True if every tile of the rectangle is under water (or none is, for `dry`). */
function allWater(map: MapState, x0: number, y0: number, x1: number, y1: number, want = 1): boolean {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) if (map.water[at(map, x, y)] !== want) return false;
  return true;
}
const allDry = (map: MapState, x0: number, y0: number, x1: number, y1: number): boolean =>
  allWater(map, x0, y0, x1, y1, 0);

describe('the river level over a year', () => {
  for (const [name, peak] of [
    ['low', 12],
    ['ordinary', 16],
    ['high', 19.5],
  ] as const) {
    it(`rises, stands and falls in a ${name} year`, () => {
      for (let doy = 0; doy < K.daysPerYear; doy++) {
        const level = riverLevel(peak, doy);
        expect(level).toBeGreaterThanOrEqual(K.lowWater);
        expect(level).toBeLessThanOrEqual(peak);
        if (doy <= K.riseStart || doy >= K.fallEnd) expect(level).toBe(K.lowWater);
        if (doy >= K.riseEnd && doy <= K.fallStart) expect(level).toBe(peak);
        if (doy > K.riseStart && doy < K.riseEnd) expect(level).toBeGreaterThan(riverLevel(peak, doy - 1));
        if (doy > K.fallStart && doy <= K.fallEnd) expect(level).toBeLessThan(riverLevel(peak, doy - 1));
      }
    });
  }

  it('is half-way up at the middle of the rise and of the fall', () => {
    const half = (K.lowWater + 16) / 2;
    expect(riverLevel(16, (K.riseStart + K.riseEnd) / 2)).toBeCloseTo(half, 6);
    expect(riverLevel(16, (K.fallStart + K.fallEnd) / 2)).toBeCloseTo(half, 6);
  });

  it('rises gently at first and fastest in the middle', () => {
    const firstDay = riverLevel(16, K.riseStart + 1) - riverLevel(16, K.riseStart);
    const mid = Math.floor((K.riseStart + K.riseEnd) / 2);
    const middleDay = riverLevel(16, mid + 1) - riverLevel(16, mid);
    expect(firstDay).toBeLessThan(0.05);
    expect(middleDay).toBeGreaterThan(0.3);
  });
});

describe('drawing the peak', () => {
  it("uses the mission's script while it lasts, then draws", () => {
    const l = land(riverPlain(4, 4, 12), scriptedFlood(11.5, 18));
    expect(drawPeak(l.s, l.ctx, 1)).toBe(11.5);
    expect(drawPeak(l.s, l.ctx, 2)).toBe(18);
    const rngBefore = l.s.rng;
    const drawn = drawPeak(l.s, l.ctx, 3);
    expect(l.s.rng).not.toBe(rngBefore);
    expect(drawn).toBeGreaterThanOrEqual(K.floodMin);
    expect(drawn).toBeLessThanOrEqual(K.floodMax);
  });

  it('keeps to the limits and to tenths of a cubit, and gives the same peaks for the same seed', () => {
    const wild = landMission({ flood: { mean: 16, spread: 6 } });
    const a = land(riverPlain(4, 4, 12), wild, 99);
    const b = land(riverPlain(4, 4, 12), wild, 99);
    let low = 99;
    let high = 0;
    for (let year = 1; year <= 300; year++) {
      const peak = drawPeak(a.s, a.ctx, year);
      expect(drawPeak(b.s, b.ctx, year)).toBe(peak);
      expect(Math.abs(peak * 10 - Math.round(peak * 10))).toBeLessThan(1e-9);
      low = Math.min(low, peak);
      high = Math.max(high, peak);
    }
    expect(low).toBe(K.floodMin);
    expect(high).toBe(K.floodMax);
  });

  it('spreads the peaks more widely on harder settings', () => {
    const spreadOf = (difficulty: 'gentle' | 'standard' | 'hard'): number => {
      const l = land(riverPlain(4, 4, 12), landMission(), 5, difficulty);
      let sum = 0;
      let squares = 0;
      const years = 2000;
      for (let year = 1; year <= years; year++) {
        const d = drawPeak(l.s, l.ctx, year) - 16;
        sum += d;
        squares += d * d;
      }
      expect(Math.abs(sum / years)).toBeLessThan(0.15);
      return Math.sqrt(squares / years);
    };
    const gentle = spreadOf('gentle');
    const standard = spreadOf('standard');
    const hard = spreadOf('hard');
    expect(gentle).toBeLessThan(standard);
    expect(standard).toBeLessThan(hard);
    expect(standard).toBeGreaterThan(1.3);
    expect(standard).toBeLessThan(1.9);
  });
});

describe('how the water spreads', () => {
  it('covers ground below the level and no higher', () => {
    // River, then land in steps of 12, 14, 16 and 18 cubits.
    const map = riverPlain(9, 4, 12);
    setGround(map, 3, 0, 4, 3, 14);
    setGround(map, 5, 0, 6, 3, 16);
    setGround(map, 7, 0, 8, 3, 18);
    const l = land(map, scriptedFlood(16.5));
    startFlood(l, 16.5);
    expect(coveredLand(map)).toBe(0);
    floodUntil(l, K.riseEnd);
    expect(allWater(map, 0, 0, 6, 3)).toBe(true);
    expect(allDry(map, 7, 0, 8, 3)).toBe(true);
    floodUntil(l, K.fallEnd);
    expect(coveredLand(map)).toBe(0);
    // The river itself is always water.
    expect(allWater(map, 0, 0, 0, 3)).toBe(true);
  });

  it('does not cover ground that stands exactly at the level', () => {
    const map = riverPlain(4, 3, 16);
    expect(floodReachAt(map, 16).reduce((a, b) => a + b, 0)).toBe(3);
    expect(floodReachAt(map, 16.25).reduce((a, b) => a + b, 0)).toBe(12);
  });

  it('cannot reach low ground behind higher ground', () => {
    const map = riverPlain(9, 4, 12);
    setGround(map, 4, 0, 4, 3, 17);
    const reach = floodReachAt(map, 16);
    expect(reach[at(map, 3, 1)]).toBe(1);
    expect(reach[at(map, 4, 1)]).toBe(0);
    expect(reach[at(map, 6, 1)]).toBe(0);
    // One gap in the ridge lets the water round.
    setGround(map, 4, 3, 4, 3, 12);
    expect(floodReachAt(map, 16)[at(map, 6, 1)]).toBe(1);
  });

  it('passes under buildings', () => {
    const map = riverPlain(8, 3, 12);
    const l = land(map, scriptedFlood(16));
    // A row of homes right across the strip does not shelter the land behind.
    for (let y = 0; y < 3; y++) addBuilding(l, 'well', 3, y);
    startFlood(l, 16, K.riseEnd);
    expect(allWater(map, 1, 0, 7, 2)).toBe(true);
  });

  it('keeps a basin behind a dike dry until the dike is breached', () => {
    const map = riverPlain(12, 6, 12);
    setFeature(map, 4, 0, 4, 5, Feature.Dike);
    const top = 12 + K.dikeHeight;

    // A flood just under the top of the dike: the basin stays dry all year and the dike is unharmed.
    const safe = land(map, scriptedFlood(top - 0.1));
    startFlood(safe, top - 0.1);
    for (let day = 1; day < K.daysPerYear; day++) {
      floodDay(safe);
      expect(allDry(map, 4, 0, 11, 5)).toBe(true);
    }
    expect(allWater(map, 1, 0, 3, 5, 0)).toBe(true);
    expect(safe.s.flood.lastReport?.dikesBreached).toBe(0);
    for (let y = 0; y < 6; y++) expect(map.dikeHp[at(map, 4, y)]).toBe(100);

    // A flood that stands exactly at the top: the dike holds at first, wears, and then gives way.
    const map2 = riverPlain(12, 6, 12);
    setFeature(map2, 4, 0, 4, 5, Feature.Dike);
    const brim = land(map2, scriptedFlood(top));
    startFlood(brim, top);
    let breachDay = -1;
    let firstStrain = -1;
    for (let day = 1; day <= K.fallStart; day++) {
      const before = map2.dikeHp[at(map2, 4, 2)];
      floodDay(brim);
      const after = map2.dikeHp[at(map2, 4, 2)];
      if (after < before && firstStrain < 0) firstStrain = day;
      if (after === 0 && before > 0) breachDay = day;
      // The basin is dry up to and including the day of the breach, and under water from the next.
      const dry = breachDay < 0 || day === breachDay;
      expect(allDry(map2, 5, 0, 11, 5)).toBe(dry);
      expect(allWater(map2, 5, 0, 11, 5)).toBe(!dry);
    }
    expect(firstStrain).toBe(K.riseEnd);
    expect(breachDay - firstStrain).toBe(Math.ceil(100 / K.dikeBreachDamage) - 1);
    expect(brim.s.flood.tally.dikesBreached).toBe(6);
    // The breach is marked for the builders to raise again.
    expect(map2.plan[at(map2, 4, 2)]).toBe(Feature.Dike);
    expect(map2.planWork[at(map2, 4, 2)]).toBe(K.dikeWork * 10);
  });

  it('lets a flood over the top of a dike, and through a breach until it is mended', () => {
    const map = riverPlain(12, 6, 12);
    setFeature(map, 4, 0, 4, 5, Feature.Dike);
    const top = 12 + K.dikeHeight;
    const l = land(map, scriptedFlood(top + 1, 14, 14));
    startFlood(l, top + 1);
    // Water goes over the top as soon as the river stands higher, and wears the dike away.
    while (l.s.flood.level <= top) {
      expect(allDry(map, 5, 0, 11, 5)).toBe(true);
      floodDay(l);
    }
    expect(allWater(map, 1, 0, 11, 5)).toBe(true);
    floodUntil(l, K.fallEnd + 1);
    expect(l.s.flood.lastReport?.dikesBreached).toBe(6);
    expect(map.dikeHp[at(map, 4, 2)]).toBe(0);
    // Next year's modest flood walks in through the breach.
    floodUntil(l, K.riseEnd);
    expect(l.s.flood.peak).toBe(14);
    expect(allWater(map, 5, 0, 11, 5)).toBe(true);
    // Mended, the dike keeps the same flood out the year after.
    floodUntil(l, 0);
    map.dikeHp.fill(100);
    map.plan.fill(0);
    touch(map);
    floodUntil(l, K.riseEnd);
    expect(allWater(map, 1, 0, 3, 5)).toBe(true);
    expect(allDry(map, 4, 0, 11, 5)).toBe(true);
  });

  it('holds water inside a basin too: a dike works in both directions', () => {
    // A dike with no water against it and the river below its top is never worn.
    const map = riverPlain(10, 4, 20);
    setFeature(map, 5, 0, 5, 3, Feature.Dike);
    const l = land(map, scriptedFlood(21));
    startFlood(l, 21, K.fallEnd);
    expect(map.dikeHp[at(map, 5, 1)]).toBe(100);
  });

  it('carries water along a canal to a far field', () => {
    const build = (): MapState => {
      const map = riverPlain(12, 5, 12);
      setGround(map, 4, 0, 6, 4, 19); // a ridge the flood cannot cross
      setGround(map, 7, 0, 11, 4, 13); // the far field
      return map;
    };
    const plain = build();
    const without = land(plain, scriptedFlood(16));
    startFlood(without, 16, K.riseEnd);
    expect(allWater(plain, 1, 0, 3, 4)).toBe(true);
    expect(allDry(plain, 4, 0, 11, 4)).toBe(true);

    const cut = build();
    setFeature(cut, 1, 2, 6, 2, Feature.Canal);
    const withCanal = land(cut, scriptedFlood(16));
    startFlood(withCanal, 16, K.riseEnd);
    expect(allWater(cut, 7, 0, 11, 4)).toBe(true);
    // The canal runs full, but the ridge beside it stands dry.
    expect(allWater(cut, 4, 2, 6, 2)).toBe(true);
    expect(allDry(cut, 4, 0, 6, 1)).toBe(true);
    expect(allDry(cut, 4, 3, 6, 4)).toBe(true);
    // The far field is soaked like any flooded land.
    expect(cut.wet[at(cut, 9, 0)]).toBeGreaterThan(0);
    expect(cut.floodDays[at(cut, 9, 0)]).toBeGreaterThan(0);
  });

  it('does not let a canal lift water above the river', () => {
    // The bed of a canal through ground at 24 cubits lies at 18: too high for a flood of 16.
    const map = riverPlain(10, 3, 12);
    setGround(map, 4, 0, 6, 2, 24);
    setFeature(map, 1, 1, 6, 1, Feature.Canal);
    expect(floodReachAt(map, 16)[at(map, 8, 1)]).toBe(0);
    expect(floodReachAt(map, 18.25)[at(map, 8, 1)]).toBe(1);
  });

  it('bumps the water revision only when the water changes', () => {
    const map = riverPlain(6, 3, 12);
    const l = land(map, scriptedFlood(16));
    startFlood(l, 16);
    const quiet = map.waterRev;
    floodDay(l);
    floodDay(l);
    expect(map.waterRev).toBe(quiet);
    floodUntil(l, K.riseEnd);
    const risen = map.waterRev;
    expect(risen).toBeGreaterThan(quiet);
    floodDay(l);
    expect(map.waterRev).toBe(risen);
  });

  it('gives the same answer as a plain breadth-first fill on any map', async () => {
    const tile = fc.record({
      height: fc.integer({ min: 0, max: 100 }),
      kind: fc.constantFrom('land', 'land', 'land', 'land', 'water', 'dike', 'breach', 'canal'),
    });
    const world = fc.tuple(fc.integer({ min: 2, max: 9 }), fc.integer({ min: 2, max: 9 })).chain(([w, h]) =>
      fc.record({
        w: fc.constant(w),
        h: fc.constant(h),
        tiles: fc.array(tile, { minLength: w * h, maxLength: w * h }),
        level: fc.integer({ min: 1, max: 90 }),
      }),
    );
    await fc.assert(
      fc.property(world, ({ w, h, tiles, level }) => {
        const map = flatMap(w, h, 0);
        tiles.forEach((t, i) => {
          map.elev[i] = t.height;
          if (t.kind === 'water') map.terrain[i] = Terrain.Water;
          if (t.kind === 'dike' || t.kind === 'breach') map.feature[i] = Feature.Dike;
          if (t.kind === 'dike') map.dikeHp[i] = 100;
          if (t.kind === 'canal') map.feature[i] = Feature.Canal;
        });
        touch(map);
        expect(Array.from(floodReachAt(map, level / QC))).toEqual(plainFill(map, level));
      }),
      { numRuns: 300 },
    );
  });
});

/** The fill exactly as the design words it, written the slow and obvious way. */
function plainFill(map: MapState, level: number): number[] {
  const barrier = (i: number): number => {
    if (map.terrain[i] === Terrain.Water) return 0;
    if (map.feature[i] === Feature.Dike && map.dikeHp[i] > 0) return map.elev[i] + K.dikeHeight * QC;
    if (map.feature[i] === Feature.Canal) return Math.max(0, map.elev[i] - K.canalBed * QC);
    return map.elev[i];
  };
  const covered = new Array<number>(map.w * map.h).fill(0);
  const queue: number[] = [];
  for (let i = 0; i < covered.length; i++) {
    if (map.terrain[i] === Terrain.Water) {
      covered[i] = 1;
      queue.push(i);
    }
  }
  while (queue.length > 0) {
    const i = queue.shift() as number;
    const x = i % map.w;
    const y = Math.floor(i / map.w);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
      const j = ny * map.w + nx;
      if (covered[j] === 1 || barrier(j) >= level) continue;
      covered[j] = 1;
      queue.push(j);
    }
  }
  return covered;
}

describe('flood queries for the map lenses', () => {
  it('tells the lowest whole flood that covers each tile', () => {
    const map = riverPlain(8, 2, 12);
    setGround(map, 1, 0, 1, 1, 7); // lower than any flood: the lowest flood covers it
    setGround(map, 3, 0, 3, 1, 15.5); // a low ridge
    setGround(map, 6, 0, 6, 1, 20.75);
    setGround(map, 7, 0, 7, 1, 21); // beyond the highest flood
    const heights = floodHeights(map);
    expect(heights[at(map, 0, 0)]).toBe(K.floodMin);
    expect(heights[at(map, 1, 0)]).toBe(K.floodMin);
    expect(heights[at(map, 2, 0)]).toBe(13);
    expect(heights[at(map, 3, 0)]).toBe(16);
    // Low ground behind the ridge floods only when the ridge does.
    expect(heights[at(map, 4, 0)]).toBe(16);
    expect(heights[at(map, 6, 0)]).toBe(21);
    expect(heights[at(map, 7, 0)]).toBe(255);
    // The answer agrees with the reach at every whole height.
    for (let c = K.floodMin; c <= K.floodMax; c++) {
      const reach = floodReachAt(map, c);
      for (let i = 0; i < reach.length; i++) expect(reach[i] === 1).toBe(heights[i] <= c);
    }
  });

  it('keeps its answer until the map changes', () => {
    const map = riverPlain(6, 2, 12);
    const first = floodHeights(map);
    expect(floodHeights(map)).toBe(first);
    setFeature(map, 2, 0, 2, 1, Feature.Dike);
    expect(floodHeights(map)[at(map, 4, 0)]).toBe(12 + K.dikeHeight + 1);
  });

  it('answers a reach query without changing anything', () => {
    const map = riverPlain(6, 3, 12);
    const l = land(map, scriptedFlood(16));
    startFlood(l, 16);
    const rev = map.waterRev;
    const water = Array.from(map.water);
    const reach = floodReachAt(map, 18);
    expect(reach.reduce((a, b) => a + b, 0)).toBe(18);
    expect(Array.from(map.water)).toEqual(water);
    expect(map.waterRev).toBe(rev);
    expect(l.s.flood.level).toBe(K.lowWater);
  });
});

describe('moisture', () => {
  it('soaks flooded soil day by day and leaves dry soil alone', () => {
    const map = riverPlain(8, 2, 12);
    setGround(map, 5, 0, 7, 1, 19);
    const l = land(map, scriptedFlood(16));
    const low = at(map, 2, 0);
    const high = at(map, 6, 0);
    startFlood(l, 16);
    let days = 0;
    while (dayOfYear(l.s.day) < K.fallEnd) {
      floodDay(l);
      if (map.water[low] === 1) {
        days++;
        expect(map.wet[low]).toBe(Math.min(100, days * K.soakPerDay));
        expect(map.floodDays[low]).toBe(days);
      }
    }
    expect(days).toBeGreaterThan(30);
    // Soaked through long before the water left, and only a little drier since.
    expect(100 / K.soakPerDay).toBeLessThan(days);
    expect(map.wet[low]).toBeGreaterThan(80);
    expect(map.wet[high]).toBe(0);
    expect(map.floodDays[high]).toBe(0);
  });

  it('soaks no faster a field that was damp already, and never past full', () => {
    const map = riverPlain(8, 2, 12);
    const l = land(map, scriptedFlood(16));
    const damp = at(map, 2, 0);
    const full = at(map, 3, 0);
    startFlood(l, 16);
    while (map.water[damp] === 0) floodDay(l);
    map.wet[damp] = 62;
    map.wet[full] = 99;
    floodDay(l);
    expect(map.wet[damp]).toBe(62 + K.soakPerDay);
    expect(map.wet[full]).toBe(100);
    floodDay(l);
    expect(map.wet[full]).toBe(100);
  });

  it('wets through, on a valley as the game makes it, every field an ordinary flood covers', () => {
    const map = generateMap(FULL_VALLEY, 11);
    const l = land(map, scriptedFlood(15));
    startFlood(l, 15);
    floodUntil(l, K.fallEnd + 1);
    let covered = 0;
    let dryCrest = 0;
    for (let i = 0; i < map.terrain.length; i++) {
      if (map.terrain[i] !== Terrain.Soil) continue;
      if (map.floodDays[i] === 0) {
        // The bank's crest, the mound and the rises stood above the water and are as dry as before.
        expect(map.wet[i]).toBe(0);
        dryCrest += 1;
        continue;
      }
      covered += 1;
      // Covered for the days the river holds its height at least: wet enough for a full crop.
      expect(map.floodDays[i]).toBeGreaterThanOrEqual(K.fallStart - K.riseEnd);
      expect(map.wet[i]).toBeGreaterThanOrEqual(K.sowMoisture);
    }
    expect(covered).toBeGreaterThan(1500);
    expect(dryCrest).toBeGreaterThan(300);
  });

  it('lets the soil dry slowly once the water has gone', () => {
    const map = riverPlain(6, 2, 12);
    const l = land(map, scriptedFlood(16));
    const i = at(map, 3, 0);
    startFlood(l, 16);
    floodUntil(l, K.riseEnd);
    while (map.water[i] === 1) floodDay(l);
    expect(map.wet[i]).toBeGreaterThanOrEqual(99);
    const start = map.wet[i];
    for (let day = 0; day < 100; day++) floodDay(l);
    expect(Math.abs(start - map.wet[i] - 100 * K.wetDecay)).toBeLessThanOrEqual(1);
    // Still damp enough to sow well into Peret, as the farming rules expect.
    expect(dayOfYear(l.s.day)).toBeGreaterThan(180);
    expect(map.wet[i]).toBeGreaterThanOrEqual(K.sowMoisture);
    // Left dry for long enough, the soil ends bone dry and stays there.
    const high = at(map, 5, 1);
    map.wet[high] = 30;
    map.elev[high] = 25 * QC;
    touch(map);
    for (let day = 0; day < 100; day++) floodDay(l);
    expect(map.wet[high]).toBe(0);
  });

  it('moistens the ground beside a canal in flow, and changes nothing else in it', () => {
    const map = riverPlain(14, 9, 12);
    setGround(map, 3, 0, 13, 8, 19);
    setFeature(map, 1, 4, 10, 4, Feature.Canal);
    const l = land(map, scriptedFlood(16));
    const beside = at(map, 8, 4 - K.canalSeep);
    const corner = at(map, 10 + K.canalSeep, 4 + K.canalSeep);
    const beyond = at(map, 8, 4 - K.canalSeep - 1);
    startFlood(l, 16);
    floodUntil(l, K.riseEnd);
    expect(map.water[at(map, 8, 4)]).toBe(1);
    expect(map.water[beside]).toBe(0);
    expect(map.wet[beside]).toBe(80);
    expect(map.wet[corner]).toBe(80);
    expect(map.wet[beyond]).toBe(0);
    // The ground beside the canal is damp, not flooded: no day under water is counted for it.
    expect(map.floodDays[beside]).toBe(0);
    // Damp enough for a full crop, and it stays so for as long as the canal runs.
    floodDay(l);
    expect(map.wet[beside]).toBe(80);
  });

  it('keeps the soil round a working shaduf damp enough to sow', () => {
    const map = riverPlain(16, 12, 19);
    const l = land(map, scriptedFlood(12));
    const shaduf = addBuilding(l, 'shaduf', 6, 5);
    const idle = addBuilding(l, 'shaduf', 13, 2, { active: false });
    startFlood(l, 12, 150);
    const near = at(map, 6 + K.shadufRadius, 5 - K.shadufRadius);
    const far = at(map, 6 + shaduf.w + K.shadufRadius, 5);
    expect(map.wet[near]).toBe(K.shadufWet);
    expect(map.wet[far]).toBe(0);
    expect(map.wet[at(map, idle.x + 1, idle.y)]).toBe(0);
  });

  it('loses whatever stands on a field that goes under water, down to the stubble, and counts what was ripe', () => {
    const map = riverPlain(8, 2, 12);
    setGround(map, 5, 0, 7, 1, 19);
    setFields(map, 1, 0, 7, 0);
    const l = land(map, scriptedFlood(16));
    startFlood(l, 16);
    const stages = [CropStage.Sown, CropStage.Growing, CropStage.Ripe, CropStage.Stubble];
    stages.forEach((stage, k) => {
      map.cropStage[at(map, 1 + k, 0)] = stage;
      map.cropYield[at(map, 1 + k, 0)] = 40;
    });
    map.cropStage[at(map, 6, 0)] = CropStage.Growing;
    const rev = map.cropRev;
    floodUntil(l, K.riseEnd);
    for (let k = 0; k < stages.length; k++) {
      expect(map.cropStage[at(map, 1 + k, 0)]).toBe(CropStage.Empty);
      expect(map.cropAge[at(map, 1 + k, 0)]).toBe(0);
      expect(map.cropYield[at(map, 1 + k, 0)]).toBe(0);
    }
    expect(l.s.flood.tally.ripeLost).toBe(1);
    // The field on high ground is untouched, and all of them are still fields.
    expect(map.cropStage[at(map, 6, 0)]).toBe(CropStage.Growing);
    expect(map.crop[at(map, 1, 0)]).not.toBe(0);
    expect(map.cropRev).toBeGreaterThan(rev);
  });
});

describe('buildings and stores under water', () => {
  /** A plain at 12 cubits with the flood standing at its peak of 16; nothing built yet. */
  function flooded(): Land {
    const map = riverPlain(14, 10, 12);
    setGround(map, 10, 0, 13, 9, 19);
    const l = land(map, scriptedFlood(16));
    startFlood(l, 16, K.riseEnd);
    return l;
  }

  it('wears an ordinary building down a little every day', () => {
    const l = flooded();
    const low = addHome(l, 2, 2);
    const high = addHome(l, 11, 2);
    floodDay(l);
    expect(low.hp).toBe(100 - K.floodDamagePerDay);
    expect(high.hp).toBe(100);
    floodDay(l);
    expect(low.hp).toBe(100 - 2 * K.floodDamagePerDay);
    // One building damaged, however many days it stands in the water.
    expect(l.s.flood.tally.buildingsDamaged).toBe(1);
  });

  it('damages a building with only one tile in the water, and a half-built one', () => {
    const l = flooded();
    const edge = addHome(l, 9, 4);
    const site = addBuilding(l, 'granary', 2, 2, { built: 0.4, active: false });
    floodDay(l);
    expect(edge.hp).toBe(100 - K.floodDamagePerDay);
    expect(site.hp).toBe(100 - K.floodDamagePerDay);
  });

  it('spares buildings that are made for the water', () => {
    const l = flooded();
    const fishery = addBuilding(l, 'fishery', 1, 1);
    const dock = addBuilding(l, 'dock', 1, 4);
    for (let day = 0; day < 10; day++) floodDay(l);
    expect(fishery.hp).toBe(100);
    expect(dock.hp).toBe(100);
    expect(l.s.flood.tally.buildingsDamaged).toBe(0);
  });

  it('spares every building whose place is the bank, whether or not its table entry says so', () => {
    const l = flooded();
    // A brickyard and a reed cutter must stand by the water, which rises over them every year.
    const brickyard = addBuilding(l, 'brickyard', 1, 1);
    const reedCutter = addBuilding(l, 'reedCutter', 1, 4);
    for (let day = 0; day < 10; day++) floodDay(l);
    expect(standsInFlood(l.ctx.content.buildings.brickyard)).toBe(true);
    expect(standsInFlood(l.ctx.content.buildings.reedCutter)).toBe(true);
    expect(standsInFlood(l.ctx.content.buildings.house)).toBe(false);
    expect(standsInFlood(l.ctx.content.buildings.granary)).toBe(false);
    expect(brickyard.hp).toBe(100);
    expect(reedCutter.hp).toBe(100);
    expect(l.s.flood.tally.buildingsDamaged).toBe(0);
  });

  it('destroys a building whose condition reaches zero and turns its people out', () => {
    const l = flooded();
    const home = addHome(l, 2, 2, 4);
    const tile = at(l.s.map, 2, 2);
    const days = Math.ceil(100 / K.floodDamagePerDay);
    for (let day = 0; day < days - 1; day++) floodDay(l);
    expect(l.s.buildings).toContain(home);
    expect(l.s.fx.some((f) => f.k === 'destroyed')).toBe(false);
    const rev = l.s.map.rev;
    floodDay(l);
    expect(l.s.buildings).not.toContain(home);
    expect(l.s.map.bld[tile]).toBe(0);
    expect(l.s.map.rev).toBeGreaterThan(rev);
    expect(l.s.people).toBe(0);
    expect(l.s.homeless).toBe(4);
    expect(l.s.flood.tally.buildingsLost).toBe(1);
    const fx = l.s.fx.filter((f) => f.k === 'destroyed');
    expect(fx).toHaveLength(1);
    expect(l.s.map.bld[tile]).toBe(0);
    // The effect points at a tile the building stood on.
    const where = fx[0].k === 'destroyed' ? fx[0].tile : -1;
    expect([tile, tile + 1, tile + l.s.map.w, tile + l.s.map.w + 1]).toContain(where);
  });

  it('removes several lost buildings on the same day without skipping any', () => {
    const l = flooded();
    const homes = [addHome(l, 1, 1), addHome(l, 4, 1), addHome(l, 1, 4), addHome(l, 4, 4)];
    const dry = addHome(l, 11, 6);
    for (let day = 0; day < Math.ceil(100 / K.floodDamagePerDay); day++) floodDay(l);
    for (const home of homes) expect(l.s.buildings).not.toContain(home);
    expect(l.s.buildings).toEqual([dry]);
    expect(l.s.flood.tally.buildingsLost).toBe(4);
    expect(l.s.homeless).toBe(16);
  });

  it('batters the town centre without sweeping it away', () => {
    const l = flooded();
    const centre = addBuilding(l, 'townCentre', 3, 3);
    for (let day = 0; day < 16; day++) floodDay(l);
    expect(l.s.buildings).toContain(centre);
    expect(centre.hp).toBeGreaterThan(0);
    expect(centre.hp).toBeLessThan(50);
  });

  it('spoils a share of what a flooded store holds', () => {
    const l = flooded();
    const granary = addBuilding(l, 'granary', 2, 2);
    const room = l.ctx.content.buildings.granary.storage?.food ?? 0;
    l.s.capacity.food = room;
    l.s.stock.grain = 200;
    l.s.stock.fish = 40;
    l.s.stock.pottery = 30;
    floodDay(l);
    // The only granary holds all the food, so it loses the full share of every food.
    expect(l.s.stock.grain).toBeCloseTo(200 * (1 - K.floodStoreLoss), 9);
    expect(l.s.stock.fish).toBeCloseTo(40 * (1 - K.floodStoreLoss), 9);
    expect(l.s.stock.pottery).toBe(30);
    expect(l.s.flood.tally.foodLost).toBeCloseTo(240 * K.floodStoreLoss, 9);
    expect(granary.hp).toBe(100 - K.floodDamagePerDay);
  });

  it('spoils only the flooded store’s share when there are others', () => {
    const l = flooded();
    addBuilding(l, 'granary', 2, 2);
    addBuilding(l, 'granary', 10, 6);
    const room = l.ctx.content.buildings.granary.storage?.food ?? 0;
    l.s.capacity.food = room * 2;
    l.s.stock.grain = 200;
    floodDay(l);
    expect(l.s.stock.grain).toBeCloseTo(200 * (1 - K.floodStoreLoss / 2), 9);
  });

  it('spoils goods and heavy materials in a flooded storehouse, but no food', () => {
    const l = flooded();
    addBuilding(l, 'storehouse', 2, 2);
    const storage = l.ctx.content.buildings.storehouse.storage ?? {};
    l.s.capacity.goods = storage.goods ?? 0;
    l.s.capacity.bulk = storage.bulk ?? 0;
    l.s.capacity.food = 600;
    l.s.stock.grain = 100;
    l.s.stock.pottery = 50;
    l.s.stock.mudbrick = 80;
    floodDay(l);
    expect(l.s.stock.grain).toBe(100);
    expect(l.s.stock.pottery).toBeCloseTo(50 * (1 - K.floodStoreLoss), 9);
    expect(l.s.stock.mudbrick).toBeCloseTo(80 * (1 - K.floodStoreLoss), 9);
    expect(l.s.flood.tally.foodLost).toBe(0);
    for (const good in l.s.stock) expect(l.s.stock[good as 'grain']).toBeGreaterThanOrEqual(0);
  });
});

describe('the flood year', () => {
  it('reports on the flood the day after the river is back at low water', () => {
    const map = riverPlain(12, 6, 12);
    setGround(map, 6, 0, 6, 5, 19); // a ridge
    setFields(map, 1, 0, 3, 3); // 12 fields the flood reaches
    setFields(map, 8, 0, 10, 1); // 6 fields behind the ridge
    const l = land(map, scriptedFlood(16));
    const home = addHome(l, 4, 4);
    startFlood(l, 16);
    const seen: Record<string, number> = {};
    while (dayOfYear(l.s.day) <= K.fallEnd) {
      expect(l.s.flood.lastReport).toBeNull();
      l.s.fx.length = 0;
      floodDay(l);
      for (const f of l.s.fx) seen[f.k] = dayOfYear(l.s.day);
    }
    expect(seen.floodStart).toBe(K.riseStart);
    expect(seen.floodPeak).toBe(K.riseEnd);
    expect(seen.floodEnd).toBe(K.fallEnd + 1);
    expect(l.s.buildings).not.toContain(home);
    expect(l.s.flood.lastReport).toEqual({
      year: 1,
      peak: 16,
      fieldsWatered: 12,
      fieldsDry: 6,
      buildingsDamaged: 1,
      buildingsLost: 1,
      dikesBreached: 0,
      foodLost: 0,
    });
    const keys = l.s.events.log.map((e) => e.key);
    expect(keys).toContain('log.floodPeak');
    expect(keys).toContain('log.floodReport');
    const entry = l.s.events.log.find((e) => e.key === 'log.floodReport');
    expect(entry?.args).toMatchObject({ peak: 16, watered: 12, dry: 6 });
    expect(entry?.day).toBe(K.fallEnd + 1);
  });

  it('tells of the ripe fields the river took, and says nothing of them when there were none', () => {
    const map = riverPlain(12, 3, 12);
    setFields(map, 1, 0, 6, 0);
    const l = land(map, scriptedFlood(16, 16));
    startFlood(l, 16);
    for (let x = 1; x <= 5; x++) map.cropStage[at(map, x, 0)] = x < 5 ? CropStage.Ripe : CropStage.Growing;
    floodUntil(l, K.fallEnd + 1);
    expect(l.s.flood.lastReport?.ripeLost).toBe(4);
    const told = () => l.s.events.log.filter((e) => e.key === 'log.floodRipe');
    expect(told()).toEqual([{ day: K.fallEnd + 1, key: 'log.floodRipe', args: { n: 4 } }]);
    // Next year the river finds the fields bare.
    floodUntil(l, 0);
    floodUntil(l, K.fallEnd + 1);
    expect(l.s.flood.lastReport).toMatchObject({ year: 2 });
    expect(l.s.flood.lastReport?.ripeLost).toBeUndefined();
    expect(told()).toHaveLength(1);
  });

  it('counts a field as watered if a canal or a shaduf keeps it damp', () => {
    const map = riverPlain(12, 5, 12);
    setGround(map, 3, 0, 11, 4, 19);
    setFeature(map, 1, 2, 6, 2, Feature.Canal);
    setFields(map, 5, 0, 5, 1); // beside the canal: damp
    setFields(map, 10, 0, 10, 1); // out of its reach: dry
    const l = land(map, scriptedFlood(16));
    startFlood(l, 16, K.fallEnd + 1);
    expect(l.s.flood.lastReport?.fieldsWatered).toBe(2);
    expect(l.s.flood.lastReport?.fieldsDry).toBe(2);
  });

  it('starts each year afresh and remembers the peaks of the past', () => {
    const map = riverPlain(8, 3, 12);
    const l = land(map, scriptedFlood(16, 12.5, 18));
    startFlood(l, 16);
    floodUntil(l, K.fallEnd + 2);
    expect(map.floodDays[at(map, 2, 1)]).toBeGreaterThan(0);
    floodUntil(l, K.forecastStartDay - 1);
    expect(l.s.flood.nextPeak).toBe(0);
    floodDay(l);
    expect(l.s.flood.nextPeak).toBe(12.5);
    expect(l.s.flood.peak).toBe(16);
    floodUntil(l, 0);
    expect(l.s.flood.peak).toBe(12.5);
    expect(l.s.flood.nextPeak).toBe(0);
    expect(l.s.flood.history).toEqual([16]);
    expect(map.floodDays[at(map, 2, 1)]).toBe(0);
    expect(l.s.flood.tally).toMatchObject({ year: 2, buildingsLost: 0, dikesBreached: 0, foodLost: 0 });
    // Last year's report stays on show until the next one.
    expect(l.s.flood.lastReport?.year).toBe(1);
    floodUntil(l, K.fallEnd + 1);
    expect(l.s.flood.lastReport).toMatchObject({ year: 2, peak: 12.5 });
    floodUntil(l, 0);
    expect(l.s.flood.history).toEqual([16, 12.5]);
    expect(l.s.flood.peak).toBe(18);
  });

  it('draws the peak at new year if no forecast day came first', () => {
    const l = land(riverPlain(4, 3, 12), scriptedFlood(16, 14));
    l.s.day = K.daysPerYear;
    l.s.flood.peak = 16;
    newYearFlood(l.s, l.ctx);
    expect(l.s.flood.peak).toBe(14);
    expect(l.s.flood.history).toEqual([16]);
  });

  it('gives the same year for the same seed', () => {
    const run = (): { peaks: number[]; wet: number[]; days: number[] } => {
      const map = generateMap({ ...FULL_VALLEY, w: 48, h: 40, plainWest: 10, plainEast: 8 }, 3);
      const l = land(map, landMission(), 1234);
      startFlood(l, 16);
      for (let day = 0; day < K.daysPerYear * 3; day++) floodDay(l);
      return { peaks: l.s.flood.history, wet: Array.from(map.wet), days: Array.from(map.floodDays) };
    };
    const first = run();
    expect(run()).toEqual(first);
    expect(first.peaks).toHaveLength(3);
  });
});

describe('the forecast', () => {
  it('is not given without a working nilometer', () => {
    const l = land(riverPlain(6, 4, 12), scriptedFlood(16, 14));
    const gauge = addBuilding(l, 'nilometer', 1, 1, { active: false });
    startFlood(l, 16, K.forecastStartDay + 5);
    expect(l.s.flood.forecast).toBeNull();
    gauge.active = true;
    floodDay(l);
    expect(l.s.flood.forecast).not.toBeNull();
  });

  it('contains the true peak on every day, for 200 seeds, and only ever narrows', () => {
    let widestFirst = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const l = land(riverPlain(5, 3, 12), landMission(), seed * 7919);
      addBuilding(l, 'nilometer', 1, 1);
      startFlood(l, 16, K.forecastStartDay - 1);
      expect(l.s.flood.forecast).toBeNull();
      let last: { lo: number; hi: number } | null = null;
      let days = 0;
      for (;;) {
        floodDay(l);
        const doy = dayOfYear(l.s.day);
        if (doy === K.riseEnd) break;
        const truth = doy >= K.forecastStartDay ? l.s.flood.nextPeak : l.s.flood.peak;
        const f = l.s.flood.forecast;
        if (f === null) throw new Error(`no forecast on day ${doy} for seed ${seed}`);
        expect(truth).toBeGreaterThanOrEqual(K.floodMin);
        expect(f.lo).toBeLessThanOrEqual(truth);
        expect(f.hi).toBeGreaterThanOrEqual(truth);
        if (last === null) widestFirst = Math.max(widestFirst, f.hi - f.lo);
        else {
          // No jitter: each edge only ever moves towards the truth.
          expect(f.lo).toBeGreaterThanOrEqual(last.lo);
          expect(f.hi).toBeLessThanOrEqual(last.hi);
        }
        last = { ...f };
        days++;
      }
      expect(days).toBe(K.daysPerYear - K.forecastStartDay + K.riseEnd);
      // By the time the river is most of the way up, the range is tight.
      expect((last?.hi ?? 99) - (last?.lo ?? 0)).toBeLessThanOrEqual(2 * K.forecastNarrow + 0.2 + 1e-9);
      // Once the peak has come there is nothing left to forecast.
      expect(l.s.flood.forecast).toBeNull();
    }
    expect(widestFirst).toBeGreaterThan(K.forecastWide * 1.5);
    expect(widestFirst).toBeLessThanOrEqual(2 * K.forecastWide + 0.2 + 1e-9);
  });

  it('narrows in a straight line until the river has done most of its rise', () => {
    const l = land(riverPlain(5, 3, 12), scriptedFlood(16, 15), 42);
    addBuilding(l, 'nilometer', 1, 1);
    startFlood(l, 16, K.forecastStartDay);
    const first = l.s.flood.forecast as { lo: number; hi: number };
    expect(first.hi - first.lo).toBeGreaterThan(2 * K.forecastWide - 0.3);
    floodUntil(l, 0);
    const atNewYear = l.s.flood.forecast as { lo: number; hi: number };
    expect(atNewYear.hi - atNewYear.lo).toBeLessThan(first.hi - first.lo);
    expect(atNewYear.hi - atNewYear.lo).toBeGreaterThan(2 * K.forecastNarrow + 1);
    // 60% of the rise in height is done a little after its middle in time.
    floodUntil(l, Math.ceil((K.riseStart + K.riseEnd) / 2) + 4);
    const late = l.s.flood.forecast as { lo: number; hi: number };
    expect(riverLevel(15, dayOfYear(l.s.day))).toBeGreaterThan(K.lowWater + 0.6 * (15 - K.lowWater));
    expect(late.hi - late.lo).toBeLessThanOrEqual(2 * K.forecastNarrow + 0.2 + 1e-9);
    expect(late.lo).toBeLessThanOrEqual(15);
    expect(late.hi).toBeGreaterThanOrEqual(15);
  });

  it('starts half as wide once the star calendar is known', () => {
    const plain = land(riverPlain(5, 3, 12), scriptedFlood(16, 15), 42);
    const wise = land(riverPlain(5, 3, 12), scriptedFlood(16, 15), 42);
    wise.s.knowledge.known.push('starCalendar');
    for (const l of [plain, wise]) {
      addBuilding(l, 'nilometer', 1, 1);
      startFlood(l, 16, K.forecastStartDay);
    }
    const a = plain.s.flood.forecast as { lo: number; hi: number };
    const b = wise.s.flood.forecast as { lo: number; hi: number };
    expect(b.hi - b.lo).toBeLessThan((a.hi - a.lo) / 2 + 0.2);
    expect(b.lo).toBeLessThanOrEqual(15);
    expect(b.hi).toBeGreaterThanOrEqual(15);
  });

  it('still contains a scripted peak outside the usual limits', () => {
    const l = land(riverPlain(5, 3, 12), scriptedFlood(16, 7.5, 22.5), 11);
    addBuilding(l, 'nilometer', 1, 1);
    startFlood(l, 16, K.forecastStartDay);
    for (let day = 0; day < K.daysPerYear * 2; day++) {
      const f = l.s.flood.forecast;
      if (f !== null) {
        const truth = dayOfYear(l.s.day) >= K.forecastStartDay ? l.s.flood.nextPeak : l.s.flood.peak;
        expect(f.lo).toBeLessThanOrEqual(truth);
        expect(f.hi).toBeGreaterThanOrEqual(truth);
      }
      floodDay(l);
    }
  });
});

describe('speed', () => {
  it('steps the flood quickly on a full-size map', () => {
    const map = generateMap(FULL_VALLEY, 2026);
    const l = land(map, scriptedFlood(17, 17, 17));
    for (let k = 0; k < 60; k++) {
      addBuilding(l, 'house', 30 + (k % 10) * 3, 20 + Math.floor(k / 10) * 3);
    }
    for (let i = 0; i < map.w * map.h; i++)
      if (map.terrain[i] === Terrain.Soil && i % 3 === 0) map.crop[i] = 1;
    startFlood(l, 17);
    // The first query walks the whole map once; after that a day is a few passes over typed arrays.
    const firstReach = bestTime(1, () => {
      touch(map);
      floodReachAt(map, 16);
    });
    let rising = 0;
    let risingDays = 0;
    let worst = 0;
    for (let day = 1; day < K.daysPerYear; day++) {
      const t0 = performance.now();
      floodDay(l);
      const ms = performance.now() - t0;
      worst = Math.max(worst, ms);
      const doy = dayOfYear(l.s.day);
      if (doy > K.riseStart + 10 && doy < K.riseEnd) {
        rising += ms;
        risingDays++;
      }
    }
    const step = rising / risingDays;
    console.log(
      `flood on ${map.w} by ${map.h}: one step while the river rises ${step.toFixed(3)} ms on average, ` +
        `slowest day of the year ${worst.toFixed(3)} ms, fresh walk of the map ${firstReach.toFixed(3)} ms`,
    );
    expect(step).toBeLessThan(4);
  });
});
