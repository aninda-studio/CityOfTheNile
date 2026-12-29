// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the flood stands under something, and since when. Mostly it covers the whole footprint alike, and one depth says
// it all. But a wharf may lie half on the bank and half over the mouth of a side arm, and at the flood's edge a yard is
// wet on one side only. There the ground is measured point by point, where the painter of the water lets it end
// (src/render/land/edge.ts): what stands on the dry part stays as it is, and nothing seems to float beside it.
import { QC } from '../../core/constants';
import { floodSills } from '../../core/flood';
import { type MapState, Terrain } from '../../core/types';
import { DEVICE } from '../device';
import { WaterEdge } from '../land/edge';
import { CUBIT } from '../land/form';

/** How long the water takes to climb a wall or to leave it; the land moves its water in the same time. */
export const RISE_MS = 1000;
/** The water at a wall is shown in steps of this height, in tiles (18 cm), so that a picture serves for some days. */
export const DEEP_STEP = 0.04;
/** The deepest that is shown, in steps: 2 m. */
export const DEEPEST = 11;
/** Less than this counts as dry, in tiles. */
export const FILM = DEEP_STEP / 2;
/** Without a graphics chip the water climbs in steps twice as high, so that fewer pictures have to be made. */
const COARSE = 2;

/** Points at which the ground is measured along the side of a tile, and along the side of a footprint at most. */
const FINE = 4;
export const MOST_POINTS = 16;
/** By how many cubits the ground under a building may differ for one depth to do. */
const EVEN = 1.5;
/** So many cubits over the highest ground round a building nothing of it can stick out of the water. */
const CLEAR = 1;
/** Up to this level (cubits) the river keeps to its bed, and whatever stands on the bank stands dry. */
const IN_ITS_BED = 8.5;
/** Where one depth does not do, the river is shown in stages of so many cubits: each needs a picture of its own. */
const STAGE = 0.5;
/** A building with more of its ground dry than this stands dry. */
const DRY_SHARE = 0.97;
/**
 * The pictures are made on level ground. Under a boat that lies on the very brink the bank may therefore not fall as
 * steeply as it is painted, or the water would cut the boat across: no more than half a tile on a tile [by eye].
 */
const GENTLE = 0.5;

/** Farther than any point of a footprint lies from another. */
const FAR = 99;

type Footprint = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Whether a building stands in water, since when, and how deep it was when it last did, in steps. */
export interface Flood {
  wet: boolean;
  since: number;
  deep: number;
  /** How the water lay where it did not cover the whole footprint alike. */
  shore: Shore | null;
}

/** Notes whether a building stands in water now. One that is seen for the first time has always stood so. */
export function noteFlood(
  flood: Flood | undefined,
  wet: boolean,
  now: number,
  deep = 1,
  shore: Shore | null = null,
): Flood {
  if (!flood) return { wet, since: Number.NEGATIVE_INFINITY, deep, shore };
  if (flood.wet !== wet) {
    // Turned round half way: go back from where it is.
    const left = Math.max(0, RISE_MS - (now - flood.since));
    flood.wet = wet;
    flood.since = now - left;
  }
  if (wet) {
    flood.deep = deep;
    flood.shore = shore;
  }
  return flood;
}

/** How far the water has climbed: 0 dry, 1 wet. */
export function wetness(flood: Flood, now: number, still: boolean): number {
  const share = still ? 1 : Math.min(1, Math.max(0, (now - flood.since) / RISE_MS));
  return flood.wet ? share : 1 - share;
}

/** How deep water stands over the flooded part of a footprint when the river is at `level` cubits, in steps, 1 at least. */
export function deepOver(map: MapState, b: Footprint, level: number): number {
  const sills = floodSills(map);
  let sum = 0;
  let wet = 0;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      const over = level - (sills[y * map.w + x] ?? 255) / QC;
      if (over <= 0) continue;
      sum += over;
      wet++;
    }
  }
  return stepsOf(wet > 0 ? (sum / wet) * CUBIT : 0);
}

