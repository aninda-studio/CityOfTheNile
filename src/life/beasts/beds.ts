// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the beasts of a yard stand and lie: on open floor that holds them from the muzzle to the tail, off the way
// to the door and off the places where somebody works, rather where one sees them than behind a wall; and else as
// chance has it, so that no two yards look alike.
import { gapBetween, type Lying } from '../crowd';
import type { Point, Yard } from '../floors';
import { type Leeway, leewayOf, type Stance } from '../leeway';
import type { Spot } from '../places';
import { scatter } from '../scatter';

/** A place to stand and to lie down, and where fodder lies under the mouth of whoever stands there. */
export interface Bed extends Spot {
  readonly food: Point | null;
  /** What the trough holds over which it has its mouth, if it has one there: nothing is laid down for it then. */
  readonly trough?: 'fodder' | 'water';
}

/** True measures in tiles, and how far before its middle it has its mouth when it eats. */
export interface Size {
  readonly length: number;
  readonly breadth: number;
  readonly mouth: number;
}

/** How large the bundle is that one beast gets, against a whole armful for a herd. */
export const bundleFor = (size: Size): number => Math.min(0.75, 0.3 + size.length);
/** So far from the middle of a whole armful is the mouth of whoever eats of it: over its nearer half. */
export const INTO_IT = 0.1;
/** From the middle of a beast to that of the bundle over which it has its mouth. */
export const toTheBundle = (size: Size): number => size.mouth + INTO_IT * bundleFor(size);

/** Tiles between the points that are looked at, and by how much each is moved by chance. */
const GRID = 0.125;
const LOOSE = 0.09;
/** Clear floor round a body, and round a bundle, in tiles. */
const ROUND_IT = 0.025;
/** The ways between the places are looked for as if by the largest of a kind, against the middling ones. */
const LARGEST = 1.07;
/** So near to a door or to somebody's workplace nobody lies down; and so near where there is no room else. */
const OUT_OF_THE_WAY: readonly number[] = [0.32, 0.2];
/** From an open fire to the skin of whoever lies there, and to its straw: a metre. */
const FROM_THE_FIRE = 0.22;
/** Clear space between two beasts that lie in one yard. */
const BETWEEN = 0.03;
/** How much being hidden behind a wall counts against the throw of the dice. */
const HIDDEN = 0.9;
const WAYS_TO_TURN = 12;

