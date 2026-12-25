// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import {
  ACC_SITES_WAITING,
  earthCrew,
  needsRepair,
  plannedTiles,
  siteCrew,
  siteHeldByWater,
  siteWaitsForMaterials,
  updateConstruction,
} from '../../../src/core/construction';
import { updateEvents } from '../../../src/core/events';
import { productivity } from '../../../src/core/maat';
import { ensureCache } from '../../../src/core/pathing';
import { buildingView } from '../../../src/core/selectors';
import { type Building, Crop, CropStage, Feature, type MapState, Terrain } from '../../../src/core/types';
import { addBuilding, flatMap, type Land, land } from './helpers';

const at = (map: MapState, x: number, y: number): number => y * map.w + x;

/** Dry soil well above any flood, with nothing on it. */
function ground(): Land {
  const l = land(flatMap(40, 16, 30, Terrain.Soil));
  l.s.day = 150;
  return l;
}

/** A building site: placed, nothing built, nothing paid. */
function site(l: Land, type: Building['type'], x: number, y: number, over: Partial<Building> = {}) {
  return addBuilding(l, type, x, y, { built: 0, paid: false, staff: 0, active: false, ...over });
}

/** One day of building with this many builders. */
function buildDay(l: Land, hands: number): void {
  l.s.day += 1;
  l.s.labour.buildHands = hands;
  updateConstruction(l.s, l.ctx);
}

function buildDays(l: Land, days: number, hands: number): void {
  for (let k = 0; k < days; k++) buildDay(l, hands);
}

/** Plans a dike or canal on a tile, with the full work still to do. */
function plan(l: Land, x: number, y: number, feature: number): number {
  const i = at(l.s.map, x, y);
  l.s.map.plan[i] = feature;
  l.s.map.planWork[i] = (feature === Feature.Dike ? K.dikeWork : K.canalWork) * 10;
  return i;
}

describe('building: paying for a site', () => {
  it('leaves a site waiting while the stores cannot cover its cost, and says why', () => {
    const l = ground();
    const granary = site(l, 'granary', 2, 2); // 30 mud bricks and 4 wood
    l.s.stock.mudbrick = 29;
    l.s.stock.wood = 10;
    buildDays(l, 3, 20);
    expect(granary.paid).toBe(false);
    expect(granary.built).toBe(0);
    expect(l.s.stock.mudbrick).toBe(29);
    expect(l.s.acc[ACC_SITES_WAITING]).toBe(1);
    expect(siteWaitsForMaterials(l.s, l.ctx, granary)).toBe(true);
    expect(siteCrew(l.s, l.ctx, granary)).toBe(0);
    // The alert the player sees is drawn from the same state.
    ensureCache(l.s, l.ctx);
    updateEvents(l.s, l.ctx);
    const alert = l.s.events.alerts.find((a) => a.kind === 'noMaterials');
    expect(alert).toBeDefined();
    expect(alert?.n).toBe(1);
  });

  it('takes the materials once they are there, and starts', () => {
    const l = ground();
    const granary = site(l, 'granary', 2, 2);
    buildDay(l, 20);
    l.s.stock.mudbrick = 50;
    l.s.stock.wood = 10;
    expect(siteCrew(l.s, l.ctx, granary)).toBe(7);
    buildDay(l, 4);
    expect(granary.paid).toBe(true);
    expect(l.s.stock.mudbrick).toBe(20);
    expect(l.s.stock.wood).toBe(6);
    expect(granary.built).toBeGreaterThan(0);
    expect(l.s.acc[ACC_SITES_WAITING]).toBe(0);
    expect(siteWaitsForMaterials(l.s, l.ctx, granary)).toBe(false);
    updateEvents(l.s, l.ctx);
    expect(l.s.events.alerts.some((a) => a.kind === 'noMaterials')).toBe(false);
  });

  it('pays for sites in the order they were placed, builders or no builders', () => {
    const l = ground();
    const first = site(l, 'potter', 2, 2); // 10 mud bricks
    const second = site(l, 'potter', 6, 2);
    const third = site(l, 'house', 10, 2); // 4 reeds
    l.s.stock.mudbrick = 15;
    l.s.stock.reeds = 4;
    buildDay(l, 0);
    expect([first.paid, second.paid, third.paid]).toEqual([true, false, true]);
    expect(l.s.stock.mudbrick).toBe(5);
    expect(l.s.acc[ACC_SITES_WAITING]).toBe(1);
    expect(first.built).toBe(0);
  });

  it('does not pay twice', () => {
    const l = ground();
    site(l, 'potter', 2, 2);
    l.s.stock.mudbrick = 40;
    buildDays(l, 3, 1);
    expect(l.s.stock.mudbrick).toBe(30);
  });
});

