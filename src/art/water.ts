// SPDX-License-Identifier: GPL-3.0-or-later
//
// The moving water: the river's ripples, flood water lying over the land and water standing in canals.
// It is painted over the cached ground on every frame, so it is built for speed:
//
//  - the outlines (flooded area, its deeper middle, its rim, the river, the canals) are traced once into
//    Path2D objects and kept until the water or the map changes, for a block of tiles a little larger
//    than the view so that scrolling seldom rebuilds them;
//  - the ripples are one small tile of zigzag lines, painted once per zoom and laid over the water as a
//    repeating pattern; movement is nothing more than shifting that pattern a little further north.
//
// A frame is then a handful of fills. The flood is translucent, so the ground and the furrows of the
// fields show faintly through it; it is paler at its edge and deeper away from it.
import { Feature, type MapState, Terrain } from '../core/types';
import { type Ctx2D, vary } from './brush';
import { CANAL_BED_DX, CANAL_BED_DY, CANAL_WATER, traceJoins } from './cover-lines';
import { clipToRegion, type TileTest, traceAreaEdge, traceAreaTile } from './ground-shape';
import { alpha, mix } from './ground-tones';
import { PAL } from './palette';

/** What kind of water, if any, lies on a tile. */
const DRY = 0;
const RIVER = 1;
const FLOOD = 2;
/** A canal carrying water between dry banks. */
const CHANNEL = 3;

/** The outlines are built for blocks of this many tiles, so that they survive small movements of the view. */
const SNAP = 8;
/** Tiles read around the block: tests on a tile's neighbours look this far. */
const PAD = 3;

/** The ripple pattern repeats every so many tiles. A multiple of SNAP divides evenly, which keeps it anchored to the map. */
const RIPPLE_TILES = 4;
/** Tiles a second that the ripples travel north (downstream). */
const RIVER_SPEED = 0.5;
const FLOOD_SPEED = 0.28;

const FLOOD_DEEP = alpha(PAL.river, 0.34);
const FLOOD_RIM = alpha(PAL.shallows, 0.45);
const CHANNEL_WATER = mix(PAL.river, PAL.riverLight, 0.6);
const RIVER_RIPPLE_ALPHA = 0.3;
const FLOOD_RIPPLE_ALPHA = 0.42;

type Trace = (sink: CanvasPath) => boolean;

/** One outline: kept as a Path2D where the browser has them, traced afresh on each use where it has not. */
interface Layer {
  any: boolean;
  path: Path2D | null;
  trace: Trace;
}

interface Shapes {
  map: MapState;
  rev: number;
  waterRev: number;
  tile: number;
  /** The block of tiles the outlines cover. */
  x: number;
  y: number;
  w: number;
  h: number;
  flood: Layer;
  deep: Layer;
  rim: Layer;
  river: Layer;
  channel: Layer;
}

interface Grid {
  map: MapState;
  x: number;
  y: number;
  w: number;
  h: number;
  tile: number;
  ww: number;
  kinds: Uint8Array;
}

type Surface = OffscreenCanvas | HTMLCanvasElement;

/** Takes path commands and does nothing: used to learn whether an outline is empty. */
const NO_SINK: CanvasPath = {
  arc() {},
  arcTo() {},
  bezierCurveTo() {},
  closePath() {},
  ellipse() {},
  lineTo() {},
  moveTo() {},
  quadraticCurveTo() {},
  rect() {},
  roundRect() {},
};

// ---------------------------------------------------------------- which water lies where

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** A canal tile under water is part of the flood once the water is over the land beside it. */
function canalOverflows(map: MapState, x: number, y: number): boolean {
  for (let k = 0; k < 4; k++) {
    const nx = x + (k === 1 ? 1 : k === 3 ? -1 : 0);
    const ny = y + (k === 2 ? 1 : k === 0 ? -1 : 0);
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
    const j = ny * map.w + nx;
    if (map.water[j] && map.terrain[j] !== Terrain.Water && map.feature[j] !== Feature.Canal) return true;
  }
  return false;
}

function kindOf(map: MapState, x: number, y: number): number {
  const i = y * map.w + x;
  if (map.terrain[i] === Terrain.Water) return RIVER;
  if (!map.water[i]) return DRY;
  if (map.feature[i] !== Feature.Canal) return FLOOD;
  return canalOverflows(map, x, y) ? FLOOD : CHANNEL;
}

