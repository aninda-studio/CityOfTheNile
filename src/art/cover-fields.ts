// SPDX-License-Identifier: GPL-3.0-or-later
//
// Field tiles: the tilled bed, its furrows and the crop standing in them. A player must be able to tell
// at a glance which fields are ready to sow, growing, ripe or spent, so each state has its own ground
// colour as well as its own marks: glossy dark furrows (moist, ready), dull pale furrows (too dry), seed
// dots, green rows that thicken, gold rows with heavy heads, pale stalks. Flax is drawn like grain, with
// blue flowers once it stands.
//
// Rows run east to west and plants rise up the screen from each furrow, so the nearer row overlaps the
// one behind it, as in the rest of the map. Everything stays inside its own tile and is placed by tile
// coordinates, so fields meet without a seam.
import { K } from '../core/constants';
import { daysToRipe } from '../core/farming';
import { Crop, CropStage, type MapState } from '../core/types';
import { type Ctx2D, lineW, vary } from './brush';
import { alpha, mix, SOIL_TONES } from './ground-tones';
import { PAL } from './palette';

const TAU = Math.PI * 2;

/** A crop is shown as growing from this age in days (the rule in the technical design, 5.5). */
const GROW_START = 10;

const BED_MOIST = mix(PAL.silt, PAL.black, 0.3);
const BED_DRY = mix(PAL.siltDry, PAL.siltPale, 0.6);
const BED_SOWN = mix(PAL.silt, PAL.siltDry, 0.3);
/**
 * Stubble stands on the basin's own dry soil, with only a cast of straw in it: a spent field keeps the
 * low ground's dark value, so that plots of stubble are not mistaken for the pale river bank.
 */
const BED_STUBBLE = mix(SOIL_TONES[0] ?? PAL.siltDry, PAL.stubble, 0.06);
const RIDGE_MOIST = mix(PAL.silt, PAL.siltDry, 0.75);
const GLOSS = alpha(PAL.shallows, 0.8);
const FURROW = alpha(PAL.ink, 0.38);
const FURROW_FAINT = alpha(PAL.ink, 0.24);
const FIELD_EDGE = alpha(PAL.ink, 0.62);
const SEED = PAL.sandLight;
const HEAD = mix(PAL.grainRipe, PAL.white, 0.5);
const FLAX_RIPE = mix(PAL.grainRipeDark, PAL.leaf, 0.45);
const FLAX_RIPE_DARK = mix(PAL.grainRipeDark, PAL.leafDark, 0.6);
const STALK = mix(PAL.stubble, PAL.sandLight, 0.6);

/** One field tile, measured in pixels: the tile, the bed inside it and the rows across it. */
interface Plot {
  x: number;
  y: number;
  x0: number;
  y0: number;
  s: number;
  bx0: number;
  by0: number;
  bx1: number;
  by1: number;
  /** Which sides (bit 0 north, 1 east, 2 south, 3 west) have no field beyond them. */
  open: number;
  rows: number;
  teeth: number;
}

export function isField(map: MapState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.w && y < map.h && (map.crop[y * map.w + x] ?? 0) !== Crop.None;
}

/**
 * How far a growing crop has come, in four steps (0 sprouts .. 3 nearly ripe). The picture changes only
 * when this does, so a renderer that caches the cover can use it to know when to repaint.
 */
export function growthStep(age: number, crop: number): number {
  const t = (age - GROW_START) / (daysToRipe(crop) - GROW_START);
  return Math.max(0, Math.min(3, Math.floor(t * 4)));
}

function plotOf(map: MapState, x: number, y: number, x0: number, y0: number, s: number): Plot {
  const open =
    (isField(map, x, y - 1) ? 0 : 1) |
    (isField(map, x + 1, y) ? 0 : 2) |
    (isField(map, x, y + 1) ? 0 : 4) |
    (isField(map, x - 1, y) ? 0 : 8);
  // A narrow baulk of untilled ground is left round the outside of a block of fields.
  const inset = Math.max(1, Math.round(s * 0.06));
  return {
    x,
    y,
    x0,
    y0,
    s,
    bx0: x0 + (open & 8 ? inset : 0),
    by0: y0 + (open & 1 ? inset : 0),
    bx1: x0 + s - (open & 2 ? inset : 0),
    by1: y0 + s - (open & 4 ? inset : 0),
    open,
    rows: s >= 20 ? 4 : 3,
    teeth: Math.max(4, Math.min(12, Math.round(s / 4))),
  };
}

/** The y of the foot of row j: where its furrow lies and its plants stand. Never below the bed. */
function rowBase(p: Plot, j: number): number {
  return Math.min(p.y0 + ((j + 1) * p.s) / p.rows - p.s * 0.03, p.by1 - Math.max(1, p.s * 0.03));
}

