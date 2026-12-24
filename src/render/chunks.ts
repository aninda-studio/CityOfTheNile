// SPDX-License-Identifier: GPL-3.0-or-later
//
// Cached ground. The map is cut into square cells, each painted once into its own off-screen canvas
// and copied to the screen every frame. A cell is repainted only when the tiles in or beside it have
// changed, and only a few cells are painted per frame: until a cell is ready, the older drawing of the
// same ground is shown stretched, so neither zooming nor a busy harvest stalls the frame.
import type { Ctx2D } from '../art';
import { growthStep } from '../art/cover-fields';
import { soilTone } from '../art/ground-tones';
import { K } from '../core/constants';
import { CropStage, type MapState, Terrain } from '../core/types';
import type { TileRect, ViewTransform } from './camera';
import { contextOf, makeSurface, releaseSurface, type Surface } from './surface';

/** Side of a ground chunk in tiles (technical design, section 6). */
export const CHUNK_TILES = 16;

/** No cached canvas is wider or taller than this many device pixels. */
export const CELL_PX_MAX = 1024;

const CELL_TILES_MIN = 4;

/** Cells painted per frame once the view is covered. */
const BUILD_PER_FRAME = 3;
/** Painting stops early when it has used this much of the frame, in milliseconds. */
const BUILD_MS = 5;
/** With nothing to show yet, a longer first frame is better than watching the map arrive in pieces. */
const BUILD_MS_COLD = 30;
/** Cached pixels kept before cells that are out of view are dropped (4 bytes each). */
const PIXEL_BUDGET = 14_000_000;
/**
 * Soil dries, is silted and crops grow day by day without the map's revision counters moving. Every
 * so many days the cells are compared again, so that the ground follows them; all cells are compared
 * on the same day, so neighbours never show the soil of different days.
 */
const SOIL_CHECK_DAYS = 4;

/**
 * Side of a cached cell in tiles for a given tile size: a whole chunk normally, a half or a quarter of
 * one when zoomed far in, where a whole chunk would be a canvas of tens of megabytes.
 */
export function cellTilesFor(tilePx: number): number {
  let n = CHUNK_TILES;
  while (n > CELL_TILES_MIN && n * tilePx > CELL_PX_MAX) n >>= 1;
  return n;
}

/** A block of cells: cx0..cx1-1 by cy0..cy1-1. */
export interface CellRange {
  cx0: number;
  cy0: number;
  cx1: number;
  cy1: number;
}

/** Fills `out` with the cells that hold any of the given tiles. */
export function visibleCells(tiles: TileRect, cellTiles: number, out: CellRange): CellRange {
  if (tiles.x1 <= tiles.x0 || tiles.y1 <= tiles.y0) {
    out.cx0 = out.cy0 = out.cx1 = out.cy1 = 0;
    return out;
  }
  out.cx0 = Math.floor(tiles.x0 / cellTiles);
  out.cy0 = Math.floor(tiles.y0 / cellTiles);
  out.cx1 = Math.ceil(tiles.x1 / cellTiles);
  out.cy1 = Math.ceil(tiles.y1 / cellTiles);
  return out;
}

/**
 * A number that changes when anything the ground drawing depends on changes inside a square of tiles.
 * Comparing it after `map.rev` or `map.cropRev` moves tells which cells need repainting, so that one
 * new road does not repaint the whole valley.
 */
export function cellSignature(map: MapState, x0: number, y0: number, size: number): number {
  const x1 = Math.min(map.w, x0 + size);
  const y1 = Math.min(map.h, y0 + size);
  let h = 0x811c9dc5 | 0;
  for (let y = y0; y < y1; y++) {
    let i = y * map.w + x0;
    for (let x = x0; x < x1; x++, i++) {
      const lay =
        (map.terrain[i] ?? 0) |
        ((map.feature[i] ?? 0) << 3) |
        ((map.plan[i] ?? 0) << 6) |
        ((map.crop[i] ?? 0) << 9) |
        ((map.cropStage[i] ?? 0) << 11) |
        (soilLook(map, i) << 14);
      const rise = (map.elev[i] ?? 0) | ((map.dikeHp[i] ?? 0) << 8) | ((map.bld[i] ?? 0) << 16);
      h = Math.imul(h ^ lay, 16777619);
      h = Math.imul(h ^ rise, 16777619);
    }
  }
  return h;
}

