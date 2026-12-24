// SPDX-License-Identifier: GPL-3.0-or-later
//
// Pictures of the 21 goods and of the six paint tools for the interface. Each is drawn inside a square
// of `px` pixels with a small margin, from a few bold flat shapes with the house outline, so that it
// still reads at 24 pixels on a pale panel and on a dark one. No picture relies on colour alone: every
// good has its own outline (a sheaf, a fish, a jar, a collar), and the two stone blocks, the two
// timbers and the two fields differ in shape and marking as well as in tone.
//
// A good is shown as the thing itself. A paint tool is shown as a small square of ground with the
// work on it, in the tones the map uses for that work.
import type { GoodId } from '../core/types';
import type { Ctx2D } from './brush';
import { mix } from './ground-tones';
import { PAL } from './palette';
import { WARE } from './people-sketch';

export type ToolIconId = 'road' | 'grain-field' | 'flax-field' | 'dike' | 'canal' | 'erase';

const TAU = Math.PI * 2;
const PAPYRUS = '#eadfb4';
const BREAD = '#d9a55b';
const CEDAR = mix(PAL.wood, PAL.red, 0.5);
const GOLD_LIGHT = mix(PAL.gold, PAL.white, 0.45);
const COPPER_LIGHT = mix(WARE.copper, PAL.white, 0.3);
const COPPER_DARK = mix(WARE.copper, PAL.ink, 0.3);
const GRANITE_LIGHT = mix(PAL.granite, PAL.white, 0.25);

/** One icon being drawn: the context scaled so that the square is 1 by 1, and the outline's width. */
interface Kit {
  c: Ctx2D;
  px: number;
  /** Outline width in whole pixels, and in units of the square. */
  line: number;
  lw: number;
}

/** Fills the current path and gives it the outline. */
function ink(k: Kit, fill: string): void {
  k.c.fillStyle = fill;
  k.c.fill();
  k.c.lineWidth = k.lw;
  k.c.strokeStyle = PAL.ink;
  k.c.stroke();
}

/** An outlined polygon from x, y pairs. */
function poly(k: Kit, fill: string, ...pts: number[]): void {
  k.c.beginPath();
  k.c.moveTo(pts[0] ?? 0, pts[1] ?? 0);
  for (let i = 2; i + 1 < pts.length; i += 2) k.c.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
  k.c.closePath();
  ink(k, fill);
}

/** An outlined rectangle set on whole pixels, so that its edges stay sharp at 24 pixels. */
function block(k: Kit, x: number, y: number, w: number, h: number, fill: string): void {
  blockPath(k, x, y, w, h);
  ink(k, fill);
}

/** The path of a rectangle whose outline, of an odd or an even width, falls on whole pixels. */
function blockPath(k: Kit, x: number, y: number, w: number, h: number): void {
  const half = k.line % 2 === 1 ? 0.5 : 0;
  const snap = (v: number): number => (Math.round(v * k.px) + half) / k.px;
  const x0 = snap(x);
  const y0 = snap(y);
  k.c.beginPath();
  k.c.rect(x0, y0, snap(x + w) - x0, snap(y + h) - y0);
}

/** An outlined ellipse. */
function round(k: Kit, cx: number, cy: number, rx: number, ry: number, fill: string, turn = 0): void {
  k.c.beginPath();
  k.c.ellipse(cx, cy, rx, ry, turn, 0, TAU);
  ink(k, fill);
}

/** A thick outlined line with round ends: a stem, a handle, a log. */
function bar(k: Kit, x1: number, y1: number, x2: number, y2: number, w: number, fill: string): void {
  const c = k.c;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineWidth = w + k.lw * 2;
  c.strokeStyle = PAL.ink;
  c.stroke();
  c.lineWidth = w;
  c.strokeStyle = fill;
  c.stroke();
}

