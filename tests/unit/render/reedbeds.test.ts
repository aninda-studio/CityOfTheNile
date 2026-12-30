// SPDX-License-Identifier: GPL-3.0-or-later
//
// The reed beds of the swamps: closed stands some tiles long with open water between them, papyrus and lilies only where
// the water stays all year, nothing in the running river or out on the sand, reeds that turn to straw where it goes, and
// beds that are cut down round the place where reed cutters work.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { newGame } from '../../../src/core';
import { K } from '../../../src/core/constants';
import type { Building, BuildingId, MapState } from '../../../src/core/types';
import { WaterEdge } from '../../../src/render/land/edge';
import { LAND_FRAGMENT } from '../../../src/render/land/land-glsl';
import { bedAt, laneAt, staysWet, waterLeft } from '../../../src/render/land/swamp';
import {
  blooms,
  cutOf,
  isLasting,
  LOTUS,
  PAPYRUS,
  REED,
  type Reed,
  reedbedsOf,
  strawAt,
  strawSteps,
  theCut,
} from '../../../src/render/reedbeds';

const VALLEYS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'free-small', 'free-medium', 'free-large'];
const mapOf = (id: string): MapState => newGame(CONTENT, id, 'standard').state.map;

const HERE = ['reedbeds.ts', 'land/swamp.ts', 'land/edge.ts', 'land/cloud.ts']
  .map((name) => readFileSync(new URL(`../../../src/render/${name}`, import.meta.url), 'utf8'))
  .join('');

/** What the painter of the land says of lanes, beds and sand, and the same for the plants. */
const SAME: readonly (readonly [chip: string, here: string])[] = [
  ['texture(uCloud, p * .0192)', 'BIG: Reading = { often: 0.0192, shift: 0 }'],
  ['mid.a + (small.r - .5) * .5)', 'cloudAt(x, y, MIDDLING, 3) + (cloudAt(x, y, SMALL, 0) - 0.5) * 0.5'],
  ['smoothstep(0.54, 0.74,', 'step(LANES[0], LANES[1], low)'],
  ['* smoothstep(-.10, .25, inside)', '* step(-0.1, 0.25, inside)'],
  ['big.r + (mid.r - .5) * .4)', 'cloudAt(x, y, BIG, 0) + (cloudAt(x, y, MIDDLING, 0) - 0.5) * 0.4'],
  ['smoothstep(0.42, 0.5,', 'step(BEDS[0], BEDS[1], thick)'],
  [
    '* smoothstep(.05, .25, inside) * (1. - open_)',
    '* step(0.05, 0.25, inside) * (1 - laneAt(x, y, inside))',
  ],
  [
    'smoothstep(.33, .67, kinds.b + kinds.a + (small.r - .5) * .34)',
    'step(0.33, 0.67, dry + (small - 0.5) * 0.34)',
  ],
];

/** The stands of a valley: clumps that touch are one, of papyrus and reeds alike. */
function standsOf(all: readonly Reed[]): { clumps: Reed[]; long: number }[] {
  const left = new Set(all.filter((r) => r.name !== LOTUS));
  const stands: { clumps: Reed[]; long: number }[] = [];
  for (const first of left) {
    left.delete(first);
    const clumps = [first];
    // The list grows as it is gone through.
    for (const r of clumps)
      for (const other of left)
        if (Math.hypot(other.x - r.x, other.y - r.y) < 0.8) {
          left.delete(other);
          clumps.push(other);
        }
    const [xs, ys] = [clumps.map((r) => r.x), clumps.map((r) => r.y)];
    const long = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    stands.push({ clumps, long });
  }
  return stands;
}

