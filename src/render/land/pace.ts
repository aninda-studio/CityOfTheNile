// SPDX-License-Identifier: GPL-3.0-or-later
//
// How finely the land is painted. A telephone that is too slow for full resolution gets three quarters of
// it, or half. The choice is made once, from the time the chip really needs, and is kept: a picture that
// becomes coarser and finer by turns would be worse than either.

export const QUALITIES = [1, 0.75, 0.5] as const;
export type Quality = (typeof QUALITIES)[number];

/** Milliseconds that painting the whole screen's land may take, when the view jumps or the zoom changes. */
const LAND_LIMIT = 34;
/** Milliseconds that the water may take for every picture. */
const WATER_LIMIT = 11;

/**
 * The finest quality at which both fit. `land` and `water` are the times for the whole screen at full
 * resolution; the time follows the number of points painted.
 */
export function chooseQuality(land: number, water: number): Quality {
  for (const q of QUALITIES) {
    if (land * q * q <= LAND_LIMIT && water * q * q <= WATER_LIMIT) return q;
  }
  return 0.5;
}

/**
 * Whether a small patch already tells that the device paints no better than the coarsest: `patch` is the time
 * for it, `share` the part of the screen it covers. A device without a graphics chip needs seconds for one
 * full screen; it is not made to paint six of them to find that out.
 */
export function hopeless(patch: number, share: number): boolean {
  const coarsest = QUALITIES[QUALITIES.length - 1] ?? 1;
  // Twice the limit: a patch is timed roughly, and a device on the edge is measured properly.
  return (patch / share) * coarsest * coarsest > 2 * LAND_LIMIT;
}

/** The middle one of a few measurements: one hiccup does not count. */
export function middle(times: readonly number[]): number {
  const sorted = [...times].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}
