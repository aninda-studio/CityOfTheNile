// SPDX-License-Identifier: GPL-3.0-or-later
//
// The hours at which the households and herds of a town are found when it is opened.
import { describe, expect, it } from 'vitest';
import { Clock } from '../../../src/life/clock';

describe('the hour at which one finds a household', () => {
  const found = (day: number): number[] =>
    Array.from({ length: 300 }, (_, seed) => Clock.of(seed * 7 + 1, day).hour);

  it('is the same whenever the same day is opened again, and another on another day', () => {
    const today = found(200);
    expect(found(200)).toEqual(today);
    for (const day of [201, 230, 565]) {
      const same = found(day).filter((hour, k) => Math.abs(hour - (today[k] as number)) < 0.5);
      // Two hours fall together now and then.
      expect(same.length).toBeLessThan(300 * 0.12);
    }
  });

  it('is an hour of the day for most of them, and none is left out', () => {
    const hours = found(17);
    const asleep = hours.filter((hour) => hour >= 20.5 || hour < 4.5);
    // The night goes by three times as fast: eight hours of it are as long as less than three by day.
    expect(asleep.length / hours.length).toBeGreaterThan(0.08);
    expect(asleep.length / hours.length).toBeLessThan(0.22);
    for (let hour = 5; hour < 20; hour++)
      expect(
        hours.some((one) => one >= hour && one < hour + 1),
        `${hour} o’clock`,
      ).toBe(true);
  });
});
