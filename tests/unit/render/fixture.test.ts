// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { K } from '../../../src/core/constants';
import { CropStage, Feature, REACH_IDS, Terrain } from '../../../src/core/types';
import { FIXTURE_H, FIXTURE_W, makeFixture } from '../../../src/dev/fixture';

describe('the renderer test scene', () => {
  const { state, ctx } = makeFixture();
  const map = state.map;
  const has = (list: Uint8Array, v: number): boolean => list.includes(v);

  it('is the same every time it is made', () => {
    const again = makeFixture().state;
    expect(again.map.terrain).toEqual(map.terrain);
    expect(again.map.water).toEqual(map.water);
    expect(again.buildings).toEqual(state.buildings);
  });

  it('has every kind of ground, feature and crop stage', () => {
    expect([map.w, map.h]).toEqual([FIXTURE_W, FIXTURE_H]);
    for (const t of Object.values(Terrain)) expect(has(map.terrain, t)).toBe(true);
    for (const f of Object.values(Feature)) expect(has(map.feature, f)).toBe(true);
    expect(has(map.plan, Feature.Dike) && has(map.plan, Feature.Canal)).toBe(true);
    for (const stage of Object.values(CropStage)) {
      let found = false;
      for (let i = 0; i < map.crop.length; i++) found ||= map.crop[i] !== 0 && map.cropStage[i] === stage;
      expect(found).toBe(true);
    }
  });

  it('has flood water over part of the plain, held out of the basin by the dike', () => {
    let floodedLand = 0;
    let dryFields = 0;
    for (let i = 0; i < map.water.length; i++) {
      if (map.terrain[i] === Terrain.Water) expect(map.water[i]).toBe(1);
      else if (map.water[i]) floodedLand++;
      if (map.crop[i] && !map.water[i]) dryFields++;
    }
    expect(floodedLand).toBeGreaterThan(200);
    expect(dryFields).toBeGreaterThan(80);
    // Inside the dike the crops stand dry.
    expect(map.water[56 * map.w + 18]).toBe(0);
    expect(map.cropStage[56 * map.w + 18]).toBe(CropStage.Growing);
  });

  it('has one of every building, standing on its own ground', () => {
    const types = new Set(state.buildings.map((b) => b.type));
    for (const id of Object.keys(CONTENT.buildings)) expect(types).toContain(id);
    const owner = new Map<number, number>();
    for (const b of state.buildings) {
      expect(ctx.cache.byId.get(b.id)).toBe(b);
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) {
          const i = y * map.w + x;
          expect(owner.has(i)).toBe(false);
          owner.set(i, b.id);
          expect(map.bld[i]).toBe(b.id);
          expect(map.terrain[i]).not.toBe(Terrain.Water);
          expect(CONTENT.buildings[b.type].placement.terrain).toContain(map.terrain[i]);
        }
      }
    }
    expect(map.bld.reduce((n, v) => n + (v ? 1 : 0), 0)).toBe(owner.size);
  });

  it('shows sites, damage, every rank of home and great works at different stages', () => {
    const b = state.buildings;
    expect(b.some((x) => x.built > 0.2 && x.built < 0.4 && x.stage === undefined)).toBe(true);
    expect(b.some((x) => x.built > 0.6 && x.built < 0.8 && x.stage === undefined)).toBe(true);
    expect(b.filter((x) => x.built >= 1 && x.hp < 60).length).toBeGreaterThanOrEqual(3);
    for (let level = 1; level <= 5; level++) {
      expect(b.some((x) => x.type === 'house' && x.level === level && x.built >= 1)).toBe(true);
    }
    const works = b.filter((x) => x.stage !== undefined);
    expect(works).toHaveLength(8);
    expect(new Set(works.map((x) => x.built)).size).toBe(8);
    expect(works.some((x) => x.built >= 1)).toBe(true);
    expect(state.people).toBeGreaterThan(40);
  });

  it('fills the reach fields believably', () => {
    for (const id of REACH_IDS) expect(ctx.cache.reach[id]).toHaveLength(map.w * map.h);
    const market = ctx.cache.reach.market;
    let near = 0;
    let far = 0;
    let none = 0;
    for (let i = 0; i < market.length; i++) {
      const v = market[i] ?? 65535;
      if (v <= 28) near++;
      else if (v < 65535) far++;
      else none++;
    }
    expect(near).toBeGreaterThan(150);
    expect(far).toBeGreaterThan(150);
    expect(none).toBeGreaterThan(map.w * 5);
    // Walking by road is cheaper than over open ground: two tiles along the street cost 1 each.
    expect((market[39 * map.w + 9] ?? 0) - (market[39 * map.w + 8] ?? 0)).toBe(1);
    // The east bank is reached only by boat: its landing costs a crossing more than the nearest quay.
    const eastLanding = market[45 * map.w + 32] ?? 65535;
    const dock = state.buildings.find((b) => b.type === 'dock');
    const quay = dock ? (market[(dock.y + dock.h) * map.w + dock.x] ?? 65535) : 65535;
    expect(eastLanding).toBeLessThan(65535);
    expect(eastLanding).toBeLessThanOrEqual(quay + K.ferryCost);
    expect(eastLanding).toBeGreaterThanOrEqual(K.ferryCost);
  });
});
