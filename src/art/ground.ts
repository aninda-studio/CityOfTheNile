// SPDX-License-Identifier: GPL-3.0-or-later
//
// The static ground: river, marsh, black land, mounds, low desert and rock, with rounded shores, gentle
// height shading and the stone outcrops that show where a quarry can go.
//
// The land is painted in layers from the lowest to the highest, each layer a rounded area laid over the
// ones below, the way a painter blocks in a plan: river, marsh, plain, mounds, sand, rock. Everything is
// derived from tile coordinates and the tile's neighbours, read even outside the region, so that the
// 16 by 16 chunks the renderer caches meet without a seam.
import { Feature, type MapState, Terrain } from '../core/types';
import { type Ctx2D, lineW, vary } from './brush';
import {
  clipToRegion,
  diagonalDx,
  diagonalDy,
  neighbourDx,
  neighbourDy,
  type TileTest,
  traceAreaEdge,
  traceAreaTile,
  traceCornerPatch,
  traceCornerPiece,
} from './ground-shape';
import {
  alpha,
  BANK_LINE,
  MARSH_TONES,
  MOUND_TONES,
  mix,
  ROCK_TONES,
  SAND_TONES,
  SOIL_TONES,
  soilTone,
  WATER_DEEP,
} from './ground-tones';
import { PAL } from './palette';

/** Ground classes in painting order, lowest first. */
const G = { Deep: 0, Water: 1, Marsh: 2, Soil: 3, Mound: 4, Sand: 5, Rock: 6 } as const;

const CLASS_TONES: readonly (readonly string[])[] = [
  [WATER_DEEP],
  [PAL.river],
  MARSH_TONES,
  SOIL_TONES,
  MOUND_TONES,
  SAND_TONES,
  ROCK_TONES,
];

/** Soil at or above this height (18.5 cubits, in quarter cubits) is drawn as a mound: it stays dry in most floods. */
const MOUND_QC = 74;

/** Tiles read around the region: one to draw what overlaps the edge, one more for its neighbours. */
const PAD = 2;

const TAU = Math.PI * 2;
const MOUND_RIM = mix(PAL.siltDry, PAL.sandLight, 0.5);
const RUBBLE = alpha(PAL.rockDark, 0.4);

interface View {
  map: MapState;
  rx: number;
  ry: number;
  rw: number;
  rh: number;
  tile: number;
  /** Window of ground classes and tone indices: the region and PAD tiles around it. */
  ww: number;
  cls: Uint8Array;
  tone: Uint8Array;
}

type TileFn = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => void;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function isDeep(map: MapState, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const i = clamp(y + dy, 0, map.h - 1) * map.w + clamp(x + dx, 0, map.w - 1);
      if (map.terrain[i] !== Terrain.Water) return false;
    }
  }
  return true;
}

function groundClass(map: MapState, x: number, y: number): number {
  const i = y * map.w + x;
  const t = map.terrain[i] ?? Terrain.Sand;
  if (t === Terrain.Water) return isDeep(map, x, y) ? G.Deep : G.Water;
  if (t === Terrain.Marsh) return G.Marsh;
  if (t === Terrain.Soil) return (map.elev[i] ?? 0) >= MOUND_QC ? G.Mound : G.Soil;
  return t === Terrain.Rock ? G.Rock : G.Sand;
}

function groundTone(map: MapState, cls: number, i: number): number {
  const elev = map.elev[i] ?? 0;
  if (cls === G.Soil) return soilTone(map.fert[i] ?? 0, map.wet[i] ?? 0);
  if (cls === G.Mound) return Math.max(0, soilTone(map.fert[i] ?? 0, map.wet[i] ?? 0) - 1);
  if (cls === G.Sand) return clamp(Math.floor((elev - 68) / 9), 0, SAND_TONES.length - 1);
  if (cls === G.Rock) return clamp(Math.floor((elev - 112) / 20), 0, ROCK_TONES.length - 1);
  if (cls === G.Marsh) return elev < 30 ? 1 : 0;
  return 0;
}

