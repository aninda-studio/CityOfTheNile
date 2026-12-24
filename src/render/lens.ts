// SPDX-License-Identifier: GPL-3.0-or-later
//
// Map lenses: a tint laid over the map to answer one question at a glance. Where would a flood of this
// height reach? How fertile is the soil? Where is the ground damp, and where can a home fetch water?
// What lies within reach of the market?
//
// Colour is never the only signal. Every lens steps in brightness from one class to the next, and the
// classes a player must not confuse also differ in pattern (hatching, waves, dots), so the lenses read
// the same for players who do not tell red from green, and on a washed-out screen in the sun.
//
// Each tile's class is worked out when the question or the map changes, not every frame; a frame only
// fills runs of equal tiles.
import type { Ctx2D } from '../art';
import { K } from '../core/constants';
import { floodReachAt } from '../core/flood';
import {
  type Content,
  type GameState,
  type MapState,
  type ReachId,
  type SimContext,
  Terrain,
} from '../core/types';
import type { TileRect, ViewTransform } from './camera';
import { contextOf, makeSurface } from './surface';
import type { Lens, RenderOptions } from './types';

const UNREACHED = 65535;

/** Class 0 is always "leave this tile alone". */
export const FLOOD_COVERED = 1;
export const FLOOD_DRY = 2;
/** Fertility and moisture come in four bands, 1 (least) to 4 (most); 5 marks ground that is not soil. */
export const NOT_SOIL = 5;
/** Added to a moisture band where a home could fetch water. */
export const WATER_NEAR = 8;
export const REACH_IN = 1;
export const REACH_FAR = 2;
export const REACH_OUT = 3;

/** How far beyond reach still counts as "far" rather than "out of reach": half as far again. */
const FAR_FACTOR = 1.5;

/** 1 poor (below 25), 2 thin, 3 good, 4 rich (75 and over). */
export function fertilityBand(fert: number): number {
  return fert >= 75 ? 4 : fert >= 50 ? 3 : fert >= 25 ? 2 : 1;
}

/** 1 dry, 2 drying, 3 damp enough to sow, 4 soaked. */
export function moistureBand(wet: number): number {
  if (wet >= 80) return 4;
  if (wet >= K.sowMoisture) return 3;
  return wet >= K.sowMoisture / 2 ? 2 : 1;
}

/**
 * The largest field value that still counts as within reach of `id` (technical design 5.3): twice the
 * widest radius any building gives it, in half tiles. Stores have no cut-off, so the distance at which
 * hauling starts to slow is used instead.
 */
export function reachLimit(content: Content, id: ReachId): number {
  if (id === 'store') return K.storeNear * 2;
  let radius = id === 'water' ? K.waterReach : 0;
  for (const def of Object.values(content.buildings)) {
    for (const r of def.reach ?? []) if (r.id === id && r.radius > radius) radius = r.radius;
  }
  return radius * 2;
}

/** Within reach, far (a little beyond; for stores, where hauling is slow), or out of reach. */
export function reachBand(value: number, limit: number, id: ReachId): number {
  if (value <= limit) return REACH_IN;
  const far = id === 'store' ? K.storeFar * 2 : limit * FAR_FACTOR;
  return value <= far ? REACH_FAR : REACH_OUT;
}

function classifyFlood(out: Uint8Array, map: MapState, cubits: number): void {
  const covered = floodReachAt(map, cubits);
  for (let i = 0; i < out.length; i++) {
    out[i] = map.terrain[i] === Terrain.Water ? 0 : covered[i] ? FLOOD_COVERED : FLOOD_DRY;
  }
}

function classifyFertility(out: Uint8Array, map: MapState): void {
  for (let i = 0; i < out.length; i++) {
    const t = map.terrain[i];
    out[i] = t === Terrain.Water ? 0 : t === Terrain.Soil ? fertilityBand(map.fert[i] ?? 0) : NOT_SOIL;
  }
}

