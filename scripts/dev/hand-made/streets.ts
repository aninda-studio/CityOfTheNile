// SPDX-License-Identifier: GPL-3.0-or-later
//
// Measures a town's streets as docs/design/notes/hand-made.md asks: how often two neighbours show the same look,
// and how even the gaps between them are.
//
//  - Neighbours stand next to one another on the same side of a road, or face one another across it.
//  - A gap is the free ground between two that stand on the same side. Houses wall to wall have none. A road that
//    runs off between them is no gap: there the row ends, and they are neighbours only if they face one another.
//  - How even the gaps are is told by their spread: the standard deviation divided by the mean. All gaps alike
//    give 0, as if set out with a ruler.
//
// Nothing here knows how a building gets its look or who laid the town out: see towns.ts.
import { spread } from './words';

/** A building on the map: footprint in tiles, what it is, and a name for exactly what is shown of it. */
export interface Plot {
  id: number;
  type: string;
  look: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Streets {
  road(x: number, y: number): boolean;
  plots: readonly Plot[];
}

export interface Pair {
  a: Plot;
  b: Plot;
  /** Free tiles between two on the same side of the road; null for two that face one another. */
  gap: number | null;
  /** The free ground between them, for whoever wants to know what grows or stands there. */
  ground: readonly (readonly [x: number, y: number])[];
}

/** A door may lie so many tiles back from the road: a yard, a step, a tree. */
const SETBACK = 2;
/** A road may shift by so many tiles between two neighbours. */
const BEND = 1;
/** The widest road two houses still face one another across. */
const WIDEST = 3;
/** Beyond so many tiles (some 28 m, a tile being 4.6 m) two houses are no longer neighbours: there the row ends. */
export const REACH = 6;

/**
 * No more than one pair in twenty of the same kind may look the same. With four looks dealt out by chance it
 * would be one in four, so this cannot be had by luck; and it leaves room for the odd pair of twins, which real
 * streets have too (Dahshur, Dendera: docs/research/life/town-plans.md).
 */
export const SAME_AT_MOST = 1 / 20;

/**
 * The gaps must be at least as uneven as between the loose homes of Nekhen, from 0.5 to 5 m
 * (docs/research/life/town-plans.md, m2). Every width between counts as equally likely, which is [guess]. This is a
 * limit for the eye, not for history: in later towns homes stood wall to wall, and the lanes between the blocks
 * differed less (m4: 1.3 to 2 m). Widths cannot be compared at all, since the map has whole tiles of 4.6 m only.
 */
export const UNEVEN_FROM = (5 - 0.5) / Math.sqrt(12) / ((5 + 0.5) / 2);

/** Fewer gaps than this say nothing about a town. */
export const ENOUGH_GAPS = 10;

/** The four ways out of a house, as a step on the map. */
const WAYS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function neighbours(town: Streets): Pair[] {
  const owner = new Map<string, Plot>();
  for (const p of town.plots)
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) owner.set(`${x},${y}`, p);
  const at = (x: number, y: number): Plot | undefined => owner.get(`${x},${y}`);
  const pairs = new Map<string, Pair>();
  const keep = (a: Plot, b: Plot, gap: number | null, ground: Pair['ground']): void => {
    const key = a.id < b.id ? `${a.id}-${b.id}` : `${b.id}-${a.id}`;
    // Two that stand side by side on a corner may meet on both of its roads. The nearer way counts.
    const known = pairs.get(key);
    if (!known || (gap !== null && (known.gap === null || gap < known.gap)))
      pairs.set(key, { a, b, gap, ground });
  };