function makeGrid(map: MapState, x: number, y: number, w: number, h: number, tile: number): Grid {
  const ww = w + PAD * 2;
  const wh = h + PAD * 2;
  const kinds = new Uint8Array(ww * wh);
  for (let j = 0; j < wh; j++) {
    for (let i = 0; i < ww; i++) {
      // Beyond the map the nearest tile repeats, so the flood does not end in a rim along the map's edge.
      kinds[j * ww + i] = kindOf(map, clamp(x - PAD + i, 0, map.w - 1), clamp(y - PAD + j, 0, map.h - 1));
    }
  }
  return { map, x, y, w, h, tile, ww, kinds };
}

function kindAt(g: Grid, x: number, y: number): number {
  return g.kinds[(y - g.y + PAD) * g.ww + (x - g.x + PAD)] ?? DRY;
}

/** Visits the block's tiles and one ring around them with their pixel corners. */
function eachTile(
  g: Grid,
  fn: (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => void,
): void {
  const yEnd = Math.min(g.map.h - 1, g.y + g.h);
  const xEnd = Math.min(g.map.w - 1, g.x + g.w);
  for (let y = Math.max(0, g.y - 1); y <= yEnd; y++) {
    const y0 = (y - g.y) * g.tile;
    for (let x = Math.max(0, g.x - 1); x <= xEnd; x++) {
      const x0 = (x - g.x) * g.tile;
      fn(x, y, x0, y0, x0 + g.tile, y0 + g.tile);
    }
  }
}

// ---------------------------------------------------------------- outlines

/** Flood water over land, rounded where it ends on dry ground and square where it meets the river. */
function traceFlood(g: Grid, sink: CanvasPath): boolean {
  const wet: TileTest = (x, y) => kindAt(g, x, y) === RIVER || kindAt(g, x, y) === FLOOD;
  const flooded: TileTest = (x, y) => kindAt(g, x, y) === FLOOD;
  let any = false;
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    const k = kindAt(g, x, y);
    if (k === FLOOD) any = true;
    // The river's own tiles are already water: only the corners that the flood wraps round are added there.
    traceAreaTile(sink, k === FLOOD ? wet : flooded, x, y, x0, y0, x1, y1);
  });
  return any;
}

/** The flood away from its edge: tiles with water on every side. */
function traceDeep(g: Grid, sink: CanvasPath): boolean {
  const wet = (x: number, y: number): boolean => kindAt(g, x, y) === RIVER || kindAt(g, x, y) === FLOOD;
  const deep = (x: number, y: number): boolean =>
    kindAt(g, x, y) === FLOOD && wet(x, y - 1) && wet(x + 1, y) && wet(x, y + 1) && wet(x - 1, y);
  const inside: TileTest = (x, y) => kindAt(g, x, y) === RIVER || deep(x, y);
  let any = false;
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    if (kindAt(g, x, y) === RIVER) return;
    if (deep(x, y)) any = true;
    traceAreaTile(sink, inside, x, y, x0, y0, x1, y1);
  });
  return any;
}

/** The line where the flood ends on dry ground. */
function traceRim(g: Grid, sink: CanvasPath): boolean {
  const wet: TileTest = (x, y) => kindAt(g, x, y) === RIVER || kindAt(g, x, y) === FLOOD;
  const flooded: TileTest = (x, y) => kindAt(g, x, y) === FLOOD;
  let any = false;
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    const k = kindAt(g, x, y);
    if (k === RIVER) return;
    if (k === FLOOD) any = true;
    traceAreaEdge(sink, k === FLOOD ? wet : flooded, x, y, x0, y0, x1, y1);
  });
  return any;
}

/** The river, with the same rounded banks as the ground gives it. */
function traceRiver(g: Grid, sink: CanvasPath): boolean {
  const river: TileTest = (x, y) => kindAt(g, x, y) === RIVER;
  let any = false;
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    if (river(x, y)) any = true;
    traceAreaTile(sink, river, x, y, x0, y0, x1, y1);
  });
  return any;
}