/** A depth in tiles as steps, 1 at least. */
export function stepsOf(tiles: number): number {
  const by = DEVICE.slow ? COARSE : 1;
  return Math.min(DEEPEST, Math.max(1, Math.round(tiles / (DEEP_STEP * by)) * by));
}

/** The ground under a footprint, point by point. */
interface Bed {
  /** Points from west to east and from north to south, and how many of them there are to a tile. */
  readonly w: number;
  readonly h: number;
  readonly fine: number;
  /** The level of the river, in cubits, above which the painted water covers each of them, row by row. */
  readonly sills: Float32Array;
}

/** Water that covers only a part of a footprint, or one part of it much deeper than another. */
export interface Shore {
  readonly w: number;
  readonly h: number;
  readonly fine: number;
  /** How deep the water stands at each of the points, in tiles; 0 where it is dry. */
  readonly deep: Float32Array;
  /** How much of the ground is dry, 0 to 1. */
  readonly dry: number;
  /** Tells it from every other: no two have the same name. */
  readonly name: string;
}

/** How deep the water stands at a place, in tiles; (x, y) in tiles from the corner of the footprint. */
export function depthAt({ w, h, fine, deep }: Shore, x: number, y: number): number {
  const i = Math.min(w - 1, Math.max(0, Math.floor(x * fine)));
  const j = Math.min(h - 1, Math.max(0, Math.floor(y * fine)));
  return deep[j * w + i] ?? 0;
}

/** Whether the greater part of something still stands on dry ground. */
export function mostlyDry(flood: Flood): boolean {
  return flood.shore !== null && flood.shore.dry >= 0.5;
}

/** How many footprints may still be measured in this frame; the others wait for the next. */
export interface Turns {
  left: number;
}

const edges = new WeakMap<MapState, WaterEdge>();
/** Beds that have been measured so far, for their names. */
let beds = 0;

/** The water under one building, from day to day. */
export class Footing {
  private flood: Flood | undefined;
  private bed: Bed | null = null;
  private bedName = 0;
  private shore: Shore | null = null;
  private bedRev = -1;
  private mapRev = -1;
  private waterRev = -1;
  private level = -1;

  /** How the water stands there now that the picture shows the river at `level` cubits. */
  look(map: MapState, b: Footprint, level: number, now: number, turns: Turns): Flood {
    if (this.flood && this.mapRev === map.rev && this.waterRev === map.waterRev && this.level === level)
      return this.flood;
    let deep = alike(map, b, level);
    let shore: Shore | null = null;
    if (deep === null) {
      if (this.bedRev !== map.rev && !this.measure(map, b, turns) && this.flood) return this.flood;
      shore = this.shoreAt(level);
      if (shore === null || shore.dry > DRY_SHARE) {
        deep = shore ? 0 : deepOver(map, b, level);
        shore = null;
      } else deep = this.mean(shore);
    }
    this.mapRev = map.rev;
    this.waterRev = map.waterRev;
    this.level = level;
    this.flood = noteFlood(this.flood, deep > 0, now, deep, shore);
    return this.flood;
  }

  /** Measures the ground, if it is its turn; what is seen for the first time does not wait. */
  private measure(map: MapState, b: Footprint, turns: Turns): boolean {
    if (turns.left <= 0 && this.flood) return false;
    turns.left--;
    const bed = bedUnder(map, b);
    const same =
      this.bed?.sills.length === bed.sills.length && this.bed.sills.every((s, k) => s === bed.sills[k]);
    if (!same) {
      this.bed = bed;
      this.bedName = ++beds;
    }
    this.bedRev = map.rev;
    return true;
  }

  /** How the river lies on the measured ground, or null where one depth says it all. */
  private shoreAt(cubits: number): Shore | null {
    const stage = STAGE * (DEVICE.slow ? COARSE : 1);
    const level = Math.round(cubits / stage) * stage;
    const name = `${this.bedName} at ${level}`;
    if (this.shore?.name !== name) this.shore = shoreOn(this.bed as Bed, level, name);
    const { deep, dry } = this.shore;
    if (dry > 0) return this.shore;
    let low = Number.POSITIVE_INFINITY;
    let high = 0;
    for (const n of deep) {
      low = Math.min(low, n);
      high = Math.max(high, n);
    }
    return high - low <= EVEN * CUBIT ? null : this.shore;
  }

