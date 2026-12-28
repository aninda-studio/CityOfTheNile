// SPDX-License-Identifier: GPL-3.0-or-later
//
// The way of a beast through a yard. People take as much room along as across and go wherever there is floor; a
// donkey is three times as long as it is broad, and where it can walk along a wall it may have no room to turn
// round. So its ways are found for the whole body: it goes straight on, comes to a stand, turns on the spot where
// there is room for that, and goes on; from a trough and out of a corner it goes a few steps backwards. Through a
// gate it goes straight, until the whole of it is in or out. Only over the rim of a trough does it hold its head
// where there is no floor.
import { behindTheHead } from './crowd';
import type { Floor, Point, Yard } from './floors';

/** Where somebody stands, and which way they face. */
export interface Stance extends Point {
  readonly face: number;
}

/** Where somebody wants to stand; and how, if that matters. */
export interface Goal extends Point {
  readonly face: number | null;
}

/** Where it comes to a stand on the way; and how it turns there first, where the short way round has no room. */
export interface Stand extends Point {
  readonly face?: number;
  /** It goes there backwards. */
  readonly back?: boolean;
}

/** Ways to face that the search knows, and the cells to which a step leads that faces so. */
const WAYS = 8;
/** This bit turns each of them round. */
const BACK = 4;
const EIGHTH = (Math.PI * 2) / WAYS;
const EAST: readonly number[] = [1, 1, 0, -1, -1, -1, 0, 1];
const SOUTH: readonly number[] = [0, 1, 1, 1, 0, -1, -1, -1];
/** Three steps ahead and one to the side, first to the left and then to the right, for each of the ways to face. */
const ASIDE_EAST: readonly number[] = [3, 3, 3, 2, 1, -1, -2, -3, -3, -3, -3, -2, -1, 1, 2, 3];
const ASIDE_SOUTH: readonly number[] = [-1, 1, 2, 3, 3, 3, 3, 2, 1, -1, -2, -3, -3, -3, -3, -2];
/** What a step costs, straight and askew, an eighth of a turn, and three steps with one of them to the side. */
const STRAIGHT = 5;
const ASKEW = 7;
const TURN = 6;
const ASIDE = 21;
/** So many times as much a step backwards. */
const BACKING = 3;
/** No single one costs as much as that together with what it may lead away from the goal. */
const RING = 512;
/** From the very spot on which it stands it goes straight to one of the cells no farther away than so many, */
const NEAR = 3;
/** and in a lane, where it cannot turn by much, on ahead to one no farther than that. */
const AHEAD = 8;
const NEVER = 0xffff;

/** It is measured anew after every such part of a turn, and where it has to go back or on a little. */
const PART = 0.2;
const LITTLE = 0.03;
/** Whoever faces no farther from the way in than that goes in through a gate. */
const ASKANCE = 0.7;
/** Two stands no farther apart than that are one. */
const SAME = 0.005;

/** Measures in tiles. */
export interface Long {
  readonly length: number;
  readonly breadth: number;
}

/** What room a body of one size has on one floor. All places are in tiles from the corner of the floor. */
export class Leeway {
  private readonly cols: number;
  private readonly rows: number;
  /**
   * Where in each cell the search puts its middle: whoever is as broad as an even number of them goes between two,
   * so that it gets through every gap that is no narrower than itself.
   */
  private readonly inIt: number;
  /**
   * For each cell one bit for every way to lie there, for all that lie half-way to the next, and for the steps to the
   * side from there: whether it has been measured, and whether there is room.
   */
  private readonly seen: Uint16Array;
  private readonly room: Uint16Array;

  constructor(
    private readonly floor: Floor,
    private readonly length: number,
    private readonly breadth: number,
  ) {
    this.cols = Math.round(floor.w * floor.per);
    this.rows = Math.round(floor.h * floor.per);
    this.inIt = Math.ceil(breadth * floor.per) % 2 === 0 ? 0 : 0.5;
    this.seen = new Uint16Array(this.cols * this.rows);
    this.room = new Uint16Array(this.cols * this.rows);
  }

  /** Whether the whole of it has floor of one height under it there. */
  fits(x: number, y: number, face: number): boolean {
    return this.floor.bears(x, y, face, this.length, this.breadth);
  }

  /** Whether it can turn on the spot from one way to the other, the short way round. */
  private turns(x: number, y: number, from: number, to: number): boolean {
    const by = shortWay(from, to);
    const parts = Math.ceil(Math.abs(by) / PART);
    for (let k = parts; k > 0; k--) if (!this.fits(x, y, from + (by * k) / parts)) return false;
    return true;
  }