/** A plain line laid on a shape: a fold, a stalk, a tie. `w` is in outline widths. */
function mark(k: Kit, x1: number, y1: number, x2: number, y2: number, colour: string, w = 1): void {
  const c = k.c;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineWidth = k.lw * w;
  c.strokeStyle = colour;
  c.stroke();
}

/** A spot of colour laid on a shape. */
function dot(k: Kit, cx: number, cy: number, r: number, colour: string): void {
  k.c.beginPath();
  k.c.arc(cx, cy, r, 0, TAU);
  k.c.fillStyle = colour;
  k.c.fill();
}

/** Is there room for the second rank of detail (stalk lines, speckles, weave)? */
function roomy(k: Kit): boolean {
  return k.px >= 30;
}

// ---------------------------------------------------------------- food

/** Grain: a sheaf of cut barley, tied. */
function grain(k: Kit): void {
  poly(k, PAL.grainRipeDark, 0.33, 0.94, 0.67, 0.94, 0.57, 0.58, 0.43, 0.58);
  poly(k, PAL.grainRipe, 0.43, 0.62, 0.57, 0.62, 0.86, 0.3, 0.5, 0.18, 0.14, 0.3);
  const ears: readonly (readonly [number, number, number])[] = [
    [0.17, 0.28, -0.75],
    [0.32, 0.2, -0.38],
    [0.5, 0.17, 0],
    [0.68, 0.2, 0.38],
    [0.83, 0.28, 0.75],
  ];
  for (const [x, y, turn] of ears) round(k, x, y, 0.07, 0.115, PAL.grainRipe, turn);
  if (roomy(k)) {
    mark(k, 0.47, 0.56, 0.33, 0.3, PAL.grainRipeDark);
    mark(k, 0.5, 0.56, 0.5, 0.28, PAL.grainRipeDark);
    mark(k, 0.53, 0.56, 0.67, 0.3, PAL.grainRipeDark);
  }
  block(k, 0.4, 0.55, 0.2, 0.09, PAL.red);
}

/** Fish: a Nile perch in profile. */
function fish(k: Kit): void {
  const c = k.c;
  poly(k, PAL.riverLight, 0.3, 0.36, 0.44, 0.17, 0.62, 0.3, 0.58, 0.42);
  poly(k, PAL.riverLight, 0.66, 0.5, 0.93, 0.24, 0.86, 0.5, 0.93, 0.76);
  c.beginPath();
  c.moveTo(0.07, 0.52);
  c.quadraticCurveTo(0.36, 0.14, 0.74, 0.5);
  c.quadraticCurveTo(0.36, 0.9, 0.07, 0.52);
  c.closePath();
  ink(k, PAL.shallows);
  // A pale belly under a darker back.
  c.save();
  c.clip();
  c.fillStyle = PAL.foam;
  c.fillRect(0, 0.6, 1, 0.4);
  c.restore();
  c.beginPath();
  c.moveTo(0.07, 0.52);
  c.quadraticCurveTo(0.36, 0.14, 0.74, 0.5);
  c.quadraticCurveTo(0.36, 0.9, 0.07, 0.52);
  c.lineWidth = k.lw;
  c.strokeStyle = PAL.ink;
  c.stroke();
  dot(k, 0.23, 0.47, Math.max(0.035, k.lw * 0.8), PAL.ink);
  if (roomy(k)) mark(k, 0.34, 0.4, 0.36, 0.62, PAL.riverDeep);
}

/** Vegetables: a head of tall lettuce and an onion with its green shoots. */
function vegetables(k: Kit): void {
  round(k, 0.25, 0.46, 0.13, 0.36, PAL.leaf, -0.22);
  round(k, 0.47, 0.44, 0.12, 0.36, PAL.leaf, 0.2);
  round(k, 0.36, 0.52, 0.13, 0.36, PAL.shoot);
  mark(k, 0.36, 0.26, 0.36, 0.84, PAL.leafDark);
  bar(k, 0.7, 0.6, 0.64, 0.22, 0.07, PAL.leaf);
  bar(k, 0.74, 0.6, 0.88, 0.28, 0.07, PAL.leaf);
  round(k, 0.72, 0.74, 0.18, 0.17, PAL.plaster);
  if (roomy(k)) {
    mark(k, 0.66, 0.66, 0.64, 0.82, PAL.plasterShade);
    mark(k, 0.78, 0.66, 0.8, 0.82, PAL.plasterShade);
  }
}

