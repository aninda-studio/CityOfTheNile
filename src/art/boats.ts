// SPDX-License-Identifier: GPL-3.0-or-later
//
// The two boats of the river, seen from the side as the buildings' fronts are. The skiff is a bundle
// boat of papyrus, green, with upturned ends bound tight, and one figure poling it along. The barge is
// a wooden hull with a mat cabin, a helmsman at the steering oar and a cargo on the fore deck: stone
// blocks when it heads one way, jars when it heads the other, so that a ferry or a trader shows a
// different load on its way back.
//
// The origin is the middle of the waterline. Everything below the waterline is cut away, so the hull
// sits in the water rather than on it; `phase` 0..1 lifts and tips the boat a little and works the
// pole. The renderer casts the shadow on the water.
import { type Ctx2D, lineW } from './brush';
import type { BoatKind } from './index';
import { PAL } from './palette';
import { arm, type Build, body, figureEdge, joint, poise } from './people-body';
import { line, paint, WARE } from './people-sketch';

const TAU = Math.PI * 2;
/** How far the swell lifts a boat, in tiles, and how far it tips it, in radians. */
const LIFT = 0.012;
const TIP = 0.014;
/** The crew are a little smaller than figures on land, so that the boats do not look like toys. */
const CREW_HEIGHT = 0.36;

const POLER: Build = { lean: 0.3, stride: 0.13, trail: 0.04, hem: 0.34, robe: false, hair: true };
const HELMSMAN: Build = { lean: 0.06, stride: 0.07, trail: 0, hem: 0.3, robe: false, hair: true };

/** A pen for one boat: the context scaled to tiles, with the outline width in tiles. */
interface Pen {
  c: Ctx2D;
  tile: number;
  lw: number;
}

function inked(p: Pen, fill: string): void {
  p.c.fillStyle = fill;
  p.c.fill();
  p.c.lineWidth = p.lw;
  p.c.strokeStyle = PAL.ink;
  p.c.stroke();
}

function seam(p: Pen, x1: number, y1: number, x2: number, y2: number, colour: string, width = 0.6): void {
  p.c.beginPath();
  p.c.moveTo(x1, y1);
  p.c.lineTo(x2, y2);
  p.c.lineWidth = p.lw * width;
  p.c.strokeStyle = colour;
  p.c.stroke();
}

function slab(p: Pen, x: number, y: number, w: number, h: number, fill: string): void {
  p.c.beginPath();
  p.c.rect(x, y, w, h);
  inked(p, fill);
}

/**
 * Moves the context to a crew member's feet at (x, y) and scales it to figure heights with y pointing
 * up. Returns the outline width in those units; the caller restores the context when the figure is done.
 */
function crew(p: Pen, x: number, y: number): number {
  p.c.save();
  p.c.translate(x, y);
  p.c.scale(CREW_HEIGHT, -CREW_HEIGHT);
  return figureEdge(p.tile) / (p.tile * CREW_HEIGHT);
}

// ---------------------------------------------------------------- papyrus skiff

const SKIFF_DECK = -0.12;

function skiffHull(p: Pen): void {
  const c = p.c;
  c.beginPath();
  c.moveTo(-0.53, -0.36);
  c.quadraticCurveTo(-0.5, 0.0, -0.26, 0.05);
  c.lineTo(0.24, 0.05);
  c.quadraticCurveTo(0.46, 0.02, 0.56, -0.26);
  c.quadraticCurveTo(0.42, SKIFF_DECK + 0.01, 0.22, SKIFF_DECK);
  c.lineTo(-0.24, SKIFF_DECK);
  c.quadraticCurveTo(-0.4, SKIFF_DECK, -0.46, -0.36);
  c.closePath();
  inked(p, PAL.reed);
  // The bundle is bound at intervals, closest at the ends where it is drawn up tight.
  for (const x of [-0.3, -0.15, 0, 0.15, 0.3])
    seam(p, x, SKIFF_DECK + 0.01, x - 0.01, 0.05, PAL.marshDark, 0.8);
  if (p.tile < 20) return;
  seam(p, -0.47, -0.2, -0.41, -0.22, PAL.marshDark, 0.8);
  seam(p, -0.5, -0.3, -0.45, -0.31, PAL.marshDark, 0.8);
  seam(p, 0.42, -0.1, 0.46, -0.05, PAL.marshDark, 0.8);
  seam(p, 0.48, -0.19, 0.52, -0.15, PAL.marshDark, 0.8);
}