describe('the beds of reeds', () => {
  it('leave open the lanes that the painter of the land has painted', () => {
    for (const [there, here] of SAME) {
      expect(LAND_FRAGMENT, `land-glsl.ts no longer has "${there}"`).toContain(there);
      expect(HERE, `the plants no longer go by "${here}"`).toContain(here);
    }
  });

  it.each(VALLEYS)('%s: stand in the swamp, off the river and off the sand, each kind in its place', (id) => {
    const map = mapOf(id);
    const edge = new WaterEdge(map);
    const all = reedbedsOf(map);
    for (const { name, x, y, stays } of all) {
      const inside = edge.inside(x, y);
      expect(inside, `${name} at ${x}, ${y}`).toBeGreaterThanOrEqual(0.2);
      expect(edge.out(x, y)).toBeLessThanOrEqual(-1);
      expect(edge.desert(x, y)).toBeLessThanOrEqual(0.3);
      const lane = laneAt(x, y, inside);
      if (name === LOTUS) expect(lane).toBeGreaterThan(0.75);
      else {
        expect(lane).toBeLessThanOrEqual(0.3);
        expect(bedAt(x, y, inside)).toBeGreaterThanOrEqual(0.5);
      }
      expect(stays).toBe(staysWet(map)[Math.floor(y) * map.w + Math.floor(x)]);
      // Papyrus and lilies live in still water that never goes away.
      if (name !== REED) expect(waterLeft(stays, 345), name).toBeGreaterThan(0.3);
    }
    const share = (name: string): number => all.filter((r) => r.name === name).length / all.length;
    for (const [name, least, most] of [
      [REED, 0.6, 0.95],
      [PAPYRUS, 0.05, 0.35],
      [LOTUS, 0.01, 0.1],
    ] as const) {
      expect(share(name), name).toBeGreaterThan(least);
      expect(share(name), name).toBeLessThan(most);
    }
  });

  it('are some tiles long, with open water and low sedge for a stretch between them', () => {
    let inLong = 0;
    let clumps = 0;
    const longest: number[] = [];
    for (const id of VALLEYS) {
      const map = mapOf(id);
      const edge = new WaterEdge(map);
      const stands = standsOf(reedbedsOf(map));
      longest.push(Math.max(...stands.map((s) => s.long)));
      for (const s of stands) {
        clumps += s.clumps.length;
        if (s.long >= 2) inLong += s.clumps.length;
      }
      // How much of the swamp is hidden by them.
      const tall = stands.flatMap((s) => s.clumps);
      let swamp = 0;
      let hidden = 0;
      for (let y = 0.25; y < map.h; y += 0.5) {
        const near = tall.filter((r) => Math.abs(r.y - y) < 0.45);
        for (let x = 0.25; x < map.w; x += 0.5) {
          if (staysWet(map)[Math.floor(y) * map.w + Math.floor(x)] === 0) continue;
          if (edge.inside(x, y) < 0.2 || edge.out(x, y) > -1) continue;
          swamp++;
          if (near.some((r) => Math.hypot(r.x - x, r.y - y) < 0.45)) hidden++;
        }
      }
      expect(hidden / swamp, id).toBeGreaterThan(0.25);
      expect(hidden / swamp, id).toBeLessThan(0.65);
    }
    expect(inLong / clumps).toBeGreaterThan(0.65);
    // Every valley has one of three tiles and more, and none runs on without end.
    expect(Math.min(...longest)).toBeGreaterThan(3);
    expect(longest.sort((a, b) => a - b)[Math.floor(longest.length / 2)]).toBeLessThan(12);
  });

  it('have no clump that stands all by itself, and are the same whenever one looks', () => {
    for (const id of ['m1', 'm5', 'm8']) {
      const map = mapOf(id);
      const all = reedbedsOf(map);
      const tall = all.filter((r) => r.name !== LOTUS);
      for (const r of tall)
        expect(tall.some((o) => o !== r && Math.hypot(o.x - r.x, o.y - r.y) < 1.8)).toBe(true);
      expect(reedbedsOf(map)).toBe(all);
      expect(reedbedsOf(mapOf(id))).toEqual(all);
    }
  });
});

