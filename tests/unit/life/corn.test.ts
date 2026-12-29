// SPDX-License-Identifier: GPL-3.0-or-later
//
// In the fields the living stand in the corn and not on its ears. How high it stands is painted by the graphics chip
// and reckoned once more in src/render/land/corn.ts; here is watched that both do it alike, and that the town asks.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Crop, CropStage, type GameState } from '../../../src/core';
import { plotsOf } from '../../../src/core/plots';
import { HOUSEHOLDS } from '../../../src/life/errands';
import { G } from '../../../src/life/land';
import { Dice } from '../../../src/life/scatter';
import { Corn } from '../../../src/render/land/corn';
import { LAND_FRAGMENT } from '../../../src/render/land/land-glsl';
import { CROP_TALL } from '../../../src/render/land/shared-glsl';
import { inTown } from './in-town';
import { openTown } from './towns';

const CORN = readFileSync(new URL('../../../src/render/land/corn.ts', import.meta.url), 'utf8');

/** What a line of the shader says, and the same in corn.ts. */
const SAME: readonly (readonly [chip: string, here: string])[] = [
  [
    '(big.ar - .5) * .95 + (mid.ar - .5) * .24 + (small.ar - .5) * .08, -.46, .46',
    'x + clamp(broader * 0.95',
  ],
  ['(big.ar - .5) * .95 + (mid.ar - .5) * .24', 'broader * 0.95 + other * 0.24 + fine * 0.08, -0.46, 0.46'],
  ['(big.ar - .5) * .95 + (mid.ar - .5) * .24', 'big * 0.95 + mid * 0.24 + small * 0.08, -0.46, 0.46'],
  ['(mid.ar - .5) * 1.5 + (small.ra - .5) * .9, -.95, .95', 'other * 1.5 + small * 0.9, -0.95, 0.95'],
  ['(mid.ar - .5) * 1.5 + (small.ra - .5) * .9, -.95, .95', 'mid * 1.5 + fine * 0.9, -0.95, 0.95'],
  ['clamp(.5 + (small.r - .5) * 1.3 + (mid.a - .5) * 1.5', 'clamp(0.5 + small * 1.3 + other * 1.5, 0, 1)'],
  ['mix(.014 + .046 * broad, .06 + .17 * broad, uHoed)', '0.06 + 0.17 * broad : 0.014 + 0.046 * broad'],
  ['mix(.36, .5, uHoed)', 'plots.hoed ? 0.5 : 0.36'],
  ['min(c.x, c.y) > 0. ? round_ - length(c)', 'Math.min(cx, cy) > 0 ? round - Math.hypot(cx, cy)'],
  ['f.bank < half_ ? 0. : cropTall(f)', '< bare) return 0;'],
  ['s < 3 || s == 6 ? 0 : state > 6 ? 2 : 1', 'kind === Field.Stubble ? 0 : state > FLAX ? 2 : 1'],
  ['u : beside(g, stray * .2, t)', 'gx - col + wx * 0.2, gy - row + wy * 0.2'],
  ['full * smoothstep(.10, .72, f.grown)', 'full * step(0.1, 0.72,'],
  ['(1. - smoothstep(.15, .7, f.grown))', '(1 - step(0.15, 0.7,'],
];

const cornOf = (s: GameState): Corn => new Corn(s.map, plotsOf(s.map, s.missionId));

