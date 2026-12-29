// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the river bears a boat. Its bed is no trough: on the inner side of every bend sand shelves out under the
// water, and at low water in spring a hull has only half of the river's breadth to swim in. For every half row of the
// map this keeps the middle of that channel and how far it reaches to both sides, once for the lowest water and once
// for full banks; between the two it moves with the river. The bed and the banks are the painted ones
// (src/render/land/river.ts and edge.ts), so nobody sails over a sand bank.
import { K } from '../../core/constants';
import type { MapState } from '../../core/types';
import { WaterEdge } from '../../render/land/edge';
import { FORM_SCALE, theForm } from '../../render/land/form';

/** The two heights of the river, in cubits, for which the channel is kept: the least, and full banks. */
const LOW = K.lowWater;
const FULL = 6.5;
/**
 * Tiles from the line of the bank out into the river at which the bed lies a foot under water so high, by the formula
 * of edge.ts. That is enough for the side of a hull, for she is round below; under the middle of her the water is then
 * half a metre deep, and bears the largest boat.
 */
const OUT_AT_LOW = 0.33;
const OUT_AT_FULL = 0.2;
/** The painted edge wavers about the line of the bank by less than that, in tiles. */
const WAVERS = 0.4;
/** Two rows for each tile. */
const ROWS = 2;
/** The middle is that of so many tiles up and down the river, and the sides are those of so many. */
const BENDS = 2;
const SOFT = 0.5;
/**
 * A hull is straight and the river is not: in a bend her bow and her stern come near the outer bank. She reaches so many
 * tiles to either side of the middle of her length, and beyond so many of them she grows narrower, by so much a tile.
 */
const HULL = 1.4;
const BLUNT = 0.6;
const TAPERS = 0.48;
/** The stream: in the middle of the river at the lowest water, and when it stands `BRIM` cubits high; tiles a second. */
const SLOW = 0.14;
const FAST = 0.3;
const BRIM = 16;
/** Over the shallows beside the channel the water creeps; so many tiles farther out it has its full pace. */
const SHALLOWS = 0.2;
const FREE = 1.3;

/** The channel at one height of the river, for every half row. */
interface Course {
  /** Its middle, in tiles from the west edge of the map. */
  readonly middle: Float32Array;
  /** Tiles from there to its west and to its east side, measured across the stream. */
  readonly west: Float32Array;
  readonly east: Float32Array;
}

/** The channel at one row. */
export interface Reach {
  middle: number;
  west: number;
  east: number;
  /** The way the river runs, in radians: it comes from the south, and -PI/2 is straight north. */
  down: number;
  /** Tiles along the row for each tile across the stream. */
  wide: number;
}

/** Where the channel is narrower than that, in tiles, there is no river, but a map without one or a ford. */
const NONE = 0.5;

export class Fairway {
  /** Whether a boat gets from one end of the map to the other. */
  readonly through: boolean;
  private readonly low: Course;
  private readonly full: Course;
  private readonly rows: number;

  constructor(map: MapState) {
    this.rows = map.h * ROWS + 1;
    this.low = courseAt(map, OUT_AT_LOW);
    this.full = courseAt(map, OUT_AT_FULL);
    const { west, east } = this.low;
    this.through = west.every((w, k) => w + (east[k] as number) > NONE);
  }

  /** The channel at a row, with the river `level` cubits high. Beyond the map it runs straight on. */
  at(y: number, level: number, out: Reach = { middle: 0, west: 0, east: 0, down: 0, wide: 1 }): Reach {
    const { low, full } = this;
    const high = clamp((level - LOW) / (FULL - LOW), 0);
    out.middle = this.of(low.middle, full.middle, y, high);
    out.west = this.of(low.west, full.west, y, high);
    out.east = this.of(low.east, full.east, y, high);
    // Tiles that the middle goes to the east on one tile to the south.
    const slope =
      this.of(low.middle, full.middle, y + 0.5, high) - this.of(low.middle, full.middle, y - 0.5, high);
    out.down = Math.atan2(-1, -slope);
    out.wide = Math.hypot(1, slope);
    return out;
  }

  /** A point of the channel: at a row, so many tiles to the east of its middle, across the stream. */
  point(y: number, east: number, level: number): { x: number; y: number } {
    const { middle, wide } = this.at(y, level, HERE);
    return { x: middle + east * wide, y };
  }

  /** Tiles to the east of the middle at which a point lies, across the stream. */
  beside(x: number, y: number, level: number): number {
    const { middle, wide } = this.at(y, level, HERE);
    return (x - middle) / wide;
  }

  /** The pace of the stream at a point, in tiles a second; it runs the way that `at` calls down. */
  stream(x: number, y: number, level: number): number {
    const { middle, west, east, wide } = this.at(y, level, HERE);
    const pace = SLOW + (FAST - SLOW) * clamp((level - LOW) / (BRIM - LOW), 0);
    const off = Math.min((x - middle) / wide + west, east - (x - middle) / wide);
    return pace * Math.cbrt(clamp((off - SHALLOWS) / FREE, 0.05));
  }

  private of(low: Float32Array, full: Float32Array, y: number, high: number): number {
    const at = Math.max(0, Math.min(this.rows - 1.001, y * ROWS));
    const k = Math.floor(at);
    const share = at - k;
    const a = low[k] * (1 - share) + low[k + 1] * share;
    const b = full[k] * (1 - share) + full[k + 1] * share;
    return a + (b - a) * high;
  }
}