/** How far west and east the marks of a row may go: to the tile's edge where the field runs on, short of the bed's edge where it ends. */
function rowLeft(p: Plot): number {
  return p.open & 8 ? p.bx0 + p.s * 0.05 : p.x0;
}

function rowRight(p: Plot): number {
  return p.open & 2 ? p.bx1 - p.s * 0.05 : p.x0 + p.s;
}

/** Plants in the northernmost row may not stand taller than the bed where the field ends there. */
function capTop(p: Plot, y: number): number {
  return p.open & 1 ? Math.max(y, p.by0 + 1) : y;
}

function rowHeight(p: Plot): number {
  return p.s / p.rows;
}

function blob(c: Ctx2D, x: number, y: number, rx: number, ry: number): void {
  c.moveTo(x + rx, y);
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
}

// ---------------------------------------------------------------- the bed

/** The bed's outline; corners are eased only where the field ends on both sides of them. */
function traceBed(c: Ctx2D, p: Plot): void {
  const r = p.s * 0.12;
  const round = (a: number, b: number): number => ((p.open & a) !== 0 && (p.open & b) !== 0 ? r : 0);
  const nw = round(8, 1);
  const ne = round(1, 2);
  const se = round(2, 4);
  const sw = round(4, 8);
  c.moveTo(p.bx0 + nw, p.by0);
  c.lineTo(p.bx1 - ne, p.by0);
  if (ne) c.arcTo(p.bx1, p.by0, p.bx1, p.by0 + ne, ne);
  c.lineTo(p.bx1, p.by1 - se);
  if (se) c.arcTo(p.bx1, p.by1, p.bx1 - se, p.by1, se);
  c.lineTo(p.bx0 + sw, p.by1);
  if (sw) c.arcTo(p.bx0, p.by1, p.bx0, p.by1 - sw, sw);
  c.lineTo(p.bx0, p.by0 + nw);
  if (nw) c.arcTo(p.bx0, p.by0, p.bx0 + nw, p.by0, nw);
  c.closePath();
}

/** The line round the outside of a block of fields: only the sides with no field beyond them. */
function strokeBedEdge(c: Ctx2D, p: Plot): void {
  if (p.open === 0) return;
  const r = p.s * 0.12;
  const cut = (a: number, b: number): number => ((p.open & a) !== 0 && (p.open & b) !== 0 ? r : 0);
  c.beginPath();
  if (p.open & 1) {
    c.moveTo(p.bx0 + cut(8, 1), p.by0);
    c.lineTo(p.bx1 - cut(1, 2), p.by0);
    if (cut(1, 2)) c.arcTo(p.bx1, p.by0, p.bx1, p.by0 + r, r);
  }
  if (p.open & 2) {
    c.moveTo(p.bx1, p.by0 + cut(1, 2));
    c.lineTo(p.bx1, p.by1 - cut(2, 4));
    if (cut(2, 4)) c.arcTo(p.bx1, p.by1, p.bx1 - r, p.by1, r);
  }
  if (p.open & 4) {
    c.moveTo(p.bx1 - cut(2, 4), p.by1);
    c.lineTo(p.bx0 + cut(4, 8), p.by1);
    if (cut(4, 8)) c.arcTo(p.bx0, p.by1, p.bx0, p.by1 - r, r);
  }
  if (p.open & 8) {
    c.moveTo(p.bx0, p.by1 - cut(4, 8));
    c.lineTo(p.bx0, p.by0 + cut(8, 1));
    if (cut(8, 1)) c.arcTo(p.bx0, p.by0, p.bx0 + r, p.by0, r);
  }
  c.strokeStyle = FIELD_EDGE;
  c.lineWidth = lineW(p.s);
  c.lineCap = 'round';
  c.stroke();
}

function fillBed(c: Ctx2D, p: Plot, colour: string): void {
  c.beginPath();
  traceBed(c, p);
  c.fillStyle = colour;
  c.fill();
}

function strokeFurrows(c: Ctx2D, p: Plot, colour: string, width: number): void {
  c.beginPath();
  for (let j = 0; j < p.rows; j++) {
    const y = rowBase(p, j);
    c.moveTo(rowLeft(p), y);
    c.lineTo(rowRight(p), y);
  }
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.stroke();
}

// ---------------------------------------------------------------- marks in the rows

/** Calls `fn` at evenly spaced points along every row, alternate rows shifted by half a step. */
function alongRows(
  p: Plot,
  perRow: number,
  fn: (px: number, base: number, j: number, n: number) => void,
): void {
  const step = p.s / perRow;
  for (let j = 0; j < p.rows; j++) {
    const base = rowBase(p, j);
    for (let n = 0; n < perRow; n++) {
      const px = p.x0 + (n + (j % 2 ? 0.75 : 0.25)) * step;
      if (px < rowLeft(p) || px > rowRight(p)) continue;
      fn(px, base, j, n);
    }
  }
}