/** The boatman amidships, leaning on a pole set in the river bed astern. */
function poler(p: Pen, push: number): void {
  const edge = crew(p, -0.1, SKIFF_DECK);
  const step = push > 0.5 ? 0 : 1;
  poise(POLER, step, 0, push * 0.16);
  body(POLER, step, PAL.skin[1]);
  arm(joint.sx + 0.16, joint.sy - 0.08, PAL.skin[1]);
  paint(p.c, edge);
  const hx = joint.sx + 0.16;
  const hy = joint.sy - 0.08;
  const footX = -1.25 - push * 0.3;
  const footY = -0.5;
  // The pole runs from above the hands down and back into the water.
  const k = 0.2;
  line(hx + (hx - footX) * k, hy + (hy - footY) * k, footX, footY, 0.045, PAL.wood);
  paint(p.c, edge);
  p.c.restore();
}

function skiff(p: Pen, phase: number): void {
  const push = 0.5 - 0.5 * Math.cos(phase * TAU);
  // A basket for the catch in the bows.
  p.c.beginPath();
  p.c.moveTo(0.16, SKIFF_DECK);
  p.c.lineTo(0.13, SKIFF_DECK - 0.11);
  p.c.lineTo(0.33, SKIFF_DECK - 0.11);
  p.c.lineTo(0.3, SKIFF_DECK);
  p.c.closePath();
  inked(p, PAL.thatch);
  if (p.tile >= 28) seam(p, 0.15, SKIFF_DECK - 0.055, 0.31, SKIFF_DECK - 0.055, PAL.thatchDark);
  skiffHull(p);
  poler(p, push);
}

// ---------------------------------------------------------------- wooden barge

const BARGE_DECK = -0.15;

function bargeHull(p: Pen): void {
  const c = p.c;
  const trace = (): void => {
    c.beginPath();
    c.moveTo(-0.82, -0.33);
    c.quadraticCurveTo(-0.76, 0.0, -0.46, 0.07);
    c.lineTo(0.46, 0.07);
    c.quadraticCurveTo(0.74, 0.02, 0.86, -0.34);
    c.lineTo(0.78, -0.35);
    c.quadraticCurveTo(0.68, BARGE_DECK - 0.01, 0.46, BARGE_DECK);
    c.lineTo(-0.46, BARGE_DECK);
    c.quadraticCurveTo(-0.68, BARGE_DECK - 0.01, -0.74, -0.33);
    c.closePath();
  };
  trace();
  inked(p, PAL.wood);
  // The lower strakes are darker: wet, and turned from the light.
  c.save();
  trace();
  c.clip();
  c.fillStyle = PAL.woodDark;
  c.fillRect(-1, -0.07, 2, 0.2);
  c.restore();
  trace();
  c.lineWidth = p.lw;
  c.strokeStyle = PAL.ink;
  c.stroke();
}

/** A cabin of reed matting on a bent frame, aft of the middle. */
function cabin(p: Pen): void {
  const c = p.c;
  const x0 = -0.36;
  const x1 = 0.04;
  c.beginPath();
  c.moveTo(x0, BARGE_DECK);
  c.lineTo(x0, BARGE_DECK - 0.17);
  c.quadraticCurveTo((x0 + x1) / 2, BARGE_DECK - 0.33, x1, BARGE_DECK - 0.17);
  c.lineTo(x1, BARGE_DECK);
  c.closePath();
  inked(p, PAL.thatch);
  if (p.tile < 20) return;
  seam(p, x0 + 0.02, BARGE_DECK - 0.07, x1 - 0.02, BARGE_DECK - 0.07, PAL.thatchDark);
  seam(p, x0 + 0.02, BARGE_DECK - 0.15, x1 - 0.02, BARGE_DECK - 0.15, PAL.thatchDark);
  // The doorway faces the bows.
  c.fillStyle = PAL.ink;
  c.fillRect(x1 - 0.1, BARGE_DECK - 0.13, 0.065, 0.13);
}

