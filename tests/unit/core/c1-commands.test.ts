// SPDX-License-Identifier: GPL-3.0-or-later
//
// Commands (technical design 5.15): every reason a building or a painted tile can be refused, what
// placing and painting leave on the map, demolishing and its refund, switching a building off, the
// order of work and the call-up, and the rule that a check never changes anything.
import { describe, expect, it } from 'vitest';
import { DISCOVERIES, DISCOVERY_ORDER } from '../../../src/content/discoveries';
import { applyCommand, checkCommand, checkPaint, checkPlacement } from '../../../src/core/commands';
import { K } from '../../../src/core/constants';
import { standsInFlood } from '../../../src/core/map';
import { ensureCache } from '../../../src/core/pathing';
import { serialize } from '../../../src/core/save';
import {
  type BuildingId,
  type Command,
  Crop,
  CropStage,
  Feature,
  type MapState,
  type MissionDef,
  type PaintTool,
  Terrain,
} from '../../../src/core/types';
import {
  addBuilding,
  addHome,
  flatMap,
  type Land,
  land,
  landMission,
  riverPlain,
  setFeature,
  setGround,
  setRiver,
  touch,
} from './helpers';

function at(map: MapState, x: number, y: number): number {
  return y * map.w + x;
}

/** Dry sand at 30 cubits with a river along the west edge and a strip of soil beside it. */
function valley(mission?: MissionDef): Land {
  const map = flatMap(24, 16, 30, Terrain.Sand);
  setRiver(map, 0, 0, 1, 15);
  setGround(map, 2, 0, 7, 15, 30, Terrain.Soil);
  return land(map, mission);
}

function place(l: Land, b: BuildingId, x: number, y: number) {
  return applyCommand(l.s, l.ctx, { t: 'place', b, x, y });
}

function paint(l: Land, tool: PaintTool, tiles: number[]) {
  return applyCommand(l.s, l.ctx, { t: 'paint', tool, tiles });
}

