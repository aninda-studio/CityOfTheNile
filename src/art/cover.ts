// SPDX-License-Identifier: GPL-3.0-or-later
//
// What lies on the ground and changes during play: fields and their crops, roads, canals, dikes and the
// staked-out lines of earthworks still to be built. It is painted over the static ground into the same
// cached block of tiles, so, like the ground, it takes everything from tile coordinates and reads the
// neighbouring tiles (also outside the block) to join things up without a seam.
//
// Roads, canals and dikes are each stroked as one network with a wide brush (see cover-lines.ts), which
// is what keeps them from looking like a row of square tiles.
import { Feature, type MapState } from '../core/types';
import { type Ctx2D, lineW, vary } from './brush';
import { drawField, isField } from './cover-fields';
import {
  CANAL_BED_DX,
  CANAL_BED_DY,
  CANAL_WATER,
  canalJoins,
  type JoinTest,
  joinMask,
  traceJoins,
  traceStripOutline,
  traceTrack,
} from './cover-lines';
import { isHighGround } from './ground';
import { clipToRegion } from './ground-shape';
import { alpha, BANK_RIM, FOOT_SHADE, mix } from './ground-tones';
import { PAL } from './palette';

const TAU = Math.PI * 2;

/** How far a road may stray from the middle of its tiles, as a fraction of a tile. */
const ROAD_WOBBLE = 0.2;

const ROAD_WORN = mix(PAL.road, PAL.sandLight, 0.55);
const ROAD_PEBBLE = alpha(PAL.rockDark, 0.55);

const CANAL_EDGE = alpha(PAL.ink, 0.55);
const CANAL_SPOIL = mix(PAL.siltDry, PAL.sandDark, 0.4);
const CANAL_WALL = mix(PAL.silt, PAL.black, 0.85);
// Damp mud has a cool cast, which sets the bed apart from the dry ground the canal is cut through.
const CANAL_BED = mix(PAL.silt, PAL.riverDeep, 0.3);
const CANAL_DAMP = alpha(PAL.shallows, 0.6);

const DIKE_FACE = mix(PAL.siltDry, PAL.silt, 0.45);
const DIKE_TOP = mix(PAL.siltDry, PAL.sandDark, 0.4);
const DIKE_PATH = mix(PAL.road, PAL.siltDry, 0.25);
const DIKE_HATCH = alpha(PAL.ink, 0.5);
const SCOUR = alpha(PAL.black, 0.45);

const CORD_SHADE = alpha(PAL.ink, 0.6);

interface View {
  c: Ctx2D;
  map: MapState;
  rx: number;
  ry: number;
  rw: number;
  rh: number;
  s: number;
}

type TileFn = (x: number, y: number, i: number, x0: number, y0: number) => void;

/** Visits the region's tiles and one ring around them: what overlaps the region's edge is drawn too. */
function eachTile(v: View, fn: TileFn): void {
  const yEnd = Math.min(v.map.h - 1, v.ry + v.rh);
  const xEnd = Math.min(v.map.w - 1, v.rx + v.rw);
  for (let y = Math.max(0, v.ry - 1); y <= yEnd; y++) {
    for (let x = Math.max(0, v.rx - 1); x <= xEnd; x++) {
      fn(x, y, y * v.map.w + x, (x - v.rx) * v.s, (y - v.ry) * v.s);
    }
  }
}

function inMap(map: MapState, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.w && y < map.h;
}

function featureTest(map: MapState, feature: number): JoinTest {
  return (x, y) => inMap(map, x, y) && map.feature[y * map.w + x] === feature;
}

function strokeLine(c: Ctx2D, colour: string, width: number, cap: CanvasLineCap = 'round'): void {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = cap;
  c.lineJoin = 'round';
  c.stroke();
}

function blob(c: Ctx2D, x: number, y: number, rx: number, ry: number): void {
  c.moveTo(x + rx, y);
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
}

// ---------------------------------------------------------------- fields