const HERE: Reach = { middle: 0, west: 0, east: 0, down: 0, wide: 1 };

const clamp = (v: number, least: number): number => Math.max(least, Math.min(1, v));

/** A stretch of one row in which the river is deep enough, and the best way to it down the river from the north. */
interface Stretch {
  readonly west: number;
  readonly east: number;
  /** Tiles of breadth on the whole way to it, and the stretch in the row before from which that comes. */
  total: number;
  from: number;
}

/** The channel for every half row: its bends made smooth, and never broader than it is for the whole length of a hull. */
function courseAt(map: MapState, out: number): Course {
  const { shore } = theForm(map);
  const edge = new WaterEdge(map);
  const [w, h] = [map.w * FORM_SCALE, map.h * FORM_SCALE];
  const n = map.h * ROWS + 1;
  const rows: Stretch[][] = [];
  const line = new Float32Array(w);
  for (let k = 0; k < n; k++) {
    const y = Math.min(h - 1, Math.round((k / ROWS) * FORM_SCALE));
    for (let i = 0; i < w; i++) {
      const far = shore[y * w + i] as number;
      line[i] = Math.abs(far - out) < WAVERS ? edge.out((i + 0.5) / FORM_SCALE, (y + 0.5) / FORM_SCALE) : far;
    }
    rows.push(stretchesOf(line, out));
  }
  // Round a bar in the middle of the river the channel keeps to one side of it: to that on which more of it is broad.
  for (let k = 1; k < n; k++) {
    for (const at of rows[k]) {
      const own = at.east - at.west;
      let best = Number.NEGATIVE_INFINITY;
      rows[k - 1].forEach((up, i) => {
        const shared = Math.min(up.east, at.east) - Math.max(up.west, at.west);
        // Where there is no way through it has to go over the bar: better late than never.
        const total = up.total + (shared > 0 ? Math.min(1, shared) : -4);
        if (total <= best) return;
        best = total;
        at.from = i;
        at.total = total + own;
      });
    }
  }
  const west = new Float32Array(n);
  const east = new Float32Array(n);
  let at = -1;
  for (let k = n - 1; k >= 0; k--) {
    const row = rows[k];
    if (!row[at]) at = row.reduce((best, s, i) => (s.total > (row[best]?.total ?? -1e9) ? i : best), -1);
    const s = row[at];
    west[k] = s ? s.west : k < n - 1 ? west[k + 1] : map.w / 2;
    east[k] = s ? s.east : k < n - 1 ? east[k + 1] : map.w / 2;
    at = s ? s.from : -1;
  }
  const middle = mean(
    west.map((v, k) => (v + (east[k] as number)) / 2),
    BENDS * ROWS,
  );
  /** Tiles across the stream from the middle to one side of the channel, for a hull that points along it: -1 west, 1 east. */
  const free = (side: Float32Array, to: -1 | 1): Float32Array =>
    mean(
      side.map((_, k) => {
        const [a, b] = [Math.max(0, k - 1), Math.min(n - 1, k + 1)];
        const slope = (((middle[b] as number) - (middle[a] as number)) * ROWS) / (b - a);
        const long = Math.hypot(1, slope);
        let least = Number.POSITIVE_INFINITY;
        for (let d = -Math.ceil(HULL * ROWS); d <= HULL * ROWS; d++) {
          const tiles = d / ROWS;
          const along = Math.abs(tiles) * long;
          if (k + d < 0 || k + d >= n || along > HULL) continue;
          const far = (to * ((side[k + d] as number) - (middle[k] as number) - slope * tiles)) / long;
          least = Math.min(least, far + TAPERS * Math.max(0, along - BLUNT));
        }
        return least;
      }),
      SOFT * ROWS,
    );
  return { middle, west: free(west, -1), east: free(east, 1) };
}

/** Where in a row of samples the river is at least so far out from its banks. */
function stretchesOf(shore: Float32Array, out: number): Stretch[] {
  const list: Stretch[] = [];
  const w = shore.length;
  const add = (west: number, east: number): void => {
    list.push({ west, east, total: east - west, from: -1 });
  };
  /** Where between two samples the line lies, in tiles; a sample stands in the middle of its cell. */
  const line = (i: number): number => {
    const a = shore[i] as number;
    const b = shore[i + 1] as number;
    return (i + 0.5 + (out - a) / (b - a)) / FORM_SCALE;
  };
  let west = shore[0] >= out ? 0 : -1;
  for (let i = 0; i < w - 1; i++) {
    const [a, b] = [shore[i] >= out, shore[i + 1] >= out];
    if (!a && b) west = line(i);
    else if (a && !b && west >= 0) {
      add(west, line(i));
      west = -1;
    }
  }
  if (west >= 0) add(west, w / FORM_SCALE);
  return list;
}

/** The mean of all values within so many rows, those near counting for more. */
function mean(list: Float32Array, within: number): Float32Array {
  return list.map((_, k) => {
    let sum = 0;
    let share = 0;
    for (let d = -within; d <= within; d++) {
      const v = list[Math.max(0, Math.min(list.length - 1, k + d))] as number;
      const part = 1 + within - Math.abs(d);
      sum += v * part;
      share += part;
    }
    return sum / share;
  });
}
