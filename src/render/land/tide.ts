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

/** What the water stands on in a tile. Only open ground has the floor of its tiles; the others have lines of their own. */
export const Ground = { Open: 0, Canal: 1, River: 2, Dike: 3, Swamp: 4 } as const;

export function groundOf(map: MapState, i: number): number {
  if (map.terrain[i] === Terrain.Water) return Ground.River;
  if (map.feature[i] === Feature.Dike) return Ground.Dike;
  if (map.feature[i] === Feature.Canal) return Ground.Canal;
  return map.terrain[i] === Terrain.Marsh ? Ground.Swamp : Ground.Open;
}

/**
 * How much the ground beside a tile of the river or of a swamp counts in it, and the land in a tile of a canal or of a
 * dike. The bank slopes down where no open tile is near any more, and there this little is all there is; so it is in a
 * corner between ditches.
 */
export const FROM_BESIDE = 1 / 32;
/** With this share the sill of a swamp stands where a canal's stands with a whole one: so little that nobody takes it for a canal. */
export const OF_SWAMP = 1 / 64;
/** So many tiles out into the river, or into a swamp, its floor knows the bank it belongs to. */
const BANK_REACHES = 4;

export interface Sills {
  /**
   * For every tile of the river or of a swamp the sill of the open ground beside it, in cubits; for one of a canal that of
   * the land it was dug through, and for a dike its own. 0 elsewhere, and far from any.
   */
  readonly beside: Float32Array;
  /** For every tile of a swamp its own sill, for those round it the mean of the swamp beside them; 0 elsewhere. */
  readonly swamp: Float32Array;
}

const known = new WeakMap<MapState, { rev: number; sills: Sills }>();

/** The sill of a tile in cubits, by what `floodSills` gives for it. */
const cubits = (sill: number): number => Math.min(SILL_TOP, sill / QC);

/** The sills that the tiles of the river, of the swamps and beside them have from their neighbours. Read only. */
export function sillsBeside(map: MapState): Sills {
  const kept = known.get(map);
  if (kept && kept.rev === map.rev) return kept.sills;
  const { w, h } = map;
  const n = w * h;
  const own = floodSills(map);
  const beside = kept?.sills.beside.fill(0) ?? new Float32Array(n);
  const swamp = kept?.sills.swamp.fill(0) ?? new Float32Array(n);
  const ground = new Uint8Array(n);
  /** Whether a tile has a sill to pass on: open ground at once, the others from the round after they got one. */
  const has = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    ground[i] = groundOf(map, i);
    has[i] = ground[i] === Ground.Open ? 1 : 0;
    const sill = own[i] as number;
    // Works by hand have theirs from nobody, and hand it on to nobody: a dike is no bank.
    if (ground[i] === Ground.Canal) beside[i] = cubits(Math.max(sill, map.elev[i] as number));
    else if (ground[i] === Ground.Dike) beside[i] = cubits(sill);
  }
  for (let round = 0; round < BANK_REACHES; round++) {
    const reached: number[] = [];
    for (let i = 0; i < n; i++) {
      if (has[i] === 1 || (ground[i] !== Ground.River && ground[i] !== Ground.Swamp)) continue;
      const x = i % w;
      const y = (i - x) / w;
      let sum = 0;
      let count = 0;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const j = ny * w + nx;
          if (has[j] !== 1) continue;
          sum += ground[j] === Ground.Open ? cubits(own[j] as number) : (beside[j] as number);
          count++;
        }
      }
      if (count === 0) continue;
      beside[i] = sum / count;
      reached.push(i);
    }
    for (const i of reached) has[i] = 1;
  }
  const near = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (ground[i] !== Ground.Swamp) continue;
    const x = i % w;
    const y = (i - x) / w;
    for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
        const j = ny * w + nx;
        if (ground[j] !== Ground.Open && ground[j] !== Ground.River) continue;
        swamp[j] = (swamp[j] as number) + cubits(own[i] as number);
        near[j] = (near[j] as number) + 1;
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (ground[i] === Ground.Swamp) swamp[i] = cubits(own[i] as number);
    else if (near[i] !== 0) swamp[i] = (swamp[i] as number) / (near[i] as number);
  }
  const sills = { beside, swamp };
  known.set(map, { rev: map.rev, sills });
  return sills;
}

/** The smooth floor over which the water spreads: four half-precision numbers a tile. */
export class Floor {
  /**
   * In cubits. Sill times share, and share: of open ground, and faintly of the ground beside the river and the swamps, of
   * that round the canals, and of dikes. Then the same of the canals' own beds, and faintly of the swamps'.
   */
  readonly data: Uint16Array;
  /** Two sills a tile: the one of its ground, and the one of the canal in it, or of the swamp here or beside it. */
  private readonly shown: Float32Array;
  private readonly wanted: Float32Array;
  private readonly kind: Uint8Array;
  private rev = Number.NaN;
  private moving = false;

  constructor(map: MapState) {
    const n = map.w * map.h;
    this.data = new Uint16Array(n * 4);
    this.shown = new Float32Array(n * 2);
    this.wanted = new Float32Array(n * 2);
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
      this.write(i >> 1);
    }
    return true;
  }

  /** Reads the sills of the map as it is now. Returns whether any tile changed. */
  private read(map: MapState, atOnce: boolean): boolean {
    const own = floodSills(map);
    const { beside, swamp } = sillsBeside(map);
    let changed = false;
    for (let i = 0; i < own.length; i++) {
      // Dikes and canals are drawn by their own lines; the floor runs on beneath them from both sides.
      const kind = groundOf(map, i);
      const sill = kind === Ground.Open ? cubits(own[i] as number) : (beside[i] as number);
      const bed = kind === Ground.Canal ? cubits(own[i] as number) : (swamp[i] as number);
      const before = this.kind[i];
      const o = i * 2;
      if (kind === before && sill === this.wanted[o] && bed === this.wanted[o + 1]) continue;
      changed = true;
      this.kind[i] = kind;
      this.wanted[o] = sill;
      this.wanted[o + 1] = bed;
      if (atOnce || kind !== before) {
        this.shown[o] = sill;
        this.shown[o + 1] = bed;
      } else this.moving = true;
      this.write(i);
    }
    return changed;
  }

  private write(i: number): void {
    const kind = this.kind[i];
    const sill = this.shown[i * 2] as number;
    const bed = this.shown[i * 2 + 1] as number;
    const open = kind === Ground.Open ? 1 : sill > 0 ? FROM_BESIDE : 0;
    const wet = kind === Ground.Canal ? 1 : bed > 0 ? OF_SWAMP : 0;
    const o = i * 4;
    this.data[o] = toHalf(sill * open);
    this.data[o + 1] = toHalf(open);
    this.data[o + 2] = toHalf(bed * wet);
    this.data[o + 3] = toHalf(wet);
  }
}
