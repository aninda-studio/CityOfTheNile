// SPDX-License-Identifier: GPL-3.0-or-later
//
// The body every small figure shares: legs in one of two steps, a linen kilt over a bare chest, a robe
// or a woman's long strap dress, a head in profile with black hair, long or short, or a shaven crown.
// It is written into the sketch buffer
// (`people-sketch.ts`) in units of the figure's own height, with the feet on the ground at y = 0, y
// pointing up and x pointing the way the figure walks. The walkers in `people.ts` and the crews in
// `boats.ts` add their loads and arms round it.
import { PAL } from './palette';
import { bend, line, oval, quad, tick } from './people-sketch';

/** How a kind of figure is built and dressed. Lengths are in figure heights. */
export interface Build {
  /** Forward lean of the back, in radians. */
  lean: number;
  /** Half the distance between the feet at full stride. */
  stride: number;
  /** How far the feet trail behind the hips (someone straining at a rope). */
  trail: number;
  /** Height of the garment's hem above the ground: about 0.3 for a kilt, lower for a long skirt. */
  hem: number;
  /** The garment covers the chest too (a robe) rather than starting at the waist. */
  robe: boolean;
  /** Black hair; false for a shaven head. */
  hair: boolean;
  /** A woman: the garment is a long dress held up by a strap, and the hair falls to the shoulder. */
  dress?: boolean;
}

/** Where the last body's joints are, for hanging arms and loads on. */
export const joint = {
  /** Shoulder. */
  sx: 0,
  sy: 0,
  /** Centre of the head. */
  hx: 0,
  hy: 0,
  /** Top of the head. */
  top: 0,
};

const LEG = 0.085;
const ARM = 0.07;
const CHEST = 0.17;
const HEAD = 0.115;
const NECK = 0.135;
const HIP_Y = 0.4;
/** The body rides this much higher when the legs pass each other than at full stride. */
const BOB = 0.02;
const WAIST_UP = 0.1;
const BACK = 0.27;

function legs(b: Build, step: 0 | 1, x: number, hipY: number, skin: string): void {
  const mid = x - b.trail;
  if (step === 0) {
    line(x, hipY, mid - b.stride, 0.03, LEG, skin);
    line(x, hipY, mid + b.stride, 0.02, LEG, skin);
    return;
  }
  // Passing: one leg under the body, the other bent and lifted behind it.
  bend(x, hipY, mid + b.stride * 0.5, hipY * 0.55, mid - b.stride * 0.55, 0.09, LEG, skin);
  line(x, hipY, mid + b.stride * 0.15, 0.02, LEG, skin);
}

function garment(b: Build, step: 0 | 1, x: number, waistX: number, waistY: number): void {
  const flare = (b.hem < 0.25 ? 0.085 : 0.105) + (step === 0 ? b.stride * 0.3 : 0);
  const mid = x - b.trail * (1 - b.hem / HIP_Y);
  quad(waistX - 0.085, waistY, waistX + 0.085, waistY, mid + flare, b.hem, mid - flare, b.hem, PAL.kilt);
}

/** The stance worked out by `poise`, kept for `body`. */
const stance = { x: 0, hipY: 0, waistX: 0, waistY: 0, dx: 0, dy: 1 };

/**
 * Works out where the joints of a body standing at `x` are, in walking step 0 (full stride) or 1 (legs
 * passing), and notes them in `joint`. `bow` is extra lean for this moment (a farmer bringing the hoe
 * down). Call it before `body` when something has to be drawn behind the figure first.
 */
export function poise(b: Build, step: 0 | 1, x = 0, bow = 0): void {
  const lean = b.lean + bow;
  stance.x = x;
  stance.hipY = HIP_Y + (step === 1 ? BOB : 0);
  stance.dx = Math.sin(lean);
  stance.dy = Math.cos(lean);
  stance.waistX = x + stance.dx * WAIST_UP;
  stance.waistY = stance.hipY + stance.dy * WAIST_UP;
  joint.sx = stance.waistX + stance.dx * BACK;
  joint.sy = stance.waistY + stance.dy * BACK;
  // The head is carried more upright than the back.
  joint.hx = joint.sx + 0.025 + Math.sin(lean * 0.6) * NECK;
  joint.hy = joint.sy + Math.cos(lean * 0.6) * NECK;
  joint.top = joint.hy + HEAD;
}

/** Adds the body in the stance last set by `poise`: legs, chest, garment, head and hair. */
export function body(b: Build, step: 0 | 1, skin: string): void {
  const { x, hipY, waistX, waistY, dx, dy } = stance;
  legs(b, step, x, hipY, skin);
  const chestX = joint.sx - dx * 0.075;
  const chestY = joint.sy - dy * 0.075;
  line(waistX, waistY, chestX, chestY, CHEST, skin);
  garment(b, step, x, waistX, waistY);
  if (b.robe) line(waistX, waistY + 0.02, chestX - dx * 0.07, chestY - dy * 0.07, CHEST, PAL.kilt);
  if (b.dress) {
    // The dress begins under the arms and hangs from a strap; the shoulders and arms are bare.
    line(waistX, waistY + 0.02, chestX - dx * 0.055, chestY - dy * 0.055, CHEST, PAL.kilt);
    tick(chestX, chestY, joint.sx - 0.01, joint.sy, 0.05, PAL.kilt);
    // The long hair falls behind the neck to the shoulder.
    line(joint.hx - 0.06, joint.hy, joint.sx - 0.075, joint.sy - 0.05, 0.11, PAL.hair);
  }
  oval(joint.hx, joint.hy, HEAD, HEAD, skin);
  // Hair sits on the crown and the back of the head and leaves the face clear.
  if (b.hair) oval(joint.hx - 0.045, joint.hy + 0.04, HEAD * 0.78, HEAD * 0.8, PAL.hair);
}

/** Adds an arm from the shoulder to a hand at (x, y), bent a little at the elbow. */
export function arm(x: number, y: number, skin: string): void {
  const sx = joint.sx;
  const sy = joint.sy - 0.035;
  // The elbow hangs below and behind the straight line from shoulder to hand.
  bend(sx, sy, (sx + x) / 2 - 0.03, (sy + y) / 2 - 0.05, x, y, ARM, skin);
}

/** The outline's width in pixels for a figure on a map of the given tile size. */
export function figureEdge(tile: number): number {
  return Math.max(0.6, tile / 40);
}
