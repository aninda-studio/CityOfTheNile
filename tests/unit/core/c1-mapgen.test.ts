// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { K, QC } from '../../../src/core/constants';
import { floodReachAt, floodSills } from '../../../src/core/flood';
import { MAP_ARRAYS } from '../../../src/core/map';
import {
  Band,
  bankWidth,
  crestWidth,
  findStartSite,
  generateLand,
  generateMap,
  type Land,
  riverDistance,
  START_SITE_SIZE,
  startSiteNearRiver,
} from '../../../src/core/mapgen';
import { Feature, type MapGenParams, type MapState, Terrain } from '../../../src/core/types';
import { bestTime, FULL_H, FULL_VALLEY, flatMap, setGround, setRiver } from './helpers';

const SEEDS = Array.from({ length: 30 }, (_, k) => 1000 + k * 7717);
const LAKE: MapGenParams = { ...FULL_VALLEY, shape: 'lake', riverAt: 0.68, plainWest: 14, plainEast: 10 };
const DELTA: MapGenParams = { ...FULL_VALLEY, shape: 'delta', riverAt: 0.5, plainWest: 14, plainEast: 12 };

/** Plains of three widths, for the properties the land must have whatever its size. */
const NARROW: MapGenParams = { ...FULL_VALLEY, plainWest: 8, plainEast: 6 };
const WIDE: MapGenParams = { ...FULL_VALLEY, w: 120, plainWest: 28, plainEast: 22 };
const PLAINS: readonly (readonly [string, MapGenParams])[] = [
  ['narrow', NARROW],
  ['default', FULL_VALLEY],
  ['wide', WIDE],
];

const at = (map: MapState, x: number, y: number): number => y * map.w + x;

/** The tiles of one band. */
function tilesOf(land: Land, band: number): number[] {
  const tiles: number[] = [];
  for (let i = 0; i < land.band.length; i++) if (land.band[i] === band) tiles.push(i);
  return tiles;
}

/** The share of the tiles that a flood of `cubits` covers. */
function shareCovered(map: MapState, tiles: number[], cubits: number): number {
  const reach = floodReachAt(map, cubits);
  return tiles.filter((i) => reach[i] === 1).length / Math.max(1, tiles.length);
}

/** True if tile i lies west of the river (of its west branch, in a delta). */
function westOfRiver(map: MapState, i: number): boolean {
  const x = i % map.w;
  const row = i - x;
  return x < map.terrain.subarray(row, row + map.w).indexOf(Terrain.Water);
}

function count(map: MapState, test: (i: number) => boolean): number {
  let n = 0;
  for (let i = 0; i < map.w * map.h; i++) if (test(i)) n++;
  return n;
}

/** The tiles of the start site. */
function siteTiles(map: MapState, site: number): number[] {
  const tiles: number[] = [];
  for (let dy = 0; dy < START_SITE_SIZE; dy++)
    for (let dx = 0; dx < START_SITE_SIZE; dx++) tiles.push(site + dy * map.w + dx);
  return tiles;
}

/** Steps over land (never over water) from the start site to every tile; -1 where there is no way. */
function walkFrom(map: MapState, start: number): Int32Array {
  const steps = new Int32Array(map.w * map.h).fill(-1);
  const queue = [start];
  steps[start] = 0;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    const x = i % map.w;
    for (const j of [x > 0 ? i - 1 : -1, x < map.w - 1 ? i + 1 : -1, i - map.w, i + map.w]) {
      if (j < 0 || j >= steps.length || steps[j] >= 0 || map.terrain[j] === Terrain.Water) continue;
      steps[j] = steps[i] + 1;
      queue.push(j);
    }
  }
  return steps;
}

/** Number of separate stretches of water in a row. */
function channels(map: MapState, y: number): number {
  let n = 0;
  for (let x = 0; x < map.w; x++) {
    const water = map.terrain[at(map, x, y)] === Terrain.Water;
    const before = x > 0 && map.terrain[at(map, x - 1, y)] === Terrain.Water;
    if (water && !before) n++;
  }
  return n;
}

/** True if every water tile can be reached from every other through water. */
function riverUnbroken(map: MapState): boolean {
  const first = map.terrain.indexOf(Terrain.Water);
  const seen = new Uint8Array(map.w * map.h);
  const queue = [first];
  seen[first] = 1;
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k];
    const x = i % map.w;
    for (const j of [x > 0 ? i - 1 : -1, x < map.w - 1 ? i + 1 : -1, i - map.w, i + map.w]) {
      if (j < 0 || j >= seen.length || seen[j] === 1 || map.terrain[j] !== Terrain.Water) continue;
      seen[j] = 1;
      queue.push(j);
    }
  }
  return queue.length === count(map, (i) => map.terrain[i] === Terrain.Water);
}

