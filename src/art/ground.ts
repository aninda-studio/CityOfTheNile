// SPDX-License-Identifier: GPL-3.0-or-later
//
// The static ground: river, marsh, the basin's black land, the river bank with its fall and its crest,
// rises, low desert and rock, with rounded shores, height shading and the stone outcrops that show
// where a quarry can go.
//
// The land is painted in layers from the lowest to the highest, each layer a rounded area laid over the
// ones below, the way a painter blocks in a plan: river, marsh, basin, the bank's fall, high soil, sand,
// rock. Soil has no kinds of its own on the map: its height alone says whether it is basin (below the
// reach of an ordinary flood's bank), the fall of the bank, or high ground (the crest, a rise, a mound).
// Everything is derived from tile coordinates and the tile's neighbours, read even outside the region,
// so that the 16 by 16 chunks the renderer caches meet without a seam.
import { Feature, type MapState, Terrain } from '../core/types';
import { type Ctx2D, lineW, vary } from './brush';
import {
  clipToRegion,
  diagonalDx,
  diagonalDy,
  neighbourDx,
  neighbourDy,
  softCorner,
  type TileTest,
  traceAreaEdge,
  traceAreaTile,
  traceCornerPatch,
  traceCornerPiece,
  traceSideLobe,
} from './ground-shape';
import {
  alpha,
  BANK_EARTH,
  BANK_LINE,
  BANK_TONES,
  bankTone,
  CHANNEL_BED,
  CHANNEL_DAMP,
  dampStep,
  MARSH_TONES,
  mix,
  ROCK_TONES,
  SAND_TONES,
  SLOPE_TONES,
  SOIL_TONES,
  soilTone,
  WATER_DEEP,
} from './ground-tones';
import { PAL } from './palette';

/** Ground classes in painting order, lowest first. */
const G = { Deep: 0, Water: 1, Marsh: 2, Basin: 3, Slope: 4, Bank: 5, Sand: 6, Rock: 7 } as const;

const CLASS_TONES: readonly (readonly string[])[] = [
  [WATER_DEEP],
  [PAL.river],
  MARSH_TONES,
  SOIL_TONES,
  SLOPE_TONES,
  BANK_TONES,
  SAND_TONES,
  ROCK_TONES,
];

/**
 * Soil is told apart by its height alone, in quarter cubits. Below 15.25 cubits it is the basin, which
 * an ordinary flood covers; from there to 17.25 it is the landward fall of the river bank; above that
 * it is high ground that only a great flood reaches: the crest of the bank and, from 19 cubits, the
 * rises in the basin and a settlement's mound. The generator leaves a gap at each of these heights.
 */
const SLOPE_QC = 61;
const BANK_QC = 69;
const RISE_QC = 76;

/**
 * How far the wavy edge of a class may bulge over lower ground, as a share of a tile (0: its edge
 * follows the grid, rounded only at corners). The basin bulges only over reeds.
 */
const LOBE_DEPTH: readonly number[] = [0, 0, 0, 0.2, 0.2, 0.2, 0.16, 0];

/**
 * Classes whose free-standing outer corners are rounded with a whole tile's radius: the soil that
 * stands above the basin. A rise of three tiles by three then reads as a round hillock.
 */
const SOFT: readonly boolean[] = [false, false, false, false, true, true, false, false];

/**
 * Tiles read around the region: one to draw what overlaps the edge, one more for its neighbours, and a
 * third because whether a neighbour's marsh is a watercourse depends on that neighbour's own neighbours.
 */
const PAD = 3;

const TAU = Math.PI * 2;
/** The lit lip of high ground, on its north and west edges. */
const BANK_RIM = mix(BANK_EARTH, PAL.sandLight, 0.6);
/** The soft shade at the foot of high ground, laid twice: wide and faint, then narrower. */
const FOOT_SHADE = alpha(PAL.ink, 0.1);
const DRY_TUFT = mix(PAL.reed, PAL.stubble, 0.5);
const DRY_TUFT_DARK = mix(PAL.marshDark, PAL.stubble, 0.4);
const PEBBLE = mix(PAL.rockLight, PAL.limestoneShade, 0.5);
const POOL = mix(PAL.marshDark, PAL.riverDeep, 0.55);
/** The wet middle of a reed bed, inside its green margin. */
const MARSH_CORE = mix(CHANNEL_BED, CHANNEL_DAMP, 0.45);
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
  if (t === Terrain.Soil) {
    const elev = map.elev[i] ?? 0;
    return elev >= BANK_QC ? G.Bank : elev >= SLOPE_QC ? G.Slope : G.Basin;
  }
  return t === Terrain.Rock ? G.Rock : G.Sand;
}