  /** Whether it can go from one point straight to the other, once it faces that way. */
  private goes(from: Point, to: Point): boolean {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const far = Math.hypot(dx, dy) + this.length;
    return this.floor.bears((from.x + to.x) / 2, (from.y + to.y) / 2, Math.atan2(dy, dx), far, this.breadth);
  }

  /** Whether it can turn, go to that place and turn again, if it has to stand there in a certain way. */
  private passes(from: Point, face: number, to: Goal): boolean {
    if (apart(from, to) < SAME) return to.face === null || this.turns(from.x, from.y, face, to.face);
    const on = Math.atan2(to.y - from.y, to.x - from.x);
    if (!this.goes(from, to) || !this.turns(from.x, from.y, face, on)) return false;
    return to.face === null || this.turns(to.x, to.y, on, to.face);
  }

  /**
   * Where it comes to a stand between the one place and the other, without either; null where it has no way. Whoever
   * is still in the gate, on its way in, first goes on until the whole of it is inside.
   */
  way(from: Stance, to: Goal, gate: Stance | null = null): readonly Stand[] | null {
    const stands: Stand[] = [];
    const inside = gate && this.throughIt(from, gate);
    const start = inside ?? this.awayFromTheRim(from);
    const goal = this.beforeTheRim(to);
    if (!start || !goal) return null;
    if (inside) stands.push({ x: inside.x, y: inside.y });
    else if (start !== from) stands.push(start);
    if (!this.passes(start, start.face, goal) && !this.wayRound(start, goal, stands)) return null;
    if (goal !== to && goal.face !== null) stands.push({ x: goal.x, y: goal.y, face: goal.face });
    return stands;
  }

  /**
   * Straight into a gate or out of it: the first stance behind it in which the whole of it is inside, and a little
   * farther if there is room, so that it can turn by a little without its hooves on the sill.
   */
  behind(gate: Stance): Stance | null {
    const [c, s] = [Math.cos(gate.face), Math.sin(gate.face)];
    let inside: Stance | null = null;
    for (let far = 0; far < this.length + 0.4; far += LITTLE) {
      const at = { x: gate.x + c * far, y: gate.y + s * far, face: gate.face };
      const fits = this.fits(at.x, at.y, at.face);
      if (inside) return fits ? at : inside;
      if (fits) inside = at;
    }
    return inside;
  }

  /** The first stance behind a gate for whoever is in it and faces inwards; else null. */
  private throughIt(from: Stance, gate: Stance): Stance | null {
    if (Math.abs(shortWay(from.face, gate.face)) > ASKANCE || this.fits(from.x, from.y, from.face))
      return null;
    const [dx, dy] = [from.x - gate.x, from.y - gate.y];
    const [c, s] = [Math.cos(gate.face), Math.sin(gate.face)];
    if (Math.abs(dy * c - dx * s) > this.breadth) return null;
    const inside = this.behind(gate);
    return inside && dx * c + dy * s < apart(gate, inside) ? inside : null;
  }

  /** For whoever stands with its head over a trough: back from it, or turned the short way, until its head is clear. */
  private awayFromTheRim(from: Stance): Stance | null {
    const { x, y, face } = from;
    if (this.fits(x, y, face)) return from;
    for (let far = LITTLE; far < this.length; far += LITTLE) {
      const at = { x: x - Math.cos(face) * far, y: y - Math.sin(face) * far, face, back: true };
      if (this.fits(at.x, at.y, face)) return at;
    }
    for (let k = 1; k * PART < Math.PI; k++) {
      for (const by of [k * PART, -k * PART])
        if (this.fits(x, y, face + by)) return { x, y, face: face + by };
    }
    return null;
  }

  /** For whoever will hold its head over a trough: one step before that, already facing it. */
  private beforeTheRim(to: Goal): Goal | null {
    const { x, y, face } = to;
    if (face === null || this.fits(x, y, face)) return to;
    const trunk = behindTheHead({ x, y, heading: face, length: this.length, breadth: this.breadth });
    if (!this.floor.bears(trunk.x, trunk.y, face, trunk.length, trunk.breadth)) return null;
    for (let back = LITTLE; back < this.length; back += LITTLE) {
      const at = { x: x - Math.cos(face) * back, y: y - Math.sin(face) * back, face };
      if (this.fits(at.x, at.y, face)) return at;
    }
    return null;
  }