function dotRows(c: Ctx2D, p: Plot, perRow: number, lift: number, r: number, colour: string): void {
  c.beginPath();
  alongRows(p, perRow, (px, base) => blob(c, px, base - lift, r, r));
  c.fillStyle = colour;
  c.fill();
}

/** Wet mud catches the light: short bright dashes on the ridges between the furrows. */
function strokeGloss(c: Ctx2D, p: Plot): void {
  const rh = rowHeight(p);
  c.beginPath();
  for (let j = 0; j < p.rows; j++) {
    const y = rowBase(p, j) - rh * 0.5;
    const count = p.s >= 20 ? 2 : 1;
    for (let n = 0; n < count; n++) {
      const px = p.bx0 + (0.08 + (n + vary(p.x, p.y, 300 + j * 4 + n) * 0.6) * 0.42) * (p.bx1 - p.bx0);
      c.moveTo(px, y);
      c.lineTo(px + p.s * 0.15, y);
    }
  }
  c.strokeStyle = GLOSS;
  c.lineWidth = Math.max(1, p.s / 22);
  c.lineCap = 'round';
  c.stroke();
}

/** Dry clods: a few dull specks, so that a field too dry to sow looks crumbled rather than merely pale. */
function fillClods(c: Ctx2D, p: Plot): void {
  c.beginPath();
  for (let n = 0; n < 4; n++) {
    const px = p.bx0 + (0.12 + 0.76 * vary(p.x, p.y, 310 + n)) * (p.bx1 - p.bx0);
    const py = p.by0 + (0.12 + 0.76 * vary(p.x, p.y, 314 + n)) * (p.by1 - p.by0);
    blob(c, px, py, Math.max(0.7, p.s * 0.035), Math.max(0.6, p.s * 0.025));
  }
  c.fillStyle = PAL.shadeLight;
  c.fill();
}