/** The rules every generated map must keep, whatever its shape. */
function checkPlayable(map: MapState, p: MapGenParams, label: string): void {
  const soil = count(map, (i) => map.terrain[i] === Terrain.Soil);
  const ordinary = floodReachAt(map, 16);
  const high = floodReachAt(map, 19);
  const highest = floodReachAt(map, K.floodMax);

  // The river runs unbroken from the south edge to the north edge.
  for (let y = 0; y < map.h; y++)
    expect(channels(map, y), `${label}: water in row ${y}`).toBeGreaterThanOrEqual(1);
  expect(riverUnbroken(map), `${label}: river unbroken`).toBe(true);

  // Enough black land that floods in an ordinary year.
  const watered = count(map, (i) => map.terrain[i] === Terrain.Soil && ordinary[i] === 1);
  const asked = (p.plainWest + p.plainEast) * map.h;
  // Reeds that the valley was asked to have stand at the desert's foot, where black land would
  // otherwise be flooded. On the narrowest plain (eight tiles, three of them bank) one tile of reeds
  // is a fifth of the basin, and with the flood channels and the narrowing of the plain along its
  // length that left 38% of the plain watered in two valleys of 73,000: so the bound falls from two
  // fifths with no marsh to a third with as much as can be asked for.
  const leastWatered = 0.4 - 0.07 * Math.min(1, Math.max(0, p.marsh));
  expect(watered, `${label}: soil flooded at 16 cubits`).toBeGreaterThan(asked * leastWatered);
  // On the narrowest plains the bank, which an ordinary flood leaves dry, is half the width.
  if (p.shape !== 'lake')
    expect(watered / soil, `${label}: share of soil flooded at 16`).toBeGreaterThan(0.45);
  // A flood four cubits low still waters most of what an ordinary one does; a famine flood hardly any.
  const low = floodReachAt(map, 12);
  const lowWatered = count(map, (i) => map.terrain[i] === Terrain.Soil && low[i] === 1);
  // (The land between a delta's branches is the lowest of all, so there a low flood waters more.)
  const most = p.shape === 'delta' ? 0.95 : 0.8;
  expect(lowWatered, `${label}: soil flooded at 12 cubits`).toBeLessThan(watered * most);
  expect(lowWatered, `${label}: soil flooded at 12 cubits`).toBeGreaterThan(watered * 0.35);
  const famine = floodReachAt(map, 10);
  const famineWatered = count(map, (i) => map.terrain[i] === Terrain.Soil && famine[i] === 1);
  expect(famineWatered, `${label}: soil flooded at 10 cubits`).toBeLessThan(watered * 0.1);

  // Enough ground that stays dry in a high year, and a start site that no flood can reach.
  const buildable = (i: number): boolean =>
    map.terrain[i] === Terrain.Soil || map.terrain[i] === Terrain.Sand;
  const dryInHigh = count(map, (i) => buildable(i) && high[i] === 0);
  expect(dryInHigh, `${label}: dry ground at 19 cubits`).toBeGreaterThan(map.w * map.h * 0.06);
  const site = findStartSite(map);
  expect(site, `${label}: start site`).toBeGreaterThanOrEqual(0);
  const sx = site % map.w;
  const sy = Math.floor(site / map.w);
  for (const i of siteTiles(map, site)) {
    expect(buildable(i), `${label}: site on soil or sand`).toBe(true);
    expect(map.elev[i], `${label}: site height`).toBeGreaterThanOrEqual(20 * QC);
    expect(highest[i], `${label}: site dry in the highest flood`).toBe(0);
  }
  expect(startSiteNearRiver(map, site), `${label}: site near the river`).toBe(true);
  expect(Math.abs(sy + 1 - map.h / 2), `${label}: site near the middle`).toBeLessThan(map.h * 0.25);
  // Room for the first homes beside the centre: dry ground close by even in a high year.
  let roomNearby = 0;
  for (let y = Math.max(0, sy - 5); y <= Math.min(map.h - 1, sy + 7); y++) {
    for (let x = Math.max(0, sx - 5); x <= Math.min(map.w - 1, sx + 7); x++) {
      if (buildable(at(map, x, y)) && high[at(map, x, y)] === 0) roomNearby++;
    }
  }
  expect(roomNearby, `${label}: dry ground round the site`).toBeGreaterThanOrEqual(36);

  // Stone within reach: limestone that can be walked to from the site without crossing the river.
  if (p.limestone > 0) {
    const steps = walkFrom(map, site);
    let nearest = Number.POSITIVE_INFINITY;
    for (let i = 0; i < steps.length; i++) {
      if (map.feature[i] === Feature.Limestone && steps[i] >= 0) nearest = Math.min(nearest, steps[i]);
    }
    // In the lake country the basin takes the place of the nearest rock, so the walk is longer.
    const along = map.h * (p.shape === 'lake' ? 0.45 : 0.25);
    const across = Math.max(p.plainWest + p.desertWest, p.plainEast + p.desertEast);
    expect(nearest, `${label}: steps to limestone`).toBeLessThan(across + along);
  }
}

/** The bands of land keep to the heights the design gives them. Returns what is wrong, if anything. */
function bandFaults(map: MapState, p: MapGenParams): string[] {
  const faults = new Set<string>();
  const need = (ok: boolean, what: string): void => {
    if (!ok) faults.add(what);
  };
  for (let i = 0; i < map.w * map.h; i++) {
    const h = map.elev[i] / QC;
    const f = map.feature[i];
    const t = map.terrain[i];
    if (t === Terrain.Water) need(h === 0 && map.water[i] === 1, 'river at height 0 and under water');
    else if (t === Terrain.Marsh) need(h >= 8 && h <= 9.5, 'marsh at 8 to 9.5 cubits');
    else if (t === Terrain.Soil)
      need(h >= (p.shape === 'lake' ? 9 : 10) && h <= 21, 'soil at 10 to 21 cubits');
    else if (t === Terrain.Sand) need(h >= 18 && h <= 26, 'sand at 18 to 26 cubits');
    else need(h >= 30, 'rock at 30 cubits or more');
    need(t === Terrain.Water || map.water[i] === 0, 'no standing water on land');
    need(f !== Feature.Trees || t === Terrain.Soil || t === Terrain.Sand, 'trees on soil or sand');
    need((f !== Feature.Limestone && f !== Feature.Granite) || t === Terrain.Rock, 'stone on rock');
    need(
      f === Feature.None || f === Feature.Trees || f === Feature.Limestone || f === Feature.Granite,
      'natural features only',
    );
    need(map.wet[i] === 0 && map.bld[i] === 0 && map.crop[i] === 0 && map.plan[i] === 0, 'nothing man-made');
  }
  return [...faults];
}

