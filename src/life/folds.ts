// SPDX-License-Identifier: GPL-3.0-or-later
//
// The pen of a pasture, read off its two pictures (art/blender/models/food.py, `pasture`): the ground inside
// the fence, what stands on it, the trays of fodder and the way to the gate. Every beast lies down on clear
// ground, turned as it likes, and every night a little otherwise; none in the fence, on the fodder or in the way
// of the others.
import type { Building } from '../core/types';
import type { Being } from './being';
import { behindTheHead, gapBetween, type Lying } from './crowd';
import type { Spot } from './places';
import type { Dice } from './scatter';

/** All in tiles from the corner of the building. */
export interface Fold {
  /** The inside of the fence is a rounded oval: its middle and its two half axes. */
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
  /** What stands there, as rounds: the reed roof, the heap of fodder, the bowl and the jar, the way to the gate. */
  readonly full: readonly (readonly [x: number, y: number, r: number])[];
  /** The trays: the middle of each, and which way it lies in degrees. */
  readonly trays: readonly (readonly [x: number, y: number, turn: number])[];
  /** Before the gate, seen from inside. Whoever goes in or out comes by here and not through the fence. */
  readonly inner: readonly [x: number, y: number];
}

export const FOLDS: readonly Fold[] = [
  {
    x: 1.44,
    y: 1.24,
    rx: 1.2,
    ry: 0.94,
    full: [
      [1.62, 0.6, 0.24],
      [1.85, 0.6, 0.24],
      [2.08, 0.6, 0.24],
      [2.2, 0.98, 0.18],
      [2.06, 1.05, 0.13],
      [1.6, 1.86, 0.1],
      [1.74, 1.84, 0.06],
      [1.2, 2, 0.16],
    ],
    trays: [
      [0.62, 0.86, 80],
      [1, 0.62, 6],
    ],
    inner: [1.21, 2.04],
  },
  {
    x: 1.02,
    y: 1.3,
    rx: 0.86,
    ry: 1.02,
    full: [
      [0.74, 0.6, 0.24],
      [0.98, 0.6, 0.24],
      [1.22, 0.6, 0.24],
      [1.4, 0.62, 0.18],
      [0.98, 2.02, 0.1],
      [1.12, 2, 0.06],
      [1.5, 2.02, 0.18],
    ],
    trays: [
      [0.4, 1.24, 84],
      [1.56, 1.02, 100],
    ],
    inner: [1.5, 2.06],
  },
];

export const foldOf = (b: Building): Fold => FOLDS[(b.variant ?? 0) % FOLDS.length] as Fold;

/** A place to stand or lie for the night, and whether one has its mouth over a tray there. */
export interface Bed extends Spot {
  readonly fed: boolean;
}

/** Half the length and half the breadth of a tray. */
const TRAY = { long: 0.17, broad: 0.055 };
/** The fence with its posts, half as thick as this. */
const FENCE = 0.05;
/** So much clear ground every beast has round itself where there is room for it, and so often it looks for that. */
const CLEAR = 0.045;
const TRIES = 70;
/** In a full pen it goes on looking so often for any place at all in which it touches nobody. */
const MORE_TRIES = 1500;
/** One of the young that finds no room at its mother's flank lies so far from her at most, in tiles. */
const BY_HER = 0.9;
const TURN = Math.PI * 2;
/** How square the oval is: 2 would be a plain one. */
const POWER = 2.6;

/** Clear ground between a point and the fence. */
function toTheFence(fold: Fold, x: number, y: number): number {
  const dx = Math.abs(x - fold.x) / fold.rx;
  const dy = Math.abs(y - fold.y) / fold.ry;
  return (1 - (dx ** POWER + dy ** POWER) ** (1 / POWER)) * Math.min(fold.rx, fold.ry) - FENCE / 2;
}

/**
 * The least clear ground that a body has there; `at` is measured on the map. Below 0 it stands in something. As soon
 * as it is found to be no more than `enough`, it is not measured any further. Whoever is `fed` holds its head over a tray.
 */
export function roomInFold(
  b: Building,
  at: Lying,
  others: Iterable<Lying>,
  enough = Number.NEGATIVE_INFINITY,
  fed = false,
): number {
  const fold = foldOf(b);
  const [x, y] = [at.x - b.x, at.y - b.y];
  const [c, s] = [Math.cos(at.heading), Math.sin(at.heading)];
  const spine = Math.max(0, (at.length - at.breadth) / 2);
  let least = Number.POSITIVE_INFINITY;
  // The head and the tail, each with half the breadth round it.
  for (const end of [-spine, spine])
    least = Math.min(least, toTheFence(fold, x + c * end, y + s * end) - at.breadth / 2);
  if (least <= enough) return least;
  const { heading: way, length, breadth } = at;
  const body = { x, y, heading: way, length, breadth };
  for (const [fx, fy, r] of fold.full)
    least = Math.min(least, gapBetween(body, { x: fx, y: fy, heading: 0, length: r * 2, breadth: r * 2 }));
  const trunk = fed ? behindTheHead(body) : body;
  for (const [tx, ty, turn] of fold.trays) {
    const heading = (turn * Math.PI) / 180;
    const tray = { x: tx, y: ty, heading, length: TRAY.long * 2, breadth: TRAY.broad * 2 };
    least = Math.min(least, gapBetween(trunk, tray), gapBetween(tray, trunk));
  }
  for (const other of others) {
    if (least <= enough) return least;
    // The nearest point may be the head or the tail of either of the two.
    least = Math.min(least, gapBetween(at, other), gapBetween(other, at));
  }
  return least;
}