/** Meat: a haunch of beef, as it lies on an offering table. */
function meat(k: Kit): void {
  const c = k.c;
  bar(k, 0.7, 0.66, 0.84, 0.82, 0.1, PAL.plaster);
  round(k, 0.87, 0.8, 0.055, 0.055, PAL.plaster);
  round(k, 0.82, 0.87, 0.055, 0.055, PAL.plaster);
  c.beginPath();
  c.moveTo(0.1, 0.4);
  c.quadraticCurveTo(0.1, 0.1, 0.42, 0.12);
  c.quadraticCurveTo(0.72, 0.14, 0.74, 0.44);
  c.lineTo(0.8, 0.62);
  c.lineTo(0.66, 0.74);
  c.quadraticCurveTo(0.4, 0.78, 0.22, 0.66);
  c.quadraticCurveTo(0.1, 0.56, 0.1, 0.4);
  c.closePath();
  ink(k, PAL.red);
  // The cut face, paler, with the bone in it.
  round(k, 0.36, 0.4, 0.15, 0.13, mix(PAL.red, PAL.white, 0.35), -0.3);
  dot(k, 0.36, 0.4, 0.045, PAL.plaster);
}

/** Dates: a hanging cluster, some still yellow. */
function dates(k: Kit): void {
  bar(k, 0.5, 0.08, 0.5, 0.3, 0.05, PAL.thatchDark);
  const fruit: readonly (readonly [number, number, string])[] = [
    [0.36, 0.38, PAL.red],
    [0.64, 0.38, PAL.yellow],
    [0.22, 0.57, PAL.yellow],
    [0.5, 0.56, PAL.redDeep],
    [0.78, 0.57, PAL.red],
    [0.36, 0.76, PAL.redDeep],
    [0.64, 0.76, PAL.red],
  ];
  for (const [x, y, colour] of fruit) round(k, x, y, 0.1, 0.13, colour);
}

/** Rations: a loaf of bread and a jar of beer under its clay stopper. */
function rations(k: Kit): void {
  const c = k.c;
  poly(k, PAL.siltDry, 0.55, 0.24, 0.79, 0.24, 0.72, 0.08, 0.62, 0.08);
  c.beginPath();
  c.moveTo(0.56, 0.24);
  c.bezierCurveTo(0.36, 0.42, 0.44, 0.9, 0.67, 0.9);
  c.bezierCurveTo(0.9, 0.9, 0.97, 0.42, 0.78, 0.24);
  c.closePath();
  ink(k, WARE.clay);
  c.beginPath();
  c.moveTo(0.06, 0.9);
  c.bezierCurveTo(0.06, 0.48, 0.58, 0.48, 0.58, 0.9);
  c.closePath();
  ink(k, BREAD);
  mark(k, 0.2, 0.7, 0.28, 0.8, PAL.mudbrickDark);
  mark(k, 0.36, 0.68, 0.44, 0.78, PAL.mudbrickDark);
}

// ---------------------------------------------------------------- materials

/** Reeds: a cut bundle, tied twice. */
function reeds(k: Kit): void {
  poly(k, PAL.reed, 0.08, 0.76, 0.24, 0.92, 0.92, 0.28, 0.94, 0.12, 0.84, 0.16, 0.86, 0.04, 0.72, 0.1);
  if (roomy(k)) mark(k, 0.2, 0.8, 0.82, 0.18, PAL.marshDark);
  poly(k, PAL.thatch, 0.26, 0.58, 0.42, 0.74, 0.5, 0.66, 0.34, 0.5);
  poly(k, PAL.thatch, 0.52, 0.32, 0.68, 0.48, 0.76, 0.4, 0.6, 0.24);
}