describe('placing a building: the refusals', () => {
  it('refuses what the mission does not offer, and the town centre always', () => {
    const allowed = { ...landMission().allowed, buildings: ['house'] as BuildingId[] };
    const l = valley(landMission({ allowed }));
    expect(place(l, 'potter', 10, 4)).toEqual({ ok: false, why: 'notAllowed' });
    expect(place(l, 'house', 10, 4)).toEqual({ ok: true, why: 'ok' });
    expect(place(valley(), 'townCentre', 10, 4).why).toBe('notAllowed');
  });

  it('refuses a building whose discovery is not known', () => {
    const l = valley();
    expect(place(l, 'nilometer', 2, 4).why).toBe('needsDiscovery');
    l.s.knowledge.known.push('nilometer');
    expect(place(l, 'nilometer', 2, 4).ok).toBe(true);
  });

  it('refuses a building above the standing of the settlement', () => {
    const l = valley();
    expect(place(l, 'court', 10, 4).why).toBe('needsRank');
    l.s.people = K.rankPeople[1];
    expect(place(l, 'court', 10, 4).ok).toBe(true);
  });

  it('refuses a second unique building', () => {
    const l = valley();
    l.s.knowledge.known.push('nilometer');
    expect(place(l, 'nilometer', 2, 4).ok).toBe(true);
    expect(place(l, 'nilometer', 2, 8).why).toBe('unique');
  });

  it('refuses a footprint that leaves the map, or is not on whole tiles', () => {
    const l = valley();
    expect(place(l, 'house', -1, 4).why).toBe('offMap');
    expect(place(l, 'house', 23, 4).why).toBe('offMap');
    expect(place(l, 'house', 10, 15).why).toBe('offMap');
    expect(place(l, 'house', 10.5, 4).why).toBe('offMap');
    expect(checkPlacement(l.s, l.ctx, 'house', 23, 4).tiles).toEqual([true, false, true, false]);
  });

  it('refuses the wrong kind of ground', () => {
    const l = valley();
    setGround(l.s.map, 14, 4, 14, 4, 30, Terrain.Rock);
    const check = checkPlacement(l.s, l.ctx, 'potter', 13, 4);
    expect(check.why).toBe('terrain');
    expect(check.tiles).toEqual([true, false, true, true]);
    // A house on the river is on the wrong ground before it is under water.
    expect(place(l, 'house', 0, 4).why).toBe('terrain');
  });

  it('refuses a tile that holds a building, a plan, a canal or a dike', () => {
    const l = valley();
    addBuilding(l, 'potter', 10, 4);
    expect(place(l, 'house', 11, 5).why).toBe('occupied');
    l.s.map.plan[at(l.s.map, 15, 4)] = Feature.Dike;
    expect(place(l, 'house', 14, 4).why).toBe('occupied');
    setFeature(l.s.map, 18, 4, 18, 4, Feature.Canal);
    expect(place(l, 'house', 18, 4).why).toBe('occupied');
    setFeature(l.s.map, 18, 8, 18, 8, Feature.Dike);
    expect(place(l, 'house', 17, 7).why).toBe('occupied');
  });

  it('refuses ground that is under water today', () => {
    const l = valley();
    l.s.map.water[at(l.s.map, 11, 5)] = 1;
    const check = checkPlacement(l.s, l.ctx, 'house', 10, 4);
    expect(check.why).toBe('underWater');
    expect(check.tiles).toEqual([true, true, true, false]);
  });

  it('lets a flood-proof building be placed on its bank or marsh while the flood stands over it', () => {
    const l = valley();
    const { map } = l.s;
    // The flood stands over the bank beside the river and over a bed of reeds farther in.
    setGround(map, 14, 6, 15, 7, 8, Terrain.Marsh);
    for (let y = 0; y < map.h; y++) for (let x = 2; x <= 17; x++) map.water[at(map, x, y)] = 1;
    // Every building that stands in the flood is allowed where its own rule puts it.
    for (const def of Object.values(l.ctx.content.buildings)) {
      if (!standsInFlood(def)) continue;
      const rule = def.placement;
      if (!rule.besideWater && !rule.besideWaterOrMarsh) continue;
      const check = checkPlacement(l.s, l.ctx, def.id, 2, 4);
      expect(check.why, def.id).not.toBe('underWater');
      expect(check.tiles.every(Boolean), def.id).toBe(true);
    }
    expect(checkPlacement(l.s, l.ctx, 'fishery', 2, 4)).toMatchObject({ ok: true, why: 'ok' });
    expect(checkPlacement(l.s, l.ctx, 'reedCutter', 12, 6)).toMatchObject({ ok: true, why: 'ok' });
    // The order is carried out: the site is marked out while the water still stands over it.
    expect(place(l, 'fishery', 2, 4).ok).toBe(true);
    expect(l.s.buildings.some((b) => b.type === 'fishery' && b.x === 2 && b.y === 4)).toBe(true);
    // Away from its bank it is refused for its own reason, not for the water.
    expect(place(l, 'fishery', 10, 4).why).toBe('needsWater');
    // A home, a granary or a workshop still waits for the flood to fall.
    for (const type of ['house', 'granary', 'potter'] as const)
      expect(checkPlacement(l.s, l.ctx, type, 8, 4).why, type).toBe('underWater');
  });

  it('wants a fishing wharf beside the river', () => {
    const l = valley();
    expect(place(l, 'fishery', 10, 4).why).toBe('needsWater');
    // Touching the river only at a corner is not beside it.
    setGround(l.s.map, 1, 0, 1, 3, 30, Terrain.Soil);
    for (let y = 0; y <= 3; y++) l.s.map.water[at(l.s.map, 1, y)] = 0;
    expect(place(l, 'fishery', 2, 2).why).toBe('needsWater');
    expect(place(l, 'fishery', 2, 8).ok).toBe(true);
  });

  it('wants a reed cutter and a papyrus maker beside a marsh, and nowhere else', () => {
    for (const type of ['reedCutter', 'papyrusMaker'] as const) {
      const l = valley();
      expect(place(l, type, 10, 4).why).toBe('needsMarsh');
      // The river's own bank does not do: reeds grow in the marsh (the designer's ruling).
      expect(place(l, type, 2, 10).why).toBe('needsMarsh');
      // Nor does a canal dug beside the spot.
      setFeature(l.s.map, 12, 4, 12, 5, Feature.Canal);
      expect(place(l, type, 10, 4).why).toBe('needsMarsh');
      setGround(l.s.map, 10, 6, 10, 6, 30, Terrain.Marsh);
      expect(place(l, type, 10, 4).ok).toBe(true);
    }
  });

  it('wants the buildings of the river beside the river itself: a canal is not the river', () => {
    for (const type of ['fishery', 'dock', 'ferry', 'nilometer'] as const) {
      const l = valley();
      l.s.knowledge.known.push('nilometer', 'plankBoats');
      for (const good of ['wood', 'mudbrick', 'reeds', 'limestone'] as const) l.s.stock[good] = 100;
      expect(place(l, type, 12, 4).why, type).toBe('needsWater');
      // A canal on every side, with water in it, changes nothing.
      setFeature(l.s.map, 11, 3, 15, 3, Feature.Canal);
      setFeature(l.s.map, 11, 4, 11, 6, Feature.Canal);
      for (let i = 0; i < l.s.map.water.length; i++) {
        if (l.s.map.feature[i] === Feature.Canal) l.s.map.water[i] = 1;
      }
      touch(l.s.map);
      expect(place(l, type, 12, 4).why, type).toBe('needsWater');
      expect(place(l, type, 2, 10).ok, type).toBe(true);
    }
  });

  it('wants a garden within three tiles of the river or a finished well: a canal runs dry', () => {
    const l = valley();
    setGround(l.s.map, 8, 0, 23, 15, 30, Terrain.Soil);
    expect(place(l, 'garden', 5, 2).why).toBe('needsLastingWater');
    expect(place(l, 'garden', 4, 2).ok).toBe(true);
    expect(place(l, 'garden', 14, 2).why).toBe('needsLastingWater');
    setFeature(l.s.map, 18, 2, 18, 2, Feature.Canal);
    expect(place(l, 'garden', 14, 2).why).toBe('needsLastingWater');
    const well = addBuilding(l, 'well', 18, 10, { built: 0.5 });
    expect(place(l, 'garden', 14, 10).why).toBe('needsLastingWater');
    well.built = 1;
    expect(place(l, 'garden', 14, 10).ok).toBe(true);
  });

  it('takes a shaduf beside the river, a well or a canal', () => {
    const l = valley();
    l.s.knowledge.known.push('shaduf');
    setGround(l.s.map, 8, 0, 23, 15, 30, Terrain.Soil);
    expect(place(l, 'shaduf', 14, 2).why).toBe('tooFarFromWater');
    setFeature(l.s.map, 16, 2, 16, 2, Feature.Canal);
    expect(place(l, 'shaduf', 14, 2).why).toBe('tooFarFromWater');
    expect(place(l, 'shaduf', 15, 2).ok).toBe(true);
  });

  it('wants a quarry on an outcrop of stone', () => {
    const l = valley();
    l.s.knowledge.known.push('stoneMasonry');
    expect(place(l, 'quarry', 12, 4).why).toBe('needsDeposit');
    setFeature(l.s.map, 14, 6, 14, 6, Feature.Limestone);
    expect(place(l, 'quarry', 12, 4).ok).toBe(true);
    // Building does not clear the stone the quarry is there to cut.
    expect(l.s.map.feature[at(l.s.map, 14, 6)]).toBe(Feature.Limestone);
  });

  it('wants a woodcutter near trees, not counting those it would stand on', () => {
    const l = valley();
    expect(place(l, 'woodcutter', 12, 6).why).toBe('needsTrees');
    setFeature(l.s.map, 12, 6, 13, 7, Feature.Trees);
    setFeature(l.s.map, 16, 6, 17, 6, Feature.Trees);
    expect(place(l, 'woodcutter', 12, 6).why).toBe('needsTrees');
    setFeature(l.s.map, 18, 11, 18, 11, Feature.Trees);
    expect(place(l, 'woodcutter', 12, 6).ok).toBe(true);
  });

  it('gives the same verdict from a check, and a check changes nothing', () => {
    const l = valley();
    const before = serialize(l.s);
    const commands: Command[] = [
      { t: 'place', b: 'house', x: 10, y: 4 },
      { t: 'place', b: 'fishery', x: 14, y: 10 },
      { t: 'paint', tool: 'road', tiles: [at(l.s.map, 10, 10)] },
      { t: 'paint', tool: 'dike', tiles: [at(l.s.map, 12, 12)] },
      { t: 'priority', order: ['works', 'building', 'crafts', 'services', 'food'] },
      { t: 'callUp', mode: 'always' },
      { t: 'demolish', id: 99 },
      { t: 'pause', id: 99, paused: true },
      { t: 'research', d: 'nilometer' },
      { t: 'festival' },
    ];
    const verdicts = commands.map((cmd) => checkCommand(l.s, l.ctx, cmd));
    expect(serialize(l.s)).toBe(before);
    expect(commands.map((cmd) => applyCommand(l.s, l.ctx, cmd))).toEqual(verdicts);
  });
});

