// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the river bears a boat. Its bed is no trough: on the inner side of every bend sand shelves out under the
// water, and at low water in spring a hull has only half of the river's breadth to swim in. For every half row of the
// map this keeps the middle of that channel and how far it reaches to both sides, once for the lowest water and once
// for full banks; between the two it moves with the river. The bed is the painted one (src/render/land/river.ts), so
// nobody sails over a sand bank.
import { K } from '../../core/constants';
import type { MapState } from '../../core/types';
import { CUBIT, FORM_SCALE, theForm } from '../../render/land/form';

/** Water that bears the largest boat, in tiles: half a metre. */
export const BEARS = 0.1;
/** The two heights of the river, in cubits, for which the channel is kept: the least, and full banks. */
const LOW = K.lowWater;
const FULL = 6.5;
/** The painted edge wavers about the line of the bank by so much, in tiles: that much is left free. */
const WAVERS = 0.1;
/**
 * Tiles from the line of the bank out into the river at which the bed lies `BEARS` under water so high: worked out from
 * the formula of edge.ts, for the bed of the river and for the slope of a bank of ordinary height.
 */
const OUT_AT_LOW = 0.32 + (BEARS / CUBIT - (LOW - 2.5)) / 1.5 + WAVERS;
const OUT_AT_FULL = 0.2 + WAVERS;
/** Two rows for each tile. */
const ROWS = 2;
/** The middle is that of so many tiles up and down the river; and beside a hull it is as narrow as anywhere so near. */
const BENDS = 2;
const HULL = 0.75;
const SOFT = 1;
/** The stream: in the middle of the river at the lowest water, and when it stands `BRIM` cubits high; tiles a second. */
const SLOW = 0.14;
const FAST = 0.3;
const BRIM = 16;
/** Beside its banks a river runs more slowly: so many tiles from the edge it has its full pace. */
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

export class Fairway {
  private readonly low: Course;
  private readonly full: Course;
  private readonly rows: number;

  constructor(map: MapState) {
    this.rows = map.h * ROWS + 1;
    this.low = courseAt(map, OUT_AT_LOW);
    this.full = courseAt(map, OUT_AT_FULL);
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
    return pace * Math.cbrt(clamp((off + 0.1) / FREE, 0.05));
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

/** The channel for every half row: its bends made smooth, and never broader than it is beside the length of a hull. */
function courseAt(map: MapState, out: number): Course {
  const { shore } = theForm(map);
  const [w, h] = [map.w * FORM_SCALE, map.h * FORM_SCALE];
  const n = map.h * ROWS + 1;
  const rows: Stretch[][] = [];
  for (let k = 0; k < n; k++) {
    const y = Math.min(h - 1, Math.round((k / ROWS) * FORM_SCALE));
    rows.push(stretchesOf(shore, y * w, w, out));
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
  const across = middle.map((_, k) => {
    const [a, b] = [Math.max(0, k - 1), Math.min(n - 1, k + 1)];
    return 1 / Math.hypot(1, (((middle[b] as number) - (middle[a] as number)) * ROWS) / (b - a));
  });
  const free = (side: Float32Array): Float32Array => mean(least(side, HULL * ROWS), SOFT * ROWS);
  return {
    middle,
    west: free(west.map((v, k) => ((middle[k] as number) - v) * (across[k] as number))),
    east: free(east.map((v, k) => (v - (middle[k] as number)) * (across[k] as number))),
  };
}

/** Where in a row of samples the river is at least so far out from its banks. */
function stretchesOf(shore: Float32Array, row: number, w: number, out: number): Stretch[] {
  const list: Stretch[] = [];
  const add = (west: number, east: number): void => {
    list.push({ west, east, total: east - west, from: -1 });
  };
  /** Where between two samples the line lies, in tiles; a sample stands in the middle of its cell. */
  const line = (i: number): number => {
    const a = shore[row + i] as number;
    const b = shore[row + i + 1] as number;
    return (i + 0.5 + (out - a) / (b - a)) / FORM_SCALE;
  };
  let west = shore[row] >= out ? 0 : -1;
  for (let i = 0; i < w - 1; i++) {
    const [a, b] = [shore[row + i] >= out, shore[row + i + 1] >= out];
    if (!a && b) west = line(i);
    else if (a && !b && west >= 0) {
      add(west, line(i));
      west = -1;
    }
  }
  if (west >= 0) add(west, w / FORM_SCALE);
  return list;
}

/** The smallest of all values within so many rows. */
function least(list: Float32Array, within: number): Float32Array {
  return list.map((v, k) => {
    let low = v;
    for (let d = -Math.ceil(within); d <= within; d++) low = Math.min(low, list[k + d] ?? low);
    return low;
  });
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
