// SPDX-License-Identifier: GPL-3.0-or-later
//
// The map renderer (technical design, section 6). It reads the game state and draws it; it never
// changes it. Layers, back to front:
//
//   1. ground: terrain, fields, roads, canals, dikes and plans, from cached chunks (chunks.ts)
//   2. river and flood water, drawn afresh every frame so that it can ripple
//   3. shadows of trees, walking figures and boats (buildings carry theirs in their own pictures)
//   4. everything that stands up, back of the map first (standing.ts, sprites.ts, actors.ts)
//   5. the lens tint (lens.ts)
//   6. the selection outline, the ghost and the tile marker (overlay.ts)
//   7. effects (effects.ts)
//
// A frame allocates nothing: every list, rectangle and description it needs is kept and reused. Memory
// is only asked for when the map itself changes or a new picture has to be painted.
import {
  type BuildingSprite,
  buildingHeight,
  type Ctx2D,
  drawBoat,
  drawBuilding,
  drawGround,
  drawGroundCover,
  drawnAs,
  drawWater,
  treeHeight,
} from '../art';
import { dayOfYear, seasonOf } from '../core/calendar';
import type { Building, BuildingId, Content, GameState, MapState, Season, SimContext } from '../core/types';
import { type Actor, Actors, densityFor } from './actors';
import {
  centreCameraOn,
  chooseBuildPx,
  clampCamera,
  makeViewport,
  panCamera,
  screenOfTile,
  type TileRect,
  tileAtPoint,
  type Viewport,
  type ViewTransform,
  viewTransform,
  visibleTiles,
  type ZoomRest,
  zoomCameraAt,
} from './camera';
import { GroundCache } from './chunks';
import { type EffectKind, Effects } from './effects';
import { LensLayer } from './lens';
import { crossTile, drawPaintGhost, markRing, outlineGhost, outlineSelected, tintTile } from './overlay';
import {
  BUILT_STEPS,
  blitSprite,
  describeBuilding,
  PROGRESS_STEPS,
  SPRITE_TYPES_MAX,
  SpriteCache,
  spriteKey,
  treeFrame,
} from './sprites';
import { firstSouthOf, type Standing, StandingList } from './standing';
import { type Camera, type Ghost, type MapRenderer, type RenderOptions, TILE } from './types';

export type { EffectKind } from './effects';

/** Figures for the development read-out and for tests; refreshed by every call to `render`. */
export interface RenderStats {
  /** Time the last call to `render` took, in milliseconds. */
  frameMs: number;
  /** The mean of the same over the last sixty frames. */
  meanMs: number;
  /** Ground cells in view still waiting to be painted or repainted. */
  chunksPending: number;
  /** Pictures of buildings and trees held in the cache. */
  sprites: number;
  /** Trees and buildings drawn in the last frame. */
  standing: number;
  /** Walking figures and boats drawn in the last frame. */
  actors: number;
}

/** The map renderer with the parts that are not in the shared contract (src/render/types.ts). */
export interface Renderer extends MapRenderer {
  /** Plays a short effect over a tile: a sparkle, a puff of dust or a rising mark. */
  addEffect(kind: EffectKind, tileX: number, tileY: number): void;
  readonly stats: RenderStats;
}

/** Shown beyond the edges of the map. */
const SURROUND = '#241b14';
/** Under ground cells that are not painted yet. */
const BACKDROP = '#c9a873';
/** Cast shadows; the same tone the art uses, so that the renderer's and the art's shadows agree. */
const SHADE = 'rgba(43,29,20,0.28)';
/** Below this tile size shadows of trees and figures are specks not worth drawing. */
const SHADOW_PX_MIN = 12;
const GHOST_ALPHA = 0.62;
/** The moment at which figures and boats are held when motion is reduced. */
const STILL_MS = 0;

class CanvasRenderer implements Renderer {
  readonly camera: Camera = { x: 0, y: 0, zoom: 1 };
  readonly stats: RenderStats = {
    frameMs: 0,
    meanMs: 0,
    chunksPending: 0,
    sprites: 0,
    standing: 0,
    actors: 0,
  };

  private readonly c: Ctx2D;
  private vp: Viewport = makeViewport(0, 0, 1);
  private readonly view: ViewTransform = { tilePx: TILE, left: 0, top: 0 };
  private readonly tiles: TileRect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  private readonly rest: ZoomRest = { buildPx: 0, lastPx: 0, changedAt: 0 };
  private frame = 0;
  private dayOfYear = 0;
  /** Times of the last frames, for the mean in `stats`. */
  private readonly recent = new Float64Array(60);
  private recentSum = 0;