function makeView(map: MapState, rx: number, ry: number, rw: number, rh: number, tile: number): View {
  const ww = rw + PAD * 2;
  const wh = rh + PAD * 2;
  const cls = new Uint8Array(ww * wh);
  const tone = new Uint8Array(ww * wh);
  for (let j = 0; j < wh; j++) {
    for (let i = 0; i < ww; i++) {
      // Beyond the map the nearest tile repeats, so that no shore or cliff is drawn along the map's edge.
      const x = clamp(rx - PAD + i, 0, map.w - 1);
      const y = clamp(ry - PAD + j, 0, map.h - 1);
      const k = groundClass(map, x, y);
      cls[j * ww + i] = k;
      tone[j * ww + i] = groundTone(map, k, y * map.w + x);
    }
  }
  return { map, rx, ry, rw, rh, tile, ww, cls, tone };
}

function clsAt(v: View, x: number, y: number): number {
  return v.cls[(y - v.ry + PAD) * v.ww + (x - v.rx + PAD)] ?? G.Sand;
}

function toneAt(v: View, x: number, y: number): number {
  return v.tone[(y - v.ry + PAD) * v.ww + (x - v.rx + PAD)] ?? 0;
}

/** Visits the region's tiles and one ring around them, in row order, with pixel edges snapped to whole pixels. */
function eachTile(v: View, fn: TileFn): void {
  const yEnd = Math.min(v.map.h - 1, v.ry + v.rh);
  const xEnd = Math.min(v.map.w - 1, v.rx + v.rw);
  for (let y = Math.max(0, v.ry - 1); y <= yEnd; y++) {
    const y0 = Math.round((y - v.ry) * v.tile);
    const y1 = Math.round((y + 1 - v.ry) * v.tile);
    for (let x = Math.max(0, v.rx - 1); x <= xEnd; x++) {
      fn(x, y, Math.round((x - v.rx) * v.tile), y0, Math.round((x + 1 - v.rx) * v.tile), y1);
    }
  }
}

function blob(c: Ctx2D, x: number, y: number, rx: number, ry: number): void {
  c.moveTo(x + rx, y);
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
}

// ---------------------------------------------------------------- layers

/** Adds what tile (x, y) contributes to the layer of class k in tone t; returns whether it added anything. */
function traceClassTile(
  c: Ctx2D,
  v: View,
  k: number,
  t: number,
  atLeast: TileTest,
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): boolean {
  const own = clsAt(v, x, y);
  if (own === k) {
    if (toneAt(v, x, y) !== t) return false;
    traceAreaTile(c, atLeast, x, y, x0, y0, x1, y1);
    return true;
  }
  let drew = false;
  for (let q = 0; q < 4; q++) {
    const ax = x + neighbourDx(q + 3);
    const ay = y + neighbourDy(q + 3);
    const bx = x + neighbourDx(q);
    const by = y + neighbourDy(q);
    const ca = clsAt(v, ax, ay);
    const cb = clsAt(v, bx, by);
    // A lower tile takes a sliver of this class in a corner it wraps around; a higher tile, whose own
    // corner will be rounded off, needs this class painted underneath that corner.
    // (Only if the tile diagonally across is as high: see traceAreaTile.)
    const wraps = own < k && Math.min(ca, cb) === k && clsAt(v, x + diagonalDx(q), y + diagonalDy(q)) >= k;
    const under = own > k && ca < own && cb < own && Math.max(ca, cb) === k;
    if (!wraps && !under) continue;
    if ((ca === k ? toneAt(v, ax, ay) : toneAt(v, bx, by)) !== t) continue;
    if (wraps) traceCornerPiece(c, q, x0, y0, x1, y1);
    else traceCornerPatch(c, q, x0, y0, x1, y1);
    drew = true;
  }
  return drew;
}

function fillClass(c: Ctx2D, v: View, k: number): void {
  const tones = CLASS_TONES[k] ?? [];
  const atLeast: TileTest = (x, y) => clsAt(v, x, y) >= k;
  for (let t = 0; t < tones.length; t++) {
    let any = false;
    c.beginPath();
    eachTile(v, (x, y, x0, y0, x1, y1) => {
      if (traceClassTile(c, v, k, t, atLeast, x, y, x0, y0, x1, y1)) any = true;
    });
    if (!any) continue;
    c.fillStyle = tones[t] ?? PAL.sand;
    c.fill();
  }
}

