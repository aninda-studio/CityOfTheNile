// SPDX-License-Identifier: GPL-3.0-or-later
//
// Speed: a full-size valley (96 by 128 tiles) with a town of about 300 buildings, fields and a year
// of weather. The average time of a day step over that year is printed and must stay under 15 ms on
// the machine that runs the tests (the budget on a phone is 4 ms; see technical design 9).
import { describe, expect, it } from 'vitest';
import { DISCOVERY_ORDER } from '../../../src/content/discoveries';
import { applyCommand, checkPlacement } from '../../../src/core/commands';
import { K, QC } from '../../../src/core/constants';
import { storeCapacity } from '../../../src/core/economy';
import { drawPeak, updateFlood } from '../../../src/core/flood';
import { findStartSite, generateMap } from '../../../src/core/mapgen';
import { ensureCache } from '../../../src/core/pathing';
import { stepDay } from '../../../src/core/sim';
import { type BuildingId, Crop, Feature, Terrain } from '../../../src/core/types';
import { addBuilding, FULL_VALLEY, type Land, land, landMission } from './helpers';

const TOWN_SIZE = 300;
/** The mix of a working town: mostly homes, with the workplaces and services they need among them. */
const TOWN_MIX: BuildingId[] = [
  'house',
  'house',
  'house',
  'potter',
  'house',
  'house',
  'market',
  'house',
  'house',
  'weaver',
  'house',
  'house',
  'well',
  'house',
  'house',
  'granary',
  'house',
  'house',
  'shrine',
  'house',
  'house',
  'storehouse',
  'house',
  'house',
  'bakery',
  'house',
  'house',
  'papyrusMaker',
  'house',
  'house',
  'scribes',
  'house',
  'house',
  'court',
  'house',
  'house',
  'physician',
  'house',
  'house',
  'guardPost',
];
const BANK_MIX: BuildingId[] = ['fishery', 'reedCutter', 'brickyard'];

/** Places a finished building through the placement rules; returns false if it may not stand there. */
function raise(l: Land, type: BuildingId, x: number, y: number): boolean {
  if (!checkPlacement(l.s, l.ctx, type, x, y).ok) return false;
  const people = type === 'house' ? 4 : undefined;
  addBuilding(l, type, x, y, people ? { level: 1, people } : {});
  if (people) l.s.people += people;
  return true;
}

/** A town of about 300 buildings on a full-size valley, with roads, fields, stores and a flood on its way. */
function bigTown(): Land {
  const map = generateMap(FULL_VALLEY, 20261224);
  // An ordinary flood of 15 cubits in both years, so that the town on the higher plain stays dry.
  const l = land(map, landMission({ flood: { mean: 15, spread: 1.4, script: [15, 15] } }));
  const { s, ctx } = l;
  s.knowledge.known = [...DISCOVERY_ORDER];
  const site = findStartSite(map);
  addBuilding(l, 'townCentre', site % map.w, Math.floor(site / map.w));
  // The standing of a town opens every building the mix asks for.
  s.people = 400;
  let placed = 0;
  // Along the banks: fishing wharves, reed cutters and brickyards, every few rows.
  for (let y = 4; y < map.h - 4 && placed < 24; y += 5) {
    for (let x = 1; x < map.w - 3; x++) {
      if (raise(l, BANK_MIX[placed % BANK_MIX.length], x, y)) {
        placed += 1;
        break;
      }
    }
  }
  // On the dry ground of both banks: a lattice of plots with lanes between them.
  for (let y = 2; y < map.h - 4 && placed < TOWN_SIZE; y += 3) {
    for (let x = 2; x < map.w - 4 && placed < TOWN_SIZE; x += 3) {
      const dry = map.elev[y * map.w + x] >= 16 * QC && map.terrain[y * map.w + x] !== Terrain.Rock;
      // Where the plot is too small for what comes next in the mix, a home goes there instead.
      if (dry && (raise(l, TOWN_MIX[placed % TOWN_MIX.length], x, y) || raise(l, 'house', x, y))) placed += 1;
    }
  }
  s.people = s.buildings.reduce((sum, b) => sum + (b.people ?? 0), 0);
  // Roads along the lanes between the rows of plots, and grain on the black land.
  const roads: number[] = [];
  const fields: number[] = [];
  for (let i = 0; i < map.terrain.length; i++) {
    const y = Math.floor(i / map.w);
    if (map.bld[i] !== 0 || map.feature[i] !== Feature.None) continue;
    if (map.terrain[i] === Terrain.Sand && y % 3 === 1) roads.push(i);
    if (map.terrain[i] === Terrain.Soil && map.elev[i] < 15 * QC && fields.length < 1800) fields.push(i);
  }
  applyCommand(s, ctx, { t: 'paint', tool: 'road', tiles: roads });
  applyCommand(s, ctx, { t: 'paint', tool: 'grain', tiles: fields });
  for (const good of ['grain', 'fish', 'reeds', 'mudbrick', 'wood', 'pottery', 'flax', 'papyrus'] as const)
    s.stock[good] = 400;
  s.stock.grain = 4000;
  s.capacity = storeCapacity(s, ctx);
  // This town has far more food workplaces for its size than a played one, and its fields are vast:
  // its people keep the stores and markets staffed first, as a player in their place would.
  s.labour.priority = { services: 1, food: 2, building: 3, crafts: 4, works: 5 };
  s.flood.peak = drawPeak(s, ctx, 1);
  updateFlood(s, ctx);
  ensureCache(s, ctx);
  return l;
}

describe('the speed of the day step', () => {
  it('averages under 15 ms a day over a year on a 96 by 128 map with about 300 buildings', () => {
    const l = bigTown();
    const { s, ctx } = l;
    const buildings = s.buildings.length;
    const fields = s.map.crop.reduce((sum, c) => sum + (c === Crop.None ? 0 : 1), 0);
    expect(buildings).toBeGreaterThanOrEqual(280);
    expect(fields).toBeGreaterThan(1000);
    const peopleAtStart = s.people;
    let slowest = 0;
    const t0 = performance.now();
    for (let day = 0; day < K.daysPerYear; day++) {
      const d0 = performance.now();
      stepDay(s, ctx);
      slowest = Math.max(slowest, performance.now() - d0);
      s.fx.length = 0;
    }
    const average = (performance.now() - t0) / K.daysPerYear;
    console.log(
      `day step on ${s.map.w} by ${s.map.h} with ${buildings} buildings, ${fields} field tiles and ` +
        `${peopleAtStart} people: average ${average.toFixed(2)} ms, slowest day ${slowest.toFixed(1)} ms`,
    );
    // The year was a real one: the town lived through it and brought a harvest in.
    expect(s.people).toBeGreaterThan(peopleAtStart / 2);
    expect(s.stats.years).toHaveLength(1);
    expect(s.stats.years[0]?.harvest).toBeGreaterThan(500);
    expect(average).toBeLessThan(15);
  });
});
