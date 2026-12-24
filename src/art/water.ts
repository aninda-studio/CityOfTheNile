// SPDX-License-Identifier: GPL-3.0-or-later
//
// The moving water: the river's ripples, flood water lying over the land and water standing in canals.
// It is painted over the cached ground on every frame, so it is built for speed, and for the graphics
// chip of a phone in particular, which copies pictures and fills plain rectangles very fast but is slow
// at large outlines with many curves:
//
//  - the still part of the picture (the flood with its deeper middle and pale rim, and the canals) is
//    painted once into an off-screen picture and kept until the water or the map changes. It covers a
//    block of tiles a little larger than the view, so that scrolling seldom repaints it;
//  - the ripples are one small tile of zigzag lines, painted once per zoom and laid over the water as a
//    repeating pattern through a short list of rectangles. Movement is nothing more than shifting that
//    pattern a little further north.
//
// A frame is then one copy and a few hundred rectangles at most. The flood is translucent, so the
// ground and the furrows of the fields show faintly through it.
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
/** A sound dike standing dry with flood water against it. */
const BANK = 4;

/**
 * How far the water comes onto a dike's tile before it meets the foot of the bank, as a fraction of a
 * tile (the bank is drawn 0.54 wide down the middle of its tile, with an outline).
 */
const BANK_FOOT = 0.2;

/** Tiles read around the block: tests on a tile's neighbours look this far. */
const PAD = 3;
/** The still picture is not kept above this many pixels (a very large screen): it is painted directly instead. */
const STILL_PIXELS_MAX = 8_000_000;

/** The ripple pattern repeats every so many tiles. */
const RIPPLE_TILES = 4;
/** Tiles a second that the ripples travel north (downstream). */
const RIVER_SPEED = 0.5;
const FLOOD_SPEED = 0.28;
/** Ripples keep this far, in tiles, from dry ground, where the water's edge is rounded and shallow. */
const RIPPLE_INSET = 0.3;

// Away from its edge the flood deepens towards the river's blue, but never reaches it: the river must
// still be found inside a flooded plain.
const FLOOD_DEEP = alpha(PAL.riverLight, 0.3);
const FLOOD_RIM = alpha(PAL.shallows, 0.45);
const CHANNEL_WATER = mix(PAL.river, PAL.riverLight, 0.6);
const RIVER_RIPPLE_ALPHA = 0.3;
const FLOOD_RIPPLE_ALPHA = 0.42;

type Surface = OffscreenCanvas | HTMLCanvasElement;

/** The kinds of water on a block of tiles and PAD tiles around it. */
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

/** Everything worked out for one block of tiles, kept from frame to frame. */
interface Shapes {
  map: MapState;
  rev: number;
  waterRev: number;
  grid: Grid;
  hasFlood: boolean;
  hasChannel: boolean;
  /** Rectangles (x, y, width, height in block pixels) through which the ripples show. */
  riverRipples: Float32Array;
  floodRipples: Float32Array;
  /** Whether the still picture in `stillSurface` shows this block. */
  stillPainted: boolean;
}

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