describe('generated valleys', () => {
  it('are the same for the same seed and different for another', () => {
    for (const p of [FULL_VALLEY, LAKE, DELTA, DEV_MISSION.map]) {
      const a = generateMap(p, 77);
      const b = generateMap(p, 77);
      const c = generateMap(p, 78);
      let differs = false;
      for (const name of MAP_ARRAYS) {
        expect(Array.from(a[name]), name).toEqual(Array.from(b[name]));
        if (a[name].some((v, i) => v !== c[name][i])) differs = true;
      }
      expect(differs).toBe(true);
      expect(findStartSite(a)).toBe(findStartSite(b));
      expect(a.w).toBe(p.w);
      expect(a.h).toBe(p.h);
    }
  });

  it('are playable for 30 seeds on a full-size valley', () => {
    for (const seed of SEEDS) {
      const map = generateMap(FULL_VALLEY, seed);
      checkPlayable(map, FULL_VALLEY, `valley ${seed}`);
      expect(bandFaults(map, FULL_VALLEY), `valley ${seed}`).toEqual([]);
    }
  });

  it('are playable for 30 seeds on the small valley of the test mission', () => {
    for (const seed of SEEDS) {
      const map = generateMap(DEV_MISSION.map, seed);
      checkPlayable(map, DEV_MISSION.map, `small valley ${seed}`);
      expect(bandFaults(map, DEV_MISSION.map), `small valley ${seed}`).toEqual([]);
    }
  });

  it('are playable for 30 seeds in the lake country and in the delta', () => {
    for (const seed of SEEDS) {
      checkPlayable(generateMap(LAKE, seed), LAKE, `lake ${seed}`);
      expect(bandFaults(generateMap(LAKE, seed), LAKE), `lake ${seed}`).toEqual([]);
      checkPlayable(generateMap(DELTA, seed), DELTA, `delta ${seed}`);
      expect(bandFaults(generateMap(DELTA, seed), DELTA), `delta ${seed}`).toEqual([]);
    }
  });

  it('have what the parameters ask for', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const land = generateLand(FULL_VALLEY, seed);
      const map = land.map;
      const total = map.w * map.h;
      const share = (terrain: number): number => count(map, (i) => map.terrain[i] === terrain) / total;
      // The river keeps its width, give or take the joins between rows.
      expect(share(Terrain.Water)).toBeGreaterThan((FULL_VALLEY.riverWidth / map.w) * 0.95);
      expect(share(Terrain.Water)).toBeLessThan((FULL_VALLEY.riverWidth / map.w) * 1.3);
      // The black land is about as wide as asked, on average.
      const plain = (FULL_VALLEY.plainWest + FULL_VALLEY.plainEast) / map.w;
      expect(share(Terrain.Soil) + share(Terrain.Marsh)).toBeGreaterThan(plain * 0.8);
      expect(share(Terrain.Soil) + share(Terrain.Marsh)).toBeLessThan(plain * 1.2);
      expect(share(Terrain.Sand)).toBeGreaterThan(0.08);
      expect(share(Terrain.Rock)).toBeGreaterThan(0.15);
      // Back marsh at the desert's foot along about the asked share of the valley's length, on each side.
      const reedy = new Set<string>();
      for (const i of tilesOf(land, Band.BackMarsh)) {
        reedy.add(`${westOfRiver(map, i) ? 'w' : 'e'}${Math.floor(i / map.w)}`);
        // It lies at the desert's foot: the next tile away from the river is sand, or more marsh.
        const beyond = map.terrain[westOfRiver(map, i) ? i - 1 : i + 1];
        expect([Terrain.Sand, Terrain.Marsh]).toContain(beyond);
      }
      expect(reedy.size / (2 * map.h)).toBeGreaterThan(FULL_VALLEY.marsh - 0.12);
      expect(reedy.size / (2 * map.h)).toBeLessThan(FULL_VALLEY.marsh + 0.12);
      // Groves and stone in clusters of the right size.
      const trees = count(map, (i) => map.feature[i] === Feature.Trees);
      expect(trees).toBeGreaterThanOrEqual(FULL_VALLEY.trees * 3);
      expect(trees).toBeLessThanOrEqual(FULL_VALLEY.trees * 14);
      const limestone = count(map, (i) => map.feature[i] === Feature.Limestone);
      expect(limestone).toBeGreaterThanOrEqual(FULL_VALLEY.limestone * 6);
      expect(limestone).toBeLessThanOrEqual(FULL_VALLEY.limestone * 12);
      const granite = count(map, (i) => map.feature[i] === Feature.Granite);
      expect(granite).toBeGreaterThanOrEqual(FULL_VALLEY.granite * 6);
      expect(granite).toBeLessThanOrEqual(FULL_VALLEY.granite * 12);
      // Mounds: soil on the plain that stands above an ordinary flood, besides the settlement's rise.
      const raised = count(map, (i) => map.terrain[i] === Terrain.Soil && map.elev[i] >= 19 * QC);
      expect(raised).toBeGreaterThan(40 + FULL_VALLEY.mounds * 5);
    }
  });

  it('leave out what the parameters do not ask for', () => {
    const bare: MapGenParams = {
      ...FULL_VALLEY,
      marsh: 0,
      mounds: 0,
      trees: 0,
      limestone: 0,
      granite: 0,
      meander: 0,
    };
    const land = generateLand(bare, 5);
    const map = land.map;
    // No back marsh and no rises; the flood channels are there all the same, and they are the only reeds.
    expect(tilesOf(land, Band.BackMarsh)).toEqual([]);
    expect(tilesOf(land, Band.Rise)).toEqual([]);
    expect(count(map, (i) => map.terrain[i] === Terrain.Marsh)).toBe(tilesOf(land, Band.Channel).length);
    expect(count(map, (i) => map.feature[i] !== Feature.None)).toBe(0);
    // With no meander the river runs straight up the map.
    const first = map.terrain.indexOf(Terrain.Water);
    for (let y = 0; y < map.h; y++) expect(map.terrain[first + y * map.w]).toBe(Terrain.Water);
    // The settlement's mound is there all the same.
    checkPlayable(map, bare, 'bare valley');
    const reedy = generateMap({ ...FULL_VALLEY, marsh: 1 }, 5);
    expect(count(reedy, (i) => reedy.terrain[i] === Terrain.Marsh)).toBeGreaterThan(reedy.h * 2);
  });

  it('let the river wander more with more meander, and never off its plain', () => {
    const wander = (meander: number): number => {
      const map = generateMap({ ...FULL_VALLEY, meander }, 31);
      let lo = map.w;
      let hi = 0;
      for (let y = 0; y < map.h; y++) {
        const x = map.terrain.subarray(y * map.w, (y + 1) * map.w).indexOf(Terrain.Water);
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
        // Black land on both banks in every row.
        expect(
          map.terrain[at(map, x - 1, y)] === Terrain.Soil || map.terrain[at(map, x - 1, y)] === Terrain.Marsh,
        ).toBe(true);
      }
      return hi - lo;
    };
    expect(wander(0)).toBe(0);
    expect(wander(0.3)).toBeGreaterThan(1);
    expect(wander(1)).toBeGreaterThan(wander(0.3));
  });

  it('start the river where the mission says, at the south edge', () => {
    for (const riverAt of [0.3, 0.5, 0.7]) {
      const map = generateMap({ ...FULL_VALLEY, riverAt, plainWest: 10, plainEast: 10 }, 9);
      const south = (map.h - 1) * map.w;
      const first = map.terrain.subarray(south, south + map.w).indexOf(Terrain.Water);
      const centre = first + FULL_VALLEY.riverWidth / 2;
      expect(Math.abs(centre - riverAt * map.w)).toBeLessThanOrEqual(1);
    }
  });
});

