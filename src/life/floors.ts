// SPDX-License-Identifier: GPL-3.0-or-later
//
// The floor of a yard: where inside the footprint of a building one can stand, and where a roof would hide whoever
// does. The workshop has read it off the models of the pictures (art/blender/floors.py). And the way across it: from
// the gate to the oven round the jars and the wall between them.
import LIST from '../art/floors.json';

/** Cells along one side of a tile, and tiles of height from one level to the next. */
const PER: number = LIST.per;
const RISE: number = LIST.rise;
const LOOKS = LIST.looks as Readonly<Record<string, string | undefined>>;

/** A cell without floor. All others are odd in the open and even under a roof, and two more a level higher. */
const NONE = 0;

/** What a step to the next cell costs, straight and askew, and how much more where something stands close by. */
const STRAIGHT = 5;
const ASKEW = 7;
const CLOSE_BY = 6;
/** No single step costs as much as that. */
const RING = 32;
/** Half the room that somebody needs who walks past a wall, in tiles. */
const SHOULDER = 0.045;
/** Where the reckoning may be off by a hair, in cells. */
const EDGE = 1e-6;

/** Never quite none, to divide by. */
const notNone = (v: number): number => (Math.abs(v) < EDGE ? EDGE : v);

export interface Point {
  readonly x: number;
  readonly y: number;
}

const STRAIGHT_THERE: readonly Point[] = [];

/** All places are in tiles from the footprint's north-west corner. */
export class Floor {
  /** Cells that one can walk between carry the same number; made when it is asked for the first time. */
  private pieces: Uint16Array | null = null;

  constructor(
    private readonly cols: number,
    private readonly rows: number,
    private readonly cells: Uint8Array,
  ) {}

  /** Cells along one side of a tile. */
  get per(): number {
    return PER;
  }

  get w(): number {
    return this.cols / PER;
  }

  get h(): number {
    return this.rows / PER;
  }

  private at(x: number, y: number): number {
    const i = Math.floor(x * PER);
    const j = Math.floor(y * PER);
    return i < 0 || j < 0 || i >= this.cols || j >= this.rows
      ? NONE
      : (this.cells[j * this.cols + i] as number);
  }

  /** Whether one can stand there at all. */
  floored(x: number, y: number): boolean {
    return this.at(x, y) !== NONE;
  }

  /** Whether one can stand there under the open sky. */
  open(x: number, y: number): boolean {
    return (this.at(x, y) & 1) === 1;
  }

  /** How high the floor is there, in tiles. */
  height(x: number, y: number): number {
    return Math.max(0, (this.at(x, y) - 1) >> 1) * RISE;
  }

  /** Whether a body has its whole length and breadth on open floor there, and none of its feet on a step. */
  holds(x: number, y: number, heading: number, length: number, breadth: number): boolean {
    return this.open(x, y) && this.even(x, y, heading, length, breadth, 0);
  }

  /** Whether it has floor of one height under the whole of it, in the open or under a roof. */
  bears(x: number, y: number, heading: number, length: number, breadth: number): boolean {
    // The cells of one level are an odd number and the even one after it.
    return this.floored(x, y) && this.even(x, y, heading, length, breadth, 1);
  }

  /**
   * Whether the floor under a body is everywhere what it is under its middle; with `more` 1 a roof may begin and end
   * there. Row by row it looks at each cell that the body so much as touches.
   */
  private even(x: number, y: number, heading: number, length: number, breadth: number, more: 0 | 1): boolean {
    const { cols, rows, cells } = this;
    const level = (this.at(x, y) + more) >> more;
    const c = notNone(Math.cos(heading));
    const s = notNone(Math.sin(heading));
    // From here on in cells, from the middle of the body. What only meets the edge of a cell does not touch it.
    const l = (length * PER) / 2 - EDGE;
    const b = (breadth * PER) / 2 - EDGE;
    const mx = x * PER;
    const my = y * PER;
    const high = l * Math.abs(s) + b * Math.abs(c);
    // Its corner farthest west lies so far south, and that farthest east as far north.
    const corner = (c > 0 ? -l : l) * s + (s > 0 ? b : -b) * c;
    /** How far west it reaches on a line so far south. */
    const west = (down: number): number =>
      Math.max((-down * s) / c - l / Math.abs(c), (down * c) / s - b / Math.abs(s));
    const last = Math.floor(my + high);
    if (my - high < 0 || last >= rows) return false;
    for (let j = Math.floor(my - high); j <= last; j++) {
      const top = Math.max(j - my, -high);
      const bottom = Math.min(j + 1 - my, high);
      const from = Math.floor(mx + west(Math.min(bottom, Math.max(top, corner))));
      const to = Math.floor(mx - west(-Math.min(bottom, Math.max(top, -corner))));
      if (from < 0 || to >= cols) return false;
      for (let at = j * cols + from; at <= j * cols + to; at++)
        if (((cells[at] as number) + more) >> more !== level) return false;
    }
    return true;
  }

