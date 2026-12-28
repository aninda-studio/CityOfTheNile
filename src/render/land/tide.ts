// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the water stands and how it moves. The rules work in days: once a day the river has a new level,
// and every tile below it is under water. The picture must not jump from tile to tile, so this module
// gives the shader two things: the level at this very moment, which rises and falls smoothly through the
// day, and for each tile the level at which water reaches it (its sill), which the shader reads as a
// smooth floor. Where the floor lies below the level there is water, and the shore creeps by itself.
//
// When a dike breaks or a canal is opened, sills change at once; the floor then sinks to its new shape in
// about a second, so that the water is seen to run in.
import { dayOfYear } from '../../core/calendar';
import { K, QC } from '../../core/constants';
import { floodSills, riverLevel } from '../../core/flood';
import { Feature, type GameState, type MapState, Terrain } from '../../core/types';
import { clamp, step, toHalf } from './numbers';

/** Sills above this (cubits) are never reached; they are shown as this height. */
export const SILL_TOP = K.floodMax + 3;

/** When the game stands still, the level reaches the day's own in about this many milliseconds. */
const SETTLE_MS = 700;
/** A day that has not moved on for so long (milliseconds) is taken for a pause. */
const PAUSE_MS = 220;
/** The time in which a changed floor covers two thirds of the way to its new height. */
const SINK_MS = 380;

/**
 * What is left of the year's swell on some days after the flood: 4.2 of docs/research/life/nature-in-numbers.md, between
 * the gauges of Aswan and Cairo.
 */
const LEFT: readonly (readonly [day: number, share: number])[] = [
  [180, 0.355],
  [210, 0.26],
  [240, 0.185],
  [270, 0.105],
  [300, 0.05],
  [330, 0.015],
  [345, 0],
];
/** From the lowest water to the highest of a good year, in cubits. */
const SWELL = 14;

/**
 * The level that the picture shows on a day when the rules have the river at `level`, in cubits. By the rules it is as low
 * as it gets from the end of October on. In truth it falls until May, a little every day, and month by month more of its
 * sand comes out. Nothing hangs on it: no field, no arm of the marsh and no canal lies so low.
 */
export function shownLevel(level: number, doy: number): number {
  if (doy < K.fallStart) return level;
  let share = LEFT[0]?.[1] ?? 0;
  for (let k = 1; k < LEFT.length; k++) {
    const [from, high] = LEFT[k - 1] as readonly [number, number];
    const [to, low] = LEFT[k] as readonly [number, number];
    if (doy > from) share = low + (high - low) * clamp((to - doy) / (to - from), 0, 1);
  }
  return Math.max(level, K.lowWater + SWELL * share);
}

/** The level shown at the end of the day before `doy`. */
function levelBefore(peak: number, doy: number): number {
  return doy <= 0 ? K.lowWater : shownLevel(riverLevel(peak, doy - 1), doy - 1);
}

/** The day, in the middle of February, from which the river is clear again. */
const CLEAR = 235;

/** How brown the water is with silt, 0 to 1, by the day of the year: all at once in July. See the notes for the sources. */
export function siltOf(doy: number): number {
  return step(K.riseStart + 3, K.riseStart + 15, doy) * (1 - step(K.fallStart + 6, CLEAR, doy));
}

/** How green the river is with tiny plants, 0 to 1: for a good two weeks before the brown water comes. */
export function algaeOf(doy: number): number {
  return Math.max(
    step(K.daysPerYear - 13, K.daysPerYear - 5, doy),
    1 - step(K.riseStart - 1, K.riseStart + 5, doy),
  );
}

/**
 * How wide the cracks in the bare earth stand open, 0 to 1: they close under the flood, are hairs when it has gone, and
 * a hand wide in the hot months before the next.
 */
export function bakedOf(doy: number): number {
  return Math.max(1 - step(K.riseEnd, K.fallEnd, doy), step(K.fallEnd + 20, 285, doy));
}

/** Follows the river's level through the day. */
export class RiverGauge {
  /** The level shown now, in cubits. */
  level: number = K.lowWater;
  private day = Number.NaN;
  private fraction = 0;
  private movedAt = 0;
  private lastMs = 0;

  /** Brings the level up to date; true if what is shown has changed. */
  follow(s: GameState, dayFraction: number, timeMs: number, atOnce: boolean): boolean {
    const doy = dayOfYear(s.day);
    const today = shownLevel(s.flood.level, doy);
    const sameDay = s.day === this.day;
    const jumped = !sameDay && s.day !== this.day + 1;
    const dt = clamp(timeMs - this.lastMs, 0, 100);
    this.lastMs = timeMs;
    if (!sameDay || Math.abs(dayFraction - this.fraction) > 1e-4) this.movedAt = timeMs;
    this.day = s.day;
    this.fraction = dayFraction;
    const before = this.level;
    if (atOnce || jumped) {
      this.level = today;
      return this.level !== before;
    }
    const from = levelBefore(s.flood.peak, doy);
    if (timeMs - this.movedAt > PAUSE_MS) {
      // The game stands still: let the picture catch up with the day it shows.
      const left = today - this.level;
      this.level = Math.abs(left) < 0.004 ? today : this.level + left * (1 - Math.exp(-dt / (SETTLE_MS / 3)));
      return this.level !== before;
    }
    const now = from + (today - from) * clamp(dayFraction, 0, 1);
    // Never back against the river's own movement, as after a pause in the middle of a day.
    if (today > from) this.level = clamp(Math.max(now, Math.min(before, today)), from, today);
    else if (today < from) this.level = clamp(Math.min(now, Math.max(before, today)), today, from);
    else this.level = today;
    return this.level !== before;
  }
}