function drawFields(v: View): void {
  eachTile(v, (x, y, i, x0, y0) => {
    if (v.map.crop[i]) drawField(v.c, v.map, x, y, x0, y0, v.s);
  });
}

/** How far the soft shade at the foot of high ground reaches over a field, in two strengths. */
const STEP_SHADE: readonly number[] = [0.24, 0.12];

/** Adds a strip `depth` deep along side q (0 north, 1 east, 2 south, 3 west) of the tile at (x0, y0). */
function sideStrip(c: Ctx2D, q: number, x0: number, y0: number, s: number, depth: number): void {
  if (q === 0) c.rect(x0, y0, s, depth);
  else if (q === 1) c.rect(x0 + s - depth, y0, depth, s);
  else if (q === 2) c.rect(x0, y0 + s - depth, s, depth);
  else c.rect(x0, y0, depth, s);
}

/**
 * A field laid against high ground (the crest of the bank, a rise, a mound) is painted over the shade
 * at its foot and over the tongues of its edge, which would leave that side of the high ground
 * ruler-straight and flat. So the step is drawn again along the field's edge: the soft shade of the
 * foot; the shadow the high ground casts where it lies to the north or west; its lit lip, on the baulk,
 * where it lies to the south or east. `pass` 0 and 1 are the soft shade, 2 the shadow, 3 the lip.
 */
function traceFieldSteps(v: View, pass: number): boolean {
  const { c, s, map } = v;
  let any = false;
  c.beginPath();
  eachTile(v, (x, y, i, x0, y0) => {
    if (!map.crop[i] || isHighGround(map, x, y)) return;
    for (let q = 0; q < 4; q++) {
      const nx = x + (q === 1 ? 1 : q === 3 ? -1 : 0);
      const ny = y + (q === 0 ? -1 : q === 2 ? 1 : 0);
      if (!isHighGround(map, nx, ny) || isField(map, nx, ny)) continue;
      const lit = q === 1 || q === 2;
      if (pass < 2) sideStrip(c, q, x0, y0, s, s * (STEP_SHADE[pass] ?? 0));
      else if (pass === 2 && !lit) sideStrip(c, q, x0, y0, s, s * (q === 0 ? 0.13 : 0.1));
      else if (pass === 3 && lit) sideStrip(c, q, x0, y0, s, Math.max(1, Math.round(s * 0.06)));
      else continue;
      any = true;
    }
  });
  return any;
}

function drawFieldSteps(v: View): void {
  const { c } = v;
  // Nearly every block has no field against high ground: the first pass finds that out.
  if (!traceFieldSteps(v, 0)) return;
  c.fillStyle = FOOT_SHADE;
  c.fill();
  traceFieldSteps(v, 1);
  c.fill();
  if (traceFieldSteps(v, 2)) {
    c.fillStyle = PAL.shade;
    c.fill();
  }
  if (traceFieldSteps(v, 3)) {
    c.fillStyle = BANK_RIM;
    c.fill();
  }
}

// ---------------------------------------------------------------- roads

/** Begins a path with the centre lines of every tile that has `feature`; returns whether there are any. */
function traceFeature(v: View, feature: number, joins: JoinTest, wobble: number): boolean {
  let any = false;
  v.c.beginPath();
  eachTile(v, (x, y, i, x0, y0) => {
    if (v.map.feature[i] !== feature) return;
    traceJoins(v.c, joinMask(joins, x, y), x, y, x0, y0, v.s, wobble);
    any = true;
  });
  return any;
}

/** True when tile (x, y) and the three tiles to its east and south are all road: an open square. */
function isSquare(isRoad: JoinTest, x: number, y: number): boolean {
  return isRoad(x, y) && isRoad(x + 1, y) && isRoad(x, y + 1) && isRoad(x + 1, y + 1);
}

/** True when tile (x, y) is part of any open square of road. */
function inSquare(isRoad: JoinTest, x: number, y: number): boolean {
  return (
    isSquare(isRoad, x, y) ||
    isSquare(isRoad, x - 1, y) ||
    isSquare(isRoad, x, y - 1) ||
    isSquare(isRoad, x - 1, y - 1)
  );
}