/**
 * What the ground art shows of a soil tile's slowly changing values, in a few bits: the tone of the
 * soil (from fertility and moisture), how far a growing crop has come, and whether an empty field is
 * damp enough to sow. These move without `map.rev` or `cropRev` moving, so the cache looks again every
 * few days (see `SOIL_CHECK_DAYS`).
 */
function soilLook(map: MapState, i: number): number {
  if (map.terrain[i] !== Terrain.Soil) return 0;
  const wet = map.wet[i] ?? 0;
  const tone = soilTone(map.fert[i] ?? 0, wet);
  if (!map.crop[i]) return tone;
  const stage = map.cropStage[i];
  const growing = stage === CropStage.Growing ? growthStep(map.cropAge[i] ?? 0) : 0;
  const ready = stage === CropStage.Empty && wet >= K.sowMoisture ? 1 : 0;
  return tone | (growing << 4) | (ready << 7);
}

/** Paints tiles rx..rx+rw-1 by ry..ry+rh-1 with the context's origin at the block's corner. */
export type GroundPainter = (
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tilePx: number,
) => void;

interface Cell {
  surface: Surface;
  ctx: Ctx2D;
  /** The ground changed since this was painted; it is still shown until repainted. */
  stale: boolean;
  lastUsed: number;
  pixels: number;
}

/** All the cells for one tile size. */
class CellGrid {
  readonly cols: number;
  readonly rows: number;
  readonly cells: (Cell | null)[];
  readonly sigs: Int32Array;
  readonly dirty: Uint8Array;
  built = 0;

  constructor(
    readonly tilePx: number,
    readonly cellTiles: number,
    readonly mapW: number,
    readonly mapH: number,
  ) {
    this.cols = Math.ceil(mapW / cellTiles);
    this.rows = Math.ceil(mapH / cellTiles);
    const n = this.cols * this.rows;
    this.cells = new Array<Cell | null>(n).fill(null);
    this.sigs = new Int32Array(n);
    this.dirty = new Uint8Array(n);
  }
}

export class GroundCache {
  /** Visible cells still waiting to be painted or repainted after the last frame. */
  pending = 0;
  /** Cells painted during the last frame. */
  paintedLastFrame = 0;

  private current: CellGrid | null = null;
  /** The grid for the tile size shown before the last change, kept as a stand-in while `current` fills. */
  private previous: CellGrid | null = null;
  /** True when `current` held every visible cell at the last frame. */
  private complete = false;
  private terrain: Uint8Array | null = null;
  private rev = -1;
  private cropRev = -1;
  private soilCheck = -1;
  private pixels = 0;
  private readonly range: CellRange = { cx0: 0, cy0: 0, cx1: 0, cy1: 0 };

  constructor(
    private readonly paint: GroundPainter,
    private readonly backdrop: string,
  ) {}

  /**
   * Draws the ground for the visible tiles onto `c`, painting a few missing or stale cells first.
   * `day` is the game's day number, by which the slow changes of the soil are looked for.
   */
  draw(
    c: Ctx2D,
    map: MapState,
    view: ViewTransform,
    tiles: TileRect,
    buildPx: number,
    frame: number,
    day = 0,
  ): void {
    if (this.terrain !== map.terrain) {
      this.reset();
      this.terrain = map.terrain;
    }
    const soilCheck = Math.floor(day / SOIL_CHECK_DAYS);
    let grid = this.current;
    if (!grid || grid.tilePx !== buildPx) grid = this.switchTo(buildPx, map);
    else if (map.rev !== this.rev || map.cropRev !== this.cropRev || soilCheck !== this.soilCheck) {
      this.sign(grid, map, true);
    }
    this.rev = map.rev;
    this.cropRev = map.cropRev;
    this.soilCheck = soilCheck;

    const range = visibleCells(tiles, grid.cellTiles, this.range);
    const missing = this.build(grid, map, range);
    if (missing > 0) {
      this.fillAbsent(c, grid, view, range);
      if (this.previous) this.blit(c, this.previous, view, tiles, frame);
    }
    this.blit(c, grid, view, tiles, frame);
    if (missing === 0 && this.previous) {
      this.release(this.previous);
      this.previous = null;
    }
    this.complete = missing === 0;
    if (this.pixels > PIXEL_BUDGET) this.evict(grid, frame);
  }