describe('how high the corn stands', () => {
  it('is reckoned with the numbers of the shader', () => {
    for (const [there, here] of SAME) {
      expect(LAND_FRAGMENT, `land-glsl.ts no longer has "${there}": change corn.ts with it`).toContain(there);
      expect(CORN, `corn.ts no longer has "${here}": change land-glsl.ts with it`).toContain(here);
    }
  });

  /** Heights at points all over the fields whose tile and all tiles round it are as they are meant to be. */
  const heights = (s: GameState, crop: number, stage: number, age: number): number[] => {
    const { map } = s;
    const is = Array.from(map.crop, (c) => c !== 0);
    for (let i = 0; i < is.length; i++) {
      if (!is[i]) continue;
      map.crop[i] = crop;
      map.cropStage[i] = stage;
      map.cropAge[i] = age;
    }
    const corn = cornOf(s);
    const dice = new Dice(5);
    const list: number[] = [];
    for (let i = 0; i < is.length; i++) {
      const round = [0, -1, 1, -map.w, map.w].every((d) => is[i + d]);
      if (round) list.push(corn.hides((i % map.w) + dice.roll(), Math.floor(i / map.w) + dice.roll()));
    }
    return list.sort((a, b) => a - b);
  };

  it.each([
    ['ripe grain, to the shoulder', Crop.Grain, CropStage.Ripe, 150, CROP_TALL.grain, CROP_TALL.grain],
    ['ripe flax, to the waist', Crop.Flax, CropStage.Ripe, 120, CROP_TALL.flax, CROP_TALL.flax],
    ['half-grown grain, uneven from plot to plot', Crop.Grain, CropStage.Growing, 80, 0.13, 0.24],
    ['fresh stubble, to the thigh', Crop.Grain, CropStage.Stubble, 4, CROP_TALL.stubble, CROP_TALL.stubble],
    ['sprouts', Crop.Grain, CropStage.Growing, 14, 0, 0.02],
    ['a field where flax was pulled', Crop.Flax, CropStage.Stubble, 4, 0, 0],
    ['a field that was sown today', Crop.Grain, CropStage.Sown, 0, 0, 0],
  ] as const)('%s', (_, crop, stage, age, least, most) => {
    const list = heights(openTown('m5').state, crop, stage, age);
    expect(list.length).toBeGreaterThan(200);
    // On the bare banks there is nothing but what stands before them.
    const inside = list.slice(Math.floor(list.length * 0.25));
    expect(inside[0]).toBeGreaterThanOrEqual(least - 1e-9);
    expect(list[list.length - 1]).toBeLessThanOrEqual(most + 1e-9);
  });

  it('is nothing away from the fields, and wanes with every step behind the last row', () => {
    const { state } = openTown('m5');
    const { map } = state;
    map.crop.fill(0);
    for (let y = 20; y < 26; y++)
      for (let x = 20; x < 26; x++) {
        const i = y * map.w + x;
        map.crop[i] = Crop.Grain;
        map.cropStage[i] = CropStage.Ripe;
        map.cropAge[i] = 150;
      }
    const corn = cornOf(state);
    for (let y = 1; y < map.h; y += 1.7)
      for (let x = 1; x < map.w; x += 1.7) {
        const off = Math.max(19 - x, x - 27, 19 - y, y - 27);
        if (off > 0) expect(corn.hides(x, y)).toBe(0);
      }
    // From the north one looks over the edge of the field: what stands there hides less and less of who goes away from it.
    for (let x = 21.5; x < 25; x += 0.5) {
      const column = Array.from({ length: 60 }, (_, k) => corn.hides(x, 22 - k * 0.05));
      const edge = column.findIndex((h) => h < CROP_TALL.grain);
      expect(edge).toBeGreaterThan(0);
      const beyond = column.slice(edge);
      expect(beyond.some((h) => h > 0.02 && h < 0.2)).toBe(true);
      expect(beyond[beyond.length - 1]).toBe(0);
    }
  });
});

describe('in the fields', () => {
  /** All fields bear ripe grain, and there are hands to reap it. */
  const ripe = ({ state }: { state: GameState }): void => {
    const { map } = state;
    for (let i = 0; i < map.crop.length; i++) {
      if (map.crop[i] === Crop.None) continue;
      map.crop[i] = Crop.Grain;
      map.cropStage[i] = CropStage.Ripe;
      map.cropAge[i] = 150;
    }
    map.cropRev++;
    state.labour.farmHands = 90;
  };

  it('the corn hides the reapers to their knees and nobody on the roads, and lets go of whoever comes out of it', () => {
    const w = inTown('m5', [HOUSEHOLDS], { hour: 8, before: ripe });
    const { land } = w.town;
    const reapers = new Set<number>();
    let onRoads = 0;
    let quickest = 0;
    const before = new Map<number, number>();
    w.pass(40, () => {
      for (let k = 0; k < w.life.count; k++) {
        const f = w.life.figures[k];
        const me = w.town.being(f.who);
        if (!me) continue;
        const was = before.get(f.who);
        if (was !== undefined && !me.door) quickest = Math.max(quickest, Math.abs(f.corn - was));
        before.set(f.who, f.corn);
        // A child has as much of itself above it as a man.
        expect(f.corn).toBeLessThanOrEqual(0.45 * f.body.box[2] * f.size + 1e-9);
        const here = land.groundAt(f.x, f.y);
        if (me.step?.why === 'reap' && me.step.do === 'stay' && me.speed === 0 && f.corn > 0.09)
          reapers.add(f.who);
        const byAField = [-1, 0, 1].some((d) =>
          [-1, 0, 1].some((e) => land.groundAt(f.x + d, f.y + e) === G.Ripe),
        );
        if (here === G.Road && !byAField) {
          onRoads++;
          expect(f.corn).toBeLessThan(0.02);
        }
      }
    });
    expect(reapers.size).toBeGreaterThan(20);
    expect(onRoads).toBeGreaterThan(500);
    // No jumps: in a thirtieth of a second no more than a hand's breadth.
    expect(quickest).toBeLessThan(0.025);
  });
});
