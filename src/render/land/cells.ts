// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the shader has to know about each tile that changes during a game, packed into four bytes a tile:
// features, the state of a field, how far its crop has grown, plans. A second, softer picture holds the
// moisture. Both are small enough to be packed afresh every day. Nothing here touches PixiJS.
import { K } from '../../core/constants';
import type { Plots } from '../../core/plots';
import { Crop, CropStage, Feature, type MapState, Terrain } from '../../core/types';
import { chance, clamp } from './numbers';

/** The state of a field, as the shader counts it; flax has the same numbers plus `FLAX`. */
export const Field = { None: 0, Dry: 1, Ready: 2, Sown: 3, Growing: 4, Ripe: 5, Stubble: 6 } as const;
export const FLAX = 6;

/** A crop is shown as growing from this age in days (technical design 5.5). */
const GROW_START = 10;

/** The number the shader gets for a field tile: what stands on it, or how ready its empty ground is. */
export function fieldState(map: MapState, i: number): number {
  const crop = map.crop[i];
  if (!crop) return Field.None;
  const more = crop === Crop.Flax ? FLAX : 0;
  switch (map.cropStage[i]) {
    case CropStage.Sown:
      return Field.Sown + more;
    case CropStage.Growing:
      return Field.Growing + more;
    case CropStage.Ripe:
      return Field.Ripe + more;
    case CropStage.Stubble:
      return Field.Stubble + more;
    default:
      return ((map.wet[i] as number) >= K.sowMoisture ? Field.Ready : Field.Dry) + more;
  }
}

/** How far a crop has come from sprout to ripeness, 0 to 255. */
export function growthOf(map: MapState, i: number): number {
  const t = ((map.cropAge[i] as number) - GROW_START) / (K.growDays - GROW_START);
  return Math.round(clamp(t, 0, 1) * 255);
}

/** How far a plot may be ahead of its neighbours or behind them, in the numbers of `growthOf`. */
const UNEVEN = 22;

/**
 * Whether an earth bank runs between a field tile and its neighbour to the east (or south): round every
 * field, between plots, and between grain and flax. Both tiles get the same answer.
 */
export function bankBetween(
  states: Uint8Array,
  plots: Uint16Array,
  w: number,
  i: number,
  south: boolean,
): boolean {
  const j = south ? i + w : i + 1;
  const a = states[i] as number;
  const b = states[j] as number;
  if (!a && !b) return false;
  return !a || !b || a > FLAX !== b > FLAX || plots[i] !== plots[j];
}

/** Bits of the four sides of a tile. */
export const North = 1;
export const East = 2;
export const South = 4;
export const West = 8;

/** Which sides of tile i have the same plan, or the finished work the plan will extend, beyond them. */
function planJoins(map: MapState, i: number, kind: number): number {
  const { w, h } = map;
  const x = i % w;
  const goesOn = (j: number): boolean =>
    map.plan[j] === kind ||
    map.feature[j] === kind ||
    (kind === Feature.Canal && map.terrain[j] === Terrain.Water);
  let sides = 0;
  if (i >= w && goesOn(i - w)) sides |= North;
  if (x < w - 1 && goesOn(i + 1)) sides |= East;
  if (i < w * (h - 1) && goesOn(i + w)) sides |= South;
  if (x > 0 && goesOn(i - 1)) sides |= West;
  return sides;
}

/** The first byte: terrain (3 bits), feature (3 bits), a breached dike (1 bit). */
export const BREACHED = 64;

/** A block of tiles that changed: x0..x1-1 by y0..y1-1. Empty when x1 <= x0. */
export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function emptyBlock(): Block {
  return { x0: 0, y0: 0, x1: 0, y1: 0 };
}

function clear(b: Block): void {
  b.x0 = b.y0 = b.x1 = b.y1 = 0;
}

function include(b: Block, x: number, y: number): void {
  if (b.x1 <= b.x0) {
    b.x0 = x;
    b.y0 = y;
    b.x1 = x + 1;
    b.y1 = y + 1;
    return;
  }
  if (x < b.x0) b.x0 = x;
  if (y < b.y0) b.y0 = y;
  if (x >= b.x1) b.x1 = x + 1;
  if (y >= b.y1) b.y1 = y + 1;
}