describe('building: raising a site', () => {
  it('adds the work of the day to the site and finishes it when the work is done', () => {
    const l = ground();
    const granary = site(l, 'granary', 2, 2, { paid: true }); // 40 labour-days
    const perDay = 10 * productivity(l.s);
    const rev = l.s.map.rev;
    buildDay(l, 10);
    expect(granary.built).toBeCloseTo(perDay / 40, 9);
    buildDays(l, 3, 10);
    expect(granary.built).toBeCloseTo((4 * perDay) / 40, 9);
    expect(granary.built).toBeLessThan(1);
    expect(l.s.fx).toHaveLength(0);
    expect(l.s.map.rev).toBe(rev);
    buildDay(l, 10);
    expect(granary.built).toBe(1);
    expect(l.s.fx).toEqual([{ k: 'built', id: granary.id }]);
    // The day is kept, so that yards and rubbish can grow round what has stood for a while.
    expect(granary.since).toBe(l.s.day);
    expect(l.s.map.rev).toBe(rev + 1);
  });

  it('does nothing without builders', () => {
    const l = ground();
    const hut = site(l, 'house', 2, 2, { paid: true });
    buildDays(l, 10, 0);
    expect(hut.built).toBe(0);
  });

  it('works through the sites in order and passes on what is left of the day', () => {
    const l = ground();
    const hut = site(l, 'house', 2, 2, { paid: true }); // 4 labour-days
    const well = site(l, 'well', 6, 2, { paid: true }); // 10 labour-days
    const garden = site(l, 'garden', 10, 2, { paid: true }); // 6 labour-days
    buildDay(l, 8);
    const perDay = 8 * productivity(l.s);
    expect(hut.built).toBe(1);
    expect(well.built).toBeCloseTo((perDay - 4) / 10, 9);
    expect(garden.built).toBe(0);
  });

  it('makes a site in water wait, unpaid and untouched', () => {
    const l = ground();
    const hut = site(l, 'house', 2, 2);
    const dry = site(l, 'house', 6, 2);
    l.s.stock.reeds = 4;
    l.s.map.water[at(l.s.map, 3, 3)] = 1;
    buildDay(l, 10);
    expect(hut.paid).toBe(false);
    expect(hut.built).toBe(0);
    expect(dry.built).toBe(1);
    expect(siteCrew(l.s, l.ctx, hut)).toBe(0);
    // It waits for the water, not for materials.
    expect(l.s.acc[ACC_SITES_WAITING]).toBe(0);
  });

  it('builds a dock in the flood: what is made to stand in water is built in it', () => {
    // The old trap: the bank where a dock, a wharf or a brick pit must stand is under water for a
    // third of the year, and a site placed there before the flood waited until it had fallen.
    const l = ground();
    const dock = site(l, 'dock', 2, 2);
    const granary = site(l, 'granary', 10, 2);
    l.s.stock.wood = 20;
    l.s.stock.mudbrick = 50;
    for (const b of [dock, granary]) {
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) l.s.map.water[at(l.s.map, x, y)] = 1;
      }
    }
    expect(siteHeldByWater(l.s, l.ctx, dock)).toBe(false);
    expect(siteHeldByWater(l.s, l.ctx, granary)).toBe(true);
    expect(siteCrew(l.s, l.ctx, dock)).toBe(7); // 40 labour-days to do, a builder for every six
    expect(siteCrew(l.s, l.ctx, granary)).toBe(0);
    buildDay(l, 10);
    expect(dock.paid).toBe(true);
    expect(dock.built).toBeCloseTo((10 * productivity(l.s)) / 40, 9);
    expect(l.s.stock.wood).toBe(10);
    buildDays(l, 5, 10);
    expect(dock.built).toBe(1);
    // An ordinary building still waits for the water to fall, unpaid and untouched.
    expect(granary.paid).toBe(false);
    expect(granary.built).toBe(0);
    expect(l.s.stock.mudbrick).toBe(40);
  });

  it('builds every kind of bank building in water, and the table marks each of them flood-proof', () => {
    const l = ground();
    const defs = Object.values(l.ctx.content.buildings);
    const bank = defs.filter(
      (def) => def.placement.besideWater || def.placement.besideWaterOrMarsh || def.placement.besideMarsh,
    );
    expect(bank.map((def) => def.id).sort()).toEqual([
      'brickyard',
      'dock',
      'ferry',
      'fishery',
      'nilometer',
      'papyrusMaker',
      'reedCutter',
    ]);
    for (const def of bank) {
      expect(def.floodProof, def.id).toBe(true);
      const wet = land(flatMap(12, 8, 30, Terrain.Soil));
      const b = site(wet, def.id, 2, 2);
      wet.s.map.water.fill(1);
      for (const good of ['wood', 'mudbrick', 'reeds'] as const) wet.s.stock[good] = 50;
      buildDays(wet, 10, 12);
      expect(b.built, def.id).toBe(1);
    }
  });

  it('does not tell the player that a dock in the flood must wait for the water', () => {
    const l = ground();
    const dock = site(l, 'dock', 2, 2, { paid: true, staff: 5 });
    const granary = site(l, 'granary', 10, 2, { paid: true, staff: 5 });
    l.s.map.water[at(l.s.map, 3, 3)] = 1;
    l.s.map.water[at(l.s.map, 11, 3)] = 1;
    ensureCache(l.s, l.ctx);
    expect(buildingView(l.s, l.ctx, dock.id)?.advice).toBe(null);
    expect(buildingView(l.s, l.ctx, granary.id)?.advice).toMatchObject({ key: 'line.adviceSiteUnderWater' });
  });

  it('leaves a site alone while it is switched off', () => {
    const l = ground();
    const hut = site(l, 'house', 2, 2, { paused: true });
    l.s.stock.reeds = 4;
    buildDay(l, 10);
    expect(hut.paid).toBe(false);
    expect(hut.built).toBe(0);
  });

  it('leaves great works to their own crews', () => {
    const l = ground();
    const tomb = addBuilding(l, 'mastaba', 2, 2, { built: 0, staff: 0, active: false });
    buildDays(l, 5, 50);
    expect(tomb.built).toBe(0);
    expect(l.s.fx).toHaveLength(0);
  });

  it('builds faster with tools, which wear as they are used', () => {
    const l = ground();
    const temple = site(l, 'temple', 2, 2, { paid: true }); // 400 labour-days
    buildDay(l, 10);
    const plain = temple.built;
    l.s.stock.tools = 5;
    buildDay(l, 10);
    expect(temple.built - plain).toBeCloseTo(plain * (1 + K.toolsBonus), 9);
    expect(l.s.stock.tools).toBeCloseTo(5 - 10 * K.toolWear, 9);
  });
});