/** Marks the dry, sound dikes that have flood water beside them. */
function markBanks(g: Grid): void {
  const { map, ww, kinds } = g;
  const flooded = (i: number, j: number): boolean => kinds[j * ww + i] === FLOOD;
  for (let j = 1; j + 1 < kinds.length / ww; j++) {
    for (let i = 1; i + 1 < ww; i++) {
      const x = g.x - PAD + i;
      const y = g.y - PAD + j;
      if (kinds[j * ww + i] !== DRY || x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const t = y * map.w + x;
      if (map.feature[t] !== Feature.Dike || !map.dikeHp[t]) continue;
      if (flooded(i, j - 1) || flooded(i + 1, j) || flooded(i, j + 1) || flooded(i - 1, j))
        kinds[j * ww + i] = BANK;
    }
  }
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
  const g: Grid = { map, x, y, w, h, tile, ww, kinds };
  markBanks(g);
  return g;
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

// ---------------------------------------------------------------- the still picture

/** True where a flooded tile's water does not end in a rounded edge: at more water, or at the foot of a dike. */
function holdsWater(g: Grid): TileTest {
  return (x, y) => {
    const k = kindAt(g, x, y);
    return k === RIVER || k === FLOOD || k === BANK;
  };
}

/** The strips of water on a dike's own tile, between the tile's edge and the foot of the bank. */
function traceBankFoot(g: Grid, c: Ctx2D, x: number, y: number, x0: number, y0: number): void {
  const s = g.tile;
  const d = s * BANK_FOOT;
  if (kindAt(g, x, y - 1) === FLOOD) c.rect(x0, y0, s, d);
  if (kindAt(g, x + 1, y) === FLOOD) c.rect(x0 + s - d, y0, d, s);
  if (kindAt(g, x, y + 1) === FLOOD) c.rect(x0, y0 + s - d, s, d);
  if (kindAt(g, x - 1, y) === FLOOD) c.rect(x0, y0, d, s);
  // Inside a bend of the dike the water touches this tile only at a corner.
  for (const dy of [-1, 1]) {
    for (const dx of [-1, 1]) {
      if (kindAt(g, x + dx, y + dy) !== FLOOD) continue;
      if (kindAt(g, x + dx, y) !== BANK || kindAt(g, x, y + dy) !== BANK) continue;
      c.rect(dx < 0 ? x0 : x0 + s - d, dy < 0 ? y0 : y0 + s - d, d, d);
    }
  }
}

/**
 * Flood water over land: rounded where it ends on dry ground, square where it meets the river, and
 * brought up to the foot of any dike that holds it back.
 */
function traceFlood(g: Grid, c: Ctx2D): void {
  const wet = holdsWater(g);
  const flooded: TileTest = (x, y) => kindAt(g, x, y) === FLOOD;
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    const k = kindAt(g, x, y);
    if (k === BANK) traceBankFoot(g, c, x, y, x0, y0);
    // The river's own tiles are already water: only the corners that the flood wraps round are added there.
    else traceAreaTile(c, k === FLOOD ? wet : flooded, x, y, x0, y0, x1, y1);
  });
}

/** The flood away from its edge: tiles with water on every side. */
function traceDeep(g: Grid, c: Ctx2D): void {
  const wet = (x: number, y: number): boolean => kindAt(g, x, y) === RIVER || kindAt(g, x, y) === FLOOD;
  const deep = (x: number, y: number): boolean =>
    kindAt(g, x, y) === FLOOD && wet(x, y - 1) && wet(x + 1, y) && wet(x, y + 1) && wet(x - 1, y);
  const inside: TileTest = (x, y) => kindAt(g, x, y) === RIVER || deep(x, y);
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    if (kindAt(g, x, y) !== RIVER) traceAreaTile(c, inside, x, y, x0, y0, x1, y1);
  });
}

/** The line where the flood ends on dry ground. There is none against a dike: the water stands at its foot. */
function traceRim(g: Grid, c: Ctx2D): void {
  const wet = holdsWater(g);
  const flooded: TileTest = (x, y) => kindAt(g, x, y) === FLOOD;
  eachTile(g, (x, y, x0, y0, x1, y1) => {
    const k = kindAt(g, x, y);
    if (k !== RIVER && k !== BANK) traceAreaEdge(c, k === FLOOD ? wet : flooded, x, y, x0, y0, x1, y1);
  });
}

/** Centre lines of canals that hold water between dry banks. */
function traceChannels(g: Grid, c: Ctx2D): void {
  // Beyond the map there is nothing to join: the repeated edge tiles do not count here.
  const wet = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < g.map.w && y < g.map.h && kindAt(g, x, y) !== DRY;
  eachTile(g, (x, y, x0, y0) => {
    if (kindAt(g, x, y) !== CHANNEL) return;
    let mask = 0;
    if (wet(x, y - 1)) mask |= 1;
    if (wet(x + 1, y)) mask |= 2;
    if (wet(x, y + 1)) mask |= 4;
    if (wet(x - 1, y)) mask |= 8;
    traceJoins(c, mask, x, y, x0, y0, g.tile, 0);
  });
}

function paintFlood(c: Ctx2D, g: Grid): void {
  c.beginPath();
  traceFlood(g, c);
  c.fillStyle = PAL.flood;
  c.fill();
  c.beginPath();
  traceDeep(g, c);
  c.fillStyle = FLOOD_DEEP;
  c.fill();
  // A pale band along the water's edge, half of it on the wet ground just beyond.
  c.beginPath();
  traceRim(g, c);
  c.strokeStyle = FLOOD_RIM;
  c.lineWidth = g.tile * 0.22;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.stroke();
}

