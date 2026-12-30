// SPDX-License-Identifier: GPL-3.0-or-later
//
// How high the crop stands round one point of the fields, without the graphics chip: the formulas of land-glsl.ts,
// which paints the same fields. By it the corn hides the legs of whoever goes through it, and nobody walks on its
// ears. If a formula is changed there, it has to be changed here.
import type { Plots } from '../../core/plots';
import type { MapState } from '../../core/types';
import { banksOf, East, Field, FLAX, fieldState, lookOf, North, South, spentOf, toneOf, West } from './cells';
import { BIG, cloudAt, MIDDLING, SMALL } from './cloud';
import { clamp, step } from './numbers';
import { CROP_TALL, LIFT } from './shared-glsl';

/** What stands so far before somebody still hides the feet: looked at in steps, in tiles towards the south. */
const BEFORE = { steps: 3, apart: 0.07 };

export class Corn {
  constructor(
    private readonly map: MapState,
    private readonly plots: Plots,
  ) {}

  /** Up to which height what grows round a point, and before it as one looks, stands before somebody there; in tiles, 0 beside the fields. */
  hides(x: number, y: number): number {
    if (!this.isNear(x, y)) return 0;
    const { gx, gy, wx, wy, bare } = this.bent(x, y);
    let most = 0;
    for (let k = 0; k < BEFORE.steps; k++) {
      const off = k * BEFORE.apart;
      if (most >= CROP_TALL.grain - off / LIFT) break;
      const i = this.painted(gx, gy + off, wx, wy, bare);
      if (i >= 0) most = Math.max(most, tallOn(this.map, this.plots, i) - off / LIFT);
    }
    return most;
  }

  /** The tile whose field is painted at a point; -1 on the bare banks between the plots and beside the fields. */
  tileAt(x: number, y: number): number {
    if (!this.isNear(x, y)) return -1;
    const { gx, gy, wx, wy, bare } = this.bent(x, y);
    return this.painted(gx, gy, wx, wy, bare);
  }

  /** Where a point lies in the bent fields, by how much their crops run into each other there, and how wide the banks are. */
  private bent(x: number, y: number): { gx: number; gy: number; wx: number; wy: number; bare: number } {
    const big = cloudAt(x, y, BIG, 0) - 0.5;
    const broader = cloudAt(x, y, BIG, 3) - 0.5;
    const mid = cloudAt(x, y, MIDDLING, 0) - 0.5;
    const other = cloudAt(x, y, MIDDLING, 3) - 0.5;
    const small = cloudAt(x, y, SMALL, 0) - 0.5;
    const fine = cloudAt(x, y, SMALL, 3) - 0.5;
    const gx = x + clamp(broader * 0.95 + other * 0.24 + fine * 0.08, -0.46, 0.46);
    const gy = y + clamp(big * 0.95 + mid * 0.24 + small * 0.08, -0.46, 0.46);
    const wx = clamp(other * 1.5 + small * 0.9, -0.95, 0.95);
    const wy = clamp(mid * 1.5 + fine * 0.9, -0.95, 0.95);
    const broad = clamp(0.5 + small * 1.3 + other * 1.5, 0, 1);
    return { gx, gy, wx, wy, bare: this.plots.hoed ? 0.06 + 0.17 * broad : 0.014 + 0.046 * broad };
  }

  /** Whether there is a field on the tile or on one beside it: no edge of a plot is painted farther off. */
  private isNear(x: number, y: number): boolean {
    const { crop, w, h } = this.map;
    const x1 = Math.min(w - 1, Math.floor(x) + 1);
    const y1 = Math.min(h - 1, Math.floor(y) + 1);
    for (let row = Math.max(0, y1 - 2); row <= y1; row++)
      for (let col = Math.max(0, x1 - 2); col <= x1; col++) if (crop[row * w + col] !== 0) return true;
    return false;
  }

  /** The tile whose crop covers a point of the bent fields; -1 where there is none: the banks between the plots are bare. */
  private painted(gx: number, gy: number, wx: number, wy: number, bare: number): number {
    const { map, plots } = this;
    const { w, h, crop } = map;
    const col = Math.floor(gx);
    const row = Math.floor(gy);
    if (col < 0 || row < 0 || col >= w || row >= h) return -1;
    const i = row * w + col;
    if (crop[i] === 0) return -1;
    const sides = banksOf(crop, plots.of, w, h, col, row);
    if (bankAt(sides, gx - col, gy - row, plots.hoed ? 0.5 : 0.36) < bare) return -1;
    const u = this.beside(i, sides, gx - col + wx, gy - row + wy);
    const same = standsOn(map, u) === standsOn(map, i);
    return same ? u : this.beside(i, sides, gx - col + wx * 0.2, gy - row + wy * 0.2);
  }

  /** The tile beside i in which a point lies that is counted from its corner, or i itself where a bank would have to be crossed. */
  private beside(i: number, sides: number, sx: number, sy: number): number {
    const { map, plots } = this;
    const { w, h, crop } = map;
    const over = (sx < 0 ? West : sx >= 1 ? East : 0) | (sy < 0 ? North : sy >= 1 ? South : 0);
    if (over === 0 || (over & sides) !== 0) return i;
    const col = (i % w) + Math.floor(sx);
    const row = Math.floor(i / w) + Math.floor(sy);
    if (col < 0 || row < 0 || col >= w || row >= h) return i;
    const j = row * w + col;
    const back = ((over & 3) << 2) | (over >> 2);
    return crop[j] === 0 || (banksOf(crop, plots.of, w, h, col, row) & back) !== 0 ? i : j;
  }
}

/** Tiles from the nearest edge of the plot. No plough and no hoe goes into a corner: plots have round ones. */
function bankAt(sides: number, sx: number, sy: number, round: number): number {
  const dx = Math.min(sides & West ? sx : 2, sides & East ? 1 - sx : 2);
  const dy = Math.min(sides & North ? sy : 2, sides & South ? 1 - sy : 2);
  const cx = Math.max(round - dx, 0);
  const cy = Math.max(round - dy, 0);
  return Math.min(cx, cy) > 0 ? round - Math.hypot(cx, cy) : Math.min(dx, dy, 1);
}

/** What a field has standing: 0 nothing but earth and straw, 1 grain, 2 flax. */
function standsOn(map: MapState, i: number): number {
  const state = fieldState(map, i);
  const kind = state > FLAX ? state - FLAX : state;
  return kind < Field.Sown || kind === Field.Stubble ? 0 : state > FLAX ? 2 : 1;
}

/** How tall it is there, as it is painted. */
function tallOn(map: MapState, plots: Plots, i: number): number {
  const state = fieldState(map, i);
  const flax = state > FLAX;
  const kind = flax ? state - FLAX : state;
  const full = flax ? CROP_TALL.flax : CROP_TALL.grain;
  if (kind === Field.Ripe) return full;
  if (kind === Field.Growing) return full * step(0.1, 0.72, lookOf(map, i, toneOf(plots.of[i])) / 255);
  return kind === Field.Stubble && !flax
    ? CROP_TALL.stubble * (1 - step(0.15, 0.7, spentOf(map, i) / 255))
    : 0;
}