  /** Adds the stands of a way with turns; false where there is none. */
  private wayRound(from: Stance, to: Goal, stands: Stand[]): boolean {
    const path = this.search(from, to);
    if (!path) return false;
    const all: Goal[] = [from, ...path, to];
    const last = all.length - 1;
    let { face } = from;
    let here = 0;
    while (here < last) {
      const a = all[here] as Goal;
      // As far at one go as it can.
      let next = last;
      while (next > here + 1 && !this.passes(a, face, all[next] as Goal)) next--;
      const b = all[next] as Goal;
      if (next === here + 1 && (here > 0 ? isBehind(a, b) : !this.passes(a, face, b))) {
        // The search has found it no other way than backwards; and so on as far as that goes.
        while (here > 0 && next + 1 < last && isBehind(all[next] as Goal, all[next + 1] as Goal)) next++;
        const { x, y } = all[next] as Goal;
        face = Math.atan2(a.y - y, a.x - x);
        stands.push({ x, y, back: true });
      } else if (apart(a, b) >= SAME) {
        face = Math.atan2(b.y - a.y, b.x - a.x);
        if (next < last) stands.push({ x: b.x, y: b.y });
      } else if (b.face !== null) {
        face = b.face;
        if (next < last) stands.push({ x: a.x, y: a.y, face });
      }
      here = next;
    }
    return true;
  }

  /** What it can reach from there, to be asked for many places one after another. */
  from(start: Stance): (to: Stance) => boolean {
    let spent: Uint16Array | null = null;
    return (to) => {
      if (this.passes(start, start.face, to)) return true;
      spent ??= this.spread(start, null).spent;
      for (const { at } of this.round(backwards(to))) if (spent[at ^ BACK] !== NEVER) return true;
      return false;
    };
  }

  /** The way from cell to cell, in eighths of a turn, without the first and the last place. */
  private search(from: Stance, to: Goal): Stance[] | null {
    const { before, end } = this.spread(from, to);
    if (before[end] === -1) return null;
    const stances: Stance[] = [];
    for (let at = before[end] as number; at !== end; at = before[at] as number) {
      const { x, y } = this.middle(at >> 3);
      stances.unshift({ x, y, face: (at & 7) * EIGHTH });
    }
    return stances;
  }

  /**
   * Goes on from a stance to all others, the nearest first, or until it is at the goal; and tells what each has cost
   * and from which one it was come to. With a goal it looks first where a way would be the shortest if nothing stood
   * on it. `end` stands for the first place, from which the first ones are come to, and for the goal.
   */
  private spread(from: Stance, to: Goal | null): { spent: Uint16Array; before: Int32Array; end: number } {
    const { cols, rows } = this;
    const end = cols * rows * WAYS;
    const spent = new Uint16Array(end + 1).fill(NEVER);
    const before = new Int32Array(end + 1).fill(-1);
    const last = new Map<number, number>();
    if (to) for (const { at, cost } of this.round(backwards(to))) last.set(at ^ BACK, cost);
    const [ei, ej] = to ? this.nearest(to) : [0, 0];
    /** At least so much it still costs from a cell. */
    const still = (at: number): number => {
      if (!to || at === end) return 0;
      const cell = at >> 3;
      return asTheCrowFlies((cell % cols) - ei, Math.floor(cell / cols) - ej);
    };
    const ring: number[][] = Array.from({ length: RING }, () => []);
    let live = 0;
    const reach = (at: number, sum: number, by: number): void => {
      if (sum >= (spent[at] as number)) return;
      spent[at] = sum;
      before[at] = by;
      (ring[(sum + still(at)) % RING] as number[]).push(at);
      live++;
    };
    let sum = Number.POSITIVE_INFINITY;
    if (!to || last.size > 0) {
      const begin = (at: number, cost: number): void => {
        reach(at, cost, end);
        sum = Math.min(sum, cost + still(at));
      };
      for (const { at, cost } of this.round(from)) begin(at, cost);
      for (const { at, cost } of this.round(backwards(from))) begin(at ^ BACK, cost * BACKING);
    }
    for (; live > 0; sum++) {
      const due = ring[sum % RING] as number[];
      while (due.length > 0) {
        const at = due.pop() as number;
        live--;
        const now = spent[at] as number;
        if (now + still(at) !== sum) continue;
        if (at === end) return { spent, before, end };
        const finish = last.get(at);
        if (finish !== undefined) reach(end, now + finish, at);
        const cell = at >> 3;
        const k = at & 7;
        const ci = cell % cols;
        const cj = Math.floor(cell / cols);
        const i = ci + (EAST[k] as number);
        const j = cj + (SOUTH[k] as number);
        const cost = k & 1 ? ASKEW : STRAIGHT;
        if (i >= 0 && i < cols && j >= 0 && j < rows && this.stands(j * cols + i, k))
          reach(((j * cols + i) << 3) | k, now + cost, at);
        const [bi, bj] = [ci - (EAST[k] as number), cj - (SOUTH[k] as number)];
        if (bi >= 0 && bi < cols && bj >= 0 && bj < rows && this.stands(bj * cols + bi, k))
          reach(((bj * cols + bi) << 3) | k, now + cost * BACKING, at);
        for (let side = 0; side < 2; side++) {
          const ai = ci + (ASIDE_EAST[k * 2 + side] as number);
          const aj = cj + (ASIDE_SOUTH[k * 2 + side] as number);
          if (ai < 0 || ai >= cols || aj < 0 || aj >= rows) continue;
          const there = aj * cols + ai;
          if (this.stands(there, k) && this.slants(cell, there, k, side))
            reach((there << 3) | k, now + ASIDE, at);
        }
        for (const turned of [(k + 1) & 7, (k + 7) & 7])
          if (this.stands(cell, turned) && this.between(cell, k, turned))
            reach((cell << 3) | turned, now + TURN, at);
      }
    }
    return { spent, before, end };
  }