function paintChannels(c: Ctx2D, g: Grid): void {
  c.save();
  c.translate(g.tile * CANAL_BED_DX, g.tile * CANAL_BED_DY);
  c.beginPath();
  traceChannels(g, c);
  c.strokeStyle = CHANNEL_WATER;
  c.lineWidth = g.tile * CANAL_WATER;
  c.lineCap = 'butt';
  c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

/** Paints everything that does not move, with the block's corner at the origin. */
function paintStill(c: Ctx2D, sh: Shapes): void {
  if (sh.hasFlood) paintFlood(c, sh.grid);
  if (sh.hasChannel) paintChannels(c, sh.grid);
}

function makeSurface(w: number, h: number): Surface | null {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document === 'undefined') return null;
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}

function contextOf(surface: Surface): Ctx2D | null {
  // Both kinds of canvas answer alike here; the cast only picks one of the two signatures.
  return (surface as HTMLCanvasElement).getContext('2d');
}

/** One off-screen picture is reused for every block, so that scrolling does not keep asking for memory. */
let stillSurface: Surface | null = null;

/** The still picture of a block, painted if it is not there yet; null if it cannot be kept. */
function stillFor(sh: Shapes): Surface | null {
  const w = sh.grid.w * sh.grid.tile;
  const h = sh.grid.h * sh.grid.tile;
  if (w * h > STILL_PIXELS_MAX) return null;
  if (sh.stillPainted && stillSurface) return stillSurface;
  if (!stillSurface) stillSurface = makeSurface(w, h);
  if (!stillSurface) return null;
  const c = contextOf(stillSurface);
  if (!c) return null;
  if (stillSurface.width !== w || stillSurface.height !== h) {
    stillSurface.width = w;
    stillSurface.height = h;
  } else c.clearRect(0, 0, w, h);
  paintStill(c, sh);
  sh.stillPainted = true;
  return stillSurface;
}

// ---------------------------------------------------------------- where the ripples show

/**
 * Lists rectangles that cover the tiles of one kind of water, held back from dry ground and joined
 * along each row where they can be. Plain rectangles are the cheapest thing a phone can fill.
 */
function rippleRects(g: Grid, own: number, wet: (kind: number) => boolean): Float32Array {
  const out: number[] = [];
  const s = g.tile;
  // Whole pixels, so that the rectangles have hard edges and are filled by the fastest path.
  const m = Math.round(s * RIPPLE_INSET);
  const dry = (x: number, y: number): number => (wet(kindAt(g, x, y)) ? 0 : m);
  for (let y = g.y; y < g.y + g.h; y++) {
    const y0 = (y - g.y) * s;
    // The rectangle being built: left edge, right edge, top and bottom; `open` while its east side has no inset.
    let xa = 0;
    let xb = 0;
    let ya = 0;
    let yb = 0;
    let open = false;
    for (let x = g.x; x <= g.x + g.w; x++) {
      const mine = x < g.x + g.w && kindAt(g, x, y) === own;
      const top = mine ? y0 + dry(x, y - 1) : 0;
      const bottom = mine ? y0 + s - dry(x, y + 1) : 0;
      const left = mine ? dry(x - 1, y) : 0;
      if (open && mine && left === 0 && top === ya && bottom === yb) {
        xb = (x - g.x + 1) * s - dry(x + 1, y);
        open = dry(x + 1, y) === 0;
        continue;
      }
      if (xb > xa && yb > ya) out.push(xa, ya, xb - xa, yb - ya);
      xa = xb = 0;
      open = false;
      if (!mine) continue;
      xa = (x - g.x) * s + left;
      xb = (x - g.x + 1) * s - dry(x + 1, y);
      ya = top;
      yb = bottom;
      open = dry(x + 1, y) === 0;
    }
  }
  return Float32Array.from(out);
}

/** One short zigzag: the Egyptian painter's sign for water, used here as the highlight on a ripple. */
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

const rippleTiles = new Map<number, Surface | null>();
const patterns = new WeakMap<object, Map<number, CanvasPattern | null>>();

