// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the beasts of a yard stand and lie: on open floor that holds them from the muzzle to the tail, off the way
// to the door and off the places where somebody works, rather where one sees them than behind a wall; and else as
// chance has it, so that no two yards look alike.
import { gapBetween, type Lying } from '../crowd';
import type { Point, Yard } from '../floors';
import type { Spot } from '../places';
import { scatter } from '../scatter';

/** A place to stand and to lie down, and where fodder lies under the mouth of whoever stands there. */
export interface Bed extends Spot {
  readonly food: Point | null;
}

/** True measures in tiles. */
export interface Size {
  readonly length: number;
  readonly breadth: number;
}

/** How large the bundle is that one beast gets, against a whole armful for a herd. */
export const bundleFor = (size: Size): number => Math.min(0.75, 0.3 + size.length);
/** From the middle of a beast to that of the bundle over which it has its mouth. */
export const toTheBundle = (size: Size): number => size.length / 2 + 0.075 * bundleFor(size);

/** Tiles between the points that are looked at, and by how much each is moved by chance. */
const GRID = 0.125;
const LOOSE = 0.09;
/** Clear floor round a body, and round a bundle, in tiles. */
const ROUND_IT = 0.025;
/** So near to a door or to somebody's workplace nobody lies down; and so near where there is no room else. */
const OUT_OF_THE_WAY: readonly number[] = [0.32, 0.2];
/** Clear space between two beasts that lie in one yard. */
const BETWEEN = 0.03;
/** How much being hidden behind a wall counts against the throw of the dice. */
const HIDDEN = 0.9;
const WAYS_TO_TURN = 12;

/** Somebody who lies in a bed, for measuring how far it is to the next. */
export const inBed = ({ x, y, face }: Bed, { length, breadth }: Size): Lying => ({
  x,
  y,
  heading: face,
  length,
  breadth,
});

/** What is asked of the places. */
export interface Wants {
  /** So many at most. */
  readonly most: number;
  /** The first of them is to have room for fodder, where there is any. */
  readonly fed: boolean;
  /** The way in: the places have to be reached from there. */
  readonly gate: Point | null;
  /** Where nobody should be in the way: doors, and places where somebody works. */
  readonly busy: readonly Point[];
  /** Those who lie in the beds that are already given away. */
  readonly others?: readonly Lying[];
  /** The part of the yard that is meant, in tiles from its corner. */
  readonly within?: (x: number, y: number) => boolean;
}

/** Places for a beast in a yard, all of which can be walked to from its gate. */
export function bedsIn(yard: Yard, size: Size, seed: number, wants: Wants): Bed[] {
  // In a narrow yard people squeeze past.
  for (const far of OUT_OF_THE_WAY) {
    const beds = found(yard, size, seed, wants, far);
    if (beds.length > 0) return beds;
  }
  return [];
}

function found(yard: Yard, size: Size, seed: number, wants: Wants, far: number): Bed[] {
  const { floor, x: left, y: top } = yard;
  const { most, fed, gate, busy, others = [], within } = wants;
  const tries: { value: number; x: number; y: number; n: number }[] = [];
  let n = 0;
  for (let gy = GRID / 2; gy < floor.h; gy += GRID) {
    for (let gx = GRID / 2; gx < floor.w; gx += GRID) {
      n++;
      const x = gx + (scatter(seed, n, 1) - 0.5) * LOOSE;
      const y = gy + (scatter(seed, n, 2) - 0.5) * LOOSE;
      if (!floor.open(x, y) || (within && !within(x, y))) continue;
      if (busy.some((p) => Math.hypot(p.x - left - x, p.y - top - y) < far)) continue;
      tries.push({ value: scatter(seed, n) - HIDDEN * floor.hidden(x, y), x, y, n });
    }
  }
  tries.sort((a, b) => b.value - a.value);
  const beds: Bed[] = [];
  // A place where its fodder would not lie is taken only when there is no other.
  for (const withFood of fed ? [true, false] : [false]) {
    for (const { x, y, n } of tries) {
      if (beds.length >= most) break;
      const bed = turnedIn(yard, size, x, y, seed, n, withFood && beds.length === 0);
      if (!bed || beds.some((b) => meets(b, bed, size))) continue;
      const me = inBed(bed, size);
      if (others.some((o) => gapBetween(me, o) < BETWEEN)) continue;
      const from = beds[0] ?? gate;
      if (from && !floor.joined(from.x - left, from.y - top, x, y)) continue;
      beds.push(bed);
    }
  }
  return beds;
}

/** Lying there, turned as chance has it, or as there is room. */
function turnedIn(
  { floor, x: left, y: top }: Yard,
  size: Size,
  x: number,
  y: number,
  seed: number,
  n: number,
  fed: boolean,
): Bed | null {
  const length = size.length + 2 * ROUND_IT;
  const breadth = size.breadth + 2 * ROUND_IT;
  for (let k = 0; k < WAYS_TO_TURN; k++) {
    const face = (scatter(seed, n, 3) + k / WAYS_TO_TURN) * Math.PI * 2;
    if (!floor.holds(x, y, face, length, breadth)) continue;
    const spot = { x: left + x, y: top + y, face };
    if (!fed) return { ...spot, food: null };
    const far = toTheBundle(size);
    const fx = x + Math.cos(face) * far;
    const fy = y + Math.sin(face) * far;
    const round = 0.13 * bundleFor(size);
    if (floor.holds(fx, fy, face, 2 * round, 2 * round))
      return { ...spot, food: { x: left + fx, y: top + fy } };
  }
  return null;
}

/** Two places of the same beast lie at least its own length apart, and its fodder is not slept on. */
const meets = (a: Bed, b: Bed, { length }: Size): boolean =>
  Math.hypot(a.x - b.x, a.y - b.y) < length * 1.1 ||
  (a.food !== null && Math.hypot(a.food.x - b.x, a.food.y - b.y) < length * 0.8);