/** The first shoots: a small V at every step along the furrow. */
function strokeSprouts(c: Ctx2D, p: Plot): void {
  const rh = rowHeight(p);
  const reach = p.s / p.teeth / 3;
  c.beginPath();
  alongRows(p, p.teeth, (px, base) => {
    c.moveTo(px - reach, base - rh * 0.34);
    c.lineTo(px, base);
    c.lineTo(px + reach, base - rh * 0.34);
  });
  c.strokeStyle = PAL.shoot;
  c.lineWidth = Math.max(1, p.s / 28);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

/** Stalks left by the sickle: short pale upright strokes. */
function strokeStalks(c: Ctx2D, p: Plot): void {
  const rh = rowHeight(p);
  c.beginPath();
  alongRows(p, p.s >= 20 ? 6 : 4, (px, base, j, n) => {
    const h = rh * (0.3 + 0.2 * vary(p.x, p.y, 320 + j * 8 + n));
    c.moveTo(px, base);
    c.lineTo(px, base - h);
  });
  c.strokeStyle = STALK;
  c.lineWidth = Math.max(1, p.s / 20);
  c.lineCap = 'butt';
  c.stroke();
}

// ---------------------------------------------------------------- standing crops

/**
 * Adds one row of plants as a band with a toothed top: flat colour with the outline of many leaf tips,
 * the way a painter shows a stand of plants without drawing each one. The teeth are placed from the
 * tile's own edge, so the row runs on unbroken into the next tile.
 */
function traceRow(c: Ctx2D, p: Plot, j: number, h: number, edgeOnly: boolean): void {
  const base = rowBase(p, j);
  const pitch = p.s / p.teeth;
  const odd = j % 2;
  if (!edgeOnly) c.moveTo(p.bx0, base);
  for (let k = 0; k <= p.teeth * 2; k++) {
    const px = Math.max(p.bx0, Math.min(p.bx1, p.x0 + (k * pitch) / 2));
    const py = capTop(p, base - h * ((k + odd) % 2 ? 1 : 0.68));
    if (edgeOnly && k === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  if (edgeOnly) return;
  c.lineTo(p.bx1, base);
  c.closePath();
}

/** Calls `fn` at the leaf tips of every row. */
function eachTip(p: Plot, h: number, fn: (px: number, py: number, j: number, n: number) => void): void {
  const pitch = p.s / p.teeth;
  for (let j = 0; j < p.rows; j++) {
    const base = rowBase(p, j);
    for (let n = 0; n < p.teeth; n++) {
      const px = p.x0 + (n + (j % 2 ? 0 : 0.5)) * pitch;
      if (px < rowLeft(p) || px > rowRight(p)) continue;
      fn(px, capTop(p, base - h), j, n);
    }
  }
}

function fillRows(c: Ctx2D, p: Plot, h: number, body: string, foot: string, tips: string | null): void {
  c.beginPath();
  for (let j = 0; j < p.rows; j++) traceRow(c, p, j, h, false);
  c.fillStyle = body;
  c.fill();
  // The foot of each row is in its own shade: this is what separates one row from the next.
  strokeFurrows(c, p, foot, Math.max(1, p.s / 18));
  if (!tips) return;
  c.beginPath();
  for (let j = 0; j < p.rows; j++) traceRow(c, p, j, h, true);
  c.strokeStyle = tips;
  c.lineWidth = Math.max(1, p.s / 32);
  c.lineJoin = 'round';
  c.stroke();
}

/** Blue flax flowers at some of the tips: `share` 0..1 of them. */
function fillFlowers(c: Ctx2D, p: Plot, h: number, share: number): void {
  const r = Math.max(0.9, p.s * 0.04);
  c.beginPath();
  eachTip(p, h, (px, py, j, n) => {
    if (vary(p.x * 4 + j, p.y * 16 + n, 330) < share) blob(c, px, py + r * 0.4, r, r);
  });
  c.fillStyle = PAL.flaxFlower;
  c.fill();
}

/** Ears of grain, heavy enough to hang over towards the east. */
function fillHeads(c: Ctx2D, p: Plot, h: number): void {
  const rx = Math.max(1, p.s * 0.058);
  const ry = Math.max(0.7, p.s * 0.03);
  c.beginPath();
  eachTip(p, h, (px, py) => {
    const hx = px + rx * 0.6;
    const hy = py + ry * 1.5;
    c.moveTo(hx + rx, hy);
    c.ellipse(hx, hy, rx, ry, 0.5, 0, TAU);
  });
  c.fillStyle = HEAD;
  c.fill();
}

function drawGrowing(c: Ctx2D, p: Plot, flax: boolean, age: number): void {
  const step = growthStep(age, flax ? Crop.Flax : Crop.Grain);
  fillBed(c, p, BED_SOWN);
  if (step === 0) {
    strokeFurrows(c, p, FURROW, Math.max(1, p.s / 24));
    strokeSprouts(c, p);
    return;
  }
  const h = rowHeight(p) * (0.36 + step * 0.18);
  fillRows(c, p, h, PAL.leaf, PAL.leafDark, PAL.shoot);
  if (flax) fillFlowers(c, p, h, 0.2 + step * 0.15);
}

function drawRipe(c: Ctx2D, p: Plot, flax: boolean): void {
  const h = rowHeight(p) * 0.9;
  fillBed(c, p, flax ? FLAX_RIPE_DARK : PAL.grainRipeDark);
  if (flax) {
    fillRows(c, p, h, FLAX_RIPE, FLAX_RIPE_DARK, null);
    fillFlowers(c, p, h, 0.85);
    return;
  }
  fillRows(c, p, h, PAL.grainRipe, PAL.grainRipeDark, null);
  fillHeads(c, p, h);
}

function drawEmpty(c: Ctx2D, p: Plot, moist: boolean): void {
  if (moist) {
    fillBed(c, p, BED_MOIST);
    strokeFurrows(c, p, RIDGE_MOIST, Math.max(1, p.s / 20));
    strokeGloss(c, p);
    return;
  }
  fillBed(c, p, BED_DRY);
  fillClods(c, p);
  strokeFurrows(c, p, FURROW_FAINT, Math.max(1, p.s / 24));
}

/** Draws the field on tile (x, y), whose top-left pixel is (x0, y0). */
export function drawField(
  c: Ctx2D,
  map: MapState,
  x: number,
  y: number,
  x0: number,
  y0: number,
  s: number,
): void {
  const i = y * map.w + x;
  const p = plotOf(map, x, y, x0, y0, s);
  const flax = map.crop[i] === Crop.Flax;
  const stage = map.cropStage[i] ?? CropStage.Empty;
  if (stage === CropStage.Sown) {
    fillBed(c, p, BED_SOWN);
    strokeFurrows(c, p, FURROW, Math.max(1, s / 24));
    dotRows(c, p, s >= 20 ? 5 : 4, s * 0.02, Math.max(0.8, s * 0.036), SEED);
  } else if (stage === CropStage.Growing) {
    drawGrowing(c, p, flax, map.cropAge[i] ?? 0);
  } else if (stage === CropStage.Ripe) {
    drawRipe(c, p, flax);
  } else if (stage === CropStage.Stubble) {
    fillBed(c, p, BED_STUBBLE);
    strokeFurrows(c, p, FURROW_FAINT, Math.max(1, s / 24));
    strokeStalks(c, p);
  } else {
    drawEmpty(c, p, (map.wet[i] ?? 0) >= K.sowMoisture);
  }
  strokeBedEdge(c, p);
}