  /** Drops every cached drawing. */
  reset(): void {
    if (this.current) this.release(this.current);
    if (this.previous) this.release(this.previous);
    this.current = null;
    this.previous = null;
    this.complete = false;
    this.terrain = null;
    this.pending = 0;
  }

  private switchTo(buildPx: number, map: MapState): CellGrid {
    const old = this.current;
    if (old) {
      // Keep whichever older grid covers the view best as the stand-in.
      if (this.previous && !this.complete) {
        this.release(old);
      } else {
        if (this.previous) this.release(this.previous);
        this.previous = old;
      }
    }
    const grid = new CellGrid(buildPx, cellTilesFor(buildPx), map.w, map.h);
    this.sign(grid, map, false);
    this.current = grid;
    this.complete = false;
    return grid;
  }

  /** Recomputes every cell's signature; with `mark`, cells whose ground changed are flagged stale. */
  private sign(grid: CellGrid, map: MapState, mark: boolean): void {
    const t = grid.cellTiles;
    let changed = false;
    for (let cy = 0; cy < grid.rows; cy++) {
      for (let cx = 0; cx < grid.cols; cx++) {
        const i = cy * grid.cols + cx;
        const sig = cellSignature(map, cx * t, cy * t, t);
        if (mark && sig !== grid.sigs[i]) {
          grid.dirty[i] = 1;
          changed = true;
        }
        grid.sigs[i] = sig;
      }
    }
    if (changed) this.spreadStale(grid);
  }

  /** The art blends across tile edges, so a change also dates the cells around the one it lies in. */
  private spreadStale(grid: CellGrid): void {
    for (let cy = 0; cy < grid.rows; cy++) {
      for (let cx = 0; cx < grid.cols; cx++) {
        const i = cy * grid.cols + cx;
        if (!grid.dirty[i]) continue;
        grid.dirty[i] = 0;
        for (let ny = Math.max(0, cy - 1); ny <= Math.min(grid.rows - 1, cy + 1); ny++) {
          for (let nx = Math.max(0, cx - 1); nx <= Math.min(grid.cols - 1, cx + 1); nx++) {
            const cell = grid.cells[ny * grid.cols + nx];
            if (cell) cell.stale = true;
          }
        }
      }
    }
  }