function groundTone(map: MapState, cls: number, i: number): number {
  const elev = map.elev[i] ?? 0;
  if (cls === G.Basin) return soilTone(map.wet[i] ?? 0);
  if (cls === G.Slope) return dampStep(map.wet[i] ?? 0);
  if (cls === G.Bank) return bankTone(map.wet[i] ?? 0, elev >= RISE_QC);
  if (cls === G.Sand) return clamp(Math.floor((elev - 68) / 9), 0, SAND_TONES.length - 1);
  if (cls === G.Rock) return clamp(Math.floor((elev - 112) / 20), 0, ROCK_TONES.length - 1);
  if (cls === G.Marsh) return elev < 33 ? 1 : 0;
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

/**
 * Adds the tongues with which a tile of class k bulges over the lower land beside it. A side that ends
 * at an outer corner of the area gets a short tongue, so that the rounded corner keeps its shape.
 */
function traceLobes(
  c: Ctx2D,
  v: View,
  k: number,
  x: number,
  y: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const reach = LOBE_DEPTH[k] ?? 0;
  if (reach <= 0) return;
  // A corner rounded with a whole tile's radius has drawn back from both its sides: no tongues there.
  if (SOFT[k] && softCorner((ax, ay) => clsAt(v, ax, ay) >= k, x, y) >= 0) return;
  const s = v.tile;
  for (let q = 0; q < 4; q++) {
    const across = clsAt(v, x + neighbourDx(q), y + neighbourDy(q));
    // No tongue over higher ground, over the same ground, or out into the river.
    if (across >= k || across < G.Marsh) continue;
    // A long tongue reaches past both ends of its side. It may do so only where the edge runs straight
    // on (or turns inwards): not round an outer corner, and not where the river lies beyond the end.
    let open = true;
    for (const turn of [3, 1]) {
      const bx = neighbourDx(q + turn);
      const by = neighbourDy(q + turn);
      if (clsAt(v, x + bx, y + by) < k) open = false;
      else if (clsAt(v, x + bx + neighbourDx(q), y + by + neighbourDy(q)) < G.Marsh) open = false;
    }
    const depth = s * (0.05 + (reach - 0.05) * vary(x * 4 + q, y, 26));
    if (!open) traceSideLobe(c, q, x0, y0, x1, y1, s * 0.34, depth * 0.7, 0);
    else {
      const along = s * (0.8 + 0.14 * vary(x * 4 + q, y, 27));
      traceSideLobe(c, q, x0, y0, x1, y1, along, depth, s * 0.24 * (vary(x * 4 + q, y, 28) - 0.5));
    }
  }
}

/**
 * Adds what tile (x, y) contributes to the layer of class k in tone t (any tone if t is negative);
 * returns whether it added anything.
 */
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
    if (t >= 0 && toneAt(v, x, y) !== t) return false;
    traceAreaTile(c, atLeast, x, y, x0, y0, x1, y1, SOFT[k]);
    traceLobes(c, v, k, x, y, x0, y0, x1, y1);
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
    if (t >= 0 && (ca === k ? toneAt(v, ax, ay) : toneAt(v, bx, by)) !== t) continue;
    if (wraps) traceCornerPiece(c, q, x0, y0, x1, y1);
    else if (SOFT[own]) c.rect(x0, y0, x1 - x0, y1 - y0);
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

/** Everything the layer of class k paints, in all its tones, as one shape: its tiles, corners and tongues. */
function traceClassShape(c: Ctx2D, v: View, k: number): void {
  const atLeast: TileTest = (x, y) => clsAt(v, x, y) >= k;
  eachTile(v, (x, y, x0, y0, x1, y1) => {
    traceClassTile(c, v, k, -1, atLeast, x, y, x0, y0, x1, y1);
  });
}

/** Clips to the land, with its rounded shores, so that what is painted next stays off the river. */
function clipToLand(c: Ctx2D, v: View): void {
  const land: TileTest = (x, y) => clsAt(v, x, y) >= G.Marsh;
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1, y1) => traceAreaTile(c, land, x, y, x0, y0, x1, y1));
  c.clip();
}

