// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the shader has to know about each tile that changes during a game, packed into four bytes a tile:
// features, the state of a field, how far its crop has grown, plans. A second, softer picture holds the
// moisture. Both are small enough to be packed afresh every day. Nothing here touches PixiJS.
import { K } from '../../core/constants';
import { daysToRipe } from '../../core/farming';
import type { Plots } from '../../core/plots';
import { Crop, CropStage, Feature, type MapState, Terrain } from '../../core/types';
import { type Block, Blocks } from './blocks';
import { chance, clamp } from './numbers';
import { staysWet, waterLeft } from './swamp';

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
  const t = ((map.cropAge[i] as number) - GROW_START) / (daysToRipe(map.crop[i] as number) - GROW_START);
  return Math.round(clamp(t, 0, 1) * 255);
}

/** How far a plot may be ahead of its neighbours or behind them, in the numbers of `growthOf`. */
const UNEVEN = 22;

/** How much of the stubble is gone since the harvest, 0 to 255. When all is gone the rules make it bare ground. */
export function spentOf(map: MapState, i: number): number {
  return Math.round(clamp((map.cropAge[i] as number) / K.stubbleDays, 0, 1) * 255);
}

/** Plots differ a little in tone: other seed, other soil, another day of sowing. By plot, 0 to 255. */
export const toneOf = (plot: number): number => Math.round(chance(plot, 0, 71) * 255);

/** The third byte of a field: the growth of its crop, uneven from plot to plot, or what is gone of its stubble. */
export function lookOf(map: MapState, i: number, tone: number): number {
  const stage = map.cropStage[i];
  if (stage === CropStage.Stubble) return spentOf(map, i);
  if (stage !== CropStage.Growing) return 0;
  return Math.round(clamp(growthOf(map, i) + (tone / 127.5 - 1) * UNEVEN, 0, 255));
}

/**
 * Whether an earth bank runs between a field tile and its neighbour to the east (or south): round every field and
 * between plots, whatever stands on them. Both tiles get the same answer.
 */
export function bankBetween(
  fields: Uint8Array,
  plots: Uint16Array,
  w: number,
  i: number,
  south: boolean,
): boolean {
  const j = south ? i + w : i + 1;
  const a = fields[i] as number;
  const b = fields[j] as number;
  if (!a && !b) return false;
  return !a || !b || plots[i] !== plots[j];
}

/** Bits of the four sides of a tile. */
export const North = 1;
export const East = 2;
export const South = 4;
export const West = 8;

/** The sides of a field tile along which an earth bank runs. `fields` is 0 where there is no field. */
export function banksOf(
  fields: Uint8Array,
  plots: Uint16Array,
  w: number,
  h: number,
  x: number,
  y: number,
): number {
  const i = y * w + x;
  let sides = 0;
  if (y === 0 || bankBetween(fields, plots, w, i - w, true)) sides |= North;
  if (x === w - 1 || bankBetween(fields, plots, w, i, false)) sides |= East;
  if (y === h - 1 || bankBetween(fields, plots, w, i, true)) sides |= South;
  if (x === 0 || bankBetween(fields, plots, w, i - 1, false)) sides |= West;
  return sides;
}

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

/** A crop that has come this much farther since the last look, in the numbers of `growthOf`, has changed at one stroke. */
const LEAP = 24;

/** Keeps the packed tiles of one map and tells which of them changed. */
export class Cells {
  /**
   * Four bytes a tile: terrain, feature and breach; field state (low half) with the banks on its four
   * sides (high half); how far a growing crop has come, or how much of the stubble is gone; plan (1 dike,
   * 2 canal) with the sides it goes on across (from bit 2).
   */
  readonly tiles: Uint8Array;
  /** Four bytes a tile, read smoothly by the shader: moisture; growing cover (fields, trees); the tone of the plot; the water left in a swamp. */
  readonly soil: Uint8Array;
  /** Whether any tile looks different since the last `pack`, be it only a little. */
  changed = false;
  /** Where something changed at one stroke at the last `pack`: a field was reaped, a road laid. */
  readonly struck = new Blocks();
  /** Whether the moisture changed anywhere at the last `pack`. */
  soilChanged = false;
  private readonly states: Uint8Array;
  /** `toneOf` for every plot. */
  private readonly tones: Uint8Array;

  constructor(
    readonly w: number,
    readonly h: number,
    private readonly plots: Plots,
  ) {
    this.tiles = new Uint8Array(w * h * 4);
    this.soil = new Uint8Array(w * h * 4);
    this.states = new Uint8Array(w * h);
    this.tones = Uint8Array.from({ length: plots.count }, (_, n) => toneOf(n));
  }

  /** Packs the map as it is on a day of the year. `inView`: only changes in these tiles are named in `struck`. Allocates nothing. */
  pack(map: MapState, inView: Readonly<Block>, doy: number): void {
    const { w, h, states, tiles, soil, struck } = this;
    const { of } = this.plots;
    const n = w * h;
    struck.clear();
    this.changed = this.soilChanged = false;
    for (let i = 0; i < n; i++) states[i] = fieldState(map, i);
    const stays = staysWet(map);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i++) {
        const breached = map.feature[i] === Feature.Dike && map.dikeHp[i] === 0 ? BREACHED : 0;
        const kind = (map.terrain[i] as number) | ((map.feature[i] as number) << 3) | breached;
        const state = states[i] as number;
        const own = state ? (this.tones[of[i] as number] as number) : 0;
        const field = state ? state | (banksOf(states, of, w, h, x, y) << 4) : 0;
        const growth = state ? lookOf(map, i, own) : 0;
        const plan = map.plan[i] as number;
        const planned = plan ? (plan === Feature.Canal ? 2 : 1) | (planJoins(map, i, plan) << 2) : 0;
        const o = i * 4;
        const grown = Math.abs((tiles[o + 2] as number) - growth);
        const struckHere =
          tiles[o] !== kind || tiles[o + 1] !== field || tiles[o + 3] !== planned || grown > LEAP;
        if (struckHere || grown > 0) {
          tiles[o] = kind;
          tiles[o + 1] = field;
          tiles[o + 2] = growth;
          tiles[o + 3] = planned;
          this.changed = true;
          if (struckHere && x >= inView.x0 && x < inView.x1 && y >= inView.y0 && y < inView.y1)
            struck.add(x, y);
        }
        const wet = Math.round((map.wet[i] as number) * 2.55);
        const cover = state || map.feature[i] === Feature.Trees ? 255 : 0;
        const lasts = stays[i] as number;
        const left = lasts > 0 ? Math.round(waterLeft(lasts, doy) * 255) : 0;
        if (soil[o] !== wet || soil[o + 1] !== cover || soil[o + 2] !== own || soil[o + 3] !== left) {
          soil[o] = wet;
          soil[o + 1] = cover;
          soil[o + 2] = own;
          soil[o + 3] = left;
          this.soilChanged = true;
        }
      }
    }
  }
}