  /** How deep the water stands on the average where it is wet, in steps. */
  private mean({ deep, dry }: Shore): number {
    let sum = 0;
    for (const n of deep) sum += n;
    return stepsOf(sum / (deep.length * (1 - dry)));
  }
}

/** The river over a piece of measured ground, when it stands at `level` cubits. */
function shoreOn({ w, h, fine, sills }: Bed, level: number, name: string): Shore {
  const deep = new Float32Array(w * h);
  // How far each point lies from the nearest dry one, in ways from point to point: first those to the north and west
  // of it are asked, then those to the south and east.
  const off = new Float32Array(w * h);
  let dry = 0;
  for (let k = 0; k < off.length; k++) {
    if ((level - (sills[k] as number)) * CUBIT < FILM) dry++;
    else off[k] = FAR;
  }
  for (const back of [false, true]) {
    for (let n = 0; n < off.length; n++) {
      const k = back ? off.length - 1 - n : n;
      const x = k % w;
      const y = back ? k + w : k - w;
      const inside = y >= 0 && y < off.length;
      const beside = back ? 1 : -1;
      let least = off[k] as number;
      if (x + beside >= 0 && x + beside < w) least = Math.min(least, (off[k + beside] as number) + 1);
      if (inside) least = Math.min(least, (off[y] as number) + 1);
      if (inside && x > 0) least = Math.min(least, (off[y - 1] as number) + Math.SQRT2);
      if (inside && x < w - 1) least = Math.min(least, (off[y + 1] as number) + Math.SQRT2);
      off[k] = least;
    }
  }
  for (let k = 0; k < off.length; k++) {
    const far = off[k] as number;
    if (far === 0) continue;
    const falls = ((far - 0.5) / fine) * GENTLE;
    deep[k] = Math.min(DEEPEST * DEEP_STEP, falls, (level - (sills[k] as number)) * CUBIT);
  }
  return { w, h, fine, deep, dry: dry / off.length, name };
}

/** The depth under a whole footprint in steps, 0 where it is dry, or null where it has to be measured point by point. */
function alike(map: MapState, b: Footprint, level: number): number | null {
  const sills = floodSills(map);
  let river = false;
  let wet = 0;
  let dry = 0;
  let low = 255;
  let high = 0;
  for (let y = Math.max(0, b.y - 1); y < Math.min(map.h, b.y + b.h + 1); y++) {
    for (let x = Math.max(0, b.x - 1); x < Math.min(map.w, b.x + b.w + 1); x++) {
      const i = y * map.w + x;
      if (map.terrain[i] === Terrain.Water) {
        river = true;
        continue;
      }
      const sill = sills[i] ?? 255;
      if (map.water[i] === 1) wet++;
      else dry++;
      low = Math.min(low, sill);
      high = Math.max(high, sill);
    }
  }
  if (wet === 0 && !(river && level > IN_ITS_BED)) return 0;
  const even = high - low <= EVEN * QC && level >= high / QC + CLEAR;
  return dry === 0 && !river && even ? deepOver(map, b, level) : null;
}

function bedUnder(map: MapState, b: Footprint): Bed {
  let edge = edges.get(map);
  if (!edge) {
    edge = new WaterEdge(map);
    edges.set(map, edge);
  }
  const fine = Math.max(1, Math.min(FINE, Math.floor(MOST_POINTS / Math.max(b.w, b.h))));
  const w = b.w * fine;
  const h = b.h * fine;
  const sills = new Float32Array(w * h);
  for (let k = 0; k < sills.length; k++) {
    const x = b.x + ((k % w) + 0.5) / fine;
    const y = b.y + (Math.floor(k / w) + 0.5) / fine;
    sills[k] = -edge.depth(x, y, 0) / CUBIT;
  }
  return { w, h, fine, sills };
}
