// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the painted water ends, for one point and without the graphics chip: the formula of water-glsl.ts, less
// the crumbs and furrows of the ground, which only the chip knows. By it a duck knows whether it is afloat, and
// so nobody floats on a bank or walks on the river. If the formula there is changed, it has to be changed here.
import { QC } from '../../core/constants';
import { floodSills } from '../../core/flood';
import { Feature, type MapState, Terrain } from '../../core/types';
import { CLOUD_SIZE, theCloud } from './cloud';
import { CUBIT, FORM_SCALE, theForm } from './form';
import { clamp, step } from './numbers';
import { SILL_TOP } from './tide';

/** How often the picture of unevenness repeats in a tile, and how far it is shifted: as in the shaders. */
const MIDDLING = { often: 0.073, shift: 0.31 } as const;
const SMALL = { often: 0.323, shift: 0.67 } as const;

/** One channel of the picture of unevenness at a point of the map, 0 to 1. */
function cloudAt(
  cloud: Uint8Array,
  x: number,
  y: number,
  by: typeof MIDDLING | typeof SMALL,
  channel: number,
) {
  const n = CLOUD_SIZE;
  const u = (x * by.often + by.shift) * n - 0.5;
  const v = (y * by.often + by.shift) * n - 0.5;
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

export class WaterEdge {
  private readonly shore: Float32Array;
  private readonly flat: Float32Array;
  private readonly cloud = theCloud();

  constructor(private readonly map: MapState) {
    const { shore, flat } = theForm(map);
    this.shore = shore;
    this.flat = flat;
  }

  /** Tiles from the line of the bank out into the river, negative on land: scalloped as the picture shows it. */
  out(x: number, y: number): number {
    const mid = cloudAt(this.cloud, x, y, MIDDLING, 0);
    const small = cloudAt(this.cloud, x, y, SMALL, 3);
    const scallop = (mid - 0.5) * 0.42 + (small - 0.5) * 0.16;
    return this.smooth(this.shore, x, y) + scallop * (1 - 0.86 * this.smooth(this.flat, x, y));
  }

  /** Water above the ground at a point in tiles when the river stands at `level` cubits; below 0 where it is dry. */
  depth(x: number, y: number, level: number): number {
    const mid = cloudAt(this.cloud, x, y, MIDDLING, 0);
    const shore = this.out(x, y);
    if (shore > 0.32) return (level - 2.5 + (shore - 0.32) * 1.5) * CUBIT;
    const small = cloudAt(this.cloud, x, y, SMALL, 0);
    const sill = this.sill(x, y, mid);
    const t = step(-0.12, 0.32, shore);
    const uneven = (mid - 0.5) * 0.9 + (small - 0.5) * 0.45;
    return (level - (sill + (2.5 - sill) * t) - uneven * (1 - step(-0.2, 0.1, shore))) * CUBIT;
  }

  /** The level at which the water comes over the ground, sloping between the middles of the tiles. */
  private sill(x: number, y: number, mid: number): number {
    const { w, h } = this.map;
    const other = cloudAt(this.cloud, x, y, MIDDLING, 3);
    const sills = floodSills(this.map);
    const gx = clamp(x + (other - 0.5) * 0.7, 0, w) - 0.5;
    const gy = clamp(y + (mid - 0.5) * 0.7, 0, h) - 0.5;
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const u = gx - i;
    const v = gy - j;
    let sum = 0;
    let share = 0;
    for (let k = 0; k < 4; k++) {
      const at = clamp(j + (k >> 1), 0, h - 1) * w + clamp(i + (k & 1), 0, w - 1);
      const part = ((k & 1) === 1 ? u : 1 - u) * (k >= 2 ? v : 1 - v);
      if (part === 0 || !this.open(at)) continue;
      sum += part * Math.min(SILL_TOP, sills[at] / QC);
      share += part;
    }
    return share > 0.01 ? sum / share : 60;
  }

  /** Open ground: the river, dikes and canals have lines of their own. */
  private open(i: number): boolean {
    const { terrain, feature } = this.map;
    return terrain[i] !== Terrain.Water && feature[i] !== Feature.Dike && feature[i] !== Feature.Canal;
  }

  /** A field of the land's form between its samples. */
  private smooth(field: Float32Array, x: number, y: number): number {
    const W = this.map.w * FORM_SCALE;
    const H = this.map.h * FORM_SCALE;
    const u = clamp(x * FORM_SCALE - 0.5, 0, W - 1.001);
    const v = clamp(y * FORM_SCALE - 0.5, 0, H - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fx = u - i;
    const fy = v - j;
    const o = j * W + i;
    return (
      (field[o] * (1 - fx) + field[o + 1] * fx) * (1 - fy) +
      (field[o + W] * (1 - fx) + field[o + W + 1] * fx) * fy
    );
  }
}