/** Begins a path with the road network; `worn` leaves out open squares, which have no single trodden line. */
function traceRoads(v: View, isRoad: JoinTest, worn: boolean): boolean {
  let any = false;
  v.c.beginPath();
  eachTile(v, (x, y, i, x0, y0) => {
    if (v.map.feature[i] !== Feature.Road) return;
    any = true;
    if (worn && inSquare(isRoad, x, y)) return;
    traceTrack(v.c, joinMask(isRoad, x, y), x, y, x0, y0, v.s, ROAD_WOBBLE);
  });
  return any;
}

/** Four road tiles in a square would leave a hole between their centre lines: this fills it. */
function traceSquares(v: View, isRoad: JoinTest): void {
  const { c, s } = v;
  c.beginPath();
  eachTile(v, (x, y, _i, x0, y0) => {
    if (!isSquare(isRoad, x, y)) return;
    c.rect(x0 + s * 0.4, y0 + s * 0.4, s * 1.2, s * 1.2);
  });
}

function roadPebbles(v: View): void {
  const { c, s } = v;
  c.beginPath();
  eachTile(v, (x, y, i, x0, y0) => {
    if (v.map.feature[i] !== Feature.Road) return;
    for (let n = 0; n < 2; n++) {
      const px = x0 + (0.5 + (vary(x, y, 210 + n) - 0.5) * 0.26) * s;
      const py = y0 + (0.5 + (vary(x, y, 212 + n) - 0.5) * 0.26) * s;
      blob(c, px, py, Math.max(0.6, s * 0.028), Math.max(0.5, s * 0.02));
    }
  });
  c.fillStyle = ROAD_PEBBLE;
  c.fill();
}

/** Packed pale earth: a darker edge where the track meets the ground, and a paler line worn by feet. */
function drawRoads(v: View): void {
  const { c, s } = v;
  const isRoad = featureTest(v.map, Feature.Road);
  if (!traceRoads(v, isRoad, false)) return;
  strokeLine(c, PAL.roadEdge, s * 0.5 + lineW(s) * 2);
  strokeLine(c, PAL.road, s * 0.5);
  traceSquares(v, isRoad);
  c.fillStyle = PAL.road;
  c.fill();
  traceRoads(v, isRoad, true);
  strokeLine(c, ROAD_WORN, s * 0.16);
  roadPebbles(v);
}

// ---------------------------------------------------------------- canals

/**
 * A dry canal: spoil thrown up along both banks, the cut with its north and west walls in shade (the
 * light comes from the upper left) and a damp bed. Open water is painted by the water layer.
 */
function drawCanals(v: View): void {
  const { c, s } = v;
  const joins = canalJoins(v.map);
  // Square ends: a canal that opens into the river must stop at the bank, not bulge into the water.
  if (!traceFeature(v, Feature.Canal, joins, 0)) return;
  strokeLine(c, CANAL_EDGE, s * 0.66 + lineW(s) * 2, 'butt');
  strokeLine(c, CANAL_SPOIL, s * 0.66, 'butt');
  strokeLine(c, CANAL_WALL, s * (CANAL_WATER + 0.12), 'butt');
  c.save();
  c.translate(s * CANAL_BED_DX, s * CANAL_BED_DY);
  traceFeature(v, Feature.Canal, joins, 0);
  strokeLine(c, CANAL_BED, s * (CANAL_WATER + 0.02), 'butt');
  c.setLineDash([s * 0.16, s * 0.34]);
  strokeLine(c, CANAL_DAMP, Math.max(1, s / 20), 'round');
  c.restore();
}

// ---------------------------------------------------------------- dikes

function isBreached(map: MapState, i: number): boolean {
  return map.feature[i] === Feature.Dike && map.dikeHp[i] === 0;
}