function castShade(c: Ctx2D, v: View, k: number, dx: number, dy: number, colour: string): void {
  c.save();
  c.translate(dx, dy);
  c.beginPath();
  if ((LOBE_DEPTH[k] ?? 0) > 0) traceClassShape(c, v, k);
  else traceClassArea(c, v, k, false);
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
 * A skirt of dry earth round all soil that stands above the basin, painted before the bank's fall:
 * where the fall lies between crest and basin it disappears under it, and round a rise, which has no
 * fall of its own, it rounds the rise's square of tiles into the fields.
 */
function drawSkirt(c: Ctx2D, v: View): void {
  const raised: TileTest = (x, y) => {
    const k = clsAt(v, x, y);
    return k === G.Slope || k === G.Bank;
  };
  c.save();
  clipToLand(c, v);
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1, y1) => traceAreaEdge(c, raised, x, y, x0, y0, x1, y1));
  c.strokeStyle = SLOPE_TONES[0] ?? PAL.siltDry;
  c.lineWidth = v.tile;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

/**
 * The step down from high ground to what lies behind it: a short shadow to the south-east and a soft
 * band of shade all round its foot, in two strengths. Both stay on land, so that the river side of the
 * bank keeps its clean shore; the high ground itself, painted next, covers their inner halves.
 */
function drawBankFoot(c: Ctx2D, v: View): void {
  const s = v.tile;
  c.save();
  clipToLand(c, v);
  castShade(c, v, G.Bank, s * 0.1, s * 0.13, PAL.shade);
  c.beginPath();
  traceClassShape(c, v, G.Bank);
  c.strokeStyle = FOOT_SHADE;
  c.lineJoin = 'round';
  c.lineWidth = s * 0.84;
  c.stroke();
  c.lineWidth = s * 0.46;
  c.stroke();
  c.restore();
}

/**
 * What shows that a layer stands higher than the ground around it, painted before the layer itself:
 * a short shadow to the south-east, the south face of a cliff, and a rim of which the layer then covers
 * the inner half.
 */
function drawRelief(c: Ctx2D, v: View, k: number): void {
  const s = v.tile;
  if (k === G.Slope) {
    drawSkirt(c, v);
  } else if (k === G.Bank) {
    drawBankFoot(c, v);
  } else if (k === G.Sand) {
    castShade(c, v, k, s * 0.05, s * 0.07, PAL.shadeLight);
  } else if (k === G.Rock) {
    castShade(c, v, k, s * 0.17, s * 0.24, PAL.shade);
    castShade(c, v, k, 0, s * 0.17, PAL.cliff);
    strokeClassEdge(c, v, k, PAL.inkSoft, lineW(s) * 2);
  }
}

/**
 * High ground is filled twice: once whole in the pale tone of its lip, then again in its own tones a
 * little to the south-east and kept inside the first shape. What is left of the first filling is a
 * thin lit lip along the north and west edges, opposite the shadow: together they lift the ground.
 */