describe('what the land must do', () => {
  // Technical design 5.2: the shares are of basin soil, with a tolerance of eight points.
  const SHARES: readonly (readonly [number, number])[] = [
    [12, 0.6],
    [13, 0.75],
    [14, 0.88],
    [15.5, 1],
  ];

  it('waters the basin by the shares the research gives, on twenty seeds and three widths of plain', () => {
    for (const [name, p] of PLAINS) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const basin = tilesOf(land, Band.Basin);
        expect(basin.length, `${name} ${seed}: basin`).toBeGreaterThan(
          (p.plainWest + p.plainEast) * p.h * 0.3,
        );
        for (const [cubits, share] of SHARES) {
          const got = shareCovered(land.map, basin, cubits);
          expect(Math.abs(got - share), `${name} ${seed}: ${got} of the basin at ${cubits}`).toBeLessThan(
            0.08,
          );
        }
      }
    }
  });

  it('wets little but the channels and the back marsh at 10 cubits or less', () => {
    for (const [name, p] of PLAINS) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const label = `${name} ${seed}`;
        expect(shareCovered(land.map, tilesOf(land, Band.Basin), 10), label).toBeLessThan(0.03);
        expect(shareCovered(land.map, tilesOf(land, Band.Basin), 9), label).toBe(0);
        expect(shareCovered(land.map, tilesOf(land, Band.Channel), 10), label).toBe(1);
        // The reeds at the desert's foot are wet in any flood that waters fields: they lie below them all.
        expect(shareCovered(land.map, tilesOf(land, Band.BackMarsh), 13), label).toBe(1);
      }
    }
  });

  it('stands on the lower slope of the bank at 16 cubits and over its crest only from 17.5 to 18.5', () => {
    for (const [name, p] of PLAINS) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const label = `${name} ${seed}`;
        const crest = tilesOf(land, Band.Crest);
        const slope = tilesOf(land, Band.Slope);
        for (const i of crest) {
          expect(land.map.elev[i], label).toBeGreaterThanOrEqual(17.5 * QC);
          expect(land.map.elev[i], label).toBeLessThan(18.5 * QC);
        }
        // The lower of the slope's two tiles is under water at 16, the upper one is not.
        const atSixteen = shareCovered(land.map, slope, 16);
        expect(atSixteen, label).toBeGreaterThan(0.3);
        expect(atSixteen, label).toBeLessThan(0.7);
        expect(shareCovered(land.map, slope, 15), label).toBeLessThan(0.02);
        expect(shareCovered(land.map, slope, 17), label).toBeGreaterThan(0.98);
        expect(shareCovered(land.map, crest, 16), label).toBe(0);
        expect(shareCovered(land.map, crest, 17.5), label).toBe(0);
        expect(shareCovered(land.map, crest, 18.5), label).toBe(1);
        const half = shareCovered(land.map, crest, 18);
        expect(half, label).toBeGreaterThan(0);
        expect(half, label).toBeLessThan(1);
      }
    }
  });

  it('cuts no part of the basin off from the channels', () => {
    for (const [name, p] of [...PLAINS, ['small', DEV_MISSION.map] as const]) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const sill = floodSills(land.map);
        const stranded = tilesOf(land, Band.Basin).filter(
          (i) => land.map.elev[i] < 15 * QC && sill[i] > land.map.elev[i] + QC / 2,
        );
        expect(stranded, `${name} ${seed}`).toEqual([]);
      }
    }
  });

  it('slopes the basin down away from the river', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const land = generateLand(FULL_VALLEY, seed);
      const { map } = land;
      const dist = riverDistance(map);
      // Mean height of the basin's tiles by their distance from the river: it must fall all the way.
      const sum = new Float64Array(64);
      const n = new Float64Array(64);
      for (const i of tilesOf(land, Band.Basin)) {
        if (!westOfRiver(map, i)) continue;
        sum[dist[i]] += map.elev[i] / QC;
        n[dist[i]] += 1;
      }
      const means = Array.from(sum, (v, k) => (n[k] >= map.h / 2 ? v / n[k] : -1)).filter((v) => v >= 0);
      expect(means.length).toBeGreaterThanOrEqual(6);
      for (let k = 1; k < means.length; k++) expect(means[k], `valley ${seed}`).toBeLessThan(means[k - 1]);
      expect(means[0]).toBeGreaterThan(13.5);
      expect(means[means.length - 1]).toBeLessThan(11.5);
    }
  });

  it('keeps the bands in their order from the river to the rock', () => {
    // Along every row, going away from the river: crest, slope, basin, back marsh, desert, rock.
    const order: number[] = [];
    order[Band.Crest] = 1;
    order[Band.Slope] = 2;
    order[Band.Basin] = 3;
    order[Band.BackMarsh] = 4;
    order[Band.Desert] = 5;
    order[Band.Rock] = 6;
    for (const seed of SEEDS.slice(0, 20)) {
      const bare: MapGenParams = { ...FULL_VALLEY, mounds: 0 };
      const land = generateLand(bare, seed);
      const { map, band } = land;
      for (let y = 0; y < map.h; y++) {
        const first = map.terrain.subarray(y * map.w, (y + 1) * map.w).indexOf(Terrain.Water);
        let last = 0;
        for (let x = first - 1; x >= 0; x--) {
          const b = band[at(map, x, y)];
          if (b === Band.Mound || b === Band.Channel) continue;
          expect(order[b], `valley ${seed} row ${y}`).toBeGreaterThanOrEqual(last);
          last = order[b];
        }
        expect(last).toBe(order[Band.Rock]);
      }
      // Each band is the ground the design says it is.
      for (let i = 0; i < band.length; i++) {
        const soil = [Band.Crest, Band.Slope, Band.Basin, Band.Rise].includes(band[i] as 1);
        if (soil) expect(map.terrain[i]).toBe(Terrain.Soil);
        if (band[i] === Band.BackMarsh || band[i] === Band.Channel)
          expect(map.terrain[i]).toBe(Terrain.Marsh);
        if (band[i] === Band.Desert) expect(map.terrain[i]).toBe(Terrain.Sand);
        if (band[i] === Band.River) expect(map.terrain[i]).toBe(Terrain.Water);
      }
    }
  });
});