  /**
   * How much of what stands to the south of a point hides it from us, who look down from there: 0 nothing, 1 all of
   * the next quarter of a tile.
   */
  hidden(x: number, y: number): number {
    let n = 0;
    for (let k = 1; k <= 4; k++) if (y + k / PER < this.h && !this.open(x, y + k / PER)) n++;
    return n / 4;
  }

  /** The bends of the way from the one point to the other, without either of them; null where the floor has no way. */
  way(x0: number, y0: number, x1: number, y1: number): readonly Point[] | null {
    if (this.clear(x0, y0, x1, y1)) return STRAIGHT_THERE;
    const from = this.nearest(x0, y0);
    const to = this.nearest(x1, y1);
    if (!this.onePiece(from, to)) return null;
    if (from === to) return STRAIGHT_THERE;
    // Found backwards, so that it can be followed from the start.
    const next = this.search(to, from);
    if (!next) return null;
    const { cols } = this;
    const bends: Point[] = [];
    let last: Point = { x: x0, y: y0 };
    let before: Point | null = null;
    for (let i = from; ; i = next[i] as number) {
      const here = { x: ((i % cols) + 0.5) / PER, y: (Math.floor(i / cols) + 0.5) / PER };
      if (before && !this.clear(last.x, last.y, here.x, here.y)) {
        bends.push(before);
        last = before;
      }
      before = here;
      if (i === to) break;
    }
    if (before && !this.clear(last.x, last.y, x1, y1)) bends.push(before);
    return bends;
  }

  /** Whether the floor has a way from the one point to the other: what `way` would find out, without looking for it. */
  joined(x0: number, y0: number, x1: number, y1: number): boolean {
    return this.clear(x0, y0, x1, y1) || this.onePiece(this.nearest(x0, y0), this.nearest(x1, y1));
  }

  private onePiece(a: number, b: number): boolean {
    this.pieces ??= this.divide();
    return a >= 0 && b >= 0 && this.pieces[a] === this.pieces[b];
  }

  /** A step askew needs floor on both sides of it, so whoever gets there askew gets there straight on as well. */
  private divide(): Uint16Array {
    const { cols, cells } = this;
    const n = cells.length;
    const pieces = new Uint16Array(n);
    const queue = new Int32Array(n);
    let number = 0;
    let end = 0;
    const take = (at: number): void => {
      if (cells[at] === NONE || pieces[at] !== 0) return;
      pieces[at] = number;
      queue[end++] = at;
    };
    for (let first = 0; first < n; first++) {
      if (cells[first] === NONE || pieces[first] !== 0) continue;
      number++;
      end = 0;
      take(first);
      for (let k = 0; k < end; k++) {
        const at = queue[k] as number;
        const i = at % cols;
        if (i > 0) take(at - 1);
        if (i < cols - 1) take(at + 1);
        if (at >= cols) take(at - cols);
        if (at < n - cols) take(at + cols);
      }
    }
    return pieces;
  }

  /** Whether one can walk straight from the one point to the other. What stands close to either end does not count. */
  clear(x0: number, y0: number, x1: number, y1: number): boolean {
    const far = Math.hypot(x1 - x0, y1 - y0);
    if (far < 0.15) return true;
    const steps = Math.ceil(far * PER * 1.5);
    const nx = (-(y1 - y0) / far) * SHOULDER;
    const ny = ((x1 - x0) / far) * SHOULDER;
    for (let k = 1; k < steps; k++) {
      const t = k / steps;
      const x = x0 + (x1 - x0) * t;
      const y = y0 + (y1 - y0) * t;
      if (Math.min(t, 1 - t) * far < 0.07) continue;
      if (!this.floored(x + nx, y + ny) || !this.floored(x - nx, y - ny)) return false;
    }
    return true;
  }