/**
 * How much the floor of a river tile counts beside open ground. On a flat shelf the bed still slopes down from the bank
 * where no open tile is near any more, and there this little is all there is.
 */
export const UNDER_RIVER = 1 / 32;
/** So many tiles out into the river its floor knows the bank it belongs to. */
const BANK_REACHES = 4;

const banks = new WeakMap<MapState, { rev: number; sills: Float32Array }>();

/** For every tile of the river the sill of the bank it slopes down from, in cubits; 0 elsewhere, and far from any bank. Read only. */
export function bankSills(map: MapState): Float32Array {
  const known = banks.get(map);
  if (known && known.rev === map.rev) return known.sills;
  const { w, h, terrain } = map;
  const sills = floodSills(map);
  const out = known?.sills.fill(0) ?? new Float32Array(w * h);
  /** Whether a tile has a sill to pass on: open ground at once, and a river tile from the round after it got its own. */
  const has = Uint8Array.from(terrain, (_, i) => (isOpen(map, i) ? 1 : 0));
  for (let round = 0; round < BANK_REACHES; round++) {
    const reached: number[] = [];
    for (let i = 0; i < out.length; i++) {
      if (terrain[i] !== Terrain.Water || has[i] === 1) continue;
      const [x, y] = [i % w, Math.floor(i / w)];
      let sum = 0;
      let n = 0;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++)
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const j = ny * w + nx;
          if (has[j] !== 1) continue;
          sum +=
            terrain[j] === Terrain.Water ? (out[j] as number) : Math.min(SILL_TOP, (sills[j] as number) / QC);
          n++;
        }
      if (n === 0) continue;
      out[i] = sum / n;
      reached.push(i);
    }
    for (const i of reached) has[i] = 1;
  }
  banks.set(map, { rev: map.rev, sills: out });
  return out;
}

/** Open ground: the river, dikes and canals have lines of their own. */
export function isOpen(map: MapState, i: number): boolean {
  const feature = map.feature[i];
  return map.terrain[i] !== Terrain.Water && feature !== Feature.Dike && feature !== Feature.Canal;
}

/** The smooth floor over which the water spreads: four half-precision numbers a tile. */
export class Floor {
  /** Sill times share, share (for open ground and, faintly, for the river); the same for canals. In cubits. */
  readonly data: Uint16Array;
  private readonly shown: Float32Array;
  private readonly wanted: Float32Array;
  private readonly kind: Uint8Array;
  private rev = Number.NaN;
  private moving = false;

  constructor(map: MapState) {
    const n = map.w * map.h;
    this.data = new Uint16Array(n * 4);
    this.shown = new Float32Array(n);
    this.wanted = new Float32Array(n);
    this.kind = new Uint8Array(n).fill(255);
  }

  /** Follows the map; true if the floor has changed and must be handed to the chip again. */
  follow(map: MapState, dtMs: number, atOnce: boolean): boolean {
    const fresh = Number.isNaN(this.rev);
    let changed = false;
    if (map.rev !== this.rev) {
      this.rev = map.rev;
      changed = this.read(map, fresh || atOnce);
    }
    if (!this.moving) return changed;
    const share = atOnce ? 1 : 1 - Math.exp(-Math.min(dtMs, 100) / SINK_MS);
    this.moving = false;
    for (let i = 0; i < this.shown.length; i++) {
      const left = (this.wanted[i] as number) - (this.shown[i] as number);
      if (left === 0) continue;
      const near = Math.abs(left) < 0.05 || share >= 1;
      this.shown[i] = near ? (this.wanted[i] as number) : (this.shown[i] as number) + left * share;
      if (!near) this.moving = true;
      this.write(i);
    }
    return true;
  }

  /** Reads the sills of the map as it is now. Returns whether any tile changed. */
  private read(map: MapState, atOnce: boolean): boolean {
    const sills = floodSills(map);
    const under = bankSills(map);
    let changed = false;
    for (let i = 0; i < sills.length; i++) {
      const water = map.terrain[i] === Terrain.Water;
      const feature = map.feature[i];
      // Dikes and canals are drawn by their own lines; the floor runs on beneath them from both sides.
      const kind = water ? 2 : feature === Feature.Dike ? 3 : feature === Feature.Canal ? 1 : 0;
      const sill = water ? (under[i] as number) : Math.min(SILL_TOP, (sills[i] as number) / QC);
      const before = this.kind[i];
      if (kind === before && sill === this.wanted[i]) continue;
      changed = true;
      this.kind[i] = kind;
      this.wanted[i] = sill;
      if (atOnce || kind !== before) this.shown[i] = sill;
      else this.moving = true;
      this.write(i);
    }
    return changed;
  }

  private write(i: number): void {
    const kind = this.kind[i];
    const sill = this.shown[i] as number;
    const open = kind === 0 ? 1 : kind === 2 && sill > 0 ? UNDER_RIVER : 0;
    const canal = kind === 1 ? 1 : 0;
    const o = i * 4;
    this.data[o] = toHalf(sill * open);
    this.data[o + 1] = toHalf(open);
    this.data[o + 2] = toHalf(sill * canal);
    this.data[o + 3] = toHalf(canal);
  }
}