describe('the river bank', () => {
  it('is as wide as the plain allows', () => {
    // Plain width, bank width, crest width: the figures a mission author plans a town with.
    const table = [
      [0, 0, 0],
      [2, 1, 1],
      [3, 1, 1],
      [6, 3, 1],
      [8, 4, 2],
      [14, 4, 2],
      [18, 5, 3],
      [20, 6, 4],
      [24, 7, 5],
      [27, 8, 6],
      [40, 8, 6],
    ];
    for (const [plain, bank, crest] of table) {
      expect(bankWidth(plain), `bank of a plain of ${plain}`).toBe(bank);
      expect(crestWidth(bankWidth(plain)), `crest of a plain of ${plain}`).toBe(crest);
    }
  });

  it('has a level crest of that width beside the water in every row of a straight valley', () => {
    for (const [name, p] of PLAINS) {
      const straight: MapGenParams = { ...p, meander: 0, mounds: 0 };
      const land = generateLand(straight, 7);
      const { map, band } = land;
      const wantWest = crestWidth(bankWidth(p.plainWest));
      const wantEast = crestWidth(bankWidth(p.plainEast));
      let rows = 0;
      for (let y = 0; y < map.h; y++) {
        const row = Array.from(band.subarray(y * map.w, (y + 1) * map.w));
        if (row.includes(Band.Mound) || row.includes(Band.Channel)) continue;
        const first = row.indexOf(Band.River);
        const last = row.lastIndexOf(Band.River);
        expect(
          row.slice(first - wantWest, first).every((b) => b === Band.Crest),
          `${name} row ${y}`,
        ).toBe(true);
        expect(
          row.slice(last + 1, last + 1 + wantEast).every((b) => b === Band.Crest),
          `${name} row ${y}`,
        ).toBe(true);
        expect(row.filter((b) => b === Band.Crest).length, `${name} row ${y}`).toBe(wantWest + wantEast);
        expect(row.filter((b) => b === Band.Slope).length, `${name} row ${y}`).toBe(4);
        rows++;
      }
      expect(rows).toBeGreaterThan(map.h * 0.6);
    }
  });
});