  /**
   * The stances of the search round about to which it can go straight from a place, once it has turned that way, and
   * what that costs. Backwards they are those from which it can come to that place.
   */
  private round(spot: Goal): { at: number; cost: number }[] {
    const { cols, rows } = this;
    const { per } = this.floor;
    const [ci, cj] = this.nearest(spot);
    const found: { at: number; cost: number }[] = [];
    const look = (i: number, j: number): void => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return;
      const cell = j * cols + i;
      const to = this.middle(cell);
      const on = apart(spot, to) < SAME ? (spot.face ?? 0) : Math.atan2(to.y - spot.y, to.x - spot.x);
      const k = Math.round(on / EIGHTH) & 7;
      if (!this.stands(cell, k) || !this.passes(spot, spot.face ?? on, { ...to, face: k * EIGHTH })) return;
      const turn = Math.abs(shortWay(spot.face ?? on, on)) + Math.abs(shortWay(on, k * EIGHTH));
      const cost = asTheCrowFlies(i - ci, j - cj) + Math.round((TURN * turn) / EIGHTH);
      found.push({ at: (cell << 3) | k, cost });
    };
    for (let j = -NEAR; j <= NEAR; j++) for (let i = -NEAR; i <= NEAR; i++) look(ci + i, cj + j);
    if (spot.face === null) return found;
    const [c, s] = [Math.cos(spot.face), Math.sin(spot.face)];
    for (let far = NEAR + 1; found.length === 0 && far <= AHEAD; far++) {
      const i = Math.floor(spot.x * per + c * far - this.inIt);
      const j = Math.floor(spot.y * per + s * far - this.inIt);
      for (const down of [0, 1]) for (const right of [0, 1]) look(i + right, j + down);
    }
    return found;
  }

  /** Where the search puts its middle in a cell. */
  private middle(cell: number): Point {
    const { floor, inIt } = this;
    return {
      x: ((cell % this.cols) + inIt) / floor.per,
      y: (Math.floor(cell / this.cols) + inIt) / floor.per,
    };
  }

  /** The column and the row of the cell whose middle, as the search has it, is the nearest to a point. */
  private nearest({ x, y }: Point): readonly [number, number] {
    const { floor, inIt } = this;
    return [Math.round(x * floor.per - inIt), Math.round(y * floor.per - inIt)];
  }

  /** Whether it has room in a cell, facing so. From behind it is as long as from before. */
  private stands(cell: number, k: number): boolean {
    return this.lies(cell, k & 3, (k & 3) * EIGHTH);
  }

  /** Whether it has room half-way from one of the eight ways to the next. */
  private between(cell: number, k: number, next: number): boolean {
    const low = ((next - k) & 7) === 1 ? k : next;
    return this.lies(cell, 4 + (low & 3), ((low & 3) + 0.5) * EIGHTH);
  }

  private lies(cell: number, n: number, face: number): boolean {
    const bit = 1 << n;
    if (((this.seen[cell] as number) & bit) === 0) {
      const { x, y } = this.middle(cell);
      this.note(cell, bit, this.fits(x, y, face));
    }
    return ((this.room[cell] as number) & bit) !== 0;
  }

  /** Whether it can go from one cell to that ahead of it and a little aside. Backwards it is the same way. */
  private slants(from: number, to: number, k: number, side: number): boolean {
    const cell = k < 4 ? from : to;
    const bit = 1 << (8 + (k & 3) * 2 + side);
    if (((this.seen[cell] as number) & bit) === 0)
      this.note(cell, bit, this.goes(this.middle(from), this.middle(to)));
    return ((this.room[cell] as number) & bit) !== 0;
  }

  private note(cell: number, bit: number, has: boolean): void {
    this.seen[cell] = (this.seen[cell] as number) | bit;
    if (has) this.room[cell] = (this.room[cell] as number) | bit;
  }
}

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** A place as somebody stands in it who has left it backwards. */
const backwards = (to: Goal): Goal => ({ ...to, face: to.face === null ? null : to.face + Math.PI });