describe('placing a building: the deed and the warnings', () => {
  it('leaves a site on the map and clears roads, trees and field marks under it', () => {
    const l = valley();
    const map = l.s.map;
    setFeature(map, 4, 4, 4, 4, Feature.Road);
    setFeature(map, 5, 4, 5, 4, Feature.Trees);
    map.crop[at(map, 4, 5)] = Crop.Grain;
    map.cropStage[at(map, 4, 5)] = CropStage.Growing;
    map.cropYield[at(map, 4, 5)] = 40;
    const rev = map.rev;
    const cropRev = map.cropRev;
    expect(place(l, 'house', 4, 4).ok).toBe(true);
    const b = l.s.buildings[0];
    expect(b).toMatchObject({ type: 'house', x: 4, y: 4, built: 0, paid: false, level: 1, people: 0 });
    expect(l.ctx.cache.byId.get(b.id)).toBe(b);
    for (const [x, y] of [
      [4, 4],
      [5, 4],
      [4, 5],
      [5, 5],
    ]) {
      expect(map.bld[at(map, x, y)]).toBe(b.id);
      expect(map.feature[at(map, x, y)]).toBe(Feature.None);
    }
    expect([map.crop[at(map, 4, 5)], map.cropStage[at(map, 4, 5)], map.cropYield[at(map, 4, 5)]]).toEqual([
      0, 0, 0,
    ]);
    expect(map.rev).toBeGreaterThan(rev);
    expect(map.cropRev).toBeGreaterThan(cropRev);
    expect(l.s.nextId).toBe(b.id + 1);
  });

  it('warns of flood risk on ground the usual flood and one spread more would reach', () => {
    const low = land(riverPlain(16, 8, 12));
    expect(checkPlacement(low.s, low.ctx, 'house', 6, 2).warnings).toContain('floodRisk');
    // A fishing wharf is at home in the water.
    expect(checkPlacement(low.s, low.ctx, 'fishery', 1, 2).warnings).not.toContain('floodRisk');
    const high = land(riverPlain(16, 8, 18));
    expect(checkPlacement(high.s, high.ctx, 'house', 6, 2).warnings).not.toContain('floodRisk');
  });

  it('warns when a workplace would stand far from any store', () => {
    const l = valley();
    addBuilding(l, 'townCentre', 9, 2);
    ensureCache(l.s, l.ctx);
    expect(checkPlacement(l.s, l.ctx, 'potter', 14, 2).warnings).not.toContain('farFromStore');
    // Thirteen tiles of open ground is beyond the twelve that count as near.
    expect(checkPlacement(l.s, l.ctx, 'potter', 12, 14).warnings).not.toContain('farFromStore');
    expect(checkPlacement(l.s, l.ctx, 'potter', 22, 14).warnings).toContain('farFromStore');
    // A home does not carry goods to a store.
    expect(checkPlacement(l.s, l.ctx, 'house', 22, 14).warnings).not.toContain('farFromStore');
  });

  it('warns when the stores lack the materials or there are no free workers', () => {
    const l = valley();
    expect(checkPlacement(l.s, l.ctx, 'potter', 14, 2).warnings).toEqual(
      expect.arrayContaining(['noMaterials', 'noWorkers']),
    );
    l.s.stock.mudbrick = 10;
    l.s.labour.free = 3;
    const calm = checkPlacement(l.s, l.ctx, 'potter', 14, 2).warnings;
    expect(calm).not.toContain('noMaterials');
    expect(calm).not.toContain('noWorkers');
    expect(checkPlacement(l.s, l.ctx, 'house', -1, 2).warnings).toEqual([]);
  });
});