function fillRaised(c: Ctx2D, v: View, k: number): void {
  const s = v.tile;
  c.beginPath();
  traceClassShape(c, v, k);
  c.fillStyle = BANK_RIM;
  c.fill();
  c.save();
  c.beginPath();
  traceClassShape(c, v, k);
  c.clip();
  c.translate(Math.max(1, Math.round(s * 0.05)), Math.max(1, Math.round(s * 0.07)));
  fillClass(c, v, k);
  c.restore();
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

/** The basin: clods everywhere; dried Nile mud cracks into plates, wet mud shines. */
function basinMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  const fine = Math.max(1, s / 32);
  const wetAt = (x: number, y: number): number => v.map.wet[y * v.map.w + x] ?? 0;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  c.beginPath();
  eachOfClass(v, G.Basin, (x, y, x0, y0) => {
    for (let j = 0; j < 2; j++) {
      const px = x0 + (0.2 + 0.6 * vary(x, y, 30 + j)) * s;
      const py = y0 + (0.2 + 0.6 * vary(x, y, 32 + j)) * s;
      blob(c, px, py, s * (0.04 + 0.04 * vary(x, y, 34 + j)), s * 0.032);
    }
  });
  c.fillStyle = PAL.shadeLight;
  c.fill();

  // A crack runs out three ways from a point, and one arm forks: the corner of a plate of dried mud.
  c.beginPath();
  eachOfClass(v, G.Basin, (x, y, x0, y0) => {
    if (wetAt(x, y) >= 25 || vary(x, y, 40) > 0.78) return;
    const px = x0 + (0.34 + 0.32 * vary(x, y, 41)) * s;
    const py = y0 + (0.34 + 0.32 * vary(x, y, 42)) * s;
    const turn = vary(x, y, 43) * TAU;
    for (let j = 0; j < 3; j++) {
      const a = turn + j * 2.1 + vary(x, y, 44 + j) * 0.6;
      const len = s * (0.17 + 0.13 * vary(x, y, 47 + j));
      const ex = px + Math.cos(a) * len;
      const ey = py + Math.sin(a) * len;
      c.moveTo(px, py);
      c.lineTo(ex, ey);
      if (j === 0) c.lineTo(ex + Math.cos(a + 1) * len * 0.5, ey + Math.sin(a + 1) * len * 0.5);
    }
  });
  c.strokeStyle = alpha(PAL.black, 0.34);
  c.lineWidth = fine;
  c.stroke();

  c.beginPath();
  eachOfClass(v, G.Basin, (x, y, x0, y0) => {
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

/** Height of the land at (x, y) in quarter cubits; the river counts as level with `own`, so that it does not pull the fall towards it. */
function landElev(v: View, x: number, y: number, own: number): number {
  const map = v.map;
  const i = clamp(y, 0, map.h - 1) * map.w + clamp(x, 0, map.w - 1);
  return map.terrain[i] === Terrain.Water ? own : (map.elev[i] ?? own);
}

/** The bank's fall: two short strokes on each tile, pointing the way the ground drops. */
function slopeMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  c.lineCap = 'round';
  c.beginPath();
  eachOfClass(v, G.Slope, (x, y, x0, y0) => {
    const own = v.map.elev[y * v.map.w + x] ?? 0;
    const gx = landElev(v, x + 1, y, own) - landElev(v, x - 1, y, own);
    const gy = landElev(v, x, y + 1, own) - landElev(v, x, y - 1, own);
    const steep = Math.hypot(gx, gy);
    if (steep < 2) return;
    const dx = (-gx / steep) * s;
    const dy = (-gy / steep) * s;
    for (let j = 0; j < 2; j++) {
      const px = x0 + (0.26 + 0.48 * vary(x, y, 56 + j)) * s;
      const py = y0 + (0.26 + 0.48 * vary(x, y, 58 + j)) * s;
      const len = 0.13 + 0.09 * vary(x, y, 54 + j);
      c.moveTo(px, py);
      c.lineTo(px + dx * len, py + dy * len);
    }
  });
  c.strokeStyle = alpha(PAL.ink, 0.2);
  c.lineWidth = Math.max(1, s / 32);
  c.stroke();
}

/** High ground is dry: a few pebbles and here and there a tuft of dry grass, and nothing else. */
function bankMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  c.lineCap = 'round';

  // Pebbles: a spot of shade with a pale stone set a little above it.
  for (let pass = 0; pass < 2; pass++) {
    c.beginPath();
    eachOfClass(v, G.Bank, (x, y, x0, y0) => {
      const count = Math.floor(vary(x, y, 110) * 2.3);
      for (let j = 0; j < count; j++) {
        const px = x0 + (0.22 + 0.56 * vary(x, y, 111 + j)) * s;
        const py = y0 + (0.24 + 0.56 * vary(x, y, 113 + j)) * s;
        const r = Math.max(0.7, s * (0.028 + 0.022 * vary(x, y, 115 + j)));
        blob(c, px, py + (pass === 0 ? r * 0.55 : 0), r * 1.25, r * 0.85);
      }
    });
    c.fillStyle = pass === 0 ? alpha(PAL.ink, 0.3) : PEBBLE;
    c.fill();
  }

  // Tufts: a fan of four dry blades, the outer two darker.
  for (let pass = 0; pass < 2; pass++) {
    c.beginPath();
    eachOfClass(v, G.Bank, (x, y, x0, y0) => {
      if (vary(x, y, 117) > 0.3) return;
      const bx = x0 + (0.25 + 0.5 * vary(x, y, 118)) * s;
      const by = y0 + (0.45 + 0.35 * vary(x, y, 119)) * s;
      const h = s * (0.14 + 0.07 * vary(x, y, 120));
      for (let j = pass; j < 4; j += 2) {
        const lean = (j - 1.5) * 0.36;
        c.moveTo(bx + lean * s * 0.05, by);
        c.lineTo(bx + lean * h, by - h * (1 - 0.12 * Math.abs(j - 1.5)));
      }
    });
    c.strokeStyle = pass === 0 ? DRY_TUFT_DARK : DRY_TUFT;
    c.lineWidth = Math.max(1, s / 26);
    c.stroke();
  }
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

function isMarsh(v: View, x: number, y: number): boolean {
  return clsAt(v, x, y) === G.Marsh;
}

/**
 * Whether a marsh tile is part of a watercourse rather than of a reed bed: no 2 by 2 block of marsh
 * holds it. An old flood channel is one tile wide; the back marsh lies in patches.
 */
function isCourse(v: View, x: number, y: number): boolean {
  if (!isMarsh(v, x, y)) return false;
  for (let q = 0; q < 4; q++) {
    const dx = diagonalDx(q);
    const dy = diagonalDy(q);
    if (isMarsh(v, x + dx, y) && isMarsh(v, x, y + dy) && isMarsh(v, x + dx, y + dy)) return false;
  }
  return true;
}

/** Where a watercourse crosses side q of tile (x, y), as a share of the side; both tiles on the side agree. */
function crossing(x: number, y: number, q: number): number {
  const k = q & 3;
  if (k === 0) return 0.32 + 0.36 * vary(x, y, 84);
  if (k === 2) return 0.32 + 0.36 * vary(x, y + 1, 84);
  if (k === 3) return 0.32 + 0.36 * vary(x, y, 85);
  return 0.32 + 0.36 * vary(x + 1, y, 85);
}

/**
 * Traces the bed of the watercourses: in each of their tiles a curve from every side the water runs
 * on through (to more marsh, or out into the river) to a point near the middle. The curves leave each
 * side at a right angle and at the same place as the neighbour's, so the bed winds from tile to tile.
 */
function traceCourses(c: Ctx2D, v: View): void {
  const s = v.tile;
  eachTile(v, (x, y, x0, y0, x1, y1) => {
    if (!isCourse(v, x, y)) return;
    const mx = x0 + (0.36 + 0.28 * vary(x, y, 86)) * s;
    const my = y0 + (0.36 + 0.28 * vary(x, y, 87)) * s;
    for (let q = 0; q < 4; q++) {
      const dx = neighbourDx(q);
      const dy = neighbourDy(q);
      if (clsAt(v, x + dx, y + dy) > G.Marsh) continue;
      const share = crossing(x, y, q);
      const ex = dx === 0 ? x0 + share * (x1 - x0) : dx > 0 ? x1 : x0;
      const ey = dy === 0 ? y0 + share * (y1 - y0) : dy > 0 ? y1 : y0;
      c.moveTo(ex, ey);
      c.quadraticCurveTo(ex - dx * s * 0.3, ey - dy * s * 0.3, mx, my);
    }
  });
}

/**
 * The wet middle of the broad marsh (the back marsh, and a flood channel two tiles wide): dark standing
 * water and mud, with the marsh's own green left as a margin round it where the land begins.
 */
function drawMarshCore(c: Ctx2D, v: View): void {
  const s = v.tile;
  const broad: TileTest = (x, y) => isMarsh(v, x, y) && !isCourse(v, x, y);
  const low: TileTest = (x, y) => clsAt(v, x, y) <= G.Marsh;
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1, y1) => traceAreaTile(c, broad, x, y, x0, y0, x1, y1));
  c.fillStyle = MARSH_CORE;
  c.fill();
  // The margin is the edge of the low ground (marsh and river together, so that a channel's mouth stays
  // open), stroked in the marsh's green and kept to the marsh itself.
  c.save();
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1, y1) => {
    if (isMarsh(v, x, y)) c.rect(x0, y0, x1 - x0, y1 - y0);
  });
  c.clip();
  c.beginPath();
  eachTile(v, (x, y, x0, y0, x1, y1) => traceAreaEdge(c, low, x, y, x0, y0, x1, y1));
  c.strokeStyle = MARSH_TONES[0] ?? PAL.marsh;
  c.lineWidth = s * 0.6;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