/** Keeps the packed tiles of one map and tells which of them changed. */
export class Cells {
  /**
   * Four bytes a tile: terrain, feature and breach; field state (low half) with the banks on its four
   * sides (high half); how far a growing crop has come, and in every other state the tone of the plot;
   * plan (1 dike, 2 canal) with the sides it goes on across (from bit 2).
   */
  readonly tiles: Uint8Array;
  /** Four bytes a tile: moisture; growing cover (fields, trees); two to spare. Read smoothly by the shader. */
  readonly soil: Uint8Array;
  /** The tiles that changed at the last `pack`. */
  readonly changed: Block = emptyBlock();
  /** Whether the moisture changed anywhere at the last `pack`. */
  soilChanged = false;
  private readonly states: Uint8Array;
  /** Plots differ a little in tone: other seed, other soil, another day of sowing. By plot, 0 to 255. */
  private readonly tones: Uint8Array;

  constructor(
    readonly w: number,
    readonly h: number,
    private readonly plots: Plots,
  ) {
    this.tiles = new Uint8Array(w * h * 4);
    this.soil = new Uint8Array(w * h * 4);
    this.states = new Uint8Array(w * h);
    this.tones = Uint8Array.from({ length: plots.count }, (_, n) => Math.round(chance(n, 0, 71) * 255));
  }

  /** Packs the map as it is today. Allocates nothing. */
  pack(map: MapState): void {
    const { w, h, states, tiles, soil, changed } = this;
    const n = w * h;
    clear(changed);
    this.soilChanged = false;
    for (let i = 0; i < n; i++) states[i] = fieldState(map, i);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const breached = map.feature[i] === Feature.Dike && map.dikeHp[i] === 0 ? BREACHED : 0;
        const kind = (map.terrain[i] as number) | ((map.feature[i] as number) << 3) | breached;
        const state = states[i] as number;
        const field = state ? state | (this.banks(x, y, i) << 4) : 0;
        const growth = state ? this.look(map, i) : 0;
        const plan = map.plan[i] as number;
        const planned = plan ? (plan === Feature.Canal ? 2 : 1) | (planJoins(map, i, plan) << 2) : 0;
        const o = i * 4;
        if (
          tiles[o] !== kind ||
          tiles[o + 1] !== field ||
          tiles[o + 2] !== growth ||
          tiles[o + 3] !== planned
        ) {
          tiles[o] = kind;
          tiles[o + 1] = field;
          tiles[o + 2] = growth;
          tiles[o + 3] = planned;
          include(changed, x, y);
        }
        const wet = Math.round((map.wet[i] as number) * 2.55);
        const cover = state || map.feature[i] === Feature.Trees ? 255 : 0;
        if (soil[o] !== wet || soil[o + 1] !== cover) {
          soil[o] = wet;
          soil[o + 1] = cover;
          this.soilChanged = true;
        }
      }
    }
  }

  /** The third byte of a field: the growth of its crop, uneven from plot to plot, or the tone of the plot. */
  private look(map: MapState, i: number): number {
    const tone = this.tones[this.plots.of[i] as number] as number;
    if (map.cropStage[i] !== CropStage.Growing) return tone;
    return Math.round(clamp(growthOf(map, i) + (tone / 127.5 - 1) * UNEVEN, 0, 255));
  }

  /** The sides of a field tile along which an earth bank runs. */
  private banks(x: number, y: number, i: number): number {
    const { w, h, states } = this;
    const { of } = this.plots;
    let sides = 0;
    if (y === 0 || bankBetween(states, of, w, i - w, true)) sides |= North;
    if (x === w - 1 || bankBetween(states, of, w, i, false)) sides |= East;
    if (y === h - 1 || bankBetween(states, of, w, i, true)) sides |= South;
    if (x === 0 || bankBetween(states, of, w, i - 1, false)) sides |= West;
    return sides;
  }
}