/** Dressed blocks of limestone, two on the deck and one on top; lit from above. */
function blocks(p: Pen): void {
  const block = (x: number, y: number, w: number, h: number): void => {
    slab(p, x, y - h, w, h, PAL.limestoneShade);
    slab(p, x, y - h, w, h * 0.34, PAL.limestone);
  };
  block(0.12, BARGE_DECK, 0.21, 0.15);
  block(0.35, BARGE_DECK, 0.23, 0.15);
  block(0.22, BARGE_DECK - 0.15, 0.23, 0.14);
}

/** Tall storage jars standing in a row, their mouths stopped with dark clay. */
function jars(p: Pen): void {
  const c = p.c;
  for (const x of [0.2, 0.38, 0.56]) {
    slab(p, x - 0.035, BARGE_DECK - 0.27, 0.07, 0.07, PAL.siltDry);
    c.beginPath();
    c.ellipse(x, BARGE_DECK - 0.105, 0.075, 0.105, 0, 0, TAU);
    inked(p, WARE.clay);
  }
}

/** The steering oar over the quarter and the man who holds it. */
function helm(p: Pen): void {
  const c = p.c;
  c.lineCap = 'round';
  const oar = (x1: number, y1: number, x2: number, y2: number, w: number, colour: string): void => {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.lineWidth = w;
    c.strokeStyle = colour;
    c.stroke();
  };
  const edge = crew(p, -0.6, BARGE_DECK);
  poise(HELMSMAN, 1);
  body(HELMSMAN, 1, PAL.skin[2]);
  arm(joint.sx + 0.16, joint.sy - 0.12, PAL.skin[2]);
  paint(p.c, edge);
  p.c.restore();
  // Loom and blade, outlined by drawing each twice. The outline is lighter than the hull's: at the
  // full width the thin loom would be all ink.
  const rim = p.lw * 1.3;
  oar(-0.5, -0.44, -0.92, 0.06, 0.03 + rim, PAL.ink);
  oar(-0.84, -0.06, -0.94, 0.1, 0.075 + rim, PAL.ink);
  oar(-0.5, -0.44, -0.92, 0.06, 0.03, PAL.mudbrickLight);
  oar(-0.84, -0.06, -0.94, 0.1, 0.075, PAL.mudbrickLight);
}

function barge(p: Pen, facing: -1 | 1): void {
  cabin(p);
  if (facing === 1) blocks(p);
  else jars(p);
  bargeHull(p);
  helm(p);
}

// ---------------------------------------------------------------- the contract

/** A dark line where the hull meets the river, and pale water turned over at the bow and astern. */
function waterline(p: Pen, half: number): void {
  const y = p.lw * 0.5;
  p.c.lineCap = 'round';
  seam(p, -half * 0.84, y, half * 0.84, y, PAL.riverDeep, 1);
  seam(p, half * 0.86, y, half * 1.04, y, PAL.foam, 1);
  if (p.tile < 28) return;
  seam(p, half * 0.98, y + p.lw * 1.8, half * 1.16, y + p.lw * 1.8, PAL.shallows, 0.8);
  seam(p, -half * 1.02, y, -half * 0.9, y, PAL.shallows, 0.8);
}

/** A boat; origin at the centre of its waterline. `phase` 0..1 is its bob; `facing` -1 left, 1 right. */
export function drawBoat(c: Ctx2D, kind: BoatKind, facing: -1 | 1, phase: number, tile: number): void {
  const p: Pen = { c, tile, lw: lineW(tile) / tile };
  const turn = (phase - Math.floor(phase)) * TAU;
  c.save();
  c.scale(facing * tile, tile);
  c.lineJoin = 'round';
  c.save();
  c.beginPath();
  c.rect(-2, -3, 4, 3);
  c.clip();
  c.translate(0, Math.sin(turn) * LIFT);
  c.rotate(Math.cos(turn) * TIP);
  if (kind === 'skiff') skiff(p, phase - Math.floor(phase));
  else barge(p, facing);
  c.restore();
  waterline(p, kind === 'skiff' ? 0.45 : 0.72);
  c.restore();
}