/** The ripple tile for a zoom, painted the first time it is asked for. */
function rippleTile(tile: number): Surface | null {
  const have = rippleTiles.get(tile);
  if (have !== undefined) return have;
  // Only the zooms in use are worth keeping: a pinch passes through many sizes once.
  if (rippleTiles.size > 12) rippleTiles.clear();
  const surface = makeSurface(RIPPLE_TILES * tile, RIPPLE_TILES * tile);
  const pc = surface ? contextOf(surface) : null;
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

/**
 * Pixels the ripples have travelled, wrapped to the pattern's height so that the number stays small.
 * Always a whole number: a pattern moved by part of a pixel has to be blended from its neighbours for
 * every pixel it covers, which blurs the wavelets and was the dearest thing in the whole frame.
 */
function driftAt(timeMs: number, speed: number, tile: number, still: boolean): number {
  if (still) return 0;
  const size = RIPPLE_TILES * tile;
  return Math.round(((((timeMs / 1000) * speed * tile) % size) + size) % size) % size;
}

/**
 * Lays the ripples over the listed rectangles, moved `drift` pixels to the north. The pattern starts at
 * the context's origin, so the origin is put where the pattern must start (a fixed place on the map,
 * less the drift) and the rectangles are moved back by as much.
 */
function fillRipples(c: Ctx2D, g: Grid, rects: Float32Array, drift: number, strength: number): void {
  if (rects.length === 0) return;
  const size = RIPPLE_TILES * g.tile;
  const ox = -((((g.x * g.tile) % size) + size) % size);
  const oy = -((((g.y * g.tile) % size) + size) % size) - drift;
  c.save();
  c.globalAlpha = strength;
  c.translate(ox, oy);
  for (let i = 0; i + 3 < rects.length; i += 4) {
    c.fillRect((rects[i] ?? 0) - ox, (rects[i + 1] ?? 0) - oy, rects[i + 2] ?? 0, rects[i + 3] ?? 0);
  }
  c.restore();
}

// ---------------------------------------------------------------- the layer

/** Blocks are this many tiles on a side: smaller where tiles are large, to keep the still picture small. */
function snapFor(tile: number): number {
  return tile >= 96 ? 2 : tile >= 48 ? 4 : 8;
}

let kept: Shapes | null = null;

/** What is known about the block of tiles around the view, from the last frame if nothing has changed since. */
function shapesFor(map: MapState, rx: number, ry: number, rw: number, rh: number, tile: number): Shapes {
  const snap = snapFor(tile);
  const x = Math.floor(rx / snap) * snap;
  const y = Math.floor(ry / snap) * snap;
  const w = Math.ceil((rx + rw) / snap) * snap - x;
  const h = Math.ceil((ry + rh) / snap) * snap - y;
  const k = kept;
  if (k && k.map === map && k.rev === map.rev && k.waterRev === map.waterRev) {
    const g = k.grid;
    if (g.tile === tile && g.x === x && g.y === y && g.w === w && g.h === h) return k;
  }
  const grid = makeGrid(map, x, y, w, h, tile);
  kept = {
    map,
    rev: map.rev,
    waterRev: map.waterRev,
    grid,
    hasFlood: grid.kinds.includes(FLOOD),
    hasChannel: grid.kinds.includes(CHANNEL),
    riverRipples: rippleRects(grid, RIVER, (kind) => kind === RIVER || kind === FLOOD),
    floodRipples: rippleRects(grid, FLOOD, (kind) => kind === RIVER || kind === FLOOD || kind === BANK),
    stillPainted: false,
  };
  return kept;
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
  const still = sh.hasFlood || sh.hasChannel;
  if (!still && sh.riverRipples.length === 0) return;
  const g = sh.grid;
  c.save();
  clipToRegion(c, map, rx, ry, rw, rh, tile);
  c.translate((g.x - rx) * tile, (g.y - ry) * tile);
  if (still) {
    const picture = stillFor(sh);
    if (picture) c.drawImage(picture, 0, 0);
    else paintStill(c, sh);
  }
  const pattern = ripplePattern(c, tile);
  if (pattern) {
    c.fillStyle = pattern;
    fillRipples(c, g, sh.riverRipples, driftAt(timeMs, RIVER_SPEED, tile, reducedMotion), RIVER_RIPPLE_ALPHA);
    fillRipples(c, g, sh.floodRipples, driftAt(timeMs, FLOOD_SPEED, tile, reducedMotion), FLOOD_RIPPLE_ALPHA);
  }
  c.restore();
}
