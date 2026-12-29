// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the painted water ends, for one point and without the graphics chip: the formula of water-glsl.ts, less
// the crumbs and furrows of the ground, which only the chip knows. By it a duck knows whether it is afloat, and
// so nobody floats on a bank or walks on the river. If the formula there is changed, it has to be changed here.
// The pools between the reeds are painted with the land, in land-glsl.ts: for them the same holds.
import { QC } from '../../core/constants';
import { floodSills } from '../../core/flood';
import type { MapState } from '../../core/types';
import { BIG, cloudAt, MIDDLING, SMALL } from './cloud';
import { CUBIT, FORM_SCALE, theForm } from './form';
import { clamp, step } from './numbers';
import { FILLED, laneAt } from './swamp';
import { FROM_BESIDE, Ground, groundOf, OF_SWAMP, SILL_TOP, sillsBeside } from './tide';

/** How deep a pool between the reeds is in its middle, in tiles: up to a man's knee [guess]. */
const POOL = 0.1;

export class WaterEdge {
  private readonly shore: Float32Array;
  private readonly flat: Float32Array;
  private readonly swamp: Float32Array;

  constructor(private readonly map: MapState) {
    const { shore, flat, swamp } = theForm(map);
    this.shore = shore;
    this.flat = flat;
    this.swamp = swamp;
  }

  /** Tiles from the line of the bank out into the river, negative on land: scalloped as the picture shows it. */
  out(x: number, y: number): number {
    const mid = cloudAt(x, y, MIDDLING, 0);
    const small = cloudAt(x, y, SMALL, 3);
    const scallop = (mid - 0.5) * 0.42 + (small - 0.5) * 0.16;
    const far = this.smooth(this.shore, x, y);
    return far + scallop * (1 - 0.86 * this.smooth(this.flat, x, y) * step(-0.12, 0.1, far));
  }

  /** Water above the ground at a point in tiles when the river stands at `level` cubits; below 0 where it is dry. */
  depth(x: number, y: number, level: number): number {
    const mid = cloudAt(x, y, MIDDLING, 0);
    const shore = this.out(x, y);
    if (shore > 0.32) return (level - 2.5 + (shore - 0.32) * 1.5) * CUBIT;
    const small = cloudAt(x, y, SMALL, 0);
    const sill = this.sill(x, y, mid, small);
    const t = step(-0.12, 0.32, shore);
    const uneven = (mid - 0.5) * 0.9 + (small - 0.5) * 0.45;
    return (level - (sill + (2.5 - sill) * t) - uneven * (1 - step(-0.2, 0.1, shore))) * CUBIT;
  }

  /** The level at which the water comes over the ground, sloping between the middles of the tiles. */
  private sill(x: number, y: number, mid: number, small: number): number {
    const { w, h } = this.map;
    const other = cloudAt(x, y, MIDDLING, 3);
    const own = floodSills(this.map);
    const { beside, swamp } = sillsBeside(this.map);
    const gx = clamp(x + (other - 0.5) * 0.7, 0, w) - 0.5;
    const gy = clamp(y + (mid - 0.5) * 0.7, 0, h) - 0.5;
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const u = gx - i;
    const v = gy - j;
    let sum = 0;
    let share = 0;
    let low = 0;
    let wet = 0;
    for (let k = 0; k < 4; k++) {
      const at = clamp(j + (k >> 1), 0, h - 1) * w + clamp(i + (k & 1), 0, w - 1);
      const part = ((k & 1) === 1 ? u : 1 - u) * (k >= 2 ? v : 1 - v);
      const ground = groundOf(this.map, at);
      const height = Math.min(SILL_TOP, own[at] / QC);
      if (ground === Ground.Open) {
        sum += part * height;
        share += part;
      } else if (beside[at] > 0) {
        sum += part * FROM_BESIDE * beside[at];
        share += part * FROM_BESIDE;
      }
      if (ground === Ground.Canal) {
        low += part * height;
        wet += part;
      }
      if (swamp[at] === 0) continue;
      low += part * OF_SWAMP * swamp[at];
      wet += part * OF_SWAMP;
    }
    const sill = share > 0.01 ? sum / share : 60;
    if (wet <= 0.003) return sill;
    const t = step(-0.35, 0.3, this.inSwamp(x, y, mid, other, small));
    return sill * (1 - t) + (low / wet) * t;
  }