/** The bank's centre lines; a breached tile keeps only a stub at each end. */
function traceDikes(v: View, joins: JoinTest): boolean {
  let any = false;
  v.c.beginPath();
  eachTile(v, (x, y, i, x0, y0) => {
    if (v.map.feature[i] !== Feature.Dike) return;
    traceJoins(v.c, joinMask(joins, x, y), x, y, x0, y0, v.s, 0, isBreached(v.map, i) ? 0.04 : 1);
    any = true;
  });
  return any;
}

/** Earth washed out of a breach, spread across the line of the bank, and the dark scour between. */
function drawSpill(v: View, mask: number, x: number, y: number, x0: number, y0: number): void {
  const { c, s } = v;
  // The water went through at right angles to the bank.
  const alongX = (mask & 10) !== 0 && (mask & 5) === 0;
  const mx = x0 + s / 2;
  const my = y0 + s / 2;
  c.beginPath();
  blob(c, mx, my, s * (alongX ? 0.2 : 0.47), s * (alongX ? 0.47 : 0.2));
  c.fillStyle = SCOUR;
  c.fill();
  for (let n = 0; n < 9; n++) {
    const across = (vary(x, y, 220 + n) - 0.5) * 0.84;
    const along = (vary(x, y, 230 + n) - 0.5) * 0.4;
    const r = s * (0.05 + 0.055 * vary(x, y, 240 + n));
    c.beginPath();
    blob(c, mx + (alongX ? along : across) * s, my + (alongX ? across : along) * s, r, r * 0.72);
    c.fillStyle = n % 3 === 0 ? DIKE_TOP : DIKE_FACE;
    c.fill();
    if (s >= 24) strokeLine(c, CORD_SHADE, Math.max(0.75, s / 48));
  }
}

/**
 * A raised bank: its shadow to the south-east, the dark south face, the lighter top set a little to the
 * north of it (which is what makes it stand up) and the path trodden along the crest.
 */
function drawDikes(v: View): void {
  const { c, s, map } = v;
  const joins = featureTest(map, Feature.Dike);
  c.save();
  c.translate(s * 0.07, s * 0.1);
  const any = traceDikes(v, joins);
  if (any) strokeLine(c, PAL.shade, s * 0.56);
  c.restore();
  if (!any) return;
  traceDikes(v, joins);
  strokeLine(c, PAL.ink, s * 0.54 + lineW(s) * 2);
  strokeLine(c, DIKE_FACE, s * 0.54);
  // Short strokes down the slope, as map-makers hatch a bank; the top then covers all but the face.
  c.save();
  c.setLineDash([Math.max(1, s * 0.035), Math.max(2, s * 0.09)]);
  strokeLine(c, DIKE_HATCH, s * 0.5, 'butt');
  c.restore();
  c.save();
  c.translate(-s * 0.015, -s * 0.07);
  traceDikes(v, joins);
  strokeLine(c, DIKE_TOP, s * 0.32);
  strokeLine(c, DIKE_PATH, s * 0.1);
  c.restore();
  eachTile(v, (x, y, i, x0, y0) => {
    if (isBreached(map, i)) drawSpill(v, joinMask(joins, x, y), x, y, x0, y0);
  });
}

// ---------------------------------------------------------------- planned earthworks

/** A planned line joins plans of its own kind and the finished work it will extend. */
function planJoins(map: MapState, kind: number): JoinTest {
  const built = kind === Feature.Canal ? canalJoins(map) : featureTest(map, Feature.Dike);
  return (x, y) => inMap(map, x, y) && (map.plan[y * map.w + x] === kind || built(x, y));
}