  for (const [dx, dy] of WAYS) {
    const along = (p: Plot): number => (dx ? p.y : p.x);
    const length = (p: Plot): number => (dx ? p.h : p.w);
    /** The first tile before the front, counted along the way out. */
    const front = (p: Plot): number => (dx ? (dx > 0 ? p.x + p.w : p.x - 1) : dy > 0 ? p.y + p.h : p.y - 1);
    const step = dx + dy;
    /** Tile `out` steps before the line `line`, `k` along the street. */
    const tile = (line: number, k: number, out: number): readonly [number, number] =>
      dx ? [line + out * step, k] : [k, line + out * step];

    const facing: Plot[] = [];
    for (const p of town.plots) {
      let faces = false;
      for (let k = along(p); k < along(p) + length(p); k++) {
        // From the door outwards: some free ground, the road, some free ground, the house across.
        for (let out = 0, wide = 0, free = 0; free <= SETBACK && wide <= WIDEST; out++) {
          const [x, y] = tile(front(p), k, out);
          const other = at(x, y);
          if (other) {
            // Each pair across a road is met from both sides; once is enough.
            if (wide > 0 && other !== p && step > 0) keep(p, other, null, []);
            break;
          }
          if (town.road(x, y)) {
            wide++;
            free = 0;
            faces = true;
          } else free++;
        }
      }
      if (faces) facing.push(p);
    }

    /**
     * Whether two belong to one row: one road runs on before both, and neither another road nor a third house
     * comes between them. The strip in question reaches from the road to as far back as a house may stand.
     */
    const joined = (a: Plot, b: Plot): boolean => {
      const [inner = 0, outer = 0] = [front(a), front(b)].sort((m, n) => (m - n) * step);
      const wide = Math.abs(outer - inner) + SETBACK + 1;
      const end = along(a) + length(a);
      let last: number | null = null;
      for (let k = end - 1; k <= along(b); k++) {
        const between = k >= end && k < along(b);
        let out = between ? -1 - SETBACK : 0;
        while (out < wide && !town.road(...tile(inner, k, out))) {
          if (between && at(...tile(inner, k, out))) return false;
          out++;
        }
        if (out < 0 || out >= wide || Math.abs(out - (last ?? out)) > BEND) return false;
        last = out;
      }
      return true;
    };
    for (const a of facing) {
      const end = along(a) + length(a);
      let next: Plot | null = null;
      for (const b of facing) {
        const gap = along(b) - end;
        if (b === a || gap < 0 || gap > REACH || Math.abs(front(b) - front(a)) > BEND) continue;
        if (!joined(a, b)) continue;
        const nearer = next === null ? -1 : gap - (along(next) - end);
        if (
          nearer < 0 ||
          (nearer === 0 && next && Math.abs(front(b) - front(a)) < Math.abs(front(next) - front(a)))
        )
          next = b;
      }
      if (!next) continue;
      const ground: (readonly [number, number])[] = [];
      for (let k = end; k < along(next); k++)
        for (let back = 1; back <= Math.min(dx ? a.w : a.h, dx ? next.w : next.h); back++)
          ground.push(tile(front(a), k, -back));
      keep(a, next, along(next) - end, ground);
    }
  }
  return [...pairs.values()];
}

export interface Measured {
  /** Pairs of neighbours, those of one kind among them, and those that show the same look. */
  pairs: number;
  kin: number;
  same: number;
  /** The same by kind of building, most twins first: pairs that show the same look, of all pairs of the kind. */
  kinds: { type: string; same: number; of: number }[];
  /** Pairs that stand wall to wall; the widths of all other gaps, in tiles. */
  touching: number;
  gaps: number[];
  /** Gaps on which something stands or grows. */
  filled: number;
}

/** `holds` says whether something that is no building stands or grows on a tile. */
export function measure(town: Streets, holds: (x: number, y: number) => boolean = () => false): Measured {
  const pairs = neighbours(town);
  const kin = pairs.filter(({ a, b }) => a.type === b.type);
  const same = kin.filter(({ a, b }) => a.look === b.look);
  const beside = pairs.filter((p) => p.gap !== null);
  const open = beside.filter((p) => p.gap !== 0);
  const types = [...new Set(kin.map(({ a }) => a.type))];
  const count = (list: readonly Pair[], type: string): number =>
    list.filter(({ a }) => a.type === type).length;
  return {
    pairs: pairs.length,
    kin: kin.length,
    same: same.length,
    kinds: types
      .map((type) => ({ type, same: count(same, type), of: count(kin, type) }))
      .sort((m, n) => n.same - m.same || (m.type < n.type ? -1 : 1)),
    touching: beside.length - open.length,
    gaps: open.map((p) => p.gap ?? 0),
    filled: open.filter((p) => p.ground.some(([x, y]) => holds(x, y))).length,
  };
}

/** The commonest width of the gaps and how many have it. */
export function commonest(gaps: readonly number[]): { width: number; times: number } {
  const times = new Map<number, number>();
  for (const g of gaps) times.set(g, (times.get(g) ?? 0) + 1);
  return [...times]
    .map(([width, n]) => ({ width, times: n }))
    .reduce((m, n) => (n.times > m.times ? n : m), {
      width: 0,
      times: 0,
    });
}

export const looksAlike = (m: Pick<Measured, 'kin' | 'same'>): boolean => m.same > m.kin * SAME_AT_MOST;

/** Null when there are too few gaps to tell. */
export const tooEven = (gaps: readonly number[]): boolean | null =>
  gaps.length < ENOUGH_GAPS ? null : spread(gaps) < UNEVEN_FROM;