  /** The floor nearest to a point, no farther off than a quarter of a tile; -1 when there is none. */
  private nearest(x: number, y: number): number {
    const { cols, rows, cells } = this;
    const ci = Math.floor(x * PER);
    const cj = Math.floor(y * PER);
    let best = -1;
    let least = Number.POSITIVE_INFINITY;
    for (let j = Math.max(0, cj - 4); j <= Math.min(rows - 1, cj + 4); j++) {
      for (let i = Math.max(0, ci - 4); i <= Math.min(cols - 1, ci + 4); i++) {
        if (cells[j * cols + i] === NONE) continue;
        const far = (i + 0.5 - x * PER) ** 2 + (j + 0.5 - y * PER) ** 2;
        if (far >= least) continue;
        least = far;
        best = j * cols + i;
      }
    }
    return best;
  }

  /** For each cell from which `goal` is reached the next one on the way there; null when `from` is not among them. */
  private search(goal: number, from: number): Int16Array | null {
    const { cols, rows, cells } = this;
    const spent = new Uint16Array(cells.length).fill(0xffff);
    const next = new Int16Array(cells.length).fill(-1);
    const ring: number[][] = Array.from({ length: RING }, () => []);
    spent[goal] = 0;
    (ring[0] as number[]).push(goal);
    let live = 1;
    for (let now = 0; live > 0; now++) {
      const due = ring[now % RING] as number[];
      while (due.length > 0) {
        const at = due.pop() as number;
        live--;
        if (spent[at] !== now) continue;
        if (at === from) return next;
        const i = at % cols;
        const j = (at - i) / cols;
        for (let dj = -1; dj <= 1; dj++) {
          for (let di = -1; di <= 1; di++) {
            if ((di === 0 && dj === 0) || i + di < 0 || i + di >= cols || j + dj < 0 || j + dj >= rows)
              continue;
            const to = at + dj * cols + di;
            if (cells[to] === NONE) continue;
            const askew = di !== 0 && dj !== 0;
            // Not through the crack between two corners.
            if (askew && (cells[at + di] === NONE || cells[at + dj * cols] === NONE)) continue;
            const sum = now + (askew ? ASKEW : STRAIGHT) + (this.closeBy(to) ? CLOSE_BY : 0);
            if (sum >= (spent[to] as number)) continue;
            spent[to] = sum;
            next[to] = at;
            (ring[sum % RING] as number[]).push(to);
            live++;
          }
        }
      }
    }
    return null;
  }

  private closeBy(at: number): boolean {
    const { cols, cells } = this;
    const i = at % cols;
    return (
      (i > 0 && cells[at - 1] === NONE) ||
      (i < cols - 1 && cells[at + 1] === NONE) ||
      (at >= cols && cells[at - cols] === NONE) ||
      (at < cells.length - cols && cells[at + cols] === NONE)
    );
  }
}

/** A floor where it lies on the map: its corner, in tiles. */
export interface Yard extends Point {
  readonly floor: Floor;
}

/**
 * The bends of the way through a yard, on the map. None, too, where its floor has no way: a place in the picture may
 * be one that the floor does not know, on a roof or in the boughs of a tree.
 */
export function across(yard: Yard, from: Point, to: Point): readonly Point[] {
  const { floor, x, y } = yard;
  const bends = floor.way(from.x - x, from.y - y, to.x - x, to.y - y);
  return bends ? bends.map((p) => ({ x: p.x + x, y: p.y + y })) : STRAIGHT_THERE;
}

const known = new Map<string, Floor | null>();

/** The floor of a look by its name, `house-l2v0`; null where the workshop has found none, as for the great works. */
export function floorOf(name: string, w: number, h: number): Floor | null {
  let floor = known.get(name);
  if (floor === undefined) {
    const line = LOOKS[name];
    floor = line === undefined ? null : new Floor(w * PER, h * PER, read(line, w * h * PER * PER));
    known.set(name, floor);
  }
  return floor;
}

/** Runs of the same cell, each a letter and how many of them there are: `a34bc12`. */
function read(line: string, size: number): Uint8Array {
  const cells = new Uint8Array(size);
  let at = 0;
  for (const [, letter, many] of line.matchAll(/([a-z])(\d*)/g)) {
    const end = at + (many ? Number(many) : 1);
    cells.fill((letter as string).charCodeAt(0) - 97, at, end);
    at = end;
  }
  return cells;
}