  private readonly ground: GroundCache;
  private readonly sprites = new SpriteCache();
  private readonly standing = new StandingList();
  private readonly actors = new Actors();
  private readonly lens = new LensLayer();
  private readonly effects = new Effects();

  private content: Content | null = null;
  private readonly typeIndex = new Map<BuildingId, number>();
  /**
   * Numbers for the drawings a mission shows in place of a building's own (a store pit for the
   * granary), by the drawing's name. They follow the building types' numbers, so that a kept picture
   * of one mission's drawing is never taken for another's.
   */
  private readonly standInIndex = new Map<string, number>();
  private standingItems: Standing[] | null = null;
  /** Most tiles any building's picture rises above its footprint. */
  private tallest = 1;
  /** One description, rewritten for each building drawn. */
  private readonly desc: BuildingSprite = {
    type: 'house',
    w: 1,
    h: 1,
    level: 0,
    built: 1,
    stage: 0,
    progress: 0,
    hp: 100,
    variant: 0,
    active: false,
    season: 0,
    flooded: false,
  };

  constructor(private readonly canvas: HTMLCanvasElement) {
    // The whole canvas is painted every frame, so it needs no transparency of its own.
    const c = canvas.getContext('2d', { alpha: false });
    if (!c) throw new Error('This device cannot give a 2D drawing surface.');
    this.c = c;
    this.ground = new GroundCache((k, map, rx, ry, rw, rh, tilePx) => {
      drawGround(k, map, rx, ry, rw, rh, tilePx);
      drawGroundCover(k, map, rx, ry, rw, rh, tilePx, this.dayOfYear);
    }, BACKDROP);
  }