  /** Paints missing cells, then stale ones, within the frame's allowance. Returns how many are still missing. */
  private build(grid: CellGrid, map: MapState, range: CellRange): number {
    const cold = grid.built === 0 && !this.previous;
    const limitMs = cold ? BUILD_MS_COLD : BUILD_MS;
    const start = performance.now();
    let painted = 0;
    let missing = 0;
    let stale = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let cy = range.cy0; cy < range.cy1; cy++) {
        for (let cx = range.cx0; cx < range.cx1; cx++) {
          const cell = grid.cells[cy * grid.cols + cx] ?? null;
          if (pass === 0 ? cell !== null : cell === null || !cell.stale) continue;
          const within = (cold || painted < BUILD_PER_FRAME) && performance.now() - start < limitMs;
          if (painted === 0 || within) {
            this.paintCell(grid, map, cx, cy);
            painted++;
          } else if (pass === 0) {
            missing++;
          } else {
            stale++;
          }
        }
      }
    }
    this.paintedLastFrame = painted;
    this.pending = missing + stale;
    return missing;
  }

  private paintCell(grid: CellGrid, map: MapState, cx: number, cy: number): void {
    const t = grid.cellTiles;
    const x0 = cx * t;
    const y0 = cy * t;
    const wTiles = Math.min(t, grid.mapW - x0);
    const hTiles = Math.min(t, grid.mapH - y0);
    const i = cy * grid.cols + cx;
    let cell = grid.cells[i] ?? null;
    if (!cell) {
      const surface = makeSurface(wTiles * grid.tilePx, hTiles * grid.tilePx);
      cell = {
        surface,
        ctx: contextOf(surface, true),
        stale: false,
        lastUsed: 0,
        pixels: surface.width * surface.height,
      };
      grid.cells[i] = cell;
      grid.built++;
      this.pixels += cell.pixels;
    }
    const k = cell.ctx;
    k.save();
    k.fillStyle = this.backdrop;
    k.fillRect(0, 0, wTiles * grid.tilePx, hTiles * grid.tilePx);
    this.paint(k, map, x0, y0, wTiles, hTiles, grid.tilePx);
    k.restore();
    cell.stale = false;
  }

  /** Covers the places where no cell is ready, so that nothing of the last frame shows through. */
  private fillAbsent(c: Ctx2D, grid: CellGrid, view: ViewTransform, range: CellRange): void {
    const side = grid.cellTiles * view.tilePx;
    c.fillStyle = this.backdrop;
    for (let cy = range.cy0; cy < range.cy1; cy++) {
      for (let cx = range.cx0; cx < range.cx1; cx++) {
        if (grid.cells[cy * grid.cols + cx]) continue;
        c.fillRect(cx * side - view.left, cy * side - view.top, side, side);
      }
    }
  }

  /** Copies a grid's painted cells for the visible tiles to the screen, stretched if its size differs. */
  private blit(c: Ctx2D, grid: CellGrid, view: ViewTransform, tiles: TileRect, frame: number): void {
    const t = grid.cellTiles;
    const px = view.tilePx;
    const exact = grid.tilePx === px;
    const cx0 = Math.floor(tiles.x0 / t);
    const cy0 = Math.floor(tiles.y0 / t);
    const cx1 = Math.min(grid.cols, Math.ceil(tiles.x1 / t));
    const cy1 = Math.min(grid.rows, Math.ceil(tiles.y1 / t));
    for (let cy = cy0; cy < cy1; cy++) {
      for (let cx = cx0; cx < cx1; cx++) {
        const cell = grid.cells[cy * grid.cols + cx];
        if (!cell) continue;
        cell.lastUsed = frame;
        const dx = cx * t * px - view.left;
        const dy = cy * t * px - view.top;
        if (exact) {
          c.drawImage(cell.surface, dx, dy);
        } else {
          const wTiles = Math.min(t, grid.mapW - cx * t);
          const hTiles = Math.min(t, grid.mapH - cy * t);
          c.drawImage(cell.surface, dx, dy, wTiles * px, hTiles * px);
        }
      }
    }
  }

  /** Drops the cells of `grid` that have gone longest without being shown until the budget is met. */
  private evict(grid: CellGrid, frame: number): void {
    while (this.pixels > PIXEL_BUDGET) {
      let oldest = -1;
      let age = frame;
      for (let i = 0; i < grid.cells.length; i++) {
        const cell = grid.cells[i];
        if (cell && cell.lastUsed < age) {
          age = cell.lastUsed;
          oldest = i;
        }
      }
      const cell = oldest < 0 ? null : grid.cells[oldest];
      if (!cell) return;
      this.pixels -= cell.pixels;
      releaseSurface(cell.surface);
      grid.cells[oldest] = null;
      grid.built--;
    }
  }

  private release(grid: CellGrid): void {
    for (let i = 0; i < grid.cells.length; i++) {
      const cell = grid.cells[i];
      if (!cell) continue;
      this.pixels -= cell.pixels;
      releaseSurface(cell.surface);
      grid.cells[i] = null;
    }
    grid.built = 0;
  }
}