describe('painting: the refusals', () => {
  it('refuses a tool the mission does not offer', () => {
    const allowed = { ...landMission().allowed, paint: ['grain'] as PaintTool[] };
    const l = valley(landMission({ allowed }));
    const tile = at(l.s.map, 4, 4);
    expect(paint(l, 'road', [tile])).toEqual({ ok: false, why: 'notAllowed' });
    expect(checkPaint(l.s, l.ctx, 'road', [tile])).toEqual({ tiles: [false], count: 0, work: 0 });
    expect(paint(l, 'grain', [tile]).ok).toBe(true);
  });

  it('lets dikes and canals be dug from the first day: they need no discovery', () => {
    const l = valley();
    expect(l.s.knowledge.known).toEqual([]);
    expect(paint(l, 'dike', [at(l.s.map, 4, 4)]).ok).toBe(true);
    expect(paint(l, 'canal', [at(l.s.map, 6, 4)]).ok).toBe(true);
    // No discovery speaks of them any longer: sixteen remain.
    expect(DISCOVERY_ORDER).toHaveLength(16);
    expect(Object.keys(DISCOVERIES).sort()).toEqual([...DISCOVERY_ORDER].sort());
    expect(Object.keys(DISCOVERIES).some((id) => /irrigation/i.test(id))).toBe(false);
    expect(DISCOVERIES.shaduf.needs).toEqual([]);
    // Only the mission can withhold them.
    const none = valley(landMission({ allowed: { ...l.ctx.mission.allowed, paint: ['road'] } }));
    expect(paint(none, 'dike', [at(none.s.map, 4, 4)]).why).toBe('notAllowed');
  });

  it('refuses no tiles at all, and tiles that are not on the map', () => {
    const l = valley();
    expect(paint(l, 'road', []).why).toBe('offMap');
    expect(paint(l, 'road', [-1]).why).toBe('offMap');
    expect(paint(l, 'road', [24 * 16]).why).toBe('offMap');
    expect(paint(l, 'road', [2.5]).why).toBe('offMap');
  });

  it('lays roads on land only, and not over buildings, earthworks, stone or other roads', () => {
    const l = valley();
    const map = l.s.map;
    expect(paint(l, 'road', [at(map, 0, 4)]).why).toBe('terrain');
    addBuilding(l, 'potter', 10, 4);
    expect(paint(l, 'road', [at(map, 10, 4)]).why).toBe('occupied');
    setFeature(map, 14, 4, 14, 4, Feature.Canal);
    setFeature(map, 15, 4, 15, 4, Feature.Dike);
    setFeature(map, 16, 4, 16, 4, Feature.Limestone);
    setFeature(map, 17, 4, 17, 4, Feature.Road);
    map.plan[at(map, 18, 4)] = Feature.Canal;
    for (let x = 14; x <= 18; x++) expect(paint(l, 'road', [at(map, x, 4)]).why).toBe('occupied');
  });

  it('marks fields on bare soil only', () => {
    const l = valley();
    const map = l.s.map;
    expect(paint(l, 'grain', [at(map, 12, 4)]).why).toBe('terrain');
    expect(paint(l, 'flax', [at(map, 0, 4)]).why).toBe('terrain');
    setFeature(map, 3, 4, 3, 4, Feature.Road);
    setFeature(map, 4, 4, 4, 4, Feature.Dike);
    setFeature(map, 5, 4, 5, 4, Feature.Canal);
    setFeature(map, 6, 4, 6, 4, Feature.Trees);
    map.plan[at(map, 7, 4)] = Feature.Dike;
    for (let x = 3; x <= 7; x++) expect(paint(l, 'grain', [at(map, x, 4)]).why).toBe('occupied');
    addBuilding(l, 'garden', 3, 8);
    expect(paint(l, 'grain', [at(map, 3, 8)]).why).toBe('occupied');
    expect(paint(l, 'grain', [at(map, 3, 12)]).ok).toBe(true);
    // The same crop again is nothing to do.
    expect(paint(l, 'grain', [at(map, 3, 12)]).why).toBe('occupied');
  });

  it('plans dikes and canals on soil, sand or marsh that is free of buildings', () => {
    const l = valley();
    const map = l.s.map;
    setGround(map, 20, 4, 20, 4, 30, Terrain.Rock);
    expect(paint(l, 'dike', [at(map, 20, 4)]).why).toBe('terrain');
    expect(paint(l, 'canal', [at(map, 0, 4)]).why).toBe('terrain');
    addBuilding(l, 'potter', 10, 4);
    expect(paint(l, 'dike', [at(map, 10, 4)]).why).toBe('occupied');
    setFeature(map, 14, 4, 14, 4, Feature.Dike);
    setFeature(map, 15, 4, 15, 4, Feature.Canal);
    expect(paint(l, 'dike', [at(map, 14, 4)]).why).toBe('occupied');
    expect(paint(l, 'canal', [at(map, 15, 4)]).why).toBe('occupied');
    expect(paint(l, 'canal', [at(map, 16, 4)]).ok).toBe(true);
    // Planned already: nothing to add.
    expect(paint(l, 'canal', [at(map, 16, 4)]).why).toBe('occupied');
    setGround(map, 18, 4, 18, 4, 8, Terrain.Marsh);
    expect(paint(l, 'dike', [at(map, 18, 4)]).ok).toBe(true);
  });

  it('refuses to erase where there is nothing to erase', () => {
    const l = valley();
    setFeature(l.s.map, 6, 4, 6, 4, Feature.Trees);
    expect(paint(l, 'erase', [at(l.s.map, 5, 4)]).why).toBe('unknown');
    expect(paint(l, 'erase', [at(l.s.map, 6, 4)]).why).toBe('unknown');
  });
});