describe('building: repair', () => {
  it('mends a damaged building with mud bricks', () => {
    const l = ground();
    const potter = addBuilding(l, 'potter', 2, 2, { hp: 50 });
    l.s.stock.mudbrick = 20;
    expect(needsRepair(l.s, l.ctx, potter)).toBe(true);
    buildDay(l, 4);
    const points = (4 * productivity(l.s)) / K.repairWorkPerHp;
    expect(potter.hp).toBeCloseTo(50 + points, 9);
    expect(l.s.stock.mudbrick).toBeCloseTo(20 - points * K.repairBrickPerHp, 9);
  });

  it('mends at half the speed without bricks', () => {
    const l = ground();
    const potter = addBuilding(l, 'potter', 2, 2, { hp: 50 });
    buildDay(l, 4);
    expect(potter.hp).toBeCloseTo(50 + (4 * productivity(l.s)) / K.repairWorkPerHp / 2, 9);
    expect(l.s.stock.mudbrick).toBe(0);
  });

  it('uses the bricks there are, then carries on without', () => {
    const l = ground();
    const potter = addBuilding(l, 'potter', 2, 2, { hp: 50 });
    l.s.stock.mudbrick = 0.5; // enough for five points
    buildDay(l, 4);
    const daysLeft = 4 * productivity(l.s) - 5 * K.repairWorkPerHp;
    expect(potter.hp).toBeCloseTo(55 + daysLeft / K.repairWorkPerHp / 2, 9);
    expect(l.s.stock.mudbrick).toBeCloseTo(0, 9);
  });

  it('stops at full condition and gives the rest of the day to the sites', () => {
    const l = ground();
    const potter = addBuilding(l, 'potter', 2, 2, { hp: 95 });
    const well = site(l, 'well', 6, 2, { paid: true });
    l.s.stock.mudbrick = 20;
    buildDay(l, 4);
    expect(potter.hp).toBe(100);
    expect(needsRepair(l.s, l.ctx, potter)).toBe(false);
    expect(l.s.stock.mudbrick).toBeCloseTo(19.5, 9);
    expect(well.built).toBeCloseTo((4 * productivity(l.s) - 1) / 10, 9);
  });

  it('repairs before it builds', () => {
    const l = ground();
    const well = site(l, 'well', 2, 2, { paid: true });
    const potter = addBuilding(l, 'potter', 6, 2, { hp: 10 });
    buildDay(l, 4);
    expect(potter.hp).toBeGreaterThan(10);
    expect(well.built).toBe(0);
  });

  it('waits for the water to leave a damaged building', () => {
    const l = ground();
    const potter = addBuilding(l, 'potter', 2, 2, { hp: 50 });
    l.s.map.water[at(l.s.map, 2, 2)] = 1;
    expect(needsRepair(l.s, l.ctx, potter)).toBe(false);
    buildDay(l, 10);
    expect(potter.hp).toBe(50);
  });

  it('mends a great work at any stage, but an ordinary site only once it stands', () => {
    const l = ground();
    const tomb = addBuilding(l, 'mastaba', 2, 2, { built: 0.3, hp: 60 });
    const hut = site(l, 'house', 8, 2, { hp: 60, paused: true });
    expect(needsRepair(l.s, l.ctx, tomb)).toBe(true);
    expect(needsRepair(l.s, l.ctx, hut)).toBe(false);
    buildDay(l, 4);
    expect(tomb.hp).toBeGreaterThan(60);
    expect(hut.hp).toBe(60);
  });
});