/** The rounded area of class k (and what lies above it), as a filled shape or as its boundary line. */
function traceClassArea(c: Ctx2D, v: View, k: number, edge: boolean): void {
  const atLeast: TileTest = (x, y) => clsAt(v, x, y) >= k;
  eachTile(v, (x, y, x0, y0, x1, y1) => {
    if (clsAt(v, x, y) > k) return;
    if (edge) traceAreaEdge(c, atLeast, x, y, x0, y0, x1, y1);
    else traceAreaTile(c, atLeast, x, y, x0, y0, x1, y1);
  });
}

function castShade(c: Ctx2D, v: View, k: number, dx: number, dy: number, colour: string): void {
  c.save();
  c.translate(dx, dy);
  c.beginPath();
  traceClassArea(c, v, k, false);
  c.fillStyle = colour;
  c.fill();
  c.restore();
}

function strokeClassEdge(c: Ctx2D, v: View, k: number, colour: string, width: number): void {
  c.beginPath();
  traceClassArea(c, v, k, true);
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

/**
 * What shows that a layer stands higher than the ground around it, painted before the layer itself:
 * a short shadow to the south-east, the south face of a cliff, and a rim of which the layer then covers
 * the inner half.
 */
function drawRelief(c: Ctx2D, v: View, k: number): void {
  const s = v.tile;
  if (k === G.Mound) {
    castShade(c, v, k, s * 0.09, s * 0.12, PAL.shade);
    strokeClassEdge(c, v, k, MOUND_RIM, Math.max(2, s * 0.11));
  } else if (k === G.Sand) {
    castShade(c, v, k, s * 0.05, s * 0.07, PAL.shadeLight);
  } else if (k === G.Rock) {
    castShade(c, v, k, s * 0.17, s * 0.24, PAL.shade);
    castShade(c, v, k, 0, s * 0.17, PAL.cliff);
    strokeClassEdge(c, v, k, PAL.inkSoft, lineW(s) * 2);
  }
}

/** Where land meets the river: the water pales towards the bank, then a turquoise line of shallows. */
function drawShore(c: Ctx2D, v: View): void {
  const s = v.tile;
  const land: TileTest = (x, y) => clsAt(v, x, y) >= G.Marsh;
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1, y1) => traceAreaEdge(c, land, x, y, x0, y0, x1, y1));
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // Each stroke is centred on the bank; the land painted afterwards covers its inner half.
  c.strokeStyle = PAL.riverLight;
  c.lineWidth = s * 0.8;
  c.stroke();
  c.strokeStyle = PAL.shallows;
  c.lineWidth = s * 0.3;
  c.stroke();
  c.strokeStyle = BANK_LINE;
  c.lineWidth = Math.max(2, s / 12);
  c.stroke();
}

/** Softens the straight edge between two tiles of one class in different tones with a tongue of each. */
function blendEdge(
  c: Ctx2D,
  tones: readonly string[],
  a: number,
  b: number,
  ex: number,
  ey: number,
  lx: number,
  ly: number,
  h: number,
): void {
  if (a === b) return;
  const len = Math.abs(lx) + Math.abs(ly);
  // Two more numbers from the one hash, so that no two edges are dabbed quite alike.
  const h2 = (h * 7.31) % 1;
  const h3 = (h * 13.7) % 1;
  const marks: readonly (readonly [number, number, number])[] = [
    [0.2 + h * 0.2, a, 0.13 + h2 * 0.08],
    [0.62 + h3 * 0.2, b, 0.13 + h * 0.08],
  ];
  for (const [p, tone, size] of marks) {
    const along = len * size;
    const across = len * (size + 0.03);
    c.beginPath();
    blob(c, ex + lx * p, ey + ly * p, lx ? along : across, lx ? across : along);
    c.fillStyle = tones[tone] ?? PAL.sand;
    c.fill();
  }
}