describe('painting: what it leaves on the map', () => {
  it('lays a road at once, through a grove if need be, and over a field mark', () => {
    const l = valley();
    const map = l.s.map;
    setFeature(map, 5, 4, 5, 4, Feature.Trees);
    map.crop[at(map, 6, 4)] = Crop.Grain;
    map.cropStage[at(map, 6, 4)] = CropStage.Sown;
    const rev = map.rev;
    const tiles = [at(map, 4, 4), at(map, 5, 4), at(map, 6, 4)];
    expect(checkPaint(l.s, l.ctx, 'road', tiles)).toEqual({ tiles: [true, true, true], count: 3, work: 0 });
    expect(paint(l, 'road', tiles).ok).toBe(true);
    for (const tile of tiles) expect(map.feature[tile]).toBe(Feature.Road);
    expect([map.crop[at(map, 6, 4)], map.cropStage[at(map, 6, 4)]]).toEqual([Crop.None, CropStage.Empty]);
    expect(map.rev).toBeGreaterThan(rev);
  });

  it('paints the tiles it can and says which, counting a tile named twice once', () => {
    const l = valley();
    const map = l.s.map;
    const tiles = [at(map, 4, 4), at(map, 12, 4), at(map, 4, 4), at(map, 5, 4), -3];
    const check = checkPaint(l.s, l.ctx, 'grain', tiles);
    expect(check).toEqual({ tiles: [true, false, false, true, false], count: 2, work: 0 });
    const rev = map.rev;
    const cropRev = map.cropRev;
    expect(paint(l, 'grain', tiles).ok).toBe(true);
    expect(map.crop[at(map, 4, 4)]).toBe(Crop.Grain);
    expect(map.crop[at(map, 5, 4)]).toBe(Crop.Grain);
    expect(map.crop[at(map, 12, 4)]).toBe(Crop.None);
    // Field marks change what is drawn, not where water or people can go.
    expect(map.rev).toBe(rev);
    expect(map.cropRev).toBeGreaterThan(cropRev);
  });

  it('ploughs in a standing crop when the field is given to the other crop', () => {
    const l = valley();
    const map = l.s.map;
    const tile = at(map, 4, 4);
    map.crop[tile] = Crop.Grain;
    map.cropStage[tile] = CropStage.Growing;
    map.cropAge[tile] = 40;
    map.cropYield[tile] = 55;
    expect(paint(l, 'flax', [tile]).ok).toBe(true);
    expect([map.crop[tile], map.cropStage[tile], map.cropAge[tile], map.cropYield[tile]]).toEqual([
      Crop.Flax,
      CropStage.Empty,
      0,
      0,
    ]);
  });

  it('plans a dike or canal as work to be done, and says how much', () => {
    const l = valley();
    const map = l.s.map;
    const tiles = [at(map, 10, 4), at(map, 11, 4), at(map, 12, 4)];
    expect(checkPaint(l.s, l.ctx, 'dike', tiles).work).toBe(3 * K.dikeWork);
    expect(checkPaint(l.s, l.ctx, 'canal', tiles).work).toBe(3 * K.canalWork);
    const rev = map.rev;
    expect(paint(l, 'dike', tiles).ok).toBe(true);
    for (const tile of tiles) {
      expect(map.plan[tile]).toBe(Feature.Dike);
      expect(map.planWork[tile]).toBe(K.dikeWork * 10);
      expect(map.feature[tile]).toBe(Feature.None);
    }
    expect(map.rev).toBeGreaterThan(rev);
    // A canal can be planned where a dike was planned: the plan changes.
    expect(paint(l, 'canal', [tiles[0]]).ok).toBe(true);
    expect(map.plan[tiles[0]]).toBe(Feature.Canal);
    expect(map.planWork[tiles[0]]).toBe(K.canalWork * 10);
    // A breached dike may be planned again by hand.
    setFeature(map, 16, 4, 16, 4, Feature.Dike);
    map.dikeHp[at(map, 16, 4)] = 0;
    expect(paint(l, 'dike', [at(map, 16, 4)]).ok).toBe(true);
  });

  it('erases roads, field marks, plans, dikes and canals', () => {
    const l = valley();
    const map = l.s.map;
    setFeature(map, 3, 4, 3, 4, Feature.Road);
    setFeature(map, 4, 4, 4, 4, Feature.Dike);
    setFeature(map, 5, 4, 5, 4, Feature.Canal);
    map.plan[at(map, 6, 4)] = Feature.Dike;
    map.planWork[at(map, 6, 4)] = 30;
    map.crop[at(map, 7, 4)] = Crop.Flax;
    map.cropStage[at(map, 7, 4)] = CropStage.Ripe;
    map.cropYield[at(map, 7, 4)] = 30;
    const tiles = [3, 4, 5, 6, 7].map((x) => at(map, x, 4));
    expect(paint(l, 'erase', tiles).ok).toBe(true);
    for (const tile of tiles) {
      expect(map.feature[tile]).toBe(Feature.None);
      expect(map.plan[tile]).toBe(Feature.None);
      expect(map.planWork[tile]).toBe(0);
      expect(map.dikeHp[tile]).toBe(0);
      expect(map.crop[tile]).toBe(Crop.None);
      expect(map.cropStage[tile]).toBe(CropStage.Empty);
      expect(map.cropYield[tile]).toBe(0);
    }
  });
});

