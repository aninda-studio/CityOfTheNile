// SPDX-License-Identifier: GPL-3.0-or-later
//
// Small number work for the land layer: chance that never changes, smooth noise, smooth curves through
// the values of the tiles, and half-precision numbers for the graphics chip. All plain functions.

/** Fixed chance in [0, 1) for a pair of whole numbers and a seed. */
export function chance(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 0x1f123bb5) ^ Math.imul(y | 0, 0x5f356495) ^ Math.imul(seed | 0, 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 15), 0x297a2d39);
  h = Math.imul(h ^ (h >>> 13), 0x1b56c4e9);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

/** 0 below `lo`, 1 above `hi`, and a smooth curve between. */
export function step(lo: number, hi: number, v: number): number {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Slope noise at one point: smooth, mean 0, within about -1 and 1. The lattice repeats after `repeat`. */
function slopeNoise(x: number, y: number, seed: number, repeat: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const at = (dx: number, dy: number): number => {
    const gx = repeat > 0 ? (((ix + dx) % repeat) + repeat) % repeat : ix + dx;
    const gy = repeat > 0 ? (((iy + dy) % repeat) + repeat) % repeat : iy + dy;
    const a = chance(gx, gy, seed) * Math.PI * 2;
    return Math.cos(a) * (fx - dx) + Math.sin(a) * (fy - dy);
  };
  const north = at(0, 0) * (1 - u) + at(1, 0) * u;
  const south = at(0, 1) * (1 - u) + at(1, 1) * u;
  return (north * (1 - v) + south * v) * 1.5;
}

/**
 * Natural unevenness: `octaves` layers of noise, each half the size of the one before and `gain` times as
 * strong. Mean 0, within about -1 and 1. With `repeat` the pattern joins up after so many whole units.
 */
export function noise(x: number, y: number, seed: number, octaves = 3, gain = 0.5, repeat = 0): number {
  let sum = 0;
  let size = 1;
  let all = 0;
  let f = 1;
  for (let k = 0; k < octaves; k++) {
    sum += slopeNoise(x * f, y * f, seed + k * 101, repeat * f) * size;
    all += size;
    size *= gain;
    f *= 2;
  }
  return sum / all;
}

/** Which noise a field is filled with, and how it is stretched: a sample is so many units wide and high. */
export interface Unevenness {
  wide: number;
  high: number;
  seed: number;
  octaves: number;
  gain?: number;
  /** Units by which the whole is moved east. */
  east?: number;
  /** Which samples are wanted, where not all are: the others stay 0. */
  where?: (sample: number) => boolean;
}

/** Where the samples of one side of a field lie in the lattice. */
interface Marks {
  /** The lattice line before each sample, counted from `first`. */
  line: Int32Array;
  part: Float64Array;
  ease: Float64Array;
  first: number;
  lines: number;
}

function marksOf(n: number, unit: number, moved: number): Marks {
  const line = new Int32Array(n);
  const part = new Float64Array(n);
  const ease = new Float64Array(n);
  const first = Math.floor(0.5 * unit + moved);
  for (let k = 0; k < n; k++) {
    const at = (k + 0.5) * unit + moved;
    const whole = Math.floor(at);
    const f = at - whole;
    line[k] = whole - first;
    part[k] = f;
    ease[k] = f * f * f * (f * (f * 6 - 15) + 10);
  }
  return { line, part, ease, first, lines: (line[n - 1] as number) + 2 };
}

/**
 * `noise` at the middle of every sample of a field. The slopes of the lattice are thrown once and not anew for each
 * sample: a browser that runs without its optimiser needs a sixth of the time for it.
 */
export function noiseField(W: number, H: number, how: Unevenness): Float32Array {
  const { wide, high, seed, octaves, gain = 0.5, east = 0, where } = how;
  const out = new Float32Array(W * H);
  const left = where ? new Uint8Array(W * H) : null;
  if (left && where) for (let i = 0; i < left.length; i++) left[i] = where(i) ? 0 : 1;
  let all = 0;
  for (let k = 0, size = 1; k < octaves; k++, size *= gain) all += size;
  let size = 1.5 / all;
  for (let k = 0, f = 1; k < octaves; k++, f *= 2, size *= gain) {
    const across = marksOf(W, wide * f, east * f);
    const down = marksOf(H, high * f, 0);
    const { line, part, ease, lines } = across;
    const gx = new Float64Array(lines * down.lines);
    const gy = new Float64Array(lines * down.lines);
    for (let j = 0, n = 0; j < down.lines; j++) {
      for (let i = 0; i < lines; i++, n++) {
        const a = chance(across.first + i, down.first + j, seed + k * 101) * Math.PI * 2;
        gx[n] = Math.cos(a) * size;
        gy[n] = Math.sin(a) * size;
      }
    }
    for (let y = 0, o = 0; y < H; y++) {
      const row = (down.line[y] as number) * lines;
      const fy = down.part[y] as number;
      const v = down.ease[y] as number;
      for (let x = 0; x < W; x++, o++) {
        if (left && left[o] === 1) continue;
        const n = row + (line[x] as number);
        const m = n + lines;
        const fx = part[x] as number;
        const u = ease[x] as number;
        const nw = (gx[n] as number) * fx + (gy[n] as number) * fy;
        const ne = (gx[n + 1] as number) * (fx - 1) + (gy[n + 1] as number) * fy;
        const sw = (gx[m] as number) * fx + (gy[m] as number) * (fy - 1);
        const se = (gx[m + 1] as number) * (fx - 1) + (gy[m + 1] as number) * (fy - 1);
        const north = nw + (ne - nw) * u;
        out[o] = (out[o] as number) + north + (sw + (se - sw) * u - north) * v;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- smooth curves over the tiles

/** One output sample's share in the four tiles nearest to it along one side of the map. */
interface Reach {
  /** Index of the four tiles, already kept inside the map. */
  at: Int32Array;
  weight: Float32Array;
}

/** The shares of a cubic B-spline for `n` tiles at `scale` samples a tile. */
function reachOf(n: number, scale: number): Reach {
  const count = n * scale;
  const at = new Int32Array(count * 4);
  const weight = new Float32Array(count * 4);
  for (let k = 0; k < count; k++) {
    const u = (k + 0.5) / scale - 0.5;
    const i = Math.floor(u);
    const f = u - i;
    const g = 1 - f;
    const w = [(g * g * g) / 6, (4 - 6 * f * f + 3 * f * f * f) / 6, 0, (f * f * f) / 6];
    w[2] = 1 - (w[0] as number) - (w[1] as number) - (w[3] as number);
    for (let j = 0; j < 4; j++) {
      at[k * 4 + j] = clamp(i - 1 + j, 0, n - 1);
      weight[k * 4 + j] = w[j] as number;
    }
  }
  return { at, weight };
}

/**
 * Spreads one value a tile into a smooth field of `scale` by `scale` samples a tile (a cubic B-spline:
 * it passes near the values of the tiles, not through them, and shows nothing of their square shape).
 */
export function spread(values: ArrayLike<number>, w: number, h: number, scale: number): Float32Array {
  const across = reachOf(w, scale);
  const down = reachOf(h, scale);
  const W = w * scale;
  const H = h * scale;
  const rows = new Float32Array(W * h);
  for (let y = 0; y < h; y++) {
    const from = y * w;
    for (let k = 0, o = y * W; k < W; k++, o++) {
      const a = k * 4;
      rows[o] =
        (values[from + (across.at[a] as number)] as number) * (across.weight[a] as number) +
        (values[from + (across.at[a + 1] as number)] as number) * (across.weight[a + 1] as number) +
        (values[from + (across.at[a + 2] as number)] as number) * (across.weight[a + 2] as number) +
        (values[from + (across.at[a + 3] as number)] as number) * (across.weight[a + 3] as number);
    }
  }
  const out = new Float32Array(W * H);
  for (let k = 0; k < H; k++) {
    const a = k * 4;
    const r0 = (down.at[a] as number) * W;
    const r1 = (down.at[a + 1] as number) * W;
    const r2 = (down.at[a + 2] as number) * W;
    const r3 = (down.at[a + 3] as number) * W;
    const w0 = down.weight[a] as number;
    const w1 = down.weight[a + 1] as number;
    const w2 = down.weight[a + 2] as number;
    const w3 = down.weight[a + 3] as number;
    for (let x = 0, o = k * W; x < W; x++, o++) {
      out[o] =
        (rows[r0 + x] as number) * w0 +
        (rows[r1 + x] as number) * w1 +
        (rows[r2 + x] as number) * w2 +
        (rows[r3 + x] as number) * w3;
    }
  }
  return out;
}

// ---------------------------------------------------------------- half-precision numbers

const asFloat = new Float32Array(1);
const asBits = new Uint32Array(asFloat.buffer);

/** The 16-bit form of a number, as graphics chips store it. Good to about three figures. */
export function toHalf(value: number): number {
  asFloat[0] = value;
  const bits = asBits[0] as number;
  const sign = (bits >>> 16) & 0x8000;
  const exponent = ((bits >>> 23) & 0xff) - 112;
  const fraction = bits & 0x7fffff;
  if (exponent <= 0) {
    // Too small for a normal half: shift the fraction down, or give zero.
    if (exponent < -10) return sign;
    const shifted = (fraction | 0x800000) >> (1 - exponent);
    return sign | ((shifted + 0x1000) >> 13);
  }
  if (exponent >= 31) return sign | 0x7bff;
  const rounded = ((exponent << 10) | (fraction >> 13)) + ((fraction >> 12) & 1);
  return sign | Math.min(rounded, 0x7bff);
}

/** Writes `from` into `to` as half-precision numbers. */
export function packHalves(from: Float32Array, to: Uint16Array, start = 0, end = from.length): void {
  for (let i = start; i < end; i++) to[i] = toHalf(from[i] as number);
}
