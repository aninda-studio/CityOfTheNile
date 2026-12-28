// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the water ends for the living: at the edge that the picture shows. The graphics chip and src/render/land/edge.ts
// each work it out; here is watched that they use the same numbers, and that the living keep to it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { Feature, type GameState, Terrain } from '../../../src/core/types';
import { G } from '../../../src/life/land';
import { Dice } from '../../../src/life/scatter';
import { WaterEdge } from '../../../src/render/land/edge';
import { CUBIT } from '../../../src/render/land/form';
import { COMMON } from '../../../src/render/land/shared-glsl';
import { WATER_FRAGMENT } from '../../../src/render/land/water-glsl';
import { inTown } from './in-town';
import { openTown } from './towns';

const EDGE = ['edge.ts', 'cloud.ts']
  .map((name) => readFileSync(new URL(`../../../src/render/land/${name}`, import.meta.url), 'utf8'))
  .join('');

/** What a line of the shader says, and the same in edge.ts, or in cloud.ts from which it reads the unevenness. */
const SAME: readonly (readonly [chip: string, here: string])[] = [
  ['texture(uCloud, p * .0730 + .31)', 'MIDDLING: Reading = { often: 0.073, shift: 0.31 }'],
  ['texture(uCloud, p * .3230 + .67)', 'SMALL: Reading = { often: 0.323, shift: 0.67 }'],
  ['(middling.r - .5) * .42 + (small.a - .5) * .16', '(mid - 0.5) * 0.42 + (small - 0.5) * 0.16'],
  [
    'scallop * (1. - .86 * clamp(-form.r, 0., 1.) * smoothstep(-.12, .10, form.a))',
    'scallop * (1 - 0.86 * this.smooth(this.flat, x, y) * step(-0.12, 0.1, far))',
  ],
  ['p + (mid.ar - .5) * .7', 'x + (other - 0.5) * 0.7'],
  ['p + (mid.ar - .5) * .7', 'y + (mid - 0.5) * 0.7'],
  // The chip slopes evenly from the middle of a tile to that of the next.
  ['texture(uFloor, clamp(p + (mid.ar - .5) * .7, vec2(0.), uMap) / uMap)', 'const u = gx - i;'],
  ['texture(uFloor, clamp(p + (mid.ar - .5) * .7, vec2(0.), uMap) / uMap)', 'const v = gy - j;'],
  ['floor_.g > .01 ? floor_.r / floor_.g : 60.', 'share > 0.01 ? sum / share : 60'],
  ['mix(sill, 2.5, smoothstep(-.12, .32, shore))', 'const t = step(-0.12, 0.32, shore)'],
  ['2.5 - (shore - .32) * 1.5', 'level - 2.5 + (shore - 0.32) * 1.5'],
  ['(mid.r - .5) * .9 + (small.r - .5) * .45', '(mid - 0.5) * 0.9 + (small - 0.5) * 0.45'],
  ['uneven * (1. - smoothstep(-.2, .1, shore))', 'uneven * (1 - step(-0.2, 0.1, shore))'],
  // The bed of a swamp has a floor of its own, along the line that is painted round it.
  ['if (floor_.a > .003)', 'if (wet <= 0.003) return sill;'],
  ['p + (mid.ra - .5) * .9 + (small.ra - .5) * .35', 'x + (mid - 0.5) * 0.9 + (small - 0.5) * 0.35'],
  ['p + (mid.ra - .5) * .9 + (small.ra - .5) * .35', 'y + (other - 0.5) * 0.9 + (fine - 0.5) * 0.35'],
  ['smoothstep(-.35, .30, inside)', 'const t = step(-0.35, 0.3, this.inSwamp('],
  ['mix(sill, floor_.b / floor_.a,', 'return sill * (1 - t) + (low / wet) * t;'],
];