describe('building: dikes and canals', () => {
  it('finishes a planned dike tile by tile, in map order', () => {
    const l = ground();
    const tiles = [plan(l, 5, 4, Feature.Dike), plan(l, 6, 4, Feature.Dike), plan(l, 7, 4, Feature.Dike)];
    const { map } = l.s;
    expect(plannedTiles(map)).toBe(3);
    expect(earthCrew(map)).toBe(3 * K.earthCrewPerTile);
    const rev = map.rev;
    // Four diggers do just under four labour-days: the first tile's three, and nine tenths on the next.
    buildDay(l, 4);
    expect(map.feature[tiles[0]]).toBe(Feature.Dike);
    expect(map.dikeHp[tiles[0]]).toBe(100);
    expect(map.plan[tiles[0]]).toBe(Feature.None);
    expect(map.feature[tiles[1]]).toBe(Feature.None);
    expect(map.planWork[tiles[1]]).toBe(21);
    expect(map.planWork[tiles[2]]).toBe(30);
    expect(map.rev).toBe(rev + 1);
    buildDay(l, 4);
    expect(map.feature[tiles[1]]).toBe(Feature.Dike);
    expect(map.feature[tiles[2]]).toBe(Feature.None);
    buildDay(l, 4);
    expect(map.feature[tiles[2]]).toBe(Feature.Dike);
    expect(plannedTiles(map)).toBe(0);
    expect(map.rev).toBe(rev + 3);
  });

  it('digs a canal the same way, at its own cost, and takes the ground from the field', () => {
    const l = ground();
    const first = plan(l, 5, 4, Feature.Canal);
    const second = plan(l, 5, 5, Feature.Canal);
    const { map } = l.s;
    map.crop[first] = Crop.Grain;
    map.cropStage[first] = CropStage.Growing;
    map.cropYield[first] = 40;
    const crops = map.cropRev;
    buildDay(l, 5);
    expect(map.feature[first]).toBe(Feature.Canal);
    expect(map.dikeHp[first]).toBe(0);
    expect(map.crop[first]).toBe(Crop.None);
    expect(map.cropStage[first]).toBe(CropStage.Empty);
    expect(map.cropRev).toBe(crops + 1);
    expect(map.planWork[second]).toBe(K.canalWork * 10 - 9);
  });

  it('carries the fraction of a tenth of a day over, so that slow work still gets done', () => {
    const l = ground();
    const tile = plan(l, 5, 4, Feature.Dike);
    buildDays(l, 4, 0.03); // about 0.3 tenths of a labour-day each day
    expect(l.s.map.planWork[tile]).toBe(29);
  });

  it('digs only with what repair and sites leave', () => {
    const l = ground();
    const tile = plan(l, 5, 4, Feature.Dike);
    const temple = site(l, 'temple', 10, 2, { paid: true });
    buildDay(l, 10);
    expect(temple.built).toBeGreaterThan(0);
    expect(l.s.map.planWork[tile]).toBe(30);
  });

  it('plans a breached dike again by itself and rebuilds it like a new one', () => {
    const l = ground();
    const { map } = l.s;
    const breach = at(map, 5, 4);
    map.feature[breach] = Feature.Dike;
    map.dikeHp[breach] = 0;
    const sound = at(map, 6, 4);
    map.feature[sound] = Feature.Dike;
    map.dikeHp[sound] = 100;
    buildDay(l, 0);
    expect(map.plan[breach]).toBe(Feature.Dike);
    expect(map.planWork[breach]).toBe(K.dikeWork * 10);
    expect(map.plan[sound]).toBe(Feature.None);
    buildDay(l, 4);
    expect(map.dikeHp[breach]).toBe(100);
    expect(map.plan[breach]).toBe(Feature.None);
  });
});
