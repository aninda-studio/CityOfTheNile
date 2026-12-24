// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { SoundId } from '../../../src/app/contract';
import type { Fx } from '../../../src/core/types';
import { CROWD_MOST, CROWD_WINDOW, createThrottle, MIN_GAP, soundFor } from '../../../src/audio/throttle';

const SOUNDS = Object.keys(MIN_GAP) as SoundId[];

describe('the sound for an effect of the simulation', () => {
  it('is the matching sound', () => {
    const pairs: [Fx, SoundId | null][] = [
      [{ k: 'built', id: 1 }, 'built'],
      [{ k: 'stage', id: 1 }, 'built'],
      [{ k: 'upgraded', id: 1 }, 'upgrade'],
      [{ k: 'destroyed', tile: 3 }, 'demolish'],
      [{ k: 'harvest', tile: 3 }, 'harvest'],
      [{ k: 'floodStart' }, 'flood'],
      [{ k: 'card' }, 'card'],
      [{ k: 'goal' }, 'goal'],
      [{ k: 'monument', id: 2 }, 'goal'],
      [{ k: 'won' }, 'won'],
      [{ k: 'lost' }, 'lost'],
      [{ k: 'declined', id: 1 }, null],
      [{ k: 'arrivals', n: 4 }, null],
      [{ k: 'floodPeak' }, null],
      [{ k: 'floodEnd' }, null],
    ];
    for (const [fx, sound] of pairs) expect(soundFor(fx)).toBe(sound);
  });
});

describe('the limit on sounds', () => {
  it('lets a single sound through', () => {
    for (const sound of SOUNDS) expect(createThrottle().allow(sound, 10)).toBe(true);
  });

  it('plays one harvest when a dozen fields are reaped on the same day', () => {
    const throttle = createThrottle();
    const heard = Array.from({ length: 12 }, () => throttle.allow('harvest', 5)).filter(Boolean);
    expect(heard).toHaveLength(1);
  });

  it('holds a sound back until its own gap has passed', () => {
    for (const sound of SOUNDS) {
      const throttle = createThrottle();
      const gap = MIN_GAP[sound];
      expect(throttle.allow(sound, 1)).toBe(true);
      expect(throttle.allow(sound, 1 + gap * 0.5)).toBe(false);
      expect(throttle.allow(sound, 1 + gap * 0.99)).toBe(false);
      expect(throttle.allow(sound, 1 + gap * 1.01)).toBe(true);
    }
  });

  it('does not count a refused sound as a start', () => {
    const throttle = createThrottle();
    expect(throttle.allow('built', 0)).toBe(true);
    // Asked again and again just inside the gap, it must still come through once the gap is over.
    for (let t = 0.05; t < 0.5; t += 0.05) expect(throttle.allow('built', t)).toBe(false);
    expect(throttle.allow('built', 0.51)).toBe(true);
  });

  it('lets no more than a few different sounds start together', () => {
    const throttle = createThrottle();
    const crowd: SoundId[] = ['built', 'upgrade', 'harvest', 'card', 'goal', 'alert', 'place', 'demolish'];
    const heard = crowd.filter((sound) => throttle.allow(sound, 2));
    expect(heard).toHaveLength(CROWD_MOST);
    expect(throttle.allow('flood', 2 + CROWD_WINDOW * 0.5)).toBe(false);
    expect(throttle.allow('flood', 2 + CROWD_WINDOW * 1.01)).toBe(true);
  });

  it('always lets the end of a mission be heard', () => {
    const throttle = createThrottle();
    for (const sound of ['built', 'upgrade', 'harvest', 'card', 'goal'] as const) throttle.allow(sound, 2);
    expect(throttle.allow('won', 2)).toBe(true);
    expect(throttle.allow('lost', 2)).toBe(true);
  });

  it('starts afresh when the clock starts afresh', () => {
    const throttle = createThrottle();
    expect(throttle.allow('flood', 100)).toBe(true);
    expect(throttle.allow('flood', 101)).toBe(false);
    expect(throttle.allow('flood', 0.5)).toBe(true);
  });

  it('never lets more through than the limits allow, whatever is asked and when', async () => {
    const asked = fc.array(
      fc.record({ sound: fc.constantFrom(...SOUNDS), wait: fc.double({ min: 0, max: 0.3, noNaN: true }) }),
      { maxLength: 200 },
    );
    await fc.assert(
      fc.property(asked, (requests) => {
        const throttle = createThrottle();
        const starts: { sound: SoundId; at: number }[] = [];
        let now = 0;
        for (const { sound, wait } of requests) {
          now += wait;
          if (throttle.allow(sound, now)) starts.push({ sound, at: now });
        }
        return starts.every((start, i) => {
          const earlier = starts.slice(0, i);
          const same = earlier.filter((e) => e.sound === start.sound);
          const last = same[same.length - 1];
          if (last && start.at - last.at < MIN_GAP[start.sound]) return false;
          const crowd = earlier.filter((e) => start.at - e.at < CROWD_WINDOW).length;
          return crowd < CROWD_MOST || start.sound === 'won' || start.sound === 'lost';
        });
      }),
      { numRuns: 300 },
    );
  });
});