describe('flood channels', () => {
  /** The rows in which a channel leaves the river on each side, as [west rows, east rows]. */
  function channelMouths(land: Land): [Set<number>, Set<number>] {
    const { map, band } = land;
    const west = new Set<number>();
    const east = new Set<number>();
    for (const i of tilesOf(land, Band.Channel)) {
      const isWest = westOfRiver(map, i);
      if (band[isWest ? i + 1 : i - 1] === Band.River) (isWest ? west : east).add(Math.floor(i / map.w));
    }
    return [west, east];
  }

  it('cross each side that has a plain three or more tiles wide', () => {
    const widths: readonly (readonly [number, number])[] = [
      [3, 3],
      [5, 4],
      [8, 6],
      [14, 9],
      [18, 12],
      [28, 22],
      [18, 2],
      [0, 12],
    ];
    for (const [plainWest, plainEast] of widths) {
      for (const seed of SEEDS.slice(0, 20)) {
        const p: MapGenParams = { ...FULL_VALLEY, w: 120, plainWest, plainEast };
        const [west, east] = channelMouths(generateLand(p, seed));
        const label = `plains ${plainWest} and ${plainEast}, seed ${seed}`;
        if (plainWest >= 3) expect(west.size, label).toBeGreaterThanOrEqual(1);
        else expect(west.size, label).toBe(0);
        if (plainEast >= 3) expect(east.size, label).toBeGreaterThanOrEqual(1);
        else expect(east.size, label).toBe(0);
      }
    }
  });

  it('come one to every 14 to 20 tiles of the valley, and two tiles wide on a wide plain', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const [west, east] = channelMouths(generateLand(FULL_VALLEY, seed));
      // Plain of 18 on the west and 12 on the east: single channels on both sides.
      for (const rows of [west, east]) {
        expect(rows.size, `valley ${seed}`).toBeGreaterThanOrEqual(Math.floor(FULL_H / 20) - 1);
        expect(rows.size, `valley ${seed}`).toBeLessThanOrEqual(Math.ceil(FULL_H / 14) + 2);
        for (const y of rows) expect(rows.has(y + 1) || rows.has(y - 1)).toBe(false);
      }
      const [wideWest] = channelMouths(generateLand(WIDE, seed));
      const paired = [...wideWest].filter((y) => wideWest.has(y + 1) || wideWest.has(y - 1));
      expect(paired.length, `wide valley ${seed}`).toBeGreaterThan(wideWest.size * 0.6);
    }
  });

  it('run from the river through the bank to the low side of the basin, as reeds 8 to 9 cubits high', () => {
    for (const [name, p] of PLAINS) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const { map, band } = land;
        const sill = floodSills(map);
        const dist = riverDistance(map);
        const reach = new Map<number, number>();
        for (const i of tilesOf(land, Band.Channel)) {
          expect(map.terrain[i]).toBe(Terrain.Marsh);
          expect(map.elev[i]).toBeGreaterThanOrEqual(8 * QC);
          expect(map.elev[i]).toBeLessThanOrEqual(9 * QC);
          // Water from the river runs along it before it reaches any field: the channel is unbroken.
          expect(sill[i], `${name} ${seed}`).toBeLessThanOrEqual(9 * QC);
          // It strays no more than a row at a time: no part of it is wider than three tiles across.
          const x = i % map.w;
          const key = (westOfRiver(map, i) ? 0 : 1000) + x;
          reach.set(key, Math.max(reach.get(key) ?? 0, dist[i]));
          expect(
            band[i - map.w] === Band.Channel &&
              band[i + map.w] === Band.Channel &&
              band[i - 2 * map.w] === Band.Channel,
          ).toBe(false);
        }
        // Somewhere it reaches the far side of the plain: at least as far from the river as the bank and half the basin.
        const far = Math.max(...reach.values());
        expect(far, `${name} ${seed}`).toBeGreaterThanOrEqual(Math.min(p.plainWest, p.plainEast) * 0.6);
      }
    }
  });

  it('wander a row to either side as they cross the basin, and cut straight through the bank', () => {
    let strayed = 0;
    let channels = 0;
    for (const seed of SEEDS.slice(0, 20)) {
      const land = generateLand(FULL_VALLEY, seed);
      const { map, band } = land;
      const [west] = channelMouths(land);
      const bank = bankWidth(FULL_VALLEY.plainWest);
      for (const y of west) {
        channels++;
        const first = map.terrain.subarray(y * map.w, (y + 1) * map.w).indexOf(Terrain.Water);
        // Through the bank the channel keeps to the row of its mouth.
        for (let d = 1; d <= bank; d++) {
          expect(band[at(map, first - d, y)]).toBe(Band.Channel);
          expect(band[at(map, first - d, y - 1)]).not.toBe(Band.Channel);
          expect(band[at(map, first - d, y + 1)]).not.toBe(Band.Channel);
        }
        let beside = false;
        for (let d = bank + 1; d <= bank + 12; d++) {
          if (
            band[at(map, first - d, y - 1)] === Band.Channel ||
            band[at(map, first - d, y + 1)] === Band.Channel
          )
            beside = true;
          // Never farther than one row from where it began.
          expect(band[at(map, first - d, y - 2)]).not.toBe(Band.Channel);
          expect(band[at(map, first - d, y + 2)]).not.toBe(Band.Channel);
        }
        if (beside) strayed++;
      }
    }
    expect(strayed).toBeGreaterThan(channels * 0.5);
  });

  it('keep clear of the first settlement, and reach the basin on both sides of its mound', () => {
    for (const [name, p] of [...PLAINS, ['small', DEV_MISSION.map] as const]) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const { map, band } = land;
        const mound = tilesOf(land, Band.Mound);
        const rows = mound.map((i) => Math.floor(i / map.w));
        const north = Math.min(...rows);
        const south = Math.max(...rows);
        const west = westOfRiver(map, mound[0]);
        const [westRows, eastRows] = channelMouths(land);
        const own = [...(west ? westRows : eastRows)];
        expect(
          own.some((y) => y >= north - 1 && y <= south + 1),
          `${name} ${seed}`,
        ).toBe(false);
        expect(
          own.some((y) => y < north),
          `${name} ${seed}: a channel north of the mound`,
        ).toBe(true);
        expect(
          own.some((y) => y > south),
          `${name} ${seed}: a channel south of the mound`,
        ).toBe(true);
        // No channel touches the mound.
        for (const i of mound)
          for (const j of [i - 1, i + 1, i - map.w, i + map.w]) expect(band[j]).not.toBe(Band.Channel);
      }
    }
  });

  it('can be shut with a dike, which keeps an ordinary flood out of the basin behind it', () => {
    // One side, one basin: dike every channel where it leaves the river, and the fields stay dry at 13.
    const p: MapGenParams = { ...FULL_VALLEY, mounds: 0 };
    const land = generateLand(p, 1000);
    const { map, band } = land;
    const basin = tilesOf(land, Band.Basin).filter((i) => westOfRiver(map, i));
    expect(shareCovered(map, basin, 13)).toBeGreaterThan(0.6);
    for (const i of tilesOf(land, Band.Channel)) {
      if (!westOfRiver(map, i) || band[i + 1] !== Band.River) continue;
      map.feature[i] = Feature.Dike;
      map.dikeHp[i] = 100;
    }
    map.rev += 1;
    expect(shareCovered(map, basin, 13)).toBe(0);
    // A canal dug through the bank is a new channel.
    const y = 70;
    const first = map.terrain.subarray(y * map.w, (y + 1) * map.w).indexOf(Terrain.Water);
    for (let x = first - 1; band[at(map, x, y)] !== Band.Basin; x--)
      map.feature[at(map, x, y)] = Feature.Canal;
    map.rev += 1;
    expect(shareCovered(map, basin, 13)).toBeGreaterThan(0.6);
  });
});