/** Somebody who lies in a bed, for measuring how far it is to the next. */
export const inBed = ({ x, y, face }: Bed, { length, breadth }: Omit<Size, 'mouth'>): Lying => ({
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
  readonly gate: Stance | null;
  /** It comes and goes by that gate every day, so the whole of its body has to go through. */
  readonly comes?: boolean;
  /** Where nobody should be in the way: doors, and places where somebody works. */
  readonly busy: readonly Point[];
  /** Hearths and ovens on its floor. */
  readonly fires?: readonly Point[];
  /** Those who lie in the beds that are already given away. */
  readonly others?: readonly Lying[];
  /** The part of the yard that is meant, in tiles from its corner. */
  readonly within?: (x: number, y: number) => boolean;
}

/** A point of a yard at which somebody might lie. */
interface Try {
  readonly x: number;
  readonly y: number;
  readonly n: number;
  readonly value: number;
  /** Tiles to the next door or workplace. */
  readonly clear: number;
  /** One bit for each way to turn: whether it has been measured, and whether there is room. Measuring takes time. */
  measured: number;
  room: number;
}

/** Places for a beast in a yard, all of which can be walked to from its gate. */
export function bedsIn(yard: Yard, size: Size, seed: number, wants: Wants): Bed[] {
  const tries = pointsOf(yard, seed, wants);
  // In a narrow yard people squeeze past.
  for (const far of OUT_OF_THE_WAY) {
    const beds = found(yard, size, seed, wants, tries, far);
    if (beds.length > 0) return beds;
  }
  return [];
}

/** The points of its open floor, the likeliest first. */
function pointsOf({ floor, x: left, y: top }: Yard, seed: number, { busy, within }: Wants): Try[] {
  const tries: Try[] = [];
  const least = OUT_OF_THE_WAY[OUT_OF_THE_WAY.length - 1];
  let n = 0;
  for (let gy = GRID / 2; gy < floor.h; gy += GRID) {
    for (let gx = GRID / 2; gx < floor.w; gx += GRID) {
      n++;
      const x = gx + (scatter(seed, n, 1) - 0.5) * LOOSE;
      const y = gy + (scatter(seed, n, 2) - 0.5) * LOOSE;
      if (!floor.open(x, y) || (within && !within(x, y))) continue;
      let clear = Number.POSITIVE_INFINITY;
      for (const p of busy) clear = Math.min(clear, Math.hypot(p.x - left - x, p.y - top - y));
      if (clear < least) continue;
      const value = scatter(seed, n) - HIDDEN * floor.hidden(x, y);
      tries.push({ x, y, n, value, clear, measured: 0, room: 0 });
    }
  }
  return tries.sort((a, b) => b.value - a.value);
}

function found(
  yard: Yard,
  size: Size,
  seed: number,
  { most, fed, gate, comes = false, fires = [], others = [] }: Wants,
  tries: readonly Try[],
  far: number,
): Bed[] {
  const { floor, x: left, y: top } = yard;
  const beds: Bed[] = [];
  const inYard = ({ x, y, face }: Stance): Stance => ({ x: x - left, y: y - top, face });
  const leeway = leewayOf(floor, { length: size.length * LARGEST, breadth: size.breadth * LARGEST });
  const inside = gate && comes ? leeway.behind(inYard(gate)) : null;
  if (gate && comes && !inside) return beds;
  let leads = inside ? thereAndBack(leeway, inside, true) : null;
  // A place where its fodder would not lie is taken only when there is no other.
  for (const withFood of fed ? [true, false] : [false]) {
    for (const at of tries) {
      if (beds.length >= most) break;
      if (at.clear < far) continue;
      const bed = turnedIn(yard, size, at, seed, withFood && beds.length === 0, fires);
      if (!bed || beds.some((b) => meets(b, bed, size))) continue;
      const me = inBed(bed, size);
      if (others.some((o) => gapBetween(me, o) < BETWEEN)) continue;
      if (gate && !comes && !floor.joined(gate.x - left, gate.y - top, at.x, at.y)) continue;
      if (leads && !leads(inYard(bed))) continue;
      // From the one to the others the whole of it walks.
      if (beds.length === 0 && most > 1) leads = thereAndBack(leeway, inYard(bed), false);
      beds.push(bed);
    }
  }
  return beds;
}

/** Whether a beast can walk from one place to others and back again; back to a gate it goes facing out. */
function thereAndBack(leeway: Leeway, from: Stance, gate: boolean): (to: Stance) => boolean {
  const there = leeway.from(from);
  const home = gate ? { ...from, face: from.face + Math.PI } : from;
  return (to) => there(to) && leeway.way(to, home) !== null;
}

/** Lying there, turned as chance has it, or as there is room. */
function turnedIn(
  { floor, x: left, y: top }: Yard,
  size: Size,
  at: Try,
  seed: number,
  fed: boolean,
  fires: readonly Point[],
): Bed | null {
  const { x, y } = at;
  const length = size.length + 2 * ROUND_IT;
  const breadth = size.breadth + 2 * ROUND_IT;
  const first = scatter(seed, at.n, 3);
  for (let k = 0; k < WAYS_TO_TURN; k++) {
    const face = (first + k / WAYS_TO_TURN) * Math.PI * 2;
    const bit = 1 << k;
    if ((at.measured & bit) === 0) {
      at.measured |= bit;
      const me = { x: left + x, y: top + y, heading: face, length: size.length, breadth: size.breadth };
      const cool = fires.every((fire) => gapBetween(me, spot(fire)) > FROM_THE_FIRE);
      if (cool && floor.holds(x, y, face, length, breadth)) at.room |= bit;
    }
    if ((at.room & bit) === 0) continue;
    const here = { x: left + x, y: top + y, face };
    if (!fed) return { ...here, food: null };
    const far = toTheBundle(size);
    const fx = x + Math.cos(face) * far;
    const fy = y + Math.sin(face) * far;
    const round = 0.13 * bundleFor(size);
    const food = { x: left + fx, y: top + fy };
    if (fires.some((fire) => Math.hypot(fire.x - food.x, fire.y - food.y) < FROM_THE_FIRE + round)) continue;
    if (floor.holds(fx, fy, face, 2 * round, 2 * round)) return { ...here, food };
  }
  return null;
}

/** A point, for measuring how far a body is from it. */
const spot = ({ x, y }: Point): Lying => ({ x, y, heading: 0, length: 0, breadth: 0 });

/** Two places of the same beast lie at least its own length apart, and its fodder is not slept on. */
const meets = (a: Bed, b: Bed, { length }: Size): boolean =>
  Math.hypot(a.x - b.x, a.y - b.y) < length * 1.1 ||
  (a.food !== null && Math.hypot(a.food.x - b.x, a.food.y - b.y) < length * 0.8);