function drawStake(c: Ctx2D, x: number, y: number, s: number): void {
  const w = Math.max(2, Math.round(s * 0.07));
  const h = Math.max(3, Math.round(s * 0.2));
  c.fillStyle = PAL.shade;
  c.beginPath();
  blob(c, x + w * 0.9, y + w * 0.2, w * 1.3, w * 0.6);
  c.fill();
  c.fillStyle = PAL.ink;
  c.fillRect(Math.round(x - w / 2) - 1, Math.round(y - h) - 1, w + 2, h + 2);
  c.fillStyle = PAL.wood;
  c.fillRect(Math.round(x - w / 2), Math.round(y - h), w, h);
  c.fillStyle = PAL.thatch;
  c.fillRect(Math.round(x - w / 2), Math.round(y - h), Math.max(1, w >> 1), h);
}

/** What has been set out between the cords: the first spade cuts of a canal, or basket-loads of earth for a dike. */
function drawPlanMarks(
  v: View,
  kind: number,
  mask: number,
  x: number,
  y: number,
  x0: number,
  y0: number,
): void {
  const { c, s } = v;
  if (kind === Feature.Canal) {
    c.beginPath();
    traceJoins(c, mask, x, y, x0, y0, s, 0);
    c.save();
    c.setLineDash([s * 0.13, s * 0.2]);
    strokeLine(c, alpha(PAL.black, 0.5), s * 0.13, 'butt');
    c.restore();
    return;
  }
  const heaps = s >= 20 ? 2 : 1;
  for (let n = 0; n < heaps; n++) {
    const px = x0 + s * (heaps === 1 ? 0.5 : 0.36 + n * 0.28) + (vary(x, y, 250 + n) - 0.5) * s * 0.08;
    const py = y0 + s * 0.52 + (vary(x, y, 252 + n) - 0.5) * s * 0.14;
    c.beginPath();
    c.ellipse(px, py, s * 0.12, s * 0.1, 0, Math.PI, 0);
    c.closePath();
    c.fillStyle = DIKE_TOP;
    c.fill();
    strokeLine(c, PAL.ink, Math.max(0.75, lineW(s) * 0.75));
  }
}

/** Stakes and cord: the ground of a dike or canal marked out, plainly not built yet. */
function drawPlans(v: View): void {
  const { c, s, map } = v;
  const hw = s * 0.27;
  const canalPlan = planJoins(map, Feature.Canal);
  const dikePlan = planJoins(map, Feature.Dike);
  const maskOf = (x: number, y: number, kind: number): number =>
    joinMask(kind === Feature.Canal ? canalPlan : dikePlan, x, y);
  let any = false;
  c.beginPath();
  eachTile(v, (x, y, i, x0, y0) => {
    const kind = map.plan[i] ?? 0;
    if (!kind) return;
    traceStripOutline(c, maskOf(x, y, kind), x0, y0, s, hw);
    any = true;
  });
  if (!any) return;
  // A pale cord with a dark edge shows on black soil and on sand alike.
  strokeLine(c, CORD_SHADE, lineW(s) + 2, 'butt');
  strokeLine(c, PAL.linen, lineW(s), 'butt');
  eachTile(v, (x, y, i, x0, y0) => {
    const kind = map.plan[i] ?? 0;
    if (!kind) return;
    drawPlanMarks(v, kind, maskOf(x, y, kind), x, y, x0, y0);
    for (const dy of [-1, 1]) {
      for (const dx of [-1, 1]) drawStake(c, x0 + s / 2 + dx * hw, y0 + s / 2 + dy * hw, s);
    }
  });
}

/**
 * Things lying on the ground that change during play: field marks and crops, roads, canals, dikes, plans.
 *
 * The day of the year is not used. The renderer keeps this picture until something on these tiles
 * changes, and neighbouring blocks are repainted on different days, so anything that followed the
 * calendar would show as a seam between them. The seasons are told by the crops themselves.
 */
export function drawGroundCover(
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tile: number,
  _dayOfYear: number,
): void {
  const v: View = { c, map, rx, ry, rw, rh, s: tile };
  c.save();
  clipToRegion(c, map, rx, ry, rw, rh, tile);
  drawFields(v);
  drawFieldSteps(v);
  drawCanals(v);
  drawRoads(v);
  drawDikes(v);
  drawPlans(v);
  c.restore();
}