/** The middles of all tiles that are so. */
function tiles(s: GameState, so: (i: number, x: number, y: number) => boolean): { x: number; y: number }[] {
  const { w, h } = s.map;
  const list: { x: number; y: number }[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (so(y * w + x, x, y)) list.push({ x: x + 0.5, y: y + 0.5 });
  return list;
}

describe('the edge of the painted water', () => {
  it('is reckoned with the numbers of the shader', () => {
    const chip = COMMON + WATER_FRAGMENT;
    for (const [there, here] of SAME) {
      expect(chip, `water-glsl.ts no longer has "${there}": change edge.ts with it`).toContain(there);
      expect(EDGE, `edge.ts no longer has "${here}": change water-glsl.ts with it`).toContain(here);
    }
  });

  it.each(['m1', 'm5', 'm8'] as const)(
    '%s: runs along the river, a little to this side and to that',
    (name) => {
      const { state } = openTown(name);
      const { w, terrain } = state.map;
      const edge = new WaterEdge(state.map);
      const all = (i: number, x: number, y: number, is: boolean): boolean => {
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= state.map.h) continue;
            if ((terrain[i + dy * w + dx] === Terrain.Water) !== is) return false;
          }
        return true;
      };
      const midstream = tiles(state, (i, x, y) => all(i, x, y, true));
      const inland = tiles(state, (i, x, y) => all(i, x, y, false));
      expect(midstream.length).toBeGreaterThan(20);
      for (const p of inland) expect(edge.out(p.x, p.y)).toBeLessThan(0);
      // The flood stands over the whole bed, to a man's hips at the least and nearly everywhere over his head.
      for (const p of midstream) {
        expect(edge.out(p.x, p.y)).toBeGreaterThan(0);
        expect(edge.depth(p.x, p.y, 15.5)).toBeGreaterThan(0.2);
      }
      const drowns = midstream.filter((p) => edge.depth(p.x, p.y, 15.5) > 0.4);
      expect(drowns.length / midstream.length).toBeGreaterThan(0.95);
      // At low water some of its sand comes out, but the stream runs on through every row of tiles.
      const runs = midstream.filter((p) => edge.depth(p.x, p.y, K.lowWater) > 0);
      expect(runs.length / midstream.length).toBeGreaterThan(0.6);
      expect(runs.length / midstream.length).toBeLessThan(0.95);
      expect(new Set(runs.map((p) => p.y)).size).toBe(new Set(midstream.map((p) => p.y)).size);
    },
  );

  it('rises with the river, over the basins first and never over the mound of the town', () => {
    const { state } = openTown('m5');
    const edge = new WaterEdge(state.map);
    const p = { x: 0.5, y: 0.5 };
    expect(edge.depth(p.x, p.y, 12) - edge.depth(p.x, p.y, 11)).toBeCloseTo(CUBIT, 5);
    const land = tiles(
      state,
      (i) => state.map.terrain[i] === Terrain.Soil && state.map.feature[i] === Feature.None,
    );
    const under = (level: number): number =>
      land.filter(({ x, y }) => edge.depth(x, y, level) > 0).length / land.length;
    // The flood of 15 and a half cubits waters the basins; the crest of the bank goes under only between 17.5 and 18.5.
    expect(under(K.lowWater)).toBeLessThan(0.02);
    expect(under(12)).toBeGreaterThan(under(K.lowWater));
    expect(under(15.5)).toBeGreaterThan(0.4);
    expect(under(15.5)).toBeLessThan(0.95);
    expect(under(19)).toBeGreaterThan(under(15.5));
    const centre = state.buildings.find((b) => b.type === 'townCentre');
    if (!centre) throw new Error('m5 has a town centre');
    expect(edge.depth(centre.x + centre.w / 2, centre.y + centre.h / 2, 17)).toBeLessThan(0);
  });
});