/** The body of somebody, wherever it is now. */
type Body = Pick<Lying, 'length' | 'breadth'>;

/** That body lying in another place. */
const lying = ({ length, breadth }: Body, x: number, y: number, heading: number): Lying => ({
  x,
  y,
  heading,
  length,
  breadth,
});

/** Of so many places the first with clear ground all round, or else the one with most of it; and how much it has. */
function clearest(
  b: Building,
  me: Body,
  others: readonly Lying[],
  draw: (k: number) => Spot,
  tries = TRIES,
): { bed: Bed; room: number } {
  const { x, y } = foldOf(b);
  let bed: Bed = { x: b.x + x, y: b.y + y, face: 0, fed: false };
  let room = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < tries && room < (k < TRIES ? CLEAR : 0); k++) {
    const at = draw(k);
    const its = roomInFold(b, lying(me, at.x, at.y, at.face), others, room);
    if (its <= room) continue;
    room = its;
    bed = { ...at, fed: false };
  }
  return { bed, room };
}

/** Clear ground for one more: beside its mother if it has one, or anywhere in the pen. The clearest there is when all is full. */
export function bedIn(b: Building, me: Body, others: readonly Lying[], dice: Dice, mother?: Lying): Bed {
  if (mother) {
    const least = (mother.breadth + me.breadth) / 2 + 0.04;
    const from = (way: number, far: number, askew: number): Spot => ({
      x: mother.x + Math.cos(way) * far,
      y: mother.y + Math.sin(way) * far,
      face: mother.heading + dice.between(-askew, askew),
    });
    // At the flank of its mother, not before her feet: if there is room, on the side away from the gate, so that she
    // need not step over it when she goes.
    const [ix, iy] = foldOf(b).inner;
    const left = mother.heading - Math.PI / 2;
    const far = Math.cos(left) * (b.x + ix - mother.x) + Math.sin(left) * (b.y + iy - mother.y) < 0 ? 0 : 1;
    for (const shares of [0, 0.5]) {
      const flank = clearest(b, me, others, (k) => {
        const side = dice.chance(shares) ? 1 - far : far;
        return from(left + side * Math.PI, least + 0.3 * Math.sqrt(dice.roll()) * (k / TRIES), 0.7);
      });
      if (flank.room >= 0) return flank.bed;
    }
    // Others lie there: then as near to her as there is room.
    const near = clearest(b, me, others, (k) =>
      from(dice.roll() * TURN, least + BY_HER * (k / TRIES), Math.PI),
    );
    if (near.room >= 0) return near.bed;
  }
  const { x, y, rx, ry } = foldOf(b);
  const anywhere = (): Spot => {
    const a = dice.roll() * TURN;
    const r = Math.sqrt(dice.roll());
    return {
      x: b.x + x + Math.cos(a) * r * rx,
      y: b.y + y + Math.sin(a) * r * ry,
      face: dice.roll() * TURN,
    };
  };
  return clearest(b, me, others, anywhere, MORE_TRIES).bed;
}

/** Before a tray, from the side on which there is room, a little askew; null when somebody or something is in the way. */
export function atTheTray(
  b: Building,
  k: number,
  me: Body & Pick<Being, 'mouth'>,
  others: readonly Lying[],
  dice: Dice,
): Bed | null {
  const fold = foldOf(b);
  const tray = fold.trays[k];
  if (!tray) return null;
  const [tx, ty, turn] = tray;
  const along = (turn * Math.PI) / 180;
  // Of its two sides the one towards the middle of the pen.
  const [nx, ny] = [-Math.sin(along), Math.cos(along)];
  const side = nx * (fold.x - tx) + ny * (fold.y - ty) > 0 ? 1 : -1;
  for (let n = 0; n < 6; n++) {
    const askew = dice.between(-0.35, 0.35);
    const face = Math.atan2(-ny * side, -nx * side) + askew;
    const slip = dice.between(-0.6, 0.6) * TRAY.long;
    // Its mouth well over the edge, and its knees outside when it lies down there.
    const far = me.mouth + 0.03;
    const x = b.x + tx + Math.cos(along) * slip - Math.cos(face) * far;
    const y = b.y + ty + Math.sin(along) * slip - Math.sin(face) * far;
    const room = roomInFold(b, lying(me, x, y, face), others, undefined, true);
    if (room >= 0) return { x, y, face, fed: true };
  }
  return null;
}