/** Mud bricks: three in a stack, their tops lighter. */
function mudbrick(k: Kit): void {
  const brick = (x: number, y: number): void => {
    block(k, x, y, 0.42, 0.3, PAL.mudbrick);
    block(k, x, y, 0.42, 0.1, PAL.mudbrickLight);
  };
  brick(0.07, 0.58);
  brick(0.51, 0.58);
  brick(0.29, 0.28);
  if (!roomy(k)) return;
  mark(k, 0.16, 0.76, 0.24, 0.76, PAL.mudbrickDark);
  mark(k, 0.66, 0.8, 0.76, 0.8, PAL.mudbrickDark);
  mark(k, 0.42, 0.48, 0.52, 0.48, PAL.mudbrickDark);
}

/** Wood: three short logs of local timber, stacked. */
function wood(k: Kit): void {
  const log = (x: number, y: number, len: number): void => {
    bar(k, x, y, x + len, y, 0.2, PAL.wood);
    round(k, x + len, y, 0.07, 0.1, PAL.mudbrickLight);
    if (roomy(k)) mark(k, x + 0.04, y - 0.03, x + len * 0.55, y - 0.03, PAL.woodDark);
  };
  log(0.18, 0.78, 0.62);
  log(0.2, 0.54, 0.52);
  log(0.3, 0.3, 0.46);
}

/** Limestone: a pale dressed block, wider than it is high. */
function limestone(k: Kit): void {
  block(k, 0.08, 0.4, 0.84, 0.46, PAL.limestoneShade);
  block(k, 0.08, 0.2, 0.84, 0.2, PAL.limestone);
  if (!roomy(k)) return;
  const tooling = mix(PAL.limestoneShade, PAL.inkSoft, 0.3);
  mark(k, 0.2, 0.54, 0.28, 0.62, tooling);
  mark(k, 0.46, 0.66, 0.54, 0.74, tooling);
  mark(k, 0.7, 0.52, 0.78, 0.6, tooling);
}

/** Granite: a red block, rough-hewn and speckled. */
function granite(k: Kit): void {
  poly(k, PAL.granite, 0.14, 0.42, 0.86, 0.4, 0.9, 0.88, 0.1, 0.88);
  poly(k, GRANITE_LIGHT, 0.24, 0.16, 0.74, 0.12, 0.86, 0.4, 0.14, 0.42);
  const r = Math.max(0.03, k.lw * 0.7);
  dot(k, 0.3, 0.58, r, PAL.graniteDark);
  dot(k, 0.52, 0.72, r, PAL.graniteDark);
  dot(k, 0.72, 0.56, r, PAL.graniteDark);
  dot(k, 0.46, 0.28, r, PAL.graniteDark);
  if (!roomy(k)) return;
  dot(k, 0.38, 0.76, r * 0.8, PAL.white);
  dot(k, 0.62, 0.6, r * 0.8, PAL.white);
  dot(k, 0.78, 0.76, r, PAL.graniteDark);
  dot(k, 0.22, 0.74, r, PAL.graniteDark);
}

/**
 * Copper: a plain rough lump of smelted metal with a smaller piece beside it. No cast shape is shown:
 * the "oxhide" ingot drawn here before is known only from a shipwreck of the late fourteenth century
 * BC, far later than most of the game.
 */