  // ------------------------------------------------------------------ camera

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.vp = makeViewport(cssWidth, cssHeight, dpr);
    if (this.canvas.width !== this.vp.pxW) this.canvas.width = this.vp.pxW;
    if (this.canvas.height !== this.vp.pxH) this.canvas.height = this.vp.pxH;
  }

  tileAt(sx: number, sy: number): { x: number; y: number } {
    return tileAtPoint(this.camera, this.vp, sx, sy);
  }

  screenOf(tx: number, ty: number): { x: number; y: number } {
    return screenOfTile(this.camera, this.vp, tx, ty);
  }

  panBy(dxCss: number, dyCss: number): void {
    panCamera(this.camera, this.vp, dxCss, dyCss);
  }

  zoomAt(sx: number, sy: number, factor: number): void {
    zoomCameraAt(this.camera, this.vp, sx, sy, factor);
  }

  centreOn(tx: number, ty: number): void {
    centreCameraOn(this.camera, tx, ty);
  }

  clamp(s: GameState): void {
    clampCamera(this.camera, this.vp, s.map.w, s.map.h);
  }

  addEffect(kind: EffectKind, tileX: number, tileY: number): void {
    this.effects.add(kind, tileX, tileY);
  }

  reset(): void {
    this.ground.reset();
    this.sprites.reset();
    this.standing.reset();
    this.actors.reset();
    this.lens.reset();
    this.effects.clear();
    this.standingItems = null;
    this.rest.buildPx = 0;
  }

  destroy(): void {
    this.reset();
    // Give the screen-sized backing store back at once.
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.vp = makeViewport(0, 0, 1);
  }

  // ------------------------------------------------------------------ the frame

  render(s: GameState, ctx: SimContext, o: RenderOptions): void {
    const vp = this.vp;
    if (vp.pxW === 0 || vp.pxH === 0) return;
    const started = performance.now();
    const c = this.c;
    const map = s.map;
    this.frame++;
    this.useContent(ctx.content);
    this.dayOfYear = dayOfYear(s.day);
    const view = viewTransform(this.camera, vp, this.view);
    const tiles = visibleTiles(view, vp, map.w, map.h, this.tiles);
    const buildPx = chooseBuildPx(this.rest, view.tilePx, started);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    this.drawSurround(c, map, view);
    this.ground.draw(c, map, view, tiles, buildPx, this.frame, s.day);
    this.drawWater(c, map, view, tiles, o);

    this.sprites.beginFrame(this.frame, buildPx);
    this.useStanding(s);
    // With reduced motion the figures and boats are still there, each held where it stands at one
    // moment: a town with nobody in it reads as abandoned, and nothing that stands still can unsettle.
    const density = densityFor(view.tilePx / (TILE * vp.dpr));
    const clock = o.reducedMotion ? STILL_MS : o.timeMs;
    const walkers = this.actors.collect(s, ctx, tiles, clock, density);
    this.drawShadows(c, view, tiles, walkers);
    this.stats.standing = this.drawStanding(c, s, view, tiles, o, walkers);

    this.lens.draw(c, s, ctx, o, view, tiles);
    this.drawSelection(c, s, ctx, view, o);
    if (o.ghost) this.drawGhost(c, s, ctx, view, o.ghost);
    if (o.markTile >= 0 && o.markTile < map.w * map.h) this.drawMark(c, map, view, o);
    this.effects.draw(c, view, tiles, started, o.reducedMotion);
    this.sprites.endFrame();
    this.keepStats(walkers, performance.now() - started);
  }

  private keepStats(walkers: number, ms: number): void {
    const st = this.stats;
    const slot = this.frame % this.recent.length;
    this.recentSum += ms - (this.recent[slot] ?? 0);
    this.recent[slot] = ms;
    st.frameMs = ms;
    st.meanMs = this.recentSum / Math.min(this.frame, this.recent.length);
    st.chunksPending = this.ground.pending;
    st.sprites = this.sprites.count;
    st.actors = walkers;
  }

  /** Building types are numbered once per content table; sprite keys are built from the numbers. */
  private useContent(content: Content): void {
    if (this.content === content) return;
    this.content = content;
    this.typeIndex.clear();
    let n = 0;
    for (const id of Object.keys(content.buildings) as BuildingId[]) this.typeIndex.set(id, n++);
    this.standInIndex.clear();
    this.sprites.reset();
    this.standing.reset();
  }

  private readonly typeIndexOf = (type: BuildingId): number => this.typeIndex.get(type) ?? 0;

  /**
   * The number a building's picture is kept under: its type's, unless the mission on screen draws the
   * building as something else, which then has a number of its own.
   */
  private pictureIndex(type: BuildingId, typeIndex: number): number {
    return pictureNumber(drawnAs(type), type, typeIndex, this.typeIndex.size, this.standInIndex, () =>
      this.sprites.reset(),
    );
  }

  /** Brings the sorted list of trees and buildings up to date and notes how tall the tallest is. */
  private useStanding(s: GameState): void {
    this.standing.ensure(s.map, s.buildings, this.typeIndexOf);
    if (this.standingItems === this.standing.items) return;
    this.standingItems = this.standing.items;
    let tallest = treeHeight();
    for (const item of this.standingItems) {
      const b = item.building;
      if (!b) continue;
      // Homes change rank without the map changing, so allow for the tallest rank now.
      const rise = buildingHeight(b.type, b.level === undefined ? 0 : 5);
      if (rise > tallest) tallest = rise;
    }
    this.tallest = tallest;
  }

  /** Paints the strip beyond the map's edge, when any of it is in view. */
  private drawSurround(c: Ctx2D, map: MapState, view: ViewTransform): void {
    const px = view.tilePx;
    const inside =
      view.left >= 0 &&
      view.top >= 0 &&
      view.left + this.vp.pxW <= map.w * px &&
      view.top + this.vp.pxH <= map.h * px;
    if (inside) return;
    c.fillStyle = SURROUND;
    c.fillRect(0, 0, this.vp.pxW, this.vp.pxH);
  }

  private drawWater(c: Ctx2D, map: MapState, view: ViewTransform, tiles: TileRect, o: RenderOptions): void {
    const w = tiles.x1 - tiles.x0;
    const h = tiles.y1 - tiles.y0;
    if (w <= 0 || h <= 0) return;
    const px = view.tilePx;
    c.save();
    c.translate(tiles.x0 * px - view.left, tiles.y0 * px - view.top);
    drawWater(c, map, tiles.x0, tiles.y0, w, h, px, o.timeMs, o.reducedMotion);
    c.restore();
  }

  /**
   * One flat patch under every tree, figure and boat in view. They go into a single path filled once,
   * so that shadows which overlap do not add up to a darker blot.
   */
  private drawShadows(c: Ctx2D, view: ViewTransform, tiles: TileRect, walkers: number): void {
    const px = view.tilePx;
    if (px < SHADOW_PX_MIN) return;
    const list = this.standing.items;
    c.beginPath();
    for (let i = firstSouthOf(list, tiles.y0 - 1); i < list.length; i++) {
      const item = list[i] as Standing;
      if (item.south > tiles.y1 + 1) break;
      if (!item.tree || item.x + 2 < tiles.x0 || item.x > tiles.x1) continue;
      const cx = (item.x + 0.64) * px - view.left;
      const cy = (item.y + 0.9) * px - view.top;
      c.moveTo(cx + px * 0.38, cy);
      c.ellipse(cx, cy, px * 0.38, px * 0.13, 0, 0, Math.PI * 2);
    }
    for (let i = 0; i < walkers; i++) {
      const a = this.actors.out[i] as Actor;
      const cx = (a.x + 0.05) * px - view.left;
      const cy = a.y * px - view.top;
      const rx = px * (a.boat === 'barge' ? 0.75 : a.boat ? 0.5 : 0.12);
      c.moveTo(cx + rx, cy);
      c.ellipse(cx, cy, rx, px * (a.boat ? 0.09 : 0.045), 0, 0, Math.PI * 2);
    }
    c.fillStyle = SHADE;
    c.fill();
  }

  /**
   * Trees and buildings from the back of the map to the front, with the walking figures slipped in
   * where their feet fall. Returns how many trees and buildings were drawn.
   */
  private drawStanding(
    c: Ctx2D,
    s: GameState,
    view: ViewTransform,
    tiles: TileRect,
    o: RenderOptions,
    walkers: number,
  ): number {
    const list = this.standing.items;
    const season = seasonOf(s.day);
    const treeRise = treeHeight();
    // Nothing whose footprint ends further south than this can reach up into the view.
    const lastRow = tiles.y1 + this.standing.deepest + this.tallest;
    let next = 0;
    let drawn = 0;
    for (let i = firstSouthOf(list, tiles.y0); i < list.length; i++) {
      const item = list[i] as Standing;
      if (item.south > lastRow) break;
      while (next < walkers && (this.actors.out[next] as Actor).y < item.south) {
        this.drawActor(c, this.actors.out[next++] as Actor, view);
      }
      if (item.x + item.w + 1 <= tiles.x0 || item.x - 1 >= tiles.x1) continue;
      if (item.tree) {
        if (item.y - treeRise >= tiles.y1) continue;
        this.drawTree(c, item, view, o);
      } else {
        const b = item.building as Building;
        if (item.y >= tiles.y1 && item.y - buildingHeight(b.type, b.level ?? 0) >= tiles.y1) continue;
        this.drawBuilding(c, s.map, b, item.typeIndex, season, view);
      }
      drawn++;
    }
    while (next < walkers) this.drawActor(c, this.actors.out[next++] as Actor, view);
    return drawn;
  }

  private drawTree(c: Ctx2D, item: Standing, view: ViewTransform, o: RenderOptions): void {
    const px = view.tilePx;
    const frame = treeFrame(o.timeMs, item.sway, o.reducedMotion);
    const sp = this.sprites.tree(item.variant, frame);
    blitSprite(c, sp, item.x * px - view.left, item.y * px - view.top, px);
  }

  private drawBuilding(
    c: Ctx2D,
    map: MapState,
    b: Building,
    typeIndex: number,
    season: Season,
    view: ViewTransform,
  ): void {
    const px = view.tilePx;
    const picture = this.pictureIndex(b.type, typeIndex);
    const key = describeBuilding(this.desc, b, picture, season, standsInWater(map, b));
    this.drawSprite(c, key, b.x * px - view.left, b.y * px - view.top, px);
  }

  /** Draws the building described in `this.desc` from the cache, or directly if it is too big to keep. */
  private drawSprite(c: Ctx2D, key: number, x: number, y: number, px: number): void {
    const sp = this.sprites.building(this.desc, key);
    if (sp) {
      blitSprite(c, sp, x, y, px);
      return;
    }
    c.save();
    c.translate(x, y);
    drawBuilding(c, this.desc, px, 0);
    c.restore();
  }

  /** A figure is copied from its kept picture; a boat, which rocks with its phase, is drawn afresh. */
  private drawActor(c: Ctx2D, a: Actor, view: ViewTransform): void {
    const px = view.tilePx;
    const x = Math.round(a.x * px) - view.left;
    const y = Math.round(a.y * px) - view.top;
    if (a.person) {
      blitSprite(c, this.sprites.person(a.person, a.facing, a.phase, a.look ?? 0), x, y, px);
    } else if (a.boat) {
      c.save();
      c.translate(x, y);
      drawBoat(c, a.boat, a.facing, a.phase, px);
      c.restore();
    }
  }

  // ------------------------------------------------------------------ marks for the player's hand

  private drawSelection(
    c: Ctx2D,
    s: GameState,
    ctx: SimContext,
    view: ViewTransform,
    o: RenderOptions,
  ): void {
    if (o.selectedId <= 0) return;
    let b = ctx.cache.byId.get(o.selectedId);
    for (let i = 0; !b && i < s.buildings.length; i++) {
      if (s.buildings[i]?.id === o.selectedId) b = s.buildings[i];
    }
    if (!b) return;
    const px = view.tilePx;
    const x = b.x * px - view.left;
    const y = b.y * px - view.top;
    outlineSelected(c, x, y, b.w * px, b.h * px, px, o.timeMs, o.reducedMotion);
  }

  private drawGhost(c: Ctx2D, s: GameState, ctx: SimContext, view: ViewTransform, ghost: Ghost): void {
    if (ghost.kind === 'paint') {
      drawPaintGhost(c, s.map, view, ghost.tiles, ghost.ok);
      return;
    }
    const def = ctx.content.buildings[ghost.b];
    if (!def) return;
    const px = view.tilePx;
    const x = ghost.x * px - view.left;
    const y = ghost.y * px - view.top;
    const tiles = ghost.check.tiles;
    for (let k = 0; k < def.w * def.h; k++) {
      const tx = k % def.w;
      tintTile(c, x + tx * px, y + ((k - tx) / def.w) * px, px, tiles[k] !== false);
    }
    c.globalAlpha = GHOST_ALPHA;
    this.drawSprite(c, this.describeGhost(ctx.content, ghost.b, seasonOf(s.day)), x, y, px);
    c.globalAlpha = 1;
    outlineGhost(c, x, y, def.w * px, def.h * px, px, ghost.check.ok);
    for (let k = 0; k < def.w * def.h; k++) {
      if (tiles[k] !== false) continue;
      const tx = k % def.w;
      crossTile(c, x + tx * px, y + ((k - tx) / def.w) * px, px);
    }
  }

  /** Fills `this.desc` with the finished, sound look of a building type and returns its sprite key. */
  private describeGhost(content: Content, type: BuildingId, season: Season): number {
    const def = content.buildings[type];
    const stages = content.monuments[type]?.stages.length ?? 0;
    const d = this.desc;
    d.type = type;
    d.w = def.w;
    d.h = def.h;
    d.level = type === 'house' ? 1 : 0;
    d.built = 1;
    d.stage = Math.max(0, stages - 1);
    d.progress = stages > 0 ? 1 : 0;
    d.hp = 100;
    d.variant = 0;
    d.active = false;
    d.season = season;
    d.flooded = false;
    const progress = stages > 0 ? PROGRESS_STEPS : 0;
    const picture = this.pictureIndex(type, this.typeIndexOf(type));
    return spriteKey(picture, d.level, d.stage, progress, BUILT_STEPS, 0, false, season, 0);
  }

  private drawMark(c: Ctx2D, map: MapState, view: ViewTransform, o: RenderOptions): void {
    const px = view.tilePx;
    const tx = o.markTile % map.w;
    const ty = (o.markTile - tx) / map.w;
    markRing(c, tx * px - view.left, ty * px - view.top, px, o.timeMs, o.reducedMotion);
  }
}