describe('where reed cutters work', () => {
  const plot = (x: number, y: number, type: BuildingId = 'reedCutter', built = 1): Building =>
    ({ type, x, y, w: 2, h: 2, built }) as Building;
  /** Tiles from the edge of a plot. */
  const from = (b: Building, { x, y }: Reed): number =>
    Math.hypot(Math.max(b.x - x, x - b.x - b.w, 0), Math.max(b.y - y, y - b.y - b.h, 0));

  it('the beds are down round their place, eaten into by bites farther off, and whole beyond', () => {
    const rings = { near: [0, 0], middle: [0, 0], far: [0, 0] };
    const pairs = { all: 0, apart: 0 };
    for (const id of VALLEYS) {
      const map = mapOf(id);
      const all = reedbedsOf(map);
      const tall = all.filter((r) => r.name !== LOTUS);
      for (let k = 0; k < tall.length; k += 23) {
        const { x, y } = tall[k] as Reed;
        const b = plot(Math.floor(x) + 1, Math.floor(y) - 1);
        const cut = cutOf(map, [b]);
        for (const r of all) {
          const far = from(b, r);
          if (r.name === LOTUS || far >= 4.4)
            expect(cut.has(r), `${id}: ${r.name}, ${far} tiles off`).toBe(false);
          else if (far <= 0.8) expect(cut.has(r), `${id}: ${far} tiles off`).toBe(true);
        }
        const round = tall.filter((r) => from(b, r) < 4.4);
        for (const r of round) {
          const far = from(b, r);
          const ring = far < 1.8 ? rings.near : far < 3.2 ? rings.middle : rings.far;
          ring[0] = (ring[0] as number) + (cut.has(r) ? 1 : 0);
          ring[1] = (ring[1] as number) + 1;
          if (far < 1.8 || far > 3.4) continue;
          for (const o of round) {
            if (o === r || Math.hypot(o.x - r.x, o.y - r.y) > 0.8) continue;
            pairs.all++;
            if (cut.has(o) !== cut.has(r)) pairs.apart++;
          }
        }
      }
    }
    const share = ([cut, all]: number[]): number => (cut as number) / (all as number);
    expect(share(rings.near)).toBeGreaterThan(0.85);
    expect(share(rings.middle)).toBeGreaterThan(0.3);
    expect(share(rings.middle)).toBeLessThan(0.7);
    expect(share(rings.far)).toBeLessThan(0.2);
    // Neighbours mostly share their lot: a thicket with bites in it, not one with holes all over.
    expect(pairs.apart / pairs.all).toBeLessThan(0.3);
  });

  it('nobody else cuts any, and they themselves none before their place is ready', () => {
    const map = mapOf('m5');
    const { x, y } = reedbedsOf(map).find((r) => r.name === REED) as Reed;
    const [i, j] = [Math.floor(x) + 1, Math.floor(y)];
    expect(cutOf(map, [plot(i, j)]).size).toBeGreaterThan(0);
    expect(cutOf(map, [plot(i, j, 'reedCutter', 0.9)]).size).toBe(0);
    expect(cutOf(map, [plot(i, j, 'papyrusMaker'), plot(i, j + 2, 'fishery')]).size).toBe(0);
    expect(cutOf(map, []).size).toBe(0);
  });

  it('is worked out again when something was built or taken away, and only then', () => {
    const map = mapOf('m5');
    const { x, y } = reedbedsOf(map).find((r) => r.name === REED) as Reed;
    const buildings = [plot(Math.floor(x) + 1, Math.floor(y))];
    const cut = theCut(map, buildings);
    expect(theCut(map, buildings)).toBe(cut);
    buildings.pop();
    map.rev++;
    expect(theCut(map, buildings).size).toBe(0);
  });
});

describe('the colour of the reeds', () => {
  /** An arm near the river, which falls dry first, and a bed at the foot of the desert. */
  const ARM = 1;
  const FOOT = 255;

  it('is yellow in an arm from midwinter until new shoots have come up in the flood', () => {
    expect(isLasting(ARM)).toBe(false);
    for (const doy of [90, 110, 130]) expect(strawAt(ARM, doy)).toBe(0);
    for (const doy of [205, 260, 300, 364, 0, 20, 40]) expect(strawAt(ARM, doy), `day ${doy}`).toBe(1);
    let before = 1;
    for (let doy = 40; doy <= 85; doy++) {
      expect(strawAt(ARM, doy)).toBeLessThanOrEqual(before);
      before = strawAt(ARM, doy);
    }
    expect(before).toBe(0);
  });

  it('is half yellow in winter where the water stays, and green for the rest of the year', () => {
    expect(isLasting(FOOT)).toBe(true);
    for (const doy of [0, 60, 120, 160, 290, 330, 364]) expect(strawAt(FOOT, doy), `day ${doy}`).toBe(0);
    for (const doy of [200, 220, 240]) expect(strawAt(FOOT, doy), `day ${doy}`).toBe(0.5);
  });

  it('changes from one clump to the next within weeks and not on one day', () => {
    const steps = (doy: number): Set<number> =>
      new Set([0.02, 0.2, 0.4, 0.6, 0.8, 0.98].map((own) => strawSteps(ARM, doy, own)));
    expect([...steps(100)]).toEqual([0]);
    expect([...steps(300)]).toEqual([2]);
    let mixed = 0;
    for (let doy = 100; doy < 300; doy++) if (steps(doy).size > 1) mixed++;
    expect(mixed).toBeGreaterThan(10);
    expect(mixed).toBeLessThan(60);
  });
});

describe('the flowers of the lilies', () => {
  const OWN = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 0.999];
  /** How many of the patches are in flower. */
  const many = (doy: number): number => OWN.filter((own) => blooms(doy, own)).length;

  it('open in August and are over in November, one patch some days before another', () => {
    // Midsummer to the beginning of August, and from the middle of November on through winter and spring: leaves alone.
    for (let doy = 0; doy < K.daysPerYear; doy++)
      if (doy < 40 || doy > 141) expect(many(doy), `day ${doy}`).toBe(0);
    // Some on the 15th of August, all of them from September to the middle of October.
    expect(many(51)).toBeGreaterThan(0);
    expect(many(51)).toBeLessThan(OWN.length);
    for (let doy = 68; doy < 112; doy++) expect(many(doy), `day ${doy}`).toBe(OWN.length);
    // Each opens once a year and shuts once.
    for (const own of OWN) {
      let turns = 0;
      for (let doy = 1; doy < K.daysPerYear; doy++) if (blooms(doy, own) !== blooms(doy - 1, own)) turns++;
      expect(turns).toBe(2);
    }
  });
});