function copper(k: Kit): void {
  const c = k.c;
  // The small piece, behind and to the right.
  c.beginPath();
  c.moveTo(0.62, 0.84);
  c.quadraticCurveTo(0.6, 0.62, 0.76, 0.6);
  c.quadraticCurveTo(0.93, 0.62, 0.92, 0.84);
  c.closePath();
  ink(k, COPPER_DARK);
  // The lump: flat where it lay in the hearth, uneven above.
  c.beginPath();
  c.moveTo(0.08, 0.84);
  c.quadraticCurveTo(0.04, 0.56, 0.2, 0.42);
  c.quadraticCurveTo(0.3, 0.26, 0.46, 0.3);
  c.quadraticCurveTo(0.62, 0.2, 0.7, 0.4);
  c.quadraticCurveTo(0.82, 0.58, 0.78, 0.84);
  c.closePath();
  ink(k, WARE.copper);
  // Light on its shoulder, and the pits left by the slag.
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0.2, 0.56);
  c.quadraticCurveTo(0.26, 0.4, 0.42, 0.4);
  c.lineWidth = Math.max(k.lw * 1.4, 0.06);
  c.strokeStyle = COPPER_LIGHT;
  c.stroke();
  if (!roomy(k)) return;
  const r = Math.max(0.025, k.lw * 0.6);
  dot(k, 0.56, 0.5, r, COPPER_DARK);
  dot(k, 0.4, 0.66, r, COPPER_DARK);
  dot(k, 0.64, 0.7, r * 0.8, COPPER_DARK);
}

// ---------------------------------------------------------------- made goods

/** Pottery: a red jar with a blackened top, the oldest fine ware of the valley. */
function pottery(k: Kit): void {
  const c = k.c;
  const body = (): void => {
    c.beginPath();
    c.moveTo(0.37, 0.2);
    c.bezierCurveTo(0.04, 0.36, 0.14, 0.92, 0.5, 0.92);
    c.bezierCurveTo(0.86, 0.92, 0.96, 0.36, 0.63, 0.2);
    c.closePath();
  };
  body();
  ink(k, WARE.clay);
  c.save();
  c.clip();
  c.fillStyle = PAL.black;
  c.fillRect(0, 0, 1, 0.37);
  c.restore();
  body();
  c.lineWidth = k.lw;
  c.strokeStyle = PAL.ink;
  c.stroke();
  poly(k, PAL.black, 0.3, 0.08, 0.7, 0.08, 0.64, 0.21, 0.36, 0.21);
  mark(k, 0.3, 0.52, 0.34, 0.74, mix(WARE.clay, PAL.white, 0.4), 1.4);
}

/** Flax: three stems in blue flower. */
function flax(k: Kit): void {
  bar(k, 0.5, 0.9, 0.22, 0.34, 0.055, PAL.leaf);
  bar(k, 0.5, 0.9, 0.78, 0.34, 0.055, PAL.leaf);
  bar(k, 0.5, 0.9, 0.5, 0.26, 0.055, PAL.leaf);
  block(k, 0.4, 0.72, 0.2, 0.09, PAL.thatch);
  const flower = (x: number, y: number): void => {
    round(k, x, y, 0.135, 0.135, PAL.flaxFlower);
    dot(k, x, y, 0.045, PAL.yellow);
  };
  flower(0.2, 0.3);
  flower(0.8, 0.3);
  flower(0.5, 0.2);
}

/** Linen: a bolt of white cloth folded three times, with a blue stripe woven near its edge. */
function linen(k: Kit): void {
  const c = k.c;
  const fold = (y0: number, y1: number, right: number): void => {
    const ym = (y0 + y1) / 2;
    c.beginPath();
    c.moveTo(right, y0);
    c.lineTo(0.2, y0);
    c.quadraticCurveTo(0.07, y0, 0.07, ym);
    c.quadraticCurveTo(0.07, y1, 0.2, y1);
    c.lineTo(right, y1);
    c.closePath();
    ink(k, PAL.linen);
    mark(k, right - 0.1, y0 + 0.04, right - 0.1, y1 - 0.04, PAL.blue, 1.4);
    if (roomy(k)) mark(k, 0.2, ym, right - 0.2, ym, PAL.plasterShade);
  };
  fold(0.62, 0.86, 0.93);
  fold(0.4, 0.64, 0.87);
  fold(0.18, 0.42, 0.81);
}