describe('demolishing', () => {
  it('refuses a building that is not there, the town centre and a finished great work', () => {
    const l = valley();
    const centre = addBuilding(l, 'townCentre', 9, 2);
    const tomb = addBuilding(l, 'mastaba', 14, 2);
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: 99 }).why).toBe('unknown');
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: centre.id }).why).toBe('notAllowed');
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: tomb.id }).why).toBe('notAllowed');
    // A great work still going up can be given up.
    tomb.built = 0.4;
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: tomb.id }).ok).toBe(true);
    expect(l.s.buildings).toEqual([centre]);
  });

  it('gives back half the cost of a building that was paid for', () => {
    const l = valley();
    const granary = addBuilding(l, 'granary', 10, 4);
    const rev = l.s.map.rev;
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: granary.id }).ok).toBe(true);
    expect(l.s.stock.mudbrick).toBe(30 * K.demolishRefund);
    expect(l.s.stock.wood).toBe(4 * K.demolishRefund);
    expect(l.s.buildings).toEqual([]);
    expect(l.ctx.cache.byId.has(granary.id)).toBe(false);
    for (let y = 4; y < 7; y++) for (let x = 10; x < 13; x++) expect(l.s.map.bld[at(l.s.map, x, y)]).toBe(0);
    expect(l.s.map.rev).toBeGreaterThan(rev);
  });

  it('gives nothing back for a site whose materials were never taken', () => {
    const l = valley();
    expect(place(l, 'granary', 10, 4).ok).toBe(true);
    const site = l.s.buildings[0];
    expect(site.paid).toBe(false);
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: site.id }).ok).toBe(true);
    expect(l.s.stock.mudbrick).toBe(0);
    expect(l.s.stock.wood).toBe(0);
  });

  it('turns the people of a demolished home out of doors', () => {
    const l = valley();
    const home = addHome(l, 10, 4, 4);
    addHome(l, 14, 4, 3);
    expect(applyCommand(l.s, l.ctx, { t: 'demolish', id: home.id }).ok).toBe(true);
    expect(l.s.people).toBe(3);
    expect(l.s.homeless).toBe(4);
    expect(l.s.stock.reeds).toBe(4 * K.demolishRefund);
  });
});

