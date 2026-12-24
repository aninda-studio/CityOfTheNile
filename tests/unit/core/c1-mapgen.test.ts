// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { K, QC } from '../../../src/core/constants';
import { floodReachAt } from '../../../src/core/flood';
import { MAP_ARRAYS } from '../../../src/core/map';
import {
  findStartSite,
  generateMap,
  riverDistance,
  START_SITE_SIZE,
  startSiteNearRiver,
} from '../../../src/core/mapgen';
import { Feature, type MapGenParams, type MapState, Terrain } from '../../../src/core/types';
import { bestTime, FULL_VALLEY, flatMap, setGround, setRiver } from './helpers';

const SEEDS = Array.from({ length: 30 }, (_, k) => 1000 + k * 7717);
const LAKE: MapGenParams = { ...FULL_VALLEY, shape: 'lake', riverAt: 0.68, plainWest: 14, plainEast: 10 };
const DELTA: MapGenParams = { ...FULL_VALLEY, shape: 'delta', riverAt: 0.5, plainWest: 14, plainEast: 12 };

const at = (map: MapState, x: number, y: number): number => y * map.w + x;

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
  expect(watered, `${label}: soil flooded at 16 cubits`).toBeGreaterThan(asked * 0.4);
  if (p.shape !== 'lake')
    expect(watered / soil, `${label}: share of soil flooded at 16`).toBeGreaterThan(0.55);
  // A low flood waters much less, a high one nearly all of the plain.
  const low = floodReachAt(map, 13);
  const lowWatered = count(map, (i) => map.terrain[i] === Terrain.Soil && low[i] === 1);
  expect(lowWatered, `${label}: soil flooded at 13 cubits`).toBeLessThan(watered * 0.7);
  expect(lowWatered, `${label}: soil flooded at 13 cubits`).toBeGreaterThan(20);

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
    else if (t === Terrain.Marsh) need(h >= 6 && h <= 9, 'marsh at 6 to 9 cubits');
    else if (t === Terrain.Soil)
      need(h >= (p.shape === 'lake' ? 9 : 10) && h <= 21, 'soil at 10 to 21 cubits');
    else if (t === Terrain.Sand) need(h >= 18 && h <= 26, 'sand at 18 to 26 cubits');
    else need(h >= 30, 'rock at 30 cubits or more');
    need(map.fert[i] === (t === Terrain.Soil ? 70 : 0), 'fertility 70 on soil and none elsewhere');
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
      const map = generateMap(FULL_VALLEY, seed);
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
      // Marsh on about the asked share of the two banks.
      let reedy = 0;
      for (let y = 0; y < map.h; y++) {
        for (let x = 1; x < map.w - 1; x++) {
          const i = at(map, x, y);
          const bank =
            map.terrain[i] !== Terrain.Water &&
            (map.terrain[i - 1] === Terrain.Water || map.terrain[i + 1] === Terrain.Water);
          if (bank && map.terrain[i] === Terrain.Marsh) reedy++;
        }
      }
      expect(reedy / (2 * map.h)).toBeGreaterThan(FULL_VALLEY.marsh - 0.12);
      expect(reedy / (2 * map.h)).toBeLessThan(FULL_VALLEY.marsh + 0.12);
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
    const map = generateMap(bare, 5);
    expect(count(map, (i) => map.terrain[i] === Terrain.Marsh)).toBe(0);
    expect(count(map, (i) => map.feature[i] !== Feature.None)).toBe(0);
    // With no meander the river runs straight up the map.
    const first = map.terrain.indexOf(Terrain.Water);
    for (let y = 0; y < map.h; y++) expect(map.terrain[first + y * map.w]).toBe(Terrain.Water);
    // The settlement's rise is there all the same.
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
      const ordinary = floodReachAt(map, 16);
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
      { numRuns: 80 },
    );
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