/** Where tiles of different tones meet at a corner, a dab of one of them takes the point off the corner. */
function blendCorner(
  c: Ctx2D,
  v: View,
  k: number,
  tones: readonly string[],
  x: number,
  y: number,
  px: number,
  py: number,
): void {
  const all = [toneAt(v, x, y), toneAt(v, x + 1, y), toneAt(v, x, y + 1), toneAt(v, x + 1, y + 1)];
  if (all.every((t) => t === all[0])) return;
  if (clsAt(v, x + 1, y) !== k || clsAt(v, x, y + 1) !== k || clsAt(v, x + 1, y + 1) !== k) return;
  const r = v.tile * (0.15 + 0.07 * vary(x, y, 24));
  c.beginPath();
  blob(c, px, py, r, r);
  c.fillStyle = tones[all[Math.floor(vary(x, y, 23) * 4)] ?? 0] ?? PAL.sand;
  c.fill();
}

function blendTones(c: Ctx2D, v: View, k: number): void {
  const tones = CLASS_TONES[k] ?? [];
  if (tones.length < 2) return;
  eachTile(v, (x, y, x0, y0, x1, y1) => {
    if (clsAt(v, x, y) !== k) return;
    const t = toneAt(v, x, y);
    if (clsAt(v, x + 1, y) === k) {
      blendEdge(c, tones, t, toneAt(v, x + 1, y), x1, y0, 0, y1 - y0, vary(x, y, 21));
    }
    if (clsAt(v, x, y + 1) === k) {
      blendEdge(c, tones, t, toneAt(v, x, y + 1), x0, y1, x1 - x0, 0, vary(x, y, 22));
    }
    blendCorner(c, v, k, tones, x, y, x1, y1);
  });
}

// ---------------------------------------------------------------- surface marks

/** Calls `fn` for every tile of class k with the tile's top-left pixel. Marks stay clear of the corners, which may be rounded off. */
function eachOfClass(v: View, k: number, fn: (x: number, y: number, x0: number, y0: number) => void): void {
  eachTile(v, (x, y, x0, y0) => {
    if (clsAt(v, x, y) === k) fn(x, y, x0, y0);
  });
}

function soilMarks(c: Ctx2D, v: View, k: number): void {
  const s = v.tile;
  const fine = Math.max(1, s / 32);
  const wetAt = (x: number, y: number): number => v.map.wet[y * v.map.w + x] ?? 0;
  c.lineCap = 'round';

  c.beginPath();
  eachOfClass(v, k, (x, y, x0, y0) => {
    for (let j = 0; j < 2; j++) {
      const px = x0 + (0.2 + 0.6 * vary(x, y, 30 + j)) * s;
      const py = y0 + (0.2 + 0.6 * vary(x, y, 32 + j)) * s;
      blob(c, px, py, s * (0.04 + 0.04 * vary(x, y, 34 + j)), s * 0.032);
    }
  });
  c.fillStyle = PAL.shadeLight;
  c.fill();

  // Dried Nile mud cracks; wet mud shines.
  c.beginPath();
  eachOfClass(v, k, (x, y, x0, y0) => {
    if (wetAt(x, y) >= 25 || vary(x, y, 40) > 0.7) return;
    const px = x0 + (0.35 + 0.3 * vary(x, y, 41)) * s;
    const py = y0 + (0.35 + 0.3 * vary(x, y, 42)) * s;
    const turn = vary(x, y, 43) * TAU;
    for (let j = 0; j < 3; j++) {
      const a = turn + j * 2.1 + vary(x, y, 44 + j) * 0.6;
      const len = s * (0.14 + 0.1 * vary(x, y, 47 + j));
      c.moveTo(px, py);
      c.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
    }
  });
  c.strokeStyle = alpha(PAL.ink, 0.26);
  c.lineWidth = fine;
  c.stroke();

  c.beginPath();
  eachOfClass(v, k, (x, y, x0, y0) => {
    if (wetAt(x, y) < 70) return;
    for (let j = 0; j < 2; j++) {
      const px = x0 + (0.18 + 0.5 * vary(x, y, 50 + j)) * s;
      const py = y0 + (0.22 + 0.56 * vary(x, y, 52 + j)) * s;
      c.moveTo(px, py);
      c.lineTo(px + s * 0.14, py);
    }
  });
  c.strokeStyle = alpha(PAL.shallows, 0.32);
  c.lineWidth = fine;
  c.stroke();
}

function sandMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  c.lineCap = 'round';
  c.beginPath();
  eachOfClass(v, G.Sand, (x, y, x0, y0) => {
    if (vary(x, y, 60) > 0.45) return;
    const ax = x0 + (0.12 + 0.2 * vary(x, y, 61)) * s;
    const ay = y0 + (0.35 + 0.4 * vary(x, y, 62)) * s;
    const len = (0.4 + 0.2 * vary(x, y, 63)) * s;
    c.moveTo(ax, ay);
    c.quadraticCurveTo(ax + len * 0.5, ay - s * 0.13, ax + len, ay + s * 0.02);
  });
  c.strokeStyle = alpha(PAL.rockDark, 0.3);
  c.lineWidth = Math.max(1, s / 32);
  c.stroke();

  c.beginPath();
  eachOfClass(v, G.Sand, (x, y, x0, y0) => {
    const count = Math.floor(vary(x, y, 64) * 2.6);
    for (let j = 0; j < count; j++) {
      const px = x0 + (0.2 + 0.6 * vary(x, y, 65 + j)) * s;
      const py = y0 + (0.2 + 0.6 * vary(x, y, 68 + j)) * s;
      blob(c, px, py, Math.max(0.6, s * 0.03), Math.max(0.5, s * 0.022));
    }
  });
  c.fillStyle = alpha(PAL.rockDark, 0.42);
  c.fill();
}

/** Height of strata line j where it crosses the west edge of tile (x, y), as a fraction of the tile. */
function strataAt(x: number, y: number, j: number): number {
  return 0.27 + j * 0.42 + (vary(x, y, 70 + j) - 0.5) * 0.16;
}

function rockMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  c.lineCap = 'round';
  // Bedding lines run on from tile to tile: each starts where its western neighbour's ended.
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1) => {
    if (clsAt(v, x, y) !== G.Rock) return;
    for (let j = 0; j < 2; j++) {
      if (vary(x, y, 72 + j) < 0.3) continue;
      const ya = y0 + strataAt(x, y, j) * s;
      const yb = y0 + strataAt(x + 1, y, j) * s;
      c.moveTo(x0, ya);
      c.quadraticCurveTo((x0 + x1) / 2, (ya + yb) / 2 + (vary(x, y, 74 + j) - 0.5) * s * 0.1, x1, yb);
    }
  });
  c.strokeStyle = alpha(PAL.rockDark, 0.5);
  c.lineWidth = Math.max(1, s / 32);
  c.stroke();

  c.beginPath();
  eachOfClass(v, G.Rock, (x, y, x0, y0) => {
    if (vary(x, y, 76) > 0.5) return;
    const px = x0 + (0.2 + 0.6 * vary(x, y, 77)) * s;
    const py = y0 + (0.42 + 0.16 * vary(x, y, 78)) * s;
    blob(c, px, py, Math.max(0.7, s * 0.04), Math.max(0.5, s * 0.025));
  });
  c.fillStyle = alpha(PAL.rockDark, 0.4);
  c.fill();
}

function marshMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  c.beginPath();
  eachOfClass(v, G.Marsh, (x, y, x0, y0) => {
    if (vary(x, y, 80) > 0.55) return;
    const px = x0 + (0.2 + 0.4 * vary(x, y, 81)) * s;
    const py = y0 + (0.25 + 0.5 * vary(x, y, 82)) * s;
    c.moveTo(px, py);
    c.lineTo(px + s * 0.2, py);
  });
  c.strokeStyle = alpha(PAL.shallows, 0.6);
  c.lineWidth = Math.max(1, s / 24);
  c.lineCap = 'round';
  c.stroke();
}