/** Papyrus: a roll, tied, with the end of the sheet hanging loose. */
function papyrus(k: Kit): void {
  poly(k, PAPYRUS, 0.12, 0.44, 0.46, 0.44, 0.46, 0.84, 0.16, 0.9);
  bar(k, 0.21, 0.36, 0.79, 0.36, 0.28, PAPYRUS);
  round(k, 0.81, 0.36, 0.07, 0.14, PAL.sandLight);
  dot(k, 0.81, 0.36, Math.max(0.03, k.lw * 0.7), PAL.inkSoft);
  block(k, 0.5, 0.2, 0.1, 0.32, PAL.red);
}

/** Tools: a copper chisel and an adze, crossed. */
function tools(k: Kit): void {
  // The adze: a copper blade lashed to a bent wooden haft.
  bar(k, 0.86, 0.88, 0.32, 0.22, 0.09, PAL.wood);
  bar(k, 0.32, 0.2, 0.13, 0.5, 0.11, WARE.copper);
  if (roomy(k)) mark(k, 0.26, 0.22, 0.36, 0.3, PAL.thatch, 1.4);
  // The chisel: a wooden handle and a copper blade.
  bar(k, 0.5, 0.52, 0.82, 0.18, 0.08, WARE.copper);
  bar(k, 0.14, 0.88, 0.48, 0.54, 0.14, PAL.wood);
}

/** Jewellery: a broad collar of gold and coloured beads. */
function jewellery(k: Kit): void {
  const c = k.c;
  const cx = 0.5;
  const cy = 0.46;
  // The collar lies open: most of a ring, with the gap for the neck at the top.
  const from = -0.5;
  const to = Math.PI + 0.5;
  c.beginPath();
  c.arc(cx, cy, 0.42, from, to);
  c.arc(cx, cy, 0.15, to, from, true);
  c.closePath();
  ink(k, PAL.gold);
  const band = (r: number, w: number, colour: string): void => {
    c.beginPath();
    c.arc(cx, cy, r, from + 0.1, to - 0.1);
    c.lineCap = 'butt';
    c.lineWidth = w;
    c.strokeStyle = colour;
    c.stroke();
  };
  band(0.325, 0.075, PAL.turquoise);
  band(0.235, 0.055, PAL.red);
  // The two cords that tie behind the neck.
  mark(k, 0.26, 0.3, 0.42, 0.1, PAL.ink, 1.2);
  mark(k, 0.74, 0.3, 0.58, 0.1, PAL.ink, 1.2);
  if (!roomy(k)) return;
  // Drop beads along the outer edge.
  for (let i = 0; i < 9; i++) {
    const a = 0.1 + (i * (Math.PI - 0.2)) / 8;
    dot(k, cx + Math.cos(a) * 0.39, cy + Math.sin(a) * 0.39, 0.018, PAL.blue);
  }
}

// ---------------------------------------------------------------- from afar

/** Cedar: one long trunk from the mountains of the north, trimmed, with the stubs of its boughs. */
function cedar(k: Kit): void {
  bar(k, 0.42, 0.56, 0.32, 0.36, 0.07, CEDAR);
  bar(k, 0.6, 0.46, 0.72, 0.64, 0.07, CEDAR);
  bar(k, 0.19, 0.78, 0.8, 0.28, 0.2, CEDAR);
  round(k, 0.82, 0.27, 0.075, 0.115, PAL.mudbrickLight, 0.66);
  if (!roomy(k)) return;
  mark(k, 0.24, 0.7, 0.66, 0.36, PAL.redDeep);
  dot(k, 0.82, 0.27, 0.025, PAL.wood);
}