describe('the living at the edge of the water', () => {
  it.each(['m1', 'm5', 'm8', 'flood'] as const)(
    '%s: a spot at the bank is dry, and looks at the water',
    (name) => {
      const { town, t } = inTown(name, []);
      const { land, places } = town;
      const dice = new Dice(5);
      const beside = tiles(t.state, (i) => land.shore[i] > 0 && land.shore[i] < 6);
      let near = 0;
      let found = 0;
      for (let k = 0; k < 60; k++) {
        const { x, y } = beside[Math.floor((k * beside.length) / 60)];
        const spot = places.near('bank', x, y, dice, { reach: 12, by: 'person', brink: true });
        if (!spot) continue;
        found++;
        expect(land.depthAt(spot.x, spot.y)).toBe(0);
        const ahead = land.depthAt(spot.x + Math.cos(spot.face) * 0.35, spot.y + Math.sin(spot.face) * 0.35);
        if (ahead > 0) near++;
      }
      expect(found).toBeGreaterThan(50);
      // One step on they stand in it: a jar can be filled there.
      expect(near / found).toBeGreaterThan(0.9);
    },
  );

  it('what lasts of the river is less than what is there while it falls, and as much at low water', () => {
    const flood = inTown('flood', []).town.land;
    // Three weeks before the next flood the river has come to its lowest.
    const low = inTown('dry', []).town.land;
    // The pools of the swamps go by other rules: swamps.test.ts.
    const wet = (land: typeof flood, ofRiver = true): { x: number; y: number }[] => {
      const list: { x: number; y: number }[] = [];
      for (let y = 0; y < land.h; y += ofRiver ? 1 : 3)
        for (let x = 0; x < land.w; x += ofRiver ? 1 : 3)
          if (land.depthAt(x + 0.5, y + 0.5) > 0.05 && (!ofRiver || land.shore[y * land.w + x] === 0))
            list.push({ x: x + 0.5, y: y + 0.5 });
      return list;
    };
    for (const { x, y } of wet(flood, false))
      expect(flood.lasting(x, y)).toBeLessThan(flood.depthAt(x, y) - 0.3);
    const river = wet(low);
    expect(river.length).toBeGreaterThan(50);
    for (const { x, y } of river) expect(low.lasting(x, y)).toBeGreaterThan(low.depthAt(x, y) - 0.02);
    // In April it still sinks, by some two hands until June.
    const april = inTown('m5', []).town.land;
    const sinks = wet(april).map(({ x, y }) => april.depthAt(x, y) - april.lasting(x, y));
    expect(sinks.length).toBeGreaterThan(50);
    for (const by of sinks) {
      expect(by).toBeGreaterThan(0.02);
      expect(by).toBeLessThan(0.15);
    }
  });

  it('the sand that the river leaves is ground to go on, and in the flood it is river again', () => {
    for (const name of ['m1', 'm5', 'm8', 'dry'] as const) {
      const { town, t } = inTown(name, []);
      const { land, ways } = town;
      const { terrain } = t.state.map;
      const river = tiles(t.state, (i) => terrain[i] === Terrain.Water);
      const bare = tiles(t.state, (i) => land.ground[i] === G.Shelf);
      expect(bare.length / river.length, name).toBeGreaterThan(0.08);
      expect(bare.length / river.length, name).toBeLessThan(0.45);
      let ashore = 0;
      for (const p of bare) {
        expect(terrain[land.tile(p.x, p.y)]).toBe(Terrain.Water);
        expect(land.depthAt(p.x, p.y)).toBe(0);
        for (const walker of ['person', 'herd', 'wild', 'dog'] as const)
          expect(ways.open(walker, p.x, p.y)).toBe(true);
        expect(ways.open('boat', p.x, p.y)).toBe(false);
        // Down from the bank and out on the sand with dry feet: next to nearly all of it lies the bank or more sand.
        const near = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].filter(([dx, dy]) => land.depthAt(p.x + dx, p.y + dy) === 0);
        if (near.length > 0) ashore++;
      }
      expect(ashore / bare.length, name).toBeGreaterThan(0.95);
    }
    const { land } = inTown('flood', []).town;
    expect(land.ground.filter((g) => g === G.Shelf).length).toBe(0);
  });

  it('on a dike one walks dry above the water', () => {
    const { town, t } = inTown('flood', []);
    const { feature, w } = t.state.map;
    let dikes = 0;
    for (let i = 0; i < feature.length; i++) {
      if (feature[i] !== Feature.Dike || town.land.safe[i] === 0) continue;
      dikes++;
      expect(town.land.depthAt((i % w) + 0.5, Math.floor(i / w) + 0.5)).toBe(0);
    }
    expect(dikes).toBeGreaterThan(5);
  });
});