function drawMarks(c: Ctx2D, v: View, k: number): void {
  if (k === G.Soil || k === G.Mound) soilMarks(c, v, k);
  else if (k === G.Sand) sandMarks(c, v);
  else if (k === G.Rock) rockMarks(c, v);
  else if (k === G.Marsh) marshMarks(c, v);
}

// ---------------------------------------------------------------- things that stand on the ground

function reedTuft(c: Ctx2D, bx: number, by: number, h: number, s: number): void {
  c.beginPath();
  for (let i = -1.5; i <= 1.5; i++) {
    c.moveTo(bx + i * s * 0.03, by);
    c.lineTo(bx + i * s * 0.085, by - h * (1 - 0.12 * Math.abs(i)));
  }
  c.strokeStyle = PAL.reed;
  c.stroke();
}

function papyrusTuft(c: Ctx2D, bx: number, by: number, h: number, s: number): void {
  const tops: number[] = [];
  c.beginPath();
  for (let i = -1; i <= 1; i++) {
    const tx = bx + i * s * 0.13;
    const ty = by - h * (i === 0 ? 1 : 0.78);
    c.moveTo(bx + i * s * 0.02, by);
    c.lineTo(tx, ty);
    tops.push(tx, ty);
  }
  c.strokeStyle = PAL.papyrus;
  c.stroke();
  // The umbel is drawn as a fan, as Egyptian painters drew it.
  c.beginPath();
  for (let i = 0; i + 1 < tops.length; i += 2) {
    const tx = tops[i] ?? bx;
    const ty = tops[i + 1] ?? by;
    c.moveTo(tx, ty + s * 0.02);
    c.arc(tx, ty + s * 0.02, s * 0.085, -Math.PI * 0.93, -Math.PI * 0.07);
    c.closePath();
  }
  c.fillStyle = PAL.reed;
  c.fill();
  c.strokeStyle = PAL.papyrus;
  c.lineWidth = Math.max(0.75, s / 64);
  c.stroke();
}

function drawTufts(c: Ctx2D, x: number, y: number, x0: number, y0: number, s: number): void {
  const count = s >= 20 ? 2 : 1;
  c.lineCap = 'round';
  for (let j = 0; j < count; j++) {
    const bx = x0 + (0.22 + 0.56 * vary(x, y, 90 + j)) * s;
    const by = y0 + (0.42 + j * 0.3 + 0.16 * vary(x, y, 92 + j)) * s;
    const h = s * (0.3 + 0.12 * vary(x, y, 94 + j));
    c.beginPath();
    blob(c, bx, by, s * 0.13, s * 0.045);
    c.fillStyle = PAL.marshDark;
    c.fill();
    c.lineWidth = Math.max(1, s / 26);
    if (vary(x, y, 96 + j) < 0.45) papyrusTuft(c, bx, by, h * 1.1, s);
    else reedTuft(c, bx, by, h, s);
  }
}

/** A cut block seen from the south: its top, and its front face in shade. */
function stoneBlock(c: Ctx2D, x: number, y: number, w: number, d: number, h: number, s: number): void {
  c.lineWidth = lineW(s);
  c.lineJoin = 'round';
  c.strokeStyle = PAL.ink;
  c.fillStyle = PAL.limestoneShade;
  c.beginPath();
  c.rect(x, y - h + d, w, h);
  c.fill();
  c.stroke();
  c.fillStyle = PAL.limestone;
  c.beginPath();
  c.rect(x, y - h, w, d);
  c.fill();
  c.stroke();
}