/** Incense: lumps of resin in a bowl, with a wisp of smoke. */
function incense(k: Kit): void {
  const c = k.c;
  const wisp = (w: number, colour: string): void => {
    c.beginPath();
    c.moveTo(0.5, 0.38);
    c.bezierCurveTo(0.28, 0.3, 0.72, 0.22, 0.52, 0.11);
    c.lineCap = 'round';
    c.lineWidth = w;
    c.strokeStyle = colour;
    c.stroke();
  };
  wisp(0.05 + k.lw * 2, PAL.ink);
  wisp(0.05, PAL.plaster);
  round(k, 0.34, 0.54, 0.11, 0.1, PAL.yellow);
  round(k, 0.64, 0.53, 0.12, 0.11, PAL.sandLight);
  round(k, 0.49, 0.46, 0.11, 0.1, PAL.yellow);
  c.beginPath();
  c.moveTo(0.1, 0.58);
  c.lineTo(0.9, 0.58);
  c.quadraticCurveTo(0.86, 0.92, 0.5, 0.92);
  c.quadraticCurveTo(0.14, 0.92, 0.1, 0.58);
  c.closePath();
  ink(k, PAL.blue);
  if (roomy(k)) mark(k, 0.22, 0.68, 0.78, 0.68, PAL.turquoise, 1.2);
}

/** Gold: three ring ingots, the form in which it came down the river from Nubia. */
function gold(k: Kit): void {
  const c = k.c;
  const ring = (x: number, y: number): void => {
    c.beginPath();
    c.arc(x, y, 0.16, 0, TAU);
    c.lineWidth = 0.11 + k.lw * 2;
    c.strokeStyle = PAL.ink;
    c.stroke();
    c.lineWidth = 0.11;
    c.strokeStyle = PAL.gold;
    c.stroke();
    c.beginPath();
    c.arc(x, y, 0.17, Math.PI * 1.05, Math.PI * 1.55);
    c.lineCap = 'round';
    c.lineWidth = Math.max(k.lw, 0.035);
    c.strokeStyle = GOLD_LIGHT;
    c.stroke();
  };
  ring(0.3, 0.68);
  ring(0.7, 0.68);
  ring(0.5, 0.33);
}

// ---------------------------------------------------------------- paint tools

/** Runs `draw` clipped to the square of ground, then renews the square's outline over it. */
function onGround(k: Kit, fill: string, draw: () => void): void {
  const c = k.c;
  block(k, 0.08, 0.08, 0.84, 0.84, fill);
  c.save();
  c.clip();
  draw();
  c.restore();
  blockPath(k, 0.08, 0.08, 0.84, 0.84);
  c.lineWidth = k.lw;
  c.strokeStyle = PAL.ink;
  c.stroke();
}

/** Road: a pale track of trodden earth winding across the dark plain. */
function road(k: Kit): void {
  const c = k.c;
  const track = (w: number, colour: string): void => {
    c.beginPath();
    c.moveTo(0.0, 0.74);
    c.bezierCurveTo(0.42, 0.74, 0.5, 0.3, 1.0, 0.28);
    c.lineWidth = w;
    c.strokeStyle = colour;
    c.stroke();
  };
  onGround(k, PAL.siltDry, () => {
    track(0.34, PAL.roadEdge);
    track(0.24, PAL.road);
    if (roomy(k)) track(0.05, PAL.sandLight);
  });
}

/** Grain field: tilled black land with ripe rows, toothed with ears. */
function grainField(k: Kit): void {
  onGround(k, PAL.silt, () => {
    const c = k.c;
    for (const y of [0.3, 0.52, 0.74]) {
      c.fillStyle = PAL.grainRipe;
      c.fillRect(0.14, y - 0.04, 0.72, 0.1);
      c.beginPath();
      for (let x = 0.16; x < 0.84; x += 0.14) {
        c.moveTo(x, y - 0.03);
        c.lineTo(x + 0.06, y - 0.12);
        c.lineTo(x + 0.12, y - 0.03);
      }
      c.fill();
      c.fillStyle = PAL.grainRipeDark;
      c.fillRect(0.14, y + 0.04, 0.72, 0.03);
    }
  });
}

/** Flax field: tilled black land with green rows in blue flower. */
function flaxField(k: Kit): void {
  onGround(k, PAL.silt, () => {
    const c = k.c;
    for (const y of [0.3, 0.52, 0.74]) {
      c.fillStyle = PAL.leaf;
      c.fillRect(0.14, y - 0.01, 0.72, 0.07);
      for (let x = 0.22; x < 0.84; x += 0.19) dot(k, x, y - 0.03, 0.065, PAL.flaxFlower);
    }
  });
}

