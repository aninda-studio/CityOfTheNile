// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AudioScene } from '../../../src/app/contract';
import { backgroundMix, easeOf, MIX_LIMITS, MOOD_LIMITS, musicMood } from '../../../src/audio/mood';
import { MODES } from '../../../src/audio/phrases';
import type { Season } from '../../../src/core/types';

/** Any scene at all, the impossible ones included: dials far outside their range, or not numbers. */
const wild = fc.oneof(
  fc.double({ min: -1000, max: 1000, noNaN: true }),
  fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, 1, 100),
);
const anyScene: fc.Arbitrary<AudioScene> = fc.record({
  playing: fc.boolean(),
  paused: fc.boolean(),
  season: fc.constantFrom(0, 1, 2, 3, 7 as unknown as Season),
  flood: wild,
  closeness: wild,
  maat: wild,
});

function scene(over: Partial<AudioScene>): AudioScene {
  return { playing: true, paused: false, season: 1, flood: 0.3, closeness: 0.5, maat: 80, ...over };
}

describe('the scene dials', () => {
  it('give a mood within its limits whatever the dials say', async () => {
    await fc.assert(
      fc.property(anyScene, (s) => {
        const mood = musicMood(s);
        if (!(mood.mode in MODES)) return false;
        return Object.entries(MOOD_LIMITS).every(([key, [low, high]]) => {
          const value = mood[key as keyof typeof MOOD_LIMITS];
          return Number.isFinite(value) && value >= low && value <= high;
        });
      }),
      { numRuns: 500 },
    );
  });

  it('give a background within its limits whatever the dials say', async () => {
    await fc.assert(
      fc.property(anyScene, (s) => {
        const mix = backgroundMix(s);
        return Object.entries(MIX_LIMITS).every(([key, [low, high]]) => {
          const value = mix[key as keyof typeof MIX_LIMITS];
          return Number.isFinite(value) && value >= low && value <= high;
        });
      }),
      { numRuns: 500 },
    );
  });

  it('colour the music by season: the flood wide and slow, the harvest busier and warmer', () => {
    const flood = musicMood(scene({ season: 0 }));
    const growing = musicMood(scene({ season: 1 }));
    const harvest = musicMood(scene({ season: 2 }));
    expect(flood.tempo).toBeLessThan(growing.tempo);
    expect(growing.tempo).toBeLessThan(harvest.tempo);
    expect(flood.leap).toBeGreaterThan(growing.leap);
    expect(flood.density).toBeLessThan(growing.density);
    expect(harvest.density).toBeGreaterThan(growing.density);
    expect(harvest.drum).toBeGreaterThan(growing.drum);
    expect(growing.tonic).toBeGreaterThan(flood.tonic);
    expect(growing.brightness).toBeGreaterThan(harvest.brightness);
    expect(new Set([flood.mode, growing.mode, harvest.mode]).size).toBe(3);
  });

  it("thin the music out and darken it as ma'at falls", () => {
    for (const season of [0, 1, 2, 3] as const) {
      const easy = musicMood(scene({ season, maat: 90 }));
      const thin = musicMood(scene({ season, maat: 5 }));
      expect(thin.mode).toBe('dark');
      expect(easy.mode).not.toBe('dark');
      expect(thin.density).toBeLessThan(easy.density);
      expect(thin.brightness).toBeLessThan(easy.brightness);
      expect(thin.tempo).toBeLessThan(easy.tempo);
      expect(thin.tonic).toBeLessThan(easy.tonic);
      expect(thin.drum).toBe(0);
      expect(thin.shimmer).toBe(0);
      expect(thin.level).toBeLessThan(easy.level);
    }
  });

  it("never let the music grow as ma'at falls", async () => {
    await fc.assert(
      fc.property(anyScene, fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), (s, a, b) => {
        const low = musicMood({ ...s, maat: Math.min(a, b) });
        const high = musicMood({ ...s, maat: Math.max(a, b) });
        return low.density <= high.density && low.brightness <= high.brightness && low.level <= high.level;
      }),
      { numRuns: 300 },
    );
  });

  it("read ma'at as ease between 0 and 1", () => {
    expect(easeOf(0)).toBe(0);
    expect(easeOf(20)).toBe(0);
    expect(easeOf(45)).toBeCloseTo(0.5, 9);
    expect(easeOf(70)).toBe(1);
    expect(easeOf(100)).toBe(1);
  });

  it('make the river fuller as the flood rises', async () => {
    await fc.assert(
      fc.property(
        anyScene,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (s, a, b) => {
          const low = backgroundMix({ ...s, flood: Math.min(a, b) });
          const high = backgroundMix({ ...s, flood: Math.max(a, b) });
          return low.river <= high.river && low.riverTone <= high.riverTone;
        },
      ),
      { numRuns: 300 },
    );
    expect(backgroundMix(scene({ flood: 1 })).river).toBeGreaterThan(
      backgroundMix(scene({ flood: 0 })).river * 2,
    );
  });

  it('bring out work only when the view is close, the game running and no menu shown', () => {
    expect(backgroundMix(scene({ closeness: 0 })).work).toBe(0);
    expect(backgroundMix(scene({ closeness: 0.3 })).work).toBe(0);
    expect(backgroundMix(scene({ closeness: 0.6 })).work).toBeCloseTo(0.5, 9);
    expect(backgroundMix(scene({ closeness: 1 })).work).toBe(1);
    expect(backgroundMix(scene({ closeness: 1, paused: true })).work).toBe(0);
    expect(backgroundMix(scene({ closeness: 1, playing: false })).work).toBe(0);
    const near = [0.35, 0.5, 0.7, 0.85, 1].map((closeness) => backgroundMix(scene({ closeness })).work);
    expect([...near].sort((a, b) => a - b)).toEqual(near);
  });

  it('quieten the river on the menus, and have no say over the animals: these are heard where they stand', () => {
    const play = backgroundMix(scene({}));
    const menu = backgroundMix(scene({ playing: false }));
    expect(menu.river).toBeLessThan(play.river);
    expect(Object.keys(play).sort()).toEqual([
      'reeds',
      'river',
      'riverTone',
      'wind',
      'work',
      'workPerMinute',
    ]);
  });
});
