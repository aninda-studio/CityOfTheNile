// SPDX-License-Identifier: GPL-3.0-or-later
//
// The plots that the land is laid out in. From the first towns on they are narrow strips side by side, in
// blocks about as large as the Egyptian measure for fields, a square of 100 by 100 cubits (52.3 m, or 11 by
// 11 tiles). The two oldest villages hoe small patches of uneven size. (docs/research/visual/land-plants.md,
// "Fields of emmer and barley".)
//
// The layout belongs to the ground and never changes: a tile is always in the same plot, whether it is a
// field or not. The people work plot after plot, and the painter draws an earth bank round each.
import { hash01 } from './rng';

export interface Plots {
  /** The number of the plot each tile belongs to, from 0. */
  readonly of: Uint16Array;
  /** All tiles in the order in which they are worked: plot after plot, each from one end to the other. */
  readonly order: Uint32Array;
  readonly count: number;
  /** Small patches, dug with the hoe before there were ploughs. */
  readonly hoed: boolean;
}

/** Missions of the age before the plough and the measuring cord. */
const HOED: ReadonlySet<string> = new Set(['m1', 'm2']);

/** The largest piece of land that is not cut again before it is shared out, in tiles. */
const BLOCK = { wide: 15, high: 12 } as const;
const PATCH = { wide: 5, high: 4 } as const;
/** How much of the blocks lies in strips that run from the river towards the desert. */
const ACROSS = 0.78;
/** The widths of strips, in tiles: 9 or 14 m. */
const STRIP = 2;
const WIDER = 0.3;
/** How far, in tiles, chance puts a plot before or behind those beside it when the work goes over the land. */
const RAGGED = 12;

const SEED = 11;

class Surveyor implements Plots {
  readonly of: Uint16Array;
  readonly order: Uint32Array;
  count = 0;

  constructor(
    private readonly w: number,
    h: number,
    readonly hoed: boolean,
  ) {
    this.of = new Uint16Array(w * h);
    this.order = new Uint32Array(w * h);
    this.cut(0, 0, w, h);
    this.sort();
  }

  /** Halves a piece of land, never quite in the middle, until it is small enough to be shared out. */
  private cut(x0: number, y0: number, x1: number, y1: number): void {
    const most = this.hoed ? PATCH : BLOCK;
    const wide = (x1 - x0) / most.wide;
    const high = (y1 - y0) / most.high;
    if (wide <= 1 && high <= 1) {
      if (this.hoed) this.plot(x0, y0, x1, y1);
      else this.strips(x0, y0, x1, y1);
      return;
    }
    const part = 0.38 + 0.24 * hash01(SEED, x0 * 512 + x1, y0 * 512 + y1);
    if (wide > high) {
      const x = x0 + Math.max(1, Math.round((x1 - x0) * part));
      this.cut(x0, y0, x, y1);
      this.cut(x, y0, x1, y1);
    } else {
      const y = y0 + Math.max(1, Math.round((y1 - y0) * part));
      this.cut(x0, y0, x1, y);
      this.cut(x0, y, x1, y1);
    }
  }

  private strips(x0: number, y0: number, x1: number, y1: number): void {
    const across = hash01(SEED + 1, x0, y0) < ACROSS;
    const end = across ? y1 : x1;
    for (let from = across ? y0 : x0; from < end; ) {
      let to = from + STRIP + (hash01(SEED + 2, across ? x0 : from, across ? from : y0) < WIDER ? 1 : 0);
      // No strip of one single tile is left over at the end.
      if (end - to < STRIP) to = end;
      if (across) this.plot(x0, from, x1, to);
      else this.plot(from, y0, to, y1);
      from = to;
    }
  }

  private plot(x0: number, y0: number, x1: number, y1: number): void {
    for (let y = y0; y < y1; y++) this.of.fill(this.count, y * this.w + x0, y * this.w + x1);
    this.count++;
  }

  /**
   * The work goes over the land from north to south, but never in one straight line: neighbours do not all
   * begin on the same day, and by a fixed chance one is ahead of the other.
   */
  private sort(): void {
    const { of, order, w } = this;
    const box = new Int32Array(this.count * 4).fill(-1);
    for (let i = 0; i < of.length; i++) {
      const x = i % w;
      const y = (i - x) / w;
      const k = (of[i] as number) * 4;
      if (box[k] === -1) box.set([x, y, x, y], k);
      box[k + 2] = Math.max(box[k + 2] as number, x);
      box[k + 3] = y;
    }
    const turns = Array.from({ length: this.count }, (_, n) => n);
    const turn = turns.map((n) => {
      const middle = ((box[n * 4 + 1] as number) + (box[n * 4 + 3] as number)) / 2;
      return middle + (hash01(SEED + 3, n) - 0.5) * 2 * RAGGED;
    });
    turns.sort((a, b) => (turn[a] as number) - (turn[b] as number) || a - b);
    let at = 0;
    for (const n of turns) {
      const [x0, y0, x1, y1] = box.subarray(n * 4, n * 4 + 4) as unknown as [number, number, number, number];
      const long = x1 - x0 >= y1 - y0;
      const back = hash01(SEED + 4, n) < 0.5;
      const steps = long ? x1 - x0 : y1 - y0;
      for (let s = 0; s <= steps; s++) {
        const along = back ? steps - s : s;
        for (let k = 0; k <= (long ? y1 - y0 : x1 - x0); k++) {
          order[at++] = long ? (y0 + k) * w + x0 + along : (y0 + along) * w + x0 + k;
        }
      }
    }
  }
}

/** The layouts that have been worked out: they depend on nothing but the size of the map and the age. */
const known = new Map<string, Plots>();

export function plotsOf(map: { readonly w: number; readonly h: number }, missionId: string): Plots {
  const hoed = HOED.has(missionId);
  const key = `${map.w} ${map.h} ${hoed}`;
  let plots = known.get(key);
  if (!plots) {
    plots = new Surveyor(map.w, map.h, hoed);
    known.set(key, plots);
  }
  return plots;
}