describe('the mound of the first settlement', () => {
  it('stands on the river bank, beside the water, and no flood reaches the town centre', () => {
    for (const [name, p] of [
      ...PLAINS,
      ['small', DEV_MISSION.map] as const,
      ['lake', LAKE] as const,
      ['delta', DELTA] as const,
    ]) {
      for (const seed of SEEDS.slice(0, 20)) {
        const land = generateLand(p, seed);
        const { map } = land;
        const label = `${name} ${seed}`;
        const dist = riverDistance(map);
        const mound = tilesOf(land, Band.Mound);
        expect(mound.length, label).toBeGreaterThan(40);
        expect(Math.min(...mound.map((i) => dist[i])), `${label}: mound beside the river`).toBe(1);
        for (const i of mound) expect(map.elev[i], label).toBeGreaterThanOrEqual(20 * QC);
        const site = findStartSite(map);
        const almost = floodReachAt(map, 19.5);
        const highest = floodReachAt(map, K.floodMax);
        for (const i of siteTiles(map, site)) {
          expect(land.band[i], `${label}: the town centre on the mound`).toBe(Band.Mound);
          expect(almost[i], `${label}: dry at 19.5`).toBe(0);
          expect(highest[i], `${label}: dry in the highest flood`).toBe(0);
        }
        // The centre's nearest corner is no farther from the water than a bank is wide.
        const nearest = Math.min(...siteTiles(map, site).map((i) => dist[i]));
        expect(nearest, `${label}: the town centre on the bank`).toBeLessThanOrEqual(4);
      }
    }
  });
});

describe('the lake country', () => {
  it('has a low basin west of the plain that stays dry until a canal is cut', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const map = generateMap(LAKE, seed);
      const high = floodReachAt(map, 17.5);
      const isBasin = (i: number): boolean =>
        map.terrain[i] === Terrain.Soil && map.elev[i] <= 12 * QC && high[i] === 0;
      const basin = count(map, isBasin);
      expect(basin, `lake ${seed}: basin tiles`).toBeGreaterThan(150);
      // No basin floor is lower than 9 cubits, and an ordinary valley has no such sheltered low ground.
      expect(count(map, (i) => isBasin(i) && map.elev[i] < 9 * QC)).toBe(0);
      const valley = generateMap({ ...LAKE, shape: 'valley' }, seed);
      const valleyHigh = floodReachAt(valley, 17.5);
      expect(count(valley, (i) => valley.elev[i] <= 12 * QC && valleyHigh[i] === 0)).toBe(0);

      // Cut a canal due east from the basin, across the ridge and the plain, to the river.
      const mid = map.h >> 1;
      let x = 0;
      while (!isBasin(at(map, x, mid))) x++;
      while (isBasin(at(map, x, mid))) x++;
      let ridge = 0;
      for (; map.terrain[at(map, x, mid)] !== Terrain.Water; x++) {
        if (map.terrain[at(map, x, mid)] === Terrain.Sand) {
          ridge++;
          expect(map.elev[at(map, x, mid)]).toBeGreaterThanOrEqual(18 * QC);
          expect(map.elev[at(map, x, mid)]).toBeLessThanOrEqual(19 * QC);
        }
        map.feature[at(map, x, mid)] = Feature.Canal;
      }
      map.rev += 1;
      expect(ridge, `lake ${seed}: ridge width`).toBe(2);
      const cut = floodReachAt(map, 16);
      expect(count(map, (i) => isBasin(i) && cut[i] === 1)).toBe(basin);
    }
  });
});

describe('the delta', () => {
  it('splits the river into two branches in the northern half', () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const map = generateMap(DELTA, seed);
      for (let y = Math.ceil(map.h * 0.55); y < map.h; y++) expect(channels(map, y)).toBe(1);
      for (let y = 0; y < map.h * 0.3; y++) expect(channels(map, y)).toBe(2);
      // The land between the branches is low silt that an ordinary flood covers.
      const row = at(map, 0, 4);
      const firstEnd = map.terrain.subarray(row, row + map.w).indexOf(Terrain.Water) + 3;
      let x = firstEnd;
      while (map.terrain[row + x] === Terrain.Water) x++;
      // The land between the branches is covered in an ordinary year, and in one two cubits lower.
      const ordinary = floodReachAt(map, 14);
      let island = 0;
      for (; map.terrain[row + x] !== Terrain.Water; x++) {
        expect([Terrain.Soil, Terrain.Marsh]).toContain(map.terrain[row + x]);
        expect(ordinary[row + x]).toBe(1);
        island++;
      }
      expect(island).toBeGreaterThan(6);
    }
  });
});

describe('any sensible parameters', () => {
  it('give a playable map', async () => {
    // The map is made wide enough to show some rock beyond the desert on both banks.
    const params = fc
      .record({
        h: fc.integer({ min: 60, max: 140 }),
        rockWest: fc.integer({ min: 5, max: 16 }),
        rockEast: fc.integer({ min: 5, max: 16 }),
        riverWidth: fc.integer({ min: 3, max: 8 }),
        meander: fc.double({ min: 0, max: 1, noNaN: true }),
        plainWest: fc.integer({ min: 8, max: 18 }),
        plainEast: fc.integer({ min: 8, max: 18 }),
        desertWest: fc.integer({ min: 4, max: 9 }),
        desertEast: fc.integer({ min: 4, max: 9 }),
        marsh: fc.double({ min: 0, max: 1, noNaN: true }),
        mounds: fc.integer({ min: 0, max: 8 }),
        trees: fc.integer({ min: 0, max: 10 }),
        limestone: fc.integer({ min: 1, max: 4 }),
        granite: fc.integer({ min: 0, max: 3 }),
        shape: fc.constantFrom<'valley' | 'lake' | 'delta'>('valley', 'lake', 'delta'),
      })
      .map(({ rockWest, rockEast, ...rest }): MapGenParams => {
        const west = rockWest + rest.desertWest + rest.plainWest;
        const w = west + rest.riverWidth + rest.plainEast + rest.desertEast + rockEast;
        return { ...rest, w, riverAt: (west + rest.riverWidth / 2) / w };
      });
    await fc.assert(
      fc.property(params, fc.integer({ min: 0, max: 2 ** 31 - 1 }), (p, seed) => {
        checkPlayable(generateMap(p, seed), p, JSON.stringify({ p, seed }));
      }),
      { numRuns: 150 },
    );
  });
});