/** Centre lines of canals that hold water between dry banks. */
function traceChannels(g: Grid, sink: CanvasPath): boolean {
  let any = false;
  eachTile(g, (x, y, x0, y0) => {
    if (kindAt(g, x, y) !== CHANNEL) return;
    let mask = 0;
    if (kindAt(g, x, y - 1) !== DRY) mask |= 1;
    if (kindAt(g, x + 1, y) !== DRY) mask |= 2;
    if (kindAt(g, x, y + 1) !== DRY) mask |= 4;
    if (kindAt(g, x - 1, y) !== DRY) mask |= 8;
    traceJoins(sink, mask, x, y, x0, y0, g.tile, 0);
    any = true;
  });
  return any;
}

function makeLayer(trace: Trace): Layer {
  if (typeof Path2D === 'undefined') return { any: trace(NO_SINK), path: null, trace };
  const path = new Path2D();
  return { any: trace(path), path, trace };
}

let kept: Shapes | null = null;

function snapDown(v: number): number {
  return Math.floor(v / SNAP) * SNAP;
}

/** The outlines for the view, from the last frame if nothing has changed since. */
function shapesFor(map: MapState, rx: number, ry: number, rw: number, rh: number, tile: number): Shapes {
  const x = snapDown(rx);
  const y = snapDown(ry);
  const w = snapDown(rx + rw + SNAP - 1) - x;
  const h = snapDown(ry + rh + SNAP - 1) - y;
  const k = kept;
  if (k && k.map === map && k.rev === map.rev && k.waterRev === map.waterRev && k.tile === tile) {
    if (k.x === x && k.y === y && k.w === w && k.h === h) return k;
  }
  const g = makeGrid(map, x, y, w, h, tile);
  kept = {
    map,
    rev: map.rev,
    waterRev: map.waterRev,
    tile,
    x,
    y,
    w,
    h,
    flood: makeLayer((sink) => traceFlood(g, sink)),
    deep: makeLayer((sink) => traceDeep(g, sink)),
    rim: makeLayer((sink) => traceRim(g, sink)),
    river: makeLayer((sink) => traceRiver(g, sink)),
    channel: makeLayer((sink) => traceChannels(g, sink)),
  };
  return kept;
}

function fillLayer(c: Ctx2D, layer: Layer): void {
  if (layer.path) {
    c.fill(layer.path);
    return;
  }
  c.beginPath();
  layer.trace(c);
  c.fill();
}

function strokeLayer(c: Ctx2D, layer: Layer): void {
  if (layer.path) {
    c.stroke(layer.path);
    return;
  }
  c.beginPath();
  layer.trace(c);
  c.stroke();
}

// ---------------------------------------------------------------- ripples

/**
 * One short zigzag: the Egyptian painter's sign for water, used here as the highlight on a ripple.
 */
function traceWavelet(c: Ctx2D, x: number, y: number, peaks: number, s: number): void {
  const step = s * 0.085;
  const rise = s * 0.055;
  c.moveTo(x, y);
  for (let n = 1; n <= peaks * 2; n++) c.lineTo(x + n * step, y - (n % 2 ? rise : 0));
}

/** Paints the repeating tile of ripples: wavelets scattered evenly, none touching the tile's edge. */
function paintRipples(c: Ctx2D, tile: number): void {
  const cols = RIPPLE_TILES;
  const rows = RIPPLE_TILES + 1;
  const cellW = tile;
  const cellH = (RIPPLE_TILES * tile) / rows;
  c.beginPath();
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (vary(i, j, 400) < 0.25) continue;
      const peaks = vary(i, j, 401) < 0.4 ? 3 : 2;
      const x = (i + 0.08 + vary(i, j, 402) * (0.84 - peaks * 0.17)) * cellW;
      const y = (j + 0.35 + vary(i, j, 403) * 0.5) * cellH;
      traceWavelet(c, x, y, peaks, tile);
    }
  }
  c.strokeStyle = PAL.foam;
  c.lineWidth = Math.max(1, tile / 22);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

function makeSurface(size: number): Surface | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size, size);
  if (typeof document === 'undefined') return null;
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  return el;
}

const rippleTiles = new Map<number, Surface | null>();
const patterns = new WeakMap<object, Map<number, CanvasPattern | null>>();