describe('switching a building off and on', () => {
  it('refuses a building that is not there, a home and the town centre', () => {
    const l = valley();
    const centre = addBuilding(l, 'townCentre', 9, 2);
    const home = addHome(l, 14, 4);
    expect(applyCommand(l.s, l.ctx, { t: 'pause', id: 99, paused: true }).why).toBe('unknown');
    expect(applyCommand(l.s, l.ctx, { t: 'pause', id: home.id, paused: true }).why).toBe('notAllowed');
    expect(applyCommand(l.s, l.ctx, { t: 'pause', id: centre.id, paused: true }).why).toBe('notAllowed');
  });

  it('stops a workplace at once and lets it start again', () => {
    const l = valley();
    const potter = addBuilding(l, 'potter', 10, 4);
    expect(applyCommand(l.s, l.ctx, { t: 'pause', id: potter.id, paused: true }).ok).toBe(true);
    expect(potter).toMatchObject({ paused: true, active: false, staff: 0 });
    expect(applyCommand(l.s, l.ctx, { t: 'pause', id: potter.id, paused: false }).ok).toBe(true);
    expect(potter.paused).toBe(false);
  });

  it('takes a switched-off market out of reach of the homes at once', () => {
    const l = valley();
    const market = addBuilding(l, 'market', 10, 4);
    ensureCache(l.s, l.ctx);
    const door = at(l.s.map, 12, 4);
    expect(l.ctx.cache.reach.market[door]).toBeLessThan(65535);
    applyCommand(l.s, l.ctx, { t: 'pause', id: market.id, paused: true });
    expect(l.ctx.cache.reach.market[door]).toBe(65535);
  });
});