/** Least field value on the tiles round a building: the value the building itself is judged by. */
function reachAround(map: MapState, field: Uint16Array, x: number, y: number, w: number, h: number): number {
  let low = UNREACHED;
  for (let ty = Math.max(0, y - 1); ty <= Math.min(map.h - 1, y + h); ty++) {
    for (let tx = Math.max(0, x - 1); tx <= Math.min(map.w - 1, x + w); tx++) {
      const v = field[ty * map.w + tx] ?? UNREACHED;
      if (v < low) low = v;
    }
  }
  return low;
}

function classifyWater(out: Uint8Array, s: GameState, ctx: SimContext): void {
  const map = s.map;
  const field = ctx.cache.reach.water;
  const limit = reachLimit(ctx.content, 'water');
  for (let i = 0; i < out.length; i++) {
    if (map.terrain[i] === Terrain.Water) {
      out[i] = 0;
      continue;
    }
    const near = (field[i] ?? UNREACHED) <= limit ? WATER_NEAR : 0;
    out[i] = moistureBand(map.water[i] ? 100 : (map.wet[i] ?? 0)) | near;
  }
  // The field is blank under a building; a home is served if the ground at its door is.
  for (const b of s.buildings) {
    if (reachAround(map, field, b.x, b.y, b.w, b.h) > limit) continue;
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) out[y * map.w + x] |= WATER_NEAR;
    }
  }
}

function classifyReach(out: Uint8Array, s: GameState, ctx: SimContext, id: ReachId): void {
  const map = s.map;
  const field = ctx.cache.reach[id];
  const limit = reachLimit(ctx.content, id);
  for (let i = 0; i < out.length; i++) {
    out[i] = map.terrain[i] === Terrain.Water ? 0 : reachBand(field[i] ?? UNREACHED, limit, id);
  }
  // Nobody walks through a building, so the field is blank under it: show the building as it is served.
  for (const b of s.buildings) {
    const band = reachBand(reachAround(map, field, b.x, b.y, b.w, b.h), limit, id);
    for (let y = b.y; y < b.y + b.h; y++) {
      for (let x = b.x; x < b.x + b.w; x++) out[y * map.w + x] = band;
    }
  }
}

/** Fills `out` (one entry per tile) with the class each tile has under a lens. */
export function classifyLens(
  out: Uint8Array,
  lens: Lens,
  s: GameState,
  ctx: SimContext,
  level: number,
  reach: ReachId,
): void {
  if (lens === 'flood') classifyFlood(out, s.map, level);
  else if (lens === 'fertility') classifyFertility(out, s.map);
  else if (lens === 'water') classifyWater(out, s, ctx);
  else if (lens === 'reach') classifyReach(out, s, ctx, reach);
  else out.fill(0);
}

// ---------------------------------------------------------------- how each class looks

type Hatch = 'none' | 'diag' | 'cross' | 'waves' | 'dots';
const HATCHES: readonly Hatch[] = ['none', 'diag', 'cross', 'waves', 'dots'];

interface Look {
  /** Mask and value picking the tiles this look applies to. */
  mask: number;
  value: number;
  fill: string | null;
  hatch: Hatch;
}

const look = (value: number, fill: string | null, hatch: Hatch = 'none', mask = 7): Look => ({
  mask,
  value,
  fill,
  hatch,
});

/** Brightness falls from dry to covered, rises with fertility, falls with moisture, falls with distance. */
const LOOKS: Record<Lens, readonly Look[]> = {
  none: [],
  flood: [look(FLOOD_COVERED, 'rgba(18,62,140,0.52)', 'waves'), look(FLOOD_DRY, 'rgba(255,246,214,0.5)')],
  fertility: [
    look(1, 'rgba(70,24,16,0.62)', 'cross'),
    look(2, 'rgba(150,92,36,0.52)', 'diag'),
    look(3, 'rgba(176,196,70,0.48)'),
    look(4, 'rgba(226,255,140,0.6)'),
    look(NOT_SOIL, 'rgba(34,32,36,0.36)'),
  ],
  water: [
    look(1, 'rgba(255,238,196,0.42)'),
    look(2, 'rgba(150,200,214,0.48)'),
    look(3, 'rgba(58,128,196,0.56)'),
    look(4, 'rgba(16,52,130,0.64)'),
    look(WATER_NEAR, null, 'dots', WATER_NEAR),
  ],
  reach: [
    look(REACH_IN, 'rgba(206,255,196,0.4)'),
    look(REACH_FAR, 'rgba(226,160,48,0.5)', 'diag'),
    look(REACH_OUT, 'rgba(36,26,38,0.62)', 'cross'),
  ],
};

