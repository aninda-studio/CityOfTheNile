// SPDX-License-Identifier: GPL-3.0-or-later
//
// One small picture of natural unevenness that repeats without a seam. The shaders read it at several
// sizes: for the tone of whole stretches of land, for the wandering of borders, for crumbs and tufts.

export const CLOUD_SIZE = 256;
/** Whole waves across the picture at the coarsest of its layers. */
export const CLOUD_WAVES = 8;
/** How steep a slope of 1 in the second and third channel is: height (0 to 1) for one wave. */
export const CLOUD_SLOPE = 6;

import { chance, clamp } from './numbers';

/** Repeating noise over the whole picture, mean 0 and spread 1. */
function field(seed: number): Float32Array {
  const n = CLOUD_SIZE;
  const out = new Float32Array(n * n);
  let size = 1;
  for (let octave = 0, waves = CLOUD_WAVES; waves <= n / 4; octave++, waves *= 2) {
    addLayer(out, waves, seed + octave * 17, size);
    size *= 0.56;
  }
  let sum = 0;
  let squares = 0;
  for (const v of out) {
    sum += v;
    squares += v * v;
  }
  const mean = sum / out.length;
  const spread = Math.sqrt(squares / out.length - mean * mean) || 1;
  for (let i = 0; i < out.length; i++) out[i] = ((out[i] as number) - mean) / spread;
  return out;
}

/** Adds slope noise with `waves` lattice cells across the picture. */
function addLayer(out: Float32Array, waves: number, seed: number, size: number): void {
  const n = CLOUD_SIZE;
  const gx = new Float32Array(waves * waves);
  const gy = new Float32Array(waves * waves);
  for (let i = 0; i < gx.length; i++) {
    const a = chance(i, waves, seed) * Math.PI * 2;
    gx[i] = Math.cos(a) * size;
    gy[i] = Math.sin(a) * size;
  }
  const cell = n / waves;
  const ease = new Float32Array(cell);
  for (let k = 0; k < cell; k++) {
    const f = (k + 0.5) / cell;
    ease[k] = f * f * f * (f * (f * 6 - 15) + 10);
  }
  for (let y = 0; y < n; y++) {
    const j = Math.floor(y / cell);
    const fy = (y - j * cell + 0.5) / cell;
    const v = ease[y - j * cell] as number;
    const above = j * waves;
    const below = ((j + 1) % waves) * waves;
    for (let x = 0; x < n; x++) {
      const i = Math.floor(x / cell);
      const fx = (x - i * cell + 0.5) / cell;
      const u = ease[x - i * cell] as number;
      const r = (i + 1) % waves;
      const a = (gx[above + i] as number) * fx + (gy[above + i] as number) * fy;
      const b = (gx[above + r] as number) * (fx - 1) + (gy[above + r] as number) * fy;
      const c = (gx[below + i] as number) * fx + (gy[below + i] as number) * (fy - 1);
      const d = (gx[below + r] as number) * (fx - 1) + (gy[below + r] as number) * (fy - 1);
      const o = y * n + x;
      out[o] = (out[o] as number) + (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
    }
  }
}

/** The sizes at which the shaders read the picture: how often it repeats in a tile, and how far it is shifted. */
export interface Reading {
  readonly often: number;
  readonly shift: number;
}
export const BIG: Reading = { often: 0.0192, shift: 0 };
export const MIDDLING: Reading = { often: 0.073, shift: 0.31 };
export const SMALL: Reading = { often: 0.323, shift: 0.67 };

/** One channel of the picture at a point of the map, 0 to 1, as the chip reads it from close by. */
export function cloudAt(x: number, y: number, { often, shift }: Reading, channel: number): number {
  const cloud = theCloud();
  const n = CLOUD_SIZE;
  const u = (x * often + shift) * n - 0.5;
  const v = (y * often + shift) * n - 0.5;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fx = u - i;
  const fy = v - j;
  // The size is a power of two: this wraps round, below zero as well.
  const a = i & (n - 1);
  const b = (i + 1) & (n - 1);
  const top = (j & (n - 1)) * n;
  const low = ((j + 1) & (n - 1)) * n;
  const north = cloud[(top + a) * 4 + channel] * (1 - fx) + cloud[(top + b) * 4 + channel] * fx;
  const south = cloud[(low + a) * 4 + channel] * (1 - fx) + cloud[(low + b) * 4 + channel] * fx;
  return (north * (1 - fy) + south * fy) / 255;
}

/** The one picture that all share. Read only. */
export const theCloud = (): Uint8Array => {
  kept ??= makeCloud();
  return kept;
};
let kept: Uint8Array | null = null;

/**
 * The picture, four bytes a point: height, its slope east, its slope south, and a second height that has
 * nothing to do with the first. Heights have their mean at half and spread over most of the range.
 */
export function makeCloud(): Uint8Array {
  const n = CLOUD_SIZE;
  const a = field(301);
  const b = field(709);
  const out = new Uint8Array(n * n * 4);
  const byte = (v: number): number => Math.round(clamp(v, 0, 1) * 255);
  /** Height as the shader sees it: a spread of 0.17 about 0.5. */
  const seen = (v: number): number => 0.5 + v * 0.17;
  const perWave = n / CLOUD_WAVES;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const east = seen(a[y * n + ((x + 1) % n)] as number) - seen(a[y * n + ((x + n - 1) % n)] as number);
      const south = seen(a[((y + 1) % n) * n + x] as number) - seen(a[((y + n - 1) % n) * n + x] as number);
      out[i * 4] = byte(seen(a[i] as number));
      out[i * 4 + 1] = byte(0.5 + (east * perWave) / 2 / CLOUD_SLOPE);
      out[i * 4 + 2] = byte(0.5 + (south * perWave) / 2 / CLOUD_SLOPE);
      out[i * 4 + 3] = byte(seen(b[i] as number));
    }
  }
  return out;
}
