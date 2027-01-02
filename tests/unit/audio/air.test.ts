// SPDX-License-Identifier: GPL-3.0-or-later
//
// The short form for what the air swallows, against the full formula of the standard ISO 9613-1.
import { describe, expect, it } from 'vitest';
import { swallowed, toneThatLost } from '../../../src/audio/air';

/** Decibels a metre of a tone in hertz at so many degrees and so many per cent damp, at sea level. */
function standard(hertz: number, celsius: number, damp: number): number {
  const kelvin = celsius + 273.15;
  const warmth = kelvin / 293.15;
  const water = damp * 10 ** (4.6151 - 6.8346 * (273.16 / kelvin) ** 1.261);
  const oxygen = 24 + (4.04e4 * water * (0.02 + water)) / (0.391 + water);
  const nitrogen = warmth ** -0.5 * (9 + 280 * water * Math.exp(-4.17 * (warmth ** (-1 / 3) - 1)));
  const f2 = hertz * hertz;
  const byOxygen = (0.01275 * Math.exp(-2239.1 / kelvin)) / (oxygen + f2 / oxygen);
  const byNitrogen = (0.1068 * Math.exp(-3352 / kelvin)) / (nitrogen + f2 / nitrogen);
  return 8.686 * f2 * (1.84e-11 * warmth ** 0.5 + warmth ** -2.5 * (byOxygen + byNitrogen));
}

describe('the air', () => {
  it('swallows high tones sooner, as much as the standard says for a day in the valley', () => {
    for (let khz = 1; khz <= 9; khz++) {
      const right = standard(1000 * khz, 25, 40);
      expect(Math.abs(swallowed(khz) / right - 1), `${khz} kHz`).toBeLessThan(0.05);
    }
  });

  it('knows which tone has lost so much on the way, and that after a very long one every tone has', () => {
    for (const metres of [30, 100, 300, 600])
      for (const decibels of [3, 6, 12])
        if (decibels > metres * swallowed(0))
          expect(swallowed(toneThatLost(decibels, metres)) * metres).toBeCloseTo(decibels, 6);
    expect(toneThatLost(3, 5000)).toBe(0);
  });
});