/** Whether the one place lies behind somebody who stands in the other. */
const isBehind = ({ x, y, face }: Goal, b: Point): boolean =>
  face !== null && (b.x - x) * Math.cos(face) + (b.y - y) * Math.sin(face) < -SAME;

/** What it costs at least to get so many cells to the east or west and to the north or south. */
function asTheCrowFlies(across: number, down: number): number {
  const [i, j] = [Math.abs(across), Math.abs(down)];
  return STRAIGHT * Math.max(i, j) + (ASKEW - STRAIGHT) * Math.min(i, j);
}

/** From one way to face to another, by the short way round. */
function shortWay(from: number, to: number): number {
  const by = (to - from) % (Math.PI * 2);
  if (by > Math.PI) return by - Math.PI * 2;
  return by < -Math.PI ? by + Math.PI * 2 : by;
}

const known = new WeakMap<Floor, Map<string, Leeway>>();

/** The room that a body has on a floor. Those of nearly one size share it, measured by the largest of them. */
export function leewayOf(floor: Floor, { length, breadth }: Long): Leeway {
  const sizes = known.get(floor) ?? new Map<string, Leeway>();
  known.set(floor, sizes);
  const long = Math.ceil(length * 100) / 100;
  const broad = Math.ceil(breadth * 200) / 200;
  const key = `${long}x${broad}`;
  const leeway = sizes.get(key) ?? new Leeway(floor, long, broad);
  sizes.set(key, leeway);
  return leeway;
}

const onTheMap = ({ x, y }: Yard, stands: readonly Stand[]): readonly Stand[] =>
  stands.map((at) => ({ ...at, x: at.x + x, y: at.y + y }));

const inTheYard = ({ x, y }: Yard, at: Stance): Stance => ({ x: at.x - x, y: at.y - y, face: at.face });

/**
 * From one place of a yard to another: where it stands on the way, on the map; null where it has no way. By `gate` it
 * has just come in, perhaps with only a part of it.
 */
export function acrossTheYard(
  yard: Yard,
  size: Long,
  from: Stance,
  to: Goal,
  gate: Stance | null = null,
): readonly Stand[] | null {
  const goal = { x: to.x - yard.x, y: to.y - yard.y, face: to.face };
  const stands = leewayOf(yard.floor, size).way(inTheYard(yard, from), goal, gate && inTheYard(yard, gate));
  return stands && onTheMap(yard, stands);
}

/** From its gate to a place of the yard. */
export function intoTheYard(yard: Yard, size: Long, gate: Stance, to: Goal): readonly Stand[] | null {
  const leeway = leewayOf(yard.floor, size);
  const inside = leeway.behind(inTheYard(yard, gate));
  const stands = inside && leeway.way(inside, { x: to.x - yard.x, y: to.y - yard.y, face: to.face });
  return stands && onTheMap(yard, [{ x: inside.x, y: inside.y }, ...stands]);
}

/** To its gate; the last stand is behind the gate, facing out. */
export function outOfTheYard(yard: Yard, size: Long, from: Stance, gate: Stance): readonly Stand[] | null {
  const leeway = leewayOf(yard.floor, size);
  const by = inTheYard(yard, gate);
  const inside = leeway.behind(by);
  if (!inside) return null;
  const last = { x: inside.x, y: inside.y, face: gate.face + Math.PI };
  const stands = leeway.way(inTheYard(yard, from), last, by);
  return stands && onTheMap(yard, [...stands, last]);
}