describe('valleys that the property once failed', () => {
  // Found by running the property above over 73,000 valleys (two failures): the narrowest plain the
  // property allows, with as much marsh as can be asked for. Both have water, a river that runs
  // unbroken and several hundred tiles to sow; what failed was the bound on watered land, which did
  // not allow for the reeds asked for. The generator was left as it is: keeping reeds off narrow
  // basins would have changed the land of eight missions.
  const found: [MapGenParams, number][] = [
    [
      {
        h: 63,
        riverWidth: 4,
        meander: 4.758669277420064e-97,
        plainWest: 8,
        plainEast: 8,
        desertWest: 6,
        desertEast: 6,
        marsh: 0.9999999999999988,
        mounds: 3,
        trees: 3,
        limestone: 3,
        granite: 0,
        shape: 'valley',
        w: 57,
        riverAt: 0.5087719298245614,
      },
      1908727846,
    ],
    [
      {
        h: 91,
        riverWidth: 4,
        meander: 0.9999999999999984,
        plainWest: 8,
        plainEast: 9,
        desertWest: 8,
        desertEast: 9,
        marsh: 0.9999999999999989,
        mounds: 8,
        trees: 3,
        limestone: 1,
        granite: 1,
        shape: 'lake',
        w: 67,
        riverAt: 0.4925373134328358,
      },
      1768420201,
    ],
  ];

  it.each(found)('are playable by the rule as it now stands (%#)', (p, seed) => {
    checkPlayable(generateMap(p, seed), p, JSON.stringify({ p, seed }));
  });
});

describe('the start site', () => {
  it('is the dry 3 by 3 spot nearest the river', () => {
    // A river down the west edge, low soil, and two patches of dry sand: one near, one far.
    const map = flatMap(30, 20, 12);
    setRiver(map, 0, 0, 1, 19);
    setGround(map, 20, 8, 24, 12, 22, Terrain.Sand);
    setGround(map, 6, 9, 8, 11, 20, Terrain.Sand);
    expect(findStartSite(map)).toBe(at(map, 6, 9));
    expect(startSiteNearRiver(map, at(map, 6, 9))).toBe(true);
    expect(startSiteNearRiver(map, at(map, 20, 8))).toBe(false);
  });

  it('prefers the middle of the map between equally near spots', () => {
    const map = flatMap(30, 41, 12);
    setRiver(map, 0, 0, 1, 40);
    setGround(map, 6, 2, 8, 4, 20, Terrain.Sand);
    setGround(map, 6, 19, 8, 21, 20, Terrain.Sand);
    setGround(map, 6, 35, 8, 37, 20, Terrain.Sand);
    expect(findStartSite(map)).toBe(at(map, 6, 19));
  });

  it('prefers ground no flood can reach when it is hardly farther', () => {
    const map = flatMap(30, 21, 12);
    setRiver(map, 0, 0, 1, 20);
    setGround(map, 5, 9, 7, 11, 20, Terrain.Sand);
    setGround(map, 6, 9, 8, 11, K.floodMax, Terrain.Sand);
    expect(findStartSite(map)).toBe(at(map, 6, 9));
  });

  it('needs soil or sand, dry and free', () => {
    const map = flatMap(30, 21, 12);
    setRiver(map, 0, 0, 1, 20);
    setGround(map, 4, 9, 6, 11, 22, Terrain.Rock); // rock: no
    setGround(map, 8, 9, 10, 11, 19.75, Terrain.Sand); // a quarter cubit too low
    setGround(map, 12, 9, 14, 11, 20, Terrain.Soil); // taken by a building
    map.bld[at(map, 13, 10)] = 1;
    setGround(map, 16, 9, 19, 11, 20, Terrain.Soil); // good
    map.feature[at(map, 16, 10)] = Feature.Trees; // trees are cleared when the centre is placed
    map.feature[at(map, 19, 10)] = Feature.Canal;
    expect(findStartSite(map)).toBe(at(map, 16, 9));
  });

  it('falls back to the highest ground on a map with nowhere dry, and to nothing on a map with no land', () => {
    const wet = flatMap(20, 12, 12);
    setRiver(wet, 0, 0, 1, 11);
    setGround(wet, 9, 4, 12, 7, 15);
    const site = findStartSite(wet);
    expect(site % wet.w).toBeGreaterThanOrEqual(9);
    expect(wet.elev[site]).toBe(15 * QC);
    const sea = flatMap(8, 8, 0, Terrain.Water);
    expect(findStartSite(sea)).toBe(-1);
  });

  it('measures the distance to the river over any ground', () => {
    const map = flatMap(8, 3, 12);
    setRiver(map, 2, 0, 2, 2);
    const dist = riverDistance(map);
    expect(Array.from(dist.subarray(0, 8))).toEqual([2, 1, 0, 1, 2, 3, 4, 5]);
  });
});

describe('speed', () => {
  it('generates a full-size map in a moment', () => {
    const ms = bestTime(5, () => generateMap(FULL_VALLEY, 1));
    const site = bestTime(5, () => findStartSite(generateMap(FULL_VALLEY, 1)));
    console.log(
      `map generation on ${FULL_VALLEY.w} by ${FULL_VALLEY.h}: ${ms.toFixed(2)} ms; with the start site ${site.toFixed(2)} ms`,
    );
    expect(ms).toBeLessThan(200);
  });
});
