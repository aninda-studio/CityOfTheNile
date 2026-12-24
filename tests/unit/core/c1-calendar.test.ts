// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { dayOfMonth, dayOfYear, monthOf, seasonOf, yearOf } from '../../../src/core/calendar';
import { K } from '../../../src/core/constants';
import { slowStep, smooth } from '../../../src/core/flood';

describe('calendar', () => {
  it('counts years from 1 and days of the year from 0', () => {
    expect(yearOf(0)).toBe(1);
    expect(dayOfYear(0)).toBe(0);
    expect(yearOf(364)).toBe(1);
    expect(dayOfYear(364)).toBe(364);
    expect(yearOf(365)).toBe(2);
    expect(dayOfYear(365)).toBe(0);
    expect(yearOf(365 * 9 + 200)).toBe(10);
    expect(dayOfYear(365 * 9 + 200)).toBe(200);
  });

  it('keeps the day of the year in range for days before the start', () => {
    expect(dayOfYear(-1)).toBe(364);
    expect(dayOfYear(-365)).toBe(0);
  });

  it('has three seasons of 120 days and then the five days', () => {
    expect(seasonOf(0)).toBe(0);
    expect(seasonOf(119)).toBe(0);
    expect(seasonOf(120)).toBe(1);
    expect(seasonOf(239)).toBe(1);
    expect(seasonOf(240)).toBe(2);
    expect(seasonOf(359)).toBe(2);
    expect(seasonOf(360)).toBe(3);
    expect(seasonOf(364)).toBe(3);
    expect(seasonOf(365)).toBe(0);
  });

  it('has twelve months of 30 days and a short thirteenth', () => {
    expect(monthOf(0)).toBe(0);
    expect(dayOfMonth(0)).toBe(1);
    expect(monthOf(29)).toBe(0);
    expect(dayOfMonth(29)).toBe(30);
    expect(monthOf(30)).toBe(1);
    expect(dayOfMonth(30)).toBe(1);
    expect(monthOf(359)).toBe(11);
    expect(dayOfMonth(359)).toBe(30);
    expect(monthOf(360)).toBe(12);
    expect(dayOfMonth(360)).toBe(1);
    expect(dayOfMonth(364)).toBe(5);
  });

  it('agrees with itself on any day', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 365 * 200 }), (day) => {
        const doy = dayOfYear(day);
        expect((yearOf(day) - 1) * K.daysPerYear + doy).toBe(day);
        expect(seasonOf(day)).toBe(Math.min(3, Math.floor(doy / K.seasonDays)));
        expect(monthOf(day) * 30 + dayOfMonth(day) - 1).toBe(doy);
        // Four months to a season.
        if (seasonOf(day) < 3) expect(Math.floor(monthOf(day) / 4)).toBe(seasonOf(day));
      }),
    );
  });

  it('puts the flood inside Akhet', () => {
    expect(K.riseStart).toBeLessThan(K.riseEnd);
    expect(K.riseEnd).toBeLessThanOrEqual(K.fallStart);
    expect(K.fallStart).toBeLessThan(K.fallEnd);
    expect(seasonOf(K.riseStart)).toBe(0);
    expect(seasonOf(K.fallEnd)).toBe(0);
    // The forecast for the coming flood starts late in Shemu of the year before.
    expect(seasonOf(K.forecastStartDay)).toBe(2);
  });
});

describe('helpers the calendar gives the river', () => {
  it('eases smoothly from 0 to 1 and stays there outside', () => {
    expect(smooth(0)).toBe(0);
    expect(smooth(0.5)).toBe(0.5);
    expect(smooth(1)).toBe(1);
    expect(smooth(-2)).toBe(0);
    expect(smooth(3)).toBe(1);
    for (let t = 0; t < 1; t += 0.05) expect(smooth(t + 0.05)).toBeGreaterThan(smooth(t));
  });

  it('spreads a slow daily change over whole steps that add up', async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: 0.01, max: 0.99, noNaN: true }),
        fc.integer({ min: 0, max: 5000 }),
        (rate, start) => {
          let total = 0;
          for (let day = start; day < start + 1000; day++) {
            const step = slowStep(day, rate);
            expect(step === 0 || step === 1).toBe(true);
            total += step;
          }
          expect(Math.abs(total - 1000 * rate)).toBeLessThanOrEqual(1);
        },
      ),
    );
  });
});
