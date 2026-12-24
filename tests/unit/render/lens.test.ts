// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { K } from '../../../src/core/constants';
import { floodReachAt } from '../../../src/core/flood';
import { Terrain } from '../../../src/core/types';
import { makeFixture } from '../../../src/dev/fixture';
import {
  classifyLens,
  FLOOD_COVERED,
  FLOOD_DRY,
  moistureBand,
  REACH_FAR,
  REACH_IN,
  REACH_OUT,
  reachBand,
  reachLimit,
  WATER_NEAR,
} from '../../../src/render/lens';
import type { Lens } from '../../../src/render/types';

describe('bands', () => {
  it('puts moisture in four rising bands', () => {
    const half = K.sowMoisture / 2;
    expect([0, half - 1, half, K.sowMoisture - 1, K.sowMoisture, 79, 80, 100].map(moistureBand)).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4,
    ]);
    expect(moistureBand(0)).toBe(1);
    expect(moistureBand(K.sowMoisture - 1)).toBe(2);
    expect(moistureBand(K.sowMoisture)).toBe(3);
    expect(moistureBand(100)).toBe(4);
  });

  it('takes the reach of a service from the widest radius any building gives it', () => {
    expect(reachLimit(CONTENT, 'market')).toBe(28);
    expect(reachLimit(CONTENT, 'shrine')).toBe(48);
    expect(reachLimit(CONTENT, 'water')).toBe(Math.max(K.waterReach, 10) * 2);
    expect(reachLimit(CONTENT, 'store')).toBe(K.storeNear * 2);
  });

  it('sorts distances into within reach, far and out of reach', () => {
    expect(reachBand(0, 28, 'market')).toBe(REACH_IN);
    expect(reachBand(28, 28, 'market')).toBe(REACH_IN);
    expect(reachBand(29, 28, 'market')).toBe(REACH_FAR);
    expect(reachBand(42, 28, 'market')).toBe(REACH_FAR);
    expect(reachBand(43, 28, 'market')).toBe(REACH_OUT);
    expect(reachBand(65535, 28, 'market')).toBe(REACH_OUT);
    expect(reachBand(K.storeFar * 2, K.storeNear * 2, 'store')).toBe(REACH_FAR);
    expect(reachBand(K.storeFar * 2 + 1, K.storeNear * 2, 'store')).toBe(REACH_OUT);
  });
});

describe('classes on the test scene', () => {
  const { state, ctx } = makeFixture();
  const map = state.map;
  const out = new Uint8Array(map.w * map.h);
  const count = (v: number, mask = 255): number => out.reduce((n, c) => n + ((c & mask) === v ? 1 : 0), 0);

  it('flood: marks what a flood of that height would cover, and the dry ground, and leaves the river', () => {
    classifyLens(out, 'flood', state, ctx, 16, 'market');
    const covered = floodReachAt(map, 16);
    for (let i = 0; i < out.length; i++) {
      const want = map.terrain[i] === Terrain.Water ? 0 : covered[i] ? FLOOD_COVERED : FLOOD_DRY;
      expect(out[i]).toBe(want);
    }
    const at16 = count(FLOOD_COVERED);
    classifyLens(out, 'flood', state, ctx, 12, 'market');
    const at12 = count(FLOOD_COVERED);
    classifyLens(out, 'flood', state, ctx, 20, 'market');
    expect(at12).toBeGreaterThan(0);
    expect(at16).toBeGreaterThan(at12);
    expect(count(FLOOD_COVERED)).toBeGreaterThan(at16);
    expect(count(FLOOD_DRY)).toBeGreaterThan(0);
  });

  it('has three lenses and no other: flood, water and reach', () => {
    // The type checker refuses this table if a lens is added or taken away.
    const lenses: Record<Exclude<Lens, 'none'>, true> = { flood: true, water: true, reach: true };
    for (const lens of Object.keys(lenses) as Exclude<Lens, 'none'>[]) {
      classifyLens(out, lens, state, ctx, 16, 'market');
      expect(count(0), lens).toBeLessThan(out.length);
    }
    // With no lens every tile is left alone.
    classifyLens(out, 'none', state, ctx, 16, 'market');
    expect(count(0)).toBe(out.length);
  });

  it('water: shows moisture everywhere on land and marks where a home could fetch water', () => {
    classifyLens(out, 'water', state, ctx, 16, 'market');
    expect(count(WATER_NEAR, WATER_NEAR)).toBeGreaterThan(100);
    expect(count(0, WATER_NEAR)).toBeGreaterThan(100);
    for (let i = 0; i < out.length; i++) {
      if (map.terrain[i] === Terrain.Water) expect(out[i]).toBe(0);
      else expect((out[i] ?? 0) & 7).toBeGreaterThanOrEqual(1);
    }
    // A home beside the well is served although nobody can walk across its own floor.
    const home = state.buildings.find((b) => b.type === 'house' && b.x === 9 && b.y === 32);
    expect(home).toBeDefined();
    if (home) expect((out[home.y * map.w + home.x] ?? 0) & WATER_NEAR).toBe(WATER_NEAR);
  });

  it('reach: shows all three bands and judges a building by the ground at its door', () => {
    classifyLens(out, 'reach', state, ctx, 16, 'market');
    for (const band of [REACH_IN, REACH_FAR, REACH_OUT]) expect(count(band)).toBeGreaterThan(20);
    const market = state.buildings.find((b) => b.type === 'market');
    const tomb = state.buildings.find((b) => b.type === 'rockTomb');
    expect(market && out[market.y * map.w + market.x]).toBe(REACH_IN);
    expect(tomb && out[tomb.y * map.w + tomb.x]).toBe(REACH_OUT);
  });

  it('none: leaves every tile alone', () => {
    classifyLens(out, 'none', state, ctx, 16, 'market');
    expect(count(0)).toBe(out.length);
  });
});