  /**
   * How deep the still water stands at a point between the reeds of a swamp, in tiles, when no flood is over it; 0 beside
   * the pools. `left` says for every tile how much of its water a swamp still has, 0 to 1; `yard` is how far off the
   * nearest building's ground is (`toYard` in lines.ts).
   */
  pool(x: number, y: number, left: Float32Array, yard: number): number {
    const { w, h } = this.map;
    const mid = cloudAt(x, y, MIDDLING, 0);
    const other = cloudAt(x, y, MIDDLING, 3);
    const small = cloudAt(x, y, SMALL, 0);
    const fine = cloudAt(x, y, SMALL, 3);
    const inside = this.inSwamp(x, y, mid, other, small);
    const marsh = step(-0.13, 0.13, inside + (fine - 0.5) * 0.3);
    const filled = 1 - step(FILLED[0], FILLED[1], yard);
    const hollow = marsh * laneAt(x, y, inside) * (1 - filled) + (cloudAt(x, y, SMALL, 1) - 0.5) * 0.25;
    if (hollow <= 0.5 || this.map.crop[this.plotAt(x, y, mid, other, small, fine)] !== 0) return 0;
    // Between the middles of the tiles, as the chip reads it.
    const gx = clamp(x + (mid - 0.5) * 0.9 + (small - 0.5) * 0.35 - 0.5, 0, w - 1.001);
    const gy = clamp(y + (other - 0.5) * 0.9 + (fine - 0.5) * 0.35 - 0.5, 0, h - 1.001);
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const u = gx - i;
    const v = gy - j;
    const o = j * w + i;
    const wet =
      (left[o] * (1 - u) + left[o + 1] * u) * (1 - v) + (left[o + w] * (1 - u) + left[o + w + 1] * u) * v;
    const full = clamp(wet + (mid - 0.5) * 0.4, 0, 1);
    const sunk = (1 - full) * 0.8;
    return POOL * step(0.5 + sunk, 0.66 + sunk, hollow);
  }

  /** The tile whose field is painted at a point, over whatever lies there: the edges of the plots bend with the land. */
  private plotAt(x: number, y: number, mid: number, other: number, small: number, fine: number): number {
    const { w, h } = this.map;
    const bend = (big: number, middling: number, least: number): number =>
      clamp((big - 0.5) * 0.95 + (middling - 0.5) * 0.24 + (least - 0.5) * 0.08, -0.46, 0.46);
    const px = x + bend(cloudAt(x, y, BIG, 3), other, fine);
    const py = y + bend(cloudAt(x, y, BIG, 0), mid, small);
    return clamp(Math.floor(py), 0, h - 1) * w + clamp(Math.floor(px), 0, w - 1);
  }

  /** Tiles from the painted edge of a swamp into it, negative outside, as far as `SWAMP_REACH`. */
  inside(x: number, y: number): number {
    const mid = cloudAt(x, y, MIDDLING, 0);
    return this.inSwamp(x, y, mid, cloudAt(x, y, MIDDLING, 3), cloudAt(x, y, SMALL, 0));
  }

  /** How much of the ground at a point is desert and no longer black land, 0 to 1, as the painter of the land has it. */
  desert(x: number, y: number): number {
    const { kinds } = theForm(this.map);
    const small = cloudAt(x, y, SMALL, 0);
    const at = clamp(x + (cloudAt(x, y, MIDDLING, 0) - 0.5) * 0.9 + (small - 0.5) * 0.35, 0, this.map.w);
    const down = (cloudAt(x, y, MIDDLING, 3) - 0.5) * 0.9 + (cloudAt(x, y, SMALL, 3) - 0.5) * 0.35;
    const to = clamp(y + down, 0, this.map.h);
    const dry = (this.smooth(kinds, at, to, 4, 2) + this.smooth(kinds, at, to, 4, 3)) / 255;
    return step(0.33, 0.67, dry + (small - 0.5) * 0.34);
  }

  private inSwamp(x: number, y: number, mid: number, other: number, small: number): number {
    const fine = cloudAt(x, y, SMALL, 3);
    return this.smooth(
      this.swamp,
      clamp(x + (mid - 0.5) * 0.9 + (small - 0.5) * 0.35, 0, this.map.w),
      clamp(y + (other - 0.5) * 0.9 + (fine - 0.5) * 0.35, 0, this.map.h),
    );
  }

  /** A field of the land's form between its samples, or one of several that lie in turn in the same list. */
  private smooth(field: Float32Array | Uint8Array, x: number, y: number, every = 1, first = 0): number {
    const W = this.map.w * FORM_SCALE;
    const H = this.map.h * FORM_SCALE;
    const u = clamp(x * FORM_SCALE - 0.5, 0, W - 1.001);
    const v = clamp(y * FORM_SCALE - 0.5, 0, H - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fy = v - j;
    const o = (j * W + i) * every + first;
    const down = W * every;
    return (
      (field[o] * (1 - fx) + field[o + every] * fx) * (1 - fy) +
      (field[o + down] * (1 - fx) + field[o + down + every] * fx) * fy
    );
  }
}