const HATCH_DARK = 'rgba(24,16,10,0.62)';
const HATCH_LIGHT = 'rgba(255,255,255,0.66)';

/** Paints one tile of a hatch; it repeats without a seam in both directions. */
function paintHatch(k: Ctx2D, hatch: Hatch, px: number): void {
  const lw = Math.max(1, Math.round(px / 14));
  k.lineWidth = lw;
  k.lineCap = 'square';
  k.strokeStyle = HATCH_DARK;
  k.beginPath();
  if (hatch === 'diag' || hatch === 'cross') {
    // Two strokes half a tile apart; drawn past the corners so that the repeats join up.
    for (const shift of [-px / 2, px / 2]) {
      k.moveTo(-px + shift, px * 2);
      k.lineTo(px * 2 + shift, -px);
    }
    if (hatch === 'cross') {
      for (const shift of [-px / 2, px / 2]) {
        k.moveTo(-px + shift, -px);
        k.lineTo(px * 2 + shift, px * 2);
      }
    }
    k.stroke();
  } else if (hatch === 'waves') {
    k.strokeStyle = HATCH_LIGHT;
    for (const y of [px * 0.25, px * 0.75]) {
      k.moveTo(0, y);
      k.quadraticCurveTo(px * 0.25, y - px * 0.16, px * 0.5, y);
      k.quadraticCurveTo(px * 0.75, y + px * 0.16, px, y);
    }
    k.stroke();
  } else if (hatch === 'dots') {
    // A small light dot with a dark rim: it shows on pale sand and on dark, wet soil alike.
    k.lineWidth = Math.max(1, Math.round(px / 28));
    k.arc(px / 2, px / 2, Math.max(1.5, px * 0.07), 0, Math.PI * 2);
    k.fillStyle = '#ffffff';
    k.fill();
    k.stroke();
  }
}

export class LensLayer {
  private classes = new Uint8Array(0);
  private readonly patterns = new Map<number, CanvasPattern>();
  private patternPx = 0;

  private lens: Lens = 'none';
  private level = -1;
  private reach: ReachId = 'market';
  private terrain: Uint8Array | null = null;
  private rev = -1;
  private waterRev = -1;
  private day = -1;
  private cacheRev = -1;
  private cacheDay = -1;

  /** Tints the visible tiles for the lens chosen in `o`. Draws nothing for lens 'none'. */
  draw(
    c: Ctx2D,
    s: GameState,
    ctx: SimContext,
    o: RenderOptions,
    view: ViewTransform,
    tiles: TileRect,
  ): void {
    if (o.lens === 'none') return;
    this.refresh(s, ctx, o);
    const px = view.tilePx;
    c.save();
    // Work in map pixels, so that hatches stay fixed to the ground while the map is dragged.
    c.translate(-view.left, -view.top);
    const looks = LOOKS[o.lens];
    for (let k = 0; k < looks.length; k++) {
      const item = looks[k] as Look;
      if (item.fill) {
        c.fillStyle = item.fill;
        this.fillRuns(c, s.map, tiles, px, item);
      }
      if (item.hatch !== 'none') {
        c.fillStyle = this.pattern(c, item.hatch, px);
        this.fillRuns(c, s.map, tiles, px, item);
      }
    }
    // A firm line where the answer changes: the flood's edge, the limit of a walk for water.
    if (o.lens === 'flood') this.strokeEdges(c, s.map, tiles, px, 7);
    else if (o.lens === 'water') this.strokeEdges(c, s.map, tiles, px, WATER_NEAR);
    c.restore();
  }

  reset(): void {
    this.terrain = null;
    this.patterns.clear();
  }