/** The ripple tile for a zoom, painted the first time it is asked for. */
function rippleTile(tile: number): Surface | null {
  const have = rippleTiles.get(tile);
  if (have !== undefined) return have;
  // Only the zooms in use are worth keeping: a pinch passes through many sizes once.
  if (rippleTiles.size > 12) rippleTiles.clear();
  const surface = makeSurface(RIPPLE_TILES * tile);
  const pc = surface ? (surface as HTMLCanvasElement).getContext('2d') : null;
  if (pc) paintRipples(pc, tile);
  const made = pc ? surface : null;
  rippleTiles.set(tile, made);
  return made;
}

/** The ripples as a repeating fill for this context; null where no off-screen canvas can be made. */
function ripplePattern(c: Ctx2D, tile: number): CanvasPattern | null {
  let mine = patterns.get(c);
  if (!mine) {
    mine = new Map();
    patterns.set(c, mine);
  }
  const have = mine.get(tile);
  if (have !== undefined) return have;
  if (mine.size > 12) mine.clear();
  const surface = rippleTile(tile);
  const made = surface ? c.createPattern(surface, 'repeat') : null;
  mine.set(tile, made);
  return made;
}

/** Lays the ripples over one outline, moved `drift` pixels to the north. */
function fillRipples(c: Ctx2D, sh: Shapes, layer: Layer, pattern: CanvasPattern, drift: number, strength: number): void {
  if (!layer.any) return;
  c.globalAlpha = strength;
  c.fillStyle = pattern;
  if (typeof DOMMatrix !== 'undefined' && typeof pattern.setTransform === 'function') {
    pattern.setTransform(new DOMMatrix([1, 0, 0, 1, 0, -drift]));
    fillLayer(c, layer);
  } else {
    // Without pattern transforms the outline becomes a clip and the whole pattern slides behind it.
    c.save();
    if (layer.path) c.clip(layer.path);
    else {
      c.beginPath();
      layer.trace(c);
      c.clip();
    }
    c.translate(0, -drift);
    c.fillRect(0, 0, sh.w * sh.tile, sh.h * sh.tile + drift);
    c.restore();
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------- the layer

function paintFlood(c: Ctx2D, sh: Shapes): void {
  if (!sh.flood.any) return;
  c.fillStyle = PAL.flood;
  fillLayer(c, sh.flood);
  if (sh.deep.any) {
    c.fillStyle = FLOOD_DEEP;
    fillLayer(c, sh.deep);
  }
  // A pale band along the water's edge, half of it on the wet ground just beyond.
  c.strokeStyle = FLOOD_RIM;
  c.lineWidth = sh.tile * 0.22;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  strokeLayer(c, sh.rim);
}

function paintChannels(c: Ctx2D, sh: Shapes): void {
  if (!sh.channel.any) return;
  c.save();
  c.translate(sh.tile * CANAL_BED_DX, sh.tile * CANAL_BED_DY);
  c.strokeStyle = CHANNEL_WATER;
  c.lineWidth = sh.tile * CANAL_WATER;
  c.lineCap = 'butt';
  c.lineJoin = 'round';
  strokeLayer(c, sh.channel);
  c.restore();
}

/** Pixels the ripples have travelled, wrapped to the pattern's height so that the number stays small. */
function driftAt(timeMs: number, speed: number, tile: number, still: boolean): number {
  if (still) return 0;
  const size = RIPPLE_TILES * tile;
  return (((timeMs / 1000) * speed * tile) % size + size) % size;
}

/** River and flood water for a region; called every frame, so it must be cheap. */
export function drawWater(
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tile: number,
  timeMs: number,
  reducedMotion: boolean,
): void {
  if (rw <= 0 || rh <= 0) return;
  const sh = shapesFor(map, rx, ry, rw, rh, tile);
  if (!sh.flood.any && !sh.river.any && !sh.channel.any) return;
  c.save();
  clipToRegion(c, map, rx, ry, rw, rh, tile);
  c.translate((sh.x - rx) * tile, (sh.y - ry) * tile);
  paintFlood(c, sh);
  paintChannels(c, sh);
  const pattern = ripplePattern(c, tile);
  if (pattern) {
    fillRipples(c, sh, sh.river, pattern, driftAt(timeMs, RIVER_SPEED, tile, reducedMotion), RIVER_RIPPLE_ALPHA);
    fillRipples(c, sh, sh.flood, pattern, driftAt(timeMs, FLOOD_SPEED, tile, reducedMotion), FLOOD_RIPPLE_ALPHA);
  }
  c.restore();
}