/** Dike: a bank of earth with the flood standing against its north side and dry ground to the south. */
function dike(k: Kit): void {
  onGround(k, PAL.siltDry, () => {
    const c = k.c;
    c.fillStyle = PAL.riverLight;
    c.fillRect(0, 0, 1, 0.4);
    c.strokeStyle = PAL.foam;
    c.lineWidth = k.lw;
    c.beginPath();
    c.moveTo(0.2, 0.24);
    c.lineTo(0.28, 0.19);
    c.lineTo(0.36, 0.24);
    c.lineTo(0.44, 0.19);
    c.moveTo(0.58, 0.3);
    c.lineTo(0.66, 0.25);
    c.lineTo(0.74, 0.3);
    c.stroke();
    block(k, 0.0, 0.36, 1.0, 0.34, PAL.siltPale);
    c.fillStyle = PAL.mudbrickLight;
    c.fillRect(0, 0.4, 1, 0.12);
    // The south face is hatched, as on the map.
    for (let x = 0.16; x < 0.9; x += 0.14) mark(k, x, 0.56, x - 0.03, 0.66, PAL.inkSoft);
  });
}

/** Canal: a cut full of water between two banks of spoil. */
function canal(k: Kit): void {
  onGround(k, PAL.silt, () => {
    const c = k.c;
    block(k, 0.26, 0.0, 0.48, 1.0, PAL.siltPale);
    block(k, 0.36, 0.0, 0.28, 1.0, PAL.riverLight);
    c.strokeStyle = PAL.foam;
    c.lineWidth = k.lw;
    c.lineJoin = 'round';
    c.beginPath();
    for (const y of [0.3, 0.62]) {
      c.moveTo(0.42, y);
      c.lineTo(0.47, y - 0.05);
      c.lineTo(0.53, y);
      c.lineTo(0.58, y - 0.05);
    }
    c.stroke();
  });
}

/** Erase: a cross in red ochre, the mark a scribe strikes through an entry with. */
function erase(k: Kit): void {
  const c = k.c;
  const strokes = (w: number, colour: string): void => {
    c.beginPath();
    c.moveTo(0.22, 0.22);
    c.lineTo(0.78, 0.78);
    c.moveTo(0.78, 0.22);
    c.lineTo(0.22, 0.78);
    c.lineCap = 'round';
    c.lineWidth = w;
    c.strokeStyle = colour;
    c.stroke();
  };
  strokes(0.15 + k.lw * 2, PAL.ink);
  strokes(0.15, PAL.red);
}

// ---------------------------------------------------------------- the contract

const GOODS: Record<GoodId, (k: Kit) => void> = {
  grain,
  fish,
  vegetables,
  meat,
  dates,
  rations,
  reeds,
  mudbrick,
  wood,
  limestone,
  granite,
  copper,
  pottery,
  flax,
  linen,
  papyrus,
  tools,
  jewellery,
  cedar,
  incense,
  gold,
};

const TOOLS: Record<ToolIconId, (k: Kit) => void> = {
  road,
  'grain-field': grainField,
  'flax-field': flaxField,
  dike,
  canal,
  erase,
};

function frame(c: Ctx2D, px: number, draw: (k: Kit) => void): void {
  const line = Math.max(1, Math.round(px / 24));
  c.save();
  c.scale(px, px);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  draw({ c, px, line, lw: line / px });
  c.restore();
}

/** The picture of a good, inside a square of `px` pixels whose top-left corner is the origin. */
export function drawGoodIcon(c: Ctx2D, id: GoodId, px: number): void {
  frame(c, px, GOODS[id]);
}

/** The picture of a paint tool, inside a square of `px` pixels whose top-left corner is the origin. */
export function drawToolIcon(c: Ctx2D, id: ToolIconId, px: number): void {
  frame(c, px, TOOLS[id]);
}