/**
 * Marsh: an old flood channel keeps a damp bed with a thread of standing water along its middle; a
 * reed bed keeps a wet middle with pools.
 */
function marshMarks(c: Ctx2D, v: View): void {
  const s = v.tile;
  drawMarshCore(c, v);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // The bed, then the thread of water in it; each swells into a pool near the middle of a tile, so that
  // the course is a chain of pools and narrows, as a channel is when the river has left it.
  const beds: readonly (readonly [string, number, number])[] = [
    [CHANNEL_BED, 0.4, 0.2],
    [CHANNEL_DAMP, 0.14, 0.09],
  ];
  for (const [colour, width, pool] of beds) {
    c.beginPath();
    traceCourses(c, v);
    c.strokeStyle = colour;
    c.lineWidth = s * width;
    c.stroke();
    c.beginPath();
    eachTile(v, (x, y, x0, y0) => {
      if (!isCourse(v, x, y)) return;
      const mx = x0 + (0.36 + 0.28 * vary(x, y, 86)) * s;
      const my = y0 + (0.36 + 0.28 * vary(x, y, 87)) * s;
      const swell = 1 + 0.9 * vary(x, y, 89);
      blob(c, mx, my, s * pool * swell * 1.3, s * pool * swell);
    });
    c.fillStyle = colour;
    c.fill();
  }

  c.beginPath();
  eachOfClass(v, G.Marsh, (x, y, x0, y0) => {
    if (isCourse(v, x, y) || vary(x, y, 80) > 0.5) return;
    const px = x0 + (0.34 + 0.32 * vary(x, y, 81)) * s;
    const py = y0 + (0.3 + 0.4 * vary(x, y, 82)) * s;
    blob(c, px, py, s * (0.2 + 0.1 * vary(x, y, 83)), s * (0.09 + 0.05 * vary(x, y, 88)));
  });
  c.fillStyle = POOL;
  c.fill();

  c.beginPath();
  eachOfClass(v, G.Marsh, (x, y, x0, y0) => {
    if (vary(x, y, 80) > 0.5) return;
    const course = isCourse(v, x, y);
    const px = course ? x0 + (0.36 + 0.28 * vary(x, y, 86)) * s : x0 + (0.34 + 0.32 * vary(x, y, 81)) * s;
    const py = course ? y0 + (0.36 + 0.28 * vary(x, y, 87)) * s : y0 + (0.3 + 0.4 * vary(x, y, 82)) * s;
    c.moveTo(px - s * 0.09, py);
    c.lineTo(px + s * 0.09, py);
  });
  c.strokeStyle = alpha(PAL.shallows, 0.6);
  c.lineWidth = Math.max(1, s / 24);
  c.stroke();
}

function drawMarks(c: Ctx2D, v: View, k: number): void {
  if (k === G.Basin) basinMarks(c, v);
  else if (k === G.Slope) slopeMarks(c, v);
  else if (k === G.Bank) bankMarks(c, v);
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
    if (k === G.Bank) fillRaised(c, v, k);
    else fillClass(c, v, k);
    blendTones(c, v, k);
    drawMarks(c, v, k);
    if (k === G.Water) drawShore(c, v);
  }
  drawStanding(c, v);
  c.restore();
}