  /** Works the classes out again if the question, the map or the day has changed. */
  private refresh(s: GameState, ctx: SimContext, o: RenderOptions): void {
    const map = s.map;
    // The flood only moves in quarter cubits, the unit heights are stored in.
    const level = Math.round(o.lensLevel * 4) / 4;
    const cache = ctx.cache;
    const same =
      this.lens === o.lens &&
      this.level === level &&
      this.reach === o.lensReach &&
      this.terrain === map.terrain &&
      this.rev === map.rev &&
      this.waterRev === map.waterRev &&
      this.day === s.day &&
      this.cacheRev === cache.rev &&
      this.cacheDay === cache.day;
    if (same) return;
    if (this.classes.length !== map.w * map.h) this.classes = new Uint8Array(map.w * map.h);
    classifyLens(this.classes, o.lens, s, ctx, level, o.lensReach);
    this.lens = o.lens;
    this.level = level;
    this.reach = o.lensReach;
    this.terrain = map.terrain;
    this.rev = map.rev;
    this.waterRev = map.waterRev;
    this.day = s.day;
    this.cacheRev = cache.rev;
    this.cacheDay = cache.day;
  }

  /** Fills each run of neighbouring tiles of one look with the present fill style. */
  private fillRuns(c: Ctx2D, map: MapState, tiles: TileRect, px: number, item: Look): void {
    const cls = this.classes;
    for (let y = tiles.y0; y < tiles.y1; y++) {
      const row = y * map.w;
      let start = -1;
      for (let x = tiles.x0; x <= tiles.x1; x++) {
        const hit = x < tiles.x1 && ((cls[row + x] ?? 0) & item.mask) === item.value;
        if (hit && start < 0) start = x;
        if (!hit && start >= 0) {
          c.fillRect(start * px, y * px, (x - start) * px, px);
          start = -1;
        }
      }
    }
  }

  /**
   * A dark line with a light one inside it along every edge where two land tiles differ in the bits of
   * `mask`. Open river is no one's neighbour: the bank is plain enough already.
   */
  private strokeEdges(c: Ctx2D, map: MapState, tiles: TileRect, px: number, mask: number): void {
    const cls = this.classes;
    c.beginPath();
    for (let y = tiles.y0; y < tiles.y1; y++) {
      for (let x = tiles.x0; x < tiles.x1; x++) {
        const here = cls[y * map.w + x] ?? 0;
        if (here === 0) continue;
        const east = x + 1 < map.w ? (cls[y * map.w + x + 1] ?? 0) : 0;
        const south = y + 1 < map.h ? (cls[(y + 1) * map.w + x] ?? 0) : 0;
        if (east !== 0 && (east & mask) !== (here & mask)) {
          c.moveTo((x + 1) * px, y * px);
          c.lineTo((x + 1) * px, (y + 1) * px);
        }
        if (south !== 0 && (south & mask) !== (here & mask)) {
          c.moveTo(x * px, (y + 1) * px);
          c.lineTo((x + 1) * px, (y + 1) * px);
        }
      }
    }
    const lw = Math.max(2, Math.round(px / 10));
    c.lineCap = 'square';
    c.lineWidth = lw + 2;
    c.strokeStyle = 'rgba(16,24,48,0.9)';
    c.stroke();
    c.lineWidth = Math.max(1, lw - 1);
    c.strokeStyle = '#ffffff';
    c.stroke();
  }

  /** The repeating hatch for one tile size, made the first time it is asked for. */
  private pattern(c: Ctx2D, hatch: Hatch, px: number): CanvasPattern | string {
    if (px !== this.patternPx) {
      this.patterns.clear();
      this.patternPx = px;
    }
    const key = HATCHES.indexOf(hatch);
    let p = this.patterns.get(key);
    if (!p) {
      const surface = makeSurface(px, px);
      paintHatch(contextOf(surface), hatch, px);
      const made = c.createPattern(surface, 'repeat');
      if (!made) return 'rgba(0,0,0,0)';
      p = made;
      this.patterns.set(key, p);
    }
    return p;
  }
}