/**
 * The number the pictures of a drawing are kept under. A building drawn as itself (`name` is its own
 * type) has its type's number. A drawing a mission shows in its place has a number of its own, after
 * the `types` numbers of the building types, given out in the order the drawings are first met and
 * remembered in `standIns`; so a stand-in never shares a sprite key with the building it stands for,
 * and one mission's kept picture is never shown in another. When no number is left, `forget` is called
 * to drop every kept picture and the numbering of stand-ins begins again.
 */
export function pictureNumber(
  name: string,
  type: BuildingId,
  typeIndex: number,
  types: number,
  standIns: Map<string, number>,
  forget: () => void,
): number {
  if (name === type) return typeIndex;
  const known = standIns.get(name);
  if (known !== undefined) return known;
  if (types + standIns.size >= SPRITE_TYPES_MAX) {
    // No number is left: begin again with no pictures kept, so that none can be mistaken.
    standIns.clear();
    forget();
  }
  const next = types + standIns.size;
  standIns.set(name, next);
  return next;
}

/** Whether flood water stands on the greater part of a building's footprint. */
function standsInWater(map: MapState, b: Building): boolean {
  let wet = 0;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) wet += map.water[y * map.w + x] ?? 0;
  }
  return wet * 2 > b.w * b.h;
}

/** Makes the renderer for a canvas. Call `resize` before the first `render`. */
export function createRenderer(canvas: HTMLCanvasElement): Renderer {
  return new CanvasRenderer(canvas);
}