describe('the order of work and the call-up', () => {
  it('sets the five priorities from a full list, first served first', () => {
    const l = valley();
    const order = ['building', 'food', 'works', 'crafts', 'services'] as const;
    expect(applyCommand(l.s, l.ctx, { t: 'priority', order: [...order] }).ok).toBe(true);
    expect(l.s.labour.priority).toEqual({ building: 1, food: 2, works: 3, crafts: 4, services: 5 });
  });

  it('refuses a list that leaves a kind of work out or names one twice', () => {
    const l = valley();
    const before = { ...l.s.labour.priority };
    expect(applyCommand(l.s, l.ctx, { t: 'priority', order: ['food', 'building'] }).why).toBe('unknown');
    const twice: Command = { t: 'priority', order: ['food', 'food', 'crafts', 'building', 'works'] };
    expect(applyCommand(l.s, l.ctx, twice).why).toBe('unknown');
    expect(l.s.labour.priority).toEqual(before);
  });

  it('sets the call-up, and refuses a mode it does not know', () => {
    const l = valley();
    expect(l.s.labour.callUp).toBe('akhet');
    expect(applyCommand(l.s, l.ctx, { t: 'callUp', mode: 'always' }).ok).toBe(true);
    expect(l.s.labour.callUp).toBe('always');
    expect(applyCommand(l.s, l.ctx, { t: 'callUp', mode: 'never' }).ok).toBe(true);
    const odd = { t: 'callUp', mode: 'sometimes' } as unknown as Command;
    expect(applyCommand(l.s, l.ctx, odd).why).toBe('unknown');
    expect(l.s.labour.callUp).toBe('never');
  });
});

describe('the other commands', () => {
  it('passes them on and returns their verdict', () => {
    const l = valley();
    expect(applyCommand(l.s, l.ctx, { t: 'research', d: 'nilometer' })).toEqual({
      ok: false,
      why: 'noPoints',
    });
    l.s.knowledge.points = 1000;
    expect(applyCommand(l.s, l.ctx, { t: 'research', d: 'nilometer' }).ok).toBe(true);
    expect(l.s.knowledge.known).toContain('nilometer');
  });

  it('refuses a command it has never heard of', () => {
    const l = valley();
    const odd = { t: 'dance' } as unknown as Command;
    expect(applyCommand(l.s, l.ctx, odd)).toEqual({ ok: false, why: 'unknown' });
    expect(checkCommand(l.s, l.ctx, odd)).toEqual({ ok: false, why: 'unknown' });
  });
});
