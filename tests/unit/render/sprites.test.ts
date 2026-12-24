// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import type { BuildingSprite } from '../../../src/art';
import { CONTENT } from '../../../src/content';
import { makeBuilding } from '../../../src/core/state';
import {
  BUILT_STEPS,
  builtStep,
  damageStep,
  describeBuilding,
  PROGRESS_STEPS,
  progressStep,
  spriteKey,
  TREE_FRAMES,
  treeFrame,
  VARIANTS,
} from '../../../src/render/sprites';

const blank = (): BuildingSprite => ({
  type: 'house',
  w: 1,
  h: 1,
  level: 0,
  built: 0,
  stage: 0,
  progress: 0,
  hp: 0,
  variant: 0,
  active: false,
  season: 0,
});

describe('steps', () => {
  it('shows a site as finished only when it is', () => {
    expect(builtStep(0)).toBe(0);
    expect(builtStep(0.3)).toBe(2);
    expect(builtStep(0.7)).toBe(5);
    expect(builtStep(0.9999)).toBe(BUILT_STEPS - 1);
    expect(builtStep(1)).toBe(BUILT_STEPS);
    expect(progressStep(0.9999)).toBe(PROGRESS_STEPS - 1);
    expect(progressStep(1)).toBe(PROGRESS_STEPS);
    expect(progressStep(Number.NaN)).toBe(0);
  });

  it('has three looks of damage', () => {
    expect([100, 60, 59, 30, 29, 0].map(damageStep)).toEqual([0, 0, 1, 1, 2, 2]);
  });
});

describe('sprite keys', () => {
  it('gives every different look its own key', () => {
    const seen = new Set<number>();
    let n = 0;
    for (const type of [0, 7, 41]) {
      for (const level of [0, 1, 5]) {
        for (const stage of [0, 3, 15]) {
          for (const progress of [0, 9, PROGRESS_STEPS]) {
            for (const built of [0, 4, BUILT_STEPS]) {
              for (const damage of [0, 1, 2]) {
                for (const active of [false, true]) {
                  for (const season of [0, 3]) {
                    for (const variant of [0, VARIANTS - 1]) {
                      seen.add(
                        spriteKey(type, level, stage, progress, built, damage, active, season, variant),
                      );
                      n++;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(seen.size).toBe(n);
    for (const key of seen) expect(Number.isSafeInteger(key) && key >= 0).toBe(true);
  });

  it('describes a building in the same steps the key is made of', () => {
    const d = blank();
    const house = makeBuilding(CONTENT, 5, 'house', 3, 4);
    Object.assign(house, { built: 1, level: 3, hp: 52, active: true, variant: 6 });
    const key = describeBuilding(d, house, 0, 2);
    expect(d).toMatchObject({
      type: 'house',
      w: 2,
      h: 2,
      level: 3,
      built: 1,
      hp: 45,
      active: true,
      season: 2,
    });
    expect(d.variant).toBe(6 % VARIANTS);
    // A little wear that does not change the look does not change the key.
    house.hp = 47;
    expect(describeBuilding(d, house, 0, 2)).toBe(key);
    house.hp = 100;
    expect(describeBuilding(d, house, 0, 2)).not.toBe(key);
  });

  it('shows a site rising in steps and never as working', () => {
    const d = blank();
    const site = makeBuilding(CONTENT, 6, 'weaver', 1, 1);
    Object.assign(site, { built: 0.3, active: true });
    const early = describeBuilding(d, site, 9, 0);
    expect(d.built).toBe(0.25);
    expect(d.active).toBe(false);
    site.built = 0.32;
    expect(describeBuilding(d, site, 9, 0)).toBe(early);
    site.built = 0.7;
    expect(describeBuilding(d, site, 9, 0)).not.toBe(early);
    expect(d.built).toBe(0.625);
  });

  it('carries the stage and overall progress of a great work', () => {
    const d = blank();
    const work = makeBuilding(CONTENT, 7, 'stepPyramid', 1, 1);
    Object.assign(work, { built: 0.7, stage: 4 });
    describeBuilding(d, work, 30, 1);
    expect(d.stage).toBe(4);
    expect(d.progress).toBeCloseTo(11 / PROGRESS_STEPS);
    expect(d.built).toBeLessThan(1);
  });
});

describe('tree sway', () => {
  it('runs through the frames and back without a jump, and stands still when asked', () => {
    let last = treeFrame(0, 0, false);
    const seen = new Set<number>();
    for (let t = 0; t < 8000; t += 16) {
      const f = treeFrame(t, 3, false);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(TREE_FRAMES);
      if (t > 0) expect(Math.abs(f - last)).toBeLessThanOrEqual(1);
      last = f;
      seen.add(f);
      expect(treeFrame(t, 3, true)).toBe(0);
    }
    expect(seen.size).toBe(TREE_FRAMES);
  });
});
