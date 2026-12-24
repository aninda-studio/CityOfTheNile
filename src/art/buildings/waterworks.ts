// SPDX-License-Identifier: GPL-3.0-or-later
//
// Works that bring water or measure it: the well, the nilometer and the shaduf.
import type { BuildingSprite } from '../index';
import { PAL } from '../palette';
import { type ArtGroup, MAT, type Pen } from './kit';
import { drum, jar, mirrored, person, plot } from './parts';

/** Well: a round brick well-head with dark water in it, and the jar and rope used to draw from it. */
function well(p: Pen, s: BuildingSprite): void {
  const mx = mirrored(s.variant % 2 === 1, 1);
  const cx = mx(0.42);
  const base = 0.72;
  p.blob(0.5, 0.62, 0.47, 0.37, PAL.road);
  p.blob(cx + 0.12, base + 0.04, 0.36, 0.15, PAL.shade);
  drum(p, cx, base, 0.31, 0.15, 0.26, PAL.mudbrickLight, PAL.mudbrick);
  p.courses(cx - 0.31, base - 0.26 + 0.14, 0.62, 0.24, 2);
  p.oval(cx, base - 0.26, 0.21, 0.09, PAL.riverDeep);
  if (p.fine) p.line(cx - 0.1, base - 0.27, cx + 0.02, base - 0.27, PAL.shallows);
  // The rope runs from the jar's neck over the rim and down into the shaft.
  const jx = mx(0.85);
  const side = jx > cx ? 1 : -1;
  p.bend(jx, 0.7, cx + side * 0.34, 0.26, cx + side * 0.1, base - 0.27, PAL.ink, 1.2);
  jar(p, jx, 0.93, 0.24);
  if (s.variant % 3 !== 2) jar(p, mx(0.16), 0.95, 0.17);
}

/** How many steps of the nilometer's stair show above the water. */
const STEPS = 6;
const STEP_TONES = [
  PAL.mudbrickDark,
  PAL.mudbrickDark,
  PAL.mudbrick,
  PAL.mudbrick,
  PAL.mudbrickLight,
  PAL.mudbrickLight,
];

/** The gauge: a whitewashed pillar ruled in cubits, with the height of a good flood marked in red. */
function gauge(p: Pen, x: number, base: number, h: number): void {
  p.block(x, base - 0.1, 0.15, 0.1, h, PAL.white, PAL.plaster, true, false);
  if (p.t < 14) return;
  p.flat(x, base - h * 0.7, 0.15, 0.04, PAL.red);
  if (!p.fine) return;
  for (let i = 1; i < 8; i++) {
    const y = base - (h * i) / 8;
    p.line(x, y, x + (i % 2 ? 0.07 : 0.11), y, PAL.ink);
  }
}

/** Nilometer: a lined shaft with a stair going down into the river's water, and the gauge pillar. */
function nilometer(p: Pen, s: BuildingSprite): void {
  plot(p, 1, 2);
  p.rect(0.12, 0.3, 0.76, 1.58, PAL.plaster);
  const x = 0.22;
  const w = 0.56;
  p.flat(x, 0.4, w, 0.1, PAL.plasterShade);
  p.flat(x, 0.5, w, 0.44, PAL.river);
  if (p.fine) {
    p.line(x + 0.06, 0.62, x + 0.22, 0.62, PAL.foam);
    p.line(x + 0.3, 0.8, x + 0.48, 0.8, PAL.foam);
  }
  const depth = 0.84 / STEPS;
  for (let i = 0; i < STEPS; i++) {
    const y = 0.94 + i * depth;
    p.flat(x, y, w, depth, STEP_TONES[i] ?? PAL.mudbrick);
    if (p.t >= 14) p.line(x, y, x + w, y, PAL.ink);
  }
  // The river stands on the lowest step.
  p.flat(x, 0.94, w, depth * 0.6, PAL.flood);
  p.frame(x, 0.4, w, 1.38);
  gauge(p, 0.43, 0.74, 0.86);
  if (s.active) person(p, s.variant % 2 ? 0.16 : 0.84, 1.98, 0.3, s.variant + 11, s.variant % 2 ? 1 : -1);
}

/**
 * Shaduf: a long pole pivoted on a mud pillar, with a lump of mud at the short end to balance the
 * bucket on the long one. At rest the weight is down and the bucket hangs high over its channel.
 */
function shaduf(p: Pen, s: BuildingSprite): void {
  const mx = mirrored(s.variant % 2 === 1, 1);
  p.blob(0.5, 0.64, 0.47, 0.34, PAL.siltDry);
  p.rect(mx(0.05, 0.36), 0.64, 0.36, 0.24, PAL.riverLight);
  p.blob(mx(0.6) + 0.1, 0.8, 0.18, 0.07, PAL.shade);
  p.block(mx(0.48, 0.17), 0.64, 0.17, 0.14, 0.46, PAL.mudbrickLight, PAL.mudbrick, false);
  const bx = mx(0.14);
  const wx = mx(0.9);
  p.line(bx, 0, wx, 0.5, PAL.ink, 3);
  p.line(bx, 0, wx, 0.5, PAL.wood, 1.3);
  p.oval(wx, 0.52, 0.11, 0.1, PAL.mudbrickDark);
  p.line(bx, 0, bx, 0.44, PAL.ink);
  p.poly([bx - 0.075, 0.44, bx + 0.075, 0.44, bx + 0.05, 0.6, bx - 0.05, 0.6], MAT.terracotta);
  if (s.active) person(p, mx(0.34), 0.98, 0.3, s.variant + 12, mx(0) === 0 ? -1 : 1);
}

export const WATERWORKS: ArtGroup = {
  well: { draw: well, rise: 0.1 },
  nilometer: { draw: nilometer, rise: 0.25 },
  shaduf: { draw: shaduf, rise: 0.1 },
};
