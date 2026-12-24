// SPDX-License-Identifier: GPL-3.0-or-later
//
// The only source of randomness in the simulation. The generator state lives in the game state so that
// a saved game continues with the same sequence.

interface HasRng {
  rng: number;
}

/** Advances the generator (mulberry32) and returns a number in [0, 1). */
export function rand(s: HasRng): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** An integer from 0 to n - 1. */
export function randInt(s: HasRng, n: number): number {
  return Math.floor(rand(s) * n);
}

/** Roughly a standard normal value (mean 0, spread 1), from the sum of uniform draws; within about -3..3. */
export function randNormal(s: HasRng): number {
  let t = 0;
  for (let i = 0; i < 6; i++) t += rand(s);
  return (t - 3) * Math.SQRT2;
}

/** Stateless noise in [0, 1) from a seed and up to two integers; for map generation and visual variety. */
export function hash01(seed: number, a: number, b = 0): number {
  let h = (seed ^ Math.imul(a, 0x9e3779b1) ^ Math.imul(b, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}
