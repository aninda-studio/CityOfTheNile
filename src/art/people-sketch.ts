// SPDX-License-Identifier: GPL-3.0-or-later
//
// A sketch is a handful of small shapes painted together with one outline round the lot, the way a
// figure in a wall painting has one firm contour and flat colours inside it. Walking figures, the crews
// of boats and the crowns of trees are all drawn this way: at the size of a phone's tile an outline
// round every limb would leave no room for colour.
//
// Shapes are written into one fixed buffer and painted in two passes: first every shape in the outline
// colour, grown by the outline's width; then every shape in its own colour. Nothing is allocated, so a
// frame with a hundred figures makes no work for the garbage collector. Drawing is not re-entrant: add
// the shapes of one group, call `paint`, then start the next group.
//
// The sketch knows nothing about units or direction. The caller sets the context's scale (for figures
// one unit is the figure's height, with y pointing up) and gives the outline's width in those units.
import type { Ctx2D } from './brush';
import { PAL } from './palette';

/** Material colours the shared palette does not carry; the values match the building kit's. */
export const WARE = {
  clay: '#c47c4e', // fired Nile clay
  clayDark: '#9c5c38',
  copper: '#cc7a42',
  copperDark: '#8f4a26',
} as const;

const LINE = 0;
const BEND = 1;
const QUAD = 2;
const OVAL = 3;
const LEAF = 4;

/** Numbers kept for one shape: up to four points, or a line's two ends and its width. */
const SIZE = 9;
/** Most shapes in one group; more than the busiest drawing uses. */
const ROOM = 64;

const shape = new Uint8Array(ROOM);
/** 1 for a detail that lies inside the group and takes no outline of its own. */
const bare = new Uint8Array(ROOM);
const nums = new Float64Array(ROOM * SIZE);
const tint: string[] = new Array<string>(ROOM).fill('');
let count = 0;

function put(
  kind: number,
  colour: string,
  inner: boolean,
  a: number,
  b: number,
  c = 0,
  d = 0,
  e = 0,
  f = 0,
  g = 0,
  h = 0,
): void {
  if (count >= ROOM) return;
  const at = count * SIZE;
  shape[count] = kind;
  bare[count] = inner ? 1 : 0;
  tint[count] = colour;
  nums[at] = a;
  nums[at + 1] = b;
  nums[at + 2] = c;
  nums[at + 3] = d;
  nums[at + 4] = e;
  nums[at + 5] = f;
  nums[at + 6] = g;
  nums[at + 7] = h;
  count++;
}

/** A straight stroke with round ends: a limb, a pole, a rope. */
export function line(x1: number, y1: number, x2: number, y2: number, w: number, colour: string): void {
  put(LINE, colour, false, x1, y1, x2, y2, w);
}

/** A curved stroke that bends towards (cx, cy): a bent arm, a branch, a yoke. */
export function bend(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  w: number,
  colour: string,
): void {
  put(BEND, colour, false, x1, y1, cx, cy, x2, y2, w);
}

/** A filled four-sided shape: a kilt, a basket, a brick. */
export function quad(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  x4: number,
  y4: number,
  colour: string,
): void {
  put(QUAD, colour, false, x1, y1, x2, y2, x3, y3, x4, y4);
}

/** A filled ellipse, turned by `turn` radians: a head, a jar, a lobe of foliage. */
export function oval(cx: number, cy: number, rx: number, ry: number, colour: string, turn = 0): void {
  put(OVAL, colour, false, cx, cy, rx, ry, turn);
}

/**
 * A filled leaf between two curves that share their ends: from (x1, y1) to (x2, y2), one edge bending
 * towards (ax, ay) and the other towards (bx, by). Palm fronds, fish, the blade of an oar.
 */
export function leaf(
  x1: number,
  y1: number,
  ax: number,
  ay: number,
  x2: number,
  y2: number,
  bx: number,
  by: number,
  colour: string,
): void {
  put(LEAF, colour, false, x1, y1, ax, ay, x2, y2, bx, by);
}

/** A thin line inside the group, without an outline: a cord, a weave, the joint between two bricks. */
export function tick(x1: number, y1: number, x2: number, y2: number, w: number, colour: string): void {
  put(LINE, colour, true, x1, y1, x2, y2, w);
}

/** A curved line inside the group, without an outline: the rib of a frond. */
export function rib(
  x1: number,
  y1: number,
  cx: number,
  cy: number,
  x2: number,
  y2: number,
  w: number,
  colour: string,
): void {
  put(BEND, colour, true, x1, y1, cx, cy, x2, y2, w);
}

/** A spot of colour inside the group, without an outline: a float on a net, a highlight on foliage. */
export function dab(cx: number, cy: number, rx: number, ry: number, colour: string, turn = 0): void {
  put(OVAL, colour, true, cx, cy, rx, ry, turn);
}

/** Builds the path of shape `i`; returns the stroke width for lines and 0 for filled shapes. */
function trace(c: Ctx2D, i: number): number {
  const at = i * SIZE;
  const a = nums[at] as number;
  const b = nums[at + 1] as number;
  const p = nums[at + 2] as number;
  const q = nums[at + 3] as number;
  const r = nums[at + 4] as number;
  const s = nums[at + 5] as number;
  const t = nums[at + 6] as number;
  const u = nums[at + 7] as number;
  c.beginPath();
  switch (shape[i]) {
    case LINE:
      c.moveTo(a, b);
      c.lineTo(p, q);
      return r;
    case BEND:
      c.moveTo(a, b);
      c.quadraticCurveTo(p, q, r, s);
      return t;
    case QUAD:
      c.moveTo(a, b);
      c.lineTo(p, q);
      c.lineTo(r, s);
      c.lineTo(t, u);
      c.closePath();
      return 0;
    case OVAL:
      c.ellipse(a, b, Math.max(1e-4, p), Math.max(1e-4, q), r, 0, Math.PI * 2);
      return 0;
    default:
      c.moveTo(a, b);
      c.quadraticCurveTo(p, q, r, s);
      c.quadraticCurveTo(t, u, a, b);
      c.closePath();
      return 0;
  }
}

/**
 * Paints the shapes added since the last call, with an outline `edge` units wide round the group, and
 * empties the buffer.
 */
export function paint(c: Ctx2D, edge: number, ink: string = PAL.ink): void {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = ink;
  c.fillStyle = ink;
  for (let i = 0; i < count; i++) {
    if (bare[i]) continue;
    const w = trace(c, i);
    c.lineWidth = w + edge * 2;
    if (w === 0) c.fill();
    c.stroke();
  }
  for (let i = 0; i < count; i++) {
    const w = trace(c, i);
    const colour = tint[i] as string;
    if (w === 0) {
      c.fillStyle = colour;
      c.fill();
    } else {
      c.strokeStyle = colour;
      c.lineWidth = w;
      c.stroke();
    }
  }
  count = 0;
}