function limestoneOutcrop(c: Ctx2D, x: number, y: number, x0: number, y0: number, s: number): void {
  const j = (vary(x, y, 100) - 0.5) * 0.1;
  // Every other outcrop is the mirror image of its neighbour, so that a cluster does not look stamped.
  const flip = vary(x, y, 102) < 0.5;
  const at = (left: number, w: number): number => x0 + s * (flip ? 1 - left - w : left);
  const grow = 0.9 + 0.2 * vary(x, y, 103);
  c.beginPath();
  blob(c, x0 + s * 0.52, y0 + s * 0.6, s * 0.5, s * 0.4);
  c.fillStyle = RUBBLE;
  c.fill();
  // Three benches stepping down towards the viewer, like a quarry face.
  stoneBlock(c, at(0.3 + j, 0.52), y0 + s * 0.3, s * 0.52, s * 0.26, s * 0.24 * grow, s);
  stoneBlock(c, at(0.08 - j, 0.42), y0 + s * 0.56, s * 0.42, s * 0.24, s * 0.15 * grow, s);
  stoneBlock(c, at(0.54 + j, 0.36), y0 + s * 0.66, s * 0.36, s * 0.22, s * 0.1, s);
}

function boulder(c: Ctx2D, cx: number, cy: number, rx: number, ry: number, seed: number, s: number): void {
  c.beginPath();
  blob(c, cx + rx * 0.2, cy + ry * 0.35, rx, ry * 0.8);
  c.fillStyle = PAL.shade;
  c.fill();
  c.beginPath();
  blob(c, cx, cy, rx, ry);
  c.fillStyle = PAL.graniteDark;
  c.fill();
  c.lineWidth = lineW(s);
  c.strokeStyle = PAL.ink;
  c.stroke();
  c.beginPath();
  blob(c, cx - rx * 0.16, cy - ry * 0.2, rx * 0.72, ry * 0.66);
  c.fillStyle = PAL.granite;
  c.fill();
  // Granite is speckled with dark and pale crystals.
  for (let j = 0; j < 5; j++) {
    const a = vary(seed, j, 110) * TAU;
    const d = 0.25 + 0.5 * vary(seed, j, 111);
    c.beginPath();
    blob(
      c,
      cx + Math.cos(a) * rx * d,
      cy + Math.sin(a) * ry * d,
      Math.max(0.6, s * 0.022),
      Math.max(0.6, s * 0.022),
    );
    c.fillStyle = j % 2 ? PAL.plaster : PAL.ink;
    c.fill();
  }
}

function graniteOutcrop(c: Ctx2D, x: number, y: number, x0: number, y0: number, s: number): void {
  const j = (vary(x, y, 101) - 0.5) * 0.12;
  const flip = vary(x, y, 104) < 0.5;
  const at = (cx: number): number => x0 + s * (flip ? 1 - cx : cx);
  const grow = 0.88 + 0.24 * vary(x, y, 105);
  const seed = x * 131 + y * 17;
  boulder(c, at(0.62 + j), y0 + s * 0.34, s * 0.27 * grow, s * 0.21 * grow, seed, s);
  boulder(c, at(0.3 - j), y0 + s * 0.6, s * 0.25, s * 0.2, seed + 1, s);
  boulder(c, at(0.74 + j), y0 + s * 0.76, s * 0.16 * grow, s * 0.12 * grow, seed + 2, s);
}

/** Reeds and stone stand up from the ground, so they are painted last, row by row from the north. */
function drawStanding(c: Ctx2D, v: View): void {
  eachTile(v, (x, y, x0, y0) => {
    const k = clsAt(v, x, y);
    if (k === G.Marsh) drawTufts(c, x, y, x0, y0, v.tile);
    if (k !== G.Rock) return;
    const feature = v.map.feature[y * v.map.w + x];
    if (feature === Feature.Limestone) limestoneOutcrop(c, x, y, x0, y0, v.tile);
    else if (feature === Feature.Granite) graniteOutcrop(c, x, y, x0, y0, v.tile);
  });
}

/** Static ground: terrain, shores, height shading, stone outcrops. */
export function drawGround(
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tile: number,
): void {
  const v = makeView(map, rx, ry, rw, rh, tile);
  c.save();
  clipToRegion(c, map, rx, ry, rw, rh, tile);
  for (let k: number = G.Deep; k <= G.Rock; k++) {
    drawRelief(c, v, k);
    fillClass(c, v, k);
    blendTones(c, v, k);
    drawMarks(c, v, k);
    if (k === G.Water) drawShore(c, v);
  }
  drawStanding(c, v);
  c.restore();
}
