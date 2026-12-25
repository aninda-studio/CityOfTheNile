// SPDX-License-Identifier: GPL-3.0-or-later
//
// The old painting of the map: everything drawn on a 2D canvas by code. It is what the player sees where
// the graphics chip cannot be used, and until the scene (index.ts beside this file) is ready.
// Layers, back to front:
//
//   1. ground: terrain, fields, roads, canals, dikes and plans, from cached chunks (chunks.ts)
//   2. river and flood water, drawn afresh every frame so that it can ripple
//   3. shadows of trees, walking figures and boats (buildings carry theirs in their own pictures)
//   4. everything that stands up, back of the map first (town.ts, sprites.ts, actors.ts)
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
  drawWater,
  treeHeight,
} from '../../art';
import { dayOfYear, seasonOf } from '../../core/calendar';
import type { Building, BuildingId, Content, Season } from '../../core/types';
import type { Actor } from '../actors';
import { chooseBuildPx, type ViewTransform, type ZoomRest } from '../camera';
import { GroundCache } from '../chunks';
import {
  BUILT_STEPS,
  blitSprite,
  describeBuilding,
  PROGRESS_STEPS,
  SpriteCache,
  spriteKey,
  treeFrame,
} from '../sprites';
import { firstSouthOf, type Standing } from '../standing';
import { type Frame, standsInWater, type Town, type Visitor } from './town';

/** Shown beyond the edges of the map. */
const SURROUND = '#241b14';
/** Under ground cells that are not painted yet. */
const BACKDROP = '#c9a873';
/** Cast shadows; the same tone the art uses, so that the renderer's and the art's shadows agree. */
const SHADE = 'rgba(43,29,20,0.28)';
/** Below this tile size shadows of trees and figures are specks not worth drawing. */
const SHADOW_PX_MIN = 12;

/** A blank description of a building, to be filled in. */
export function blankSprite(): BuildingSprite {
  return {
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
}

/** Fills `out` with the finished, sound look of a building type and returns its sprite key; `picture` is its number. */
export function describeFinished(
  out: BuildingSprite,
  content: Content,
  type: BuildingId,
  picture: number,
  season: Season,
): number {
  const def = content.buildings[type];
  const stages = content.monuments[type]?.stages.length ?? 0;
  out.type = type;
  out.w = def.w;
  out.h = def.h;
  out.level = type === 'house' ? 1 : 0;
  out.built = 1;
  out.stage = Math.max(0, stages - 1);
  out.progress = stages > 0 ? 1 : 0;
  out.hp = 100;
  out.variant = 0;
  out.active = false;
  out.season = season;
  out.flooded = false;
  const progress = stages > 0 ? PROGRESS_STEPS : 0;
  return spriteKey(picture, out.level, out.stage, progress, BUILT_STEPS, 0, false, season, 0);
}

/** Land and water as the old painting has them. The scene puts them on the chip's bottom layer too, while it must. */
export class FlatGround {
  private readonly rest: ZoomRest = { buildPx: 0, lastPx: 0, changedAt: 0 };
  private dayOfYear = 0;
  private readonly cells = new GroundCache((k, map, rx, ry, rw, rh, tilePx) => {
    drawGround(k, map, rx, ry, rw, rh, tilePx);
    drawGroundCover(k, map, rx, ry, rw, rh, tilePx, this.dayOfYear);
  }, BACKDROP);

  /** Cells in view still waiting to be painted. */
  get pending(): number {
    return this.cells.pending;
  }

  /** The tile size at which pictures are being made: it follows the zoom once that rests. */
  get buildPx(): number {
    return this.rest.buildPx;
  }

  paint(c: Ctx2D, f: Frame): void {
    const { view, tiles, o, s } = f;
    this.dayOfYear = dayOfYear(s.day);
    const buildPx = chooseBuildPx(this.rest, view.tilePx, f.now);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    this.paintSurround(c, f);
    this.cells.draw(c, s.map, view, tiles, buildPx, f.number, s.day);
    const w = tiles.x1 - tiles.x0;
    const h = tiles.y1 - tiles.y0;
    if (w <= 0 || h <= 0) return;
    c.save();
    c.translate(tiles.x0 * view.tilePx - view.left, tiles.y0 * view.tilePx - view.top);
    drawWater(c, s.map, tiles.x0, tiles.y0, w, h, view.tilePx, o.timeMs, o.reducedMotion);
    c.restore();
  }

  reset(): void {
    this.cells.reset();
    this.rest.buildPx = 0;
  }

  /** Paints the strip beyond the map's edge, when any of it is in view. */
  private paintSurround(c: Ctx2D, { s, view, vp }: Frame): void {
    const px = view.tilePx;
    const inside =
      view.left >= 0 &&
      view.top >= 0 &&
      view.left + vp.pxW <= s.map.w * px &&
      view.top + vp.pxH <= s.map.h * px;
    if (inside) return;
    c.fillStyle = SURROUND;
    c.fillRect(0, 0, vp.pxW, vp.pxH);
  }
}

export class FlatPainting implements Visitor {
  readonly ground = new FlatGround();
  readonly sprites = new SpriteCache();
  /** One description, rewritten for each building drawn. */
  private readonly desc = blankSprite();
  private items: Standing[] | null = null;
  /** Most tiles any building's picture rises above its footprint. */
  private tallest = 1;
  /** What is being painted just now, for the visits. */
  private c: Ctx2D | null = null;
  private f: Frame | null = null;
  private season: Season = 0;

  constructor(private readonly town: Town) {}

  /** Paints the whole canvas. Returns how many trees and buildings were drawn. */
  paint(c: Ctx2D, f: Frame): number {
    this.c = c;
    this.f = f;
    this.season = seasonOf(f.s.day);
    this.town.gather(f);
    this.ground.paint(c, f);
    this.sprites.beginFrame(f.number, this.ground.buildPx);
    this.measure();
    this.paintShadows(c, f.view);
    const count = this.town.visit(f.tiles, this.tallest, this);
    this.sprites.endFrame();
    return count;
  }

  reset(): void {
    this.ground.reset();
    this.sprites.reset();
    this.items = null;
  }

  // ------------------------------------------------------------------ back to front

  tree(item: Standing): void {
    const { c, f } = this;
    if (!c || !f || item.y - treeHeight() >= f.tiles.y1) return;
    const { view, o } = f;
    const sp = this.sprites.tree(item.variant, treeFrame(o.timeMs, item.sway, o.reducedMotion));
    blitSprite(c, sp, item.x * view.tilePx - view.left, item.y * view.tilePx - view.top, view.tilePx);
  }

  building(b: Building): void {
    const { c, f } = this;
    if (!c || !f || b.y - buildingHeight(b.type, b.level ?? 0) >= f.tiles.y1) return;
    const { view } = f;
    const key = describeBuilding(
      this.desc,
      b,
      this.town.pictureIndex(b.type),
      this.season,
      standsInWater(f.s.map, b),
    );
    this.stamp(c, this.desc, key, b.x * view.tilePx - view.left, b.y * view.tilePx - view.top, view.tilePx);
  }

  /** A figure is copied from its kept picture; a boat, which rocks with its phase, is drawn afresh. */
  actor(a: Actor): void {
    const { c, f } = this;
    if (!c || !f) return;
    const px = f.view.tilePx;
    const x = Math.round(a.x * px) - f.view.left;
    const y = Math.round(a.y * px) - f.view.top;
    if (a.person) {
      blitSprite(c, this.sprites.person(a.person, a.facing, a.phase, a.look ?? 0), x, y, px);
    } else if (a.boat) {
      c.save();
      c.translate(x, y);
      drawBoat(c, a.boat, a.facing, a.phase, px);
      c.restore();
    }
  }

  /** Draws a described building from the cache, or directly if it is too big to keep. */
  stamp(c: Ctx2D, desc: BuildingSprite, key: number, x: number, y: number, px: number): void {
    const sp = this.sprites.building(desc, key);
    if (sp) {
      blitSprite(c, sp, x, y, px);
      return;
    }
    c.save();
    c.translate(x, y);
    drawBuilding(c, desc, px, 0);
    c.restore();
  }

  /** Notes how tall the tallest thing on the map is, once for each change of the map. */
  private measure(): void {
    const { items } = this.town.standing;
    if (this.items === items) return;
    this.items = items;
    this.tallest = tallestOf(items);
  }

  /**
   * One flat patch under every tree, figure and boat in view. They go into a single path filled once,
   * so that shadows which overlap do not add up to a darker blot.
   */
  private paintShadows(c: Ctx2D, view: ViewTransform): void {
    const px = view.tilePx;
    const tiles = this.f?.tiles;
    if (px < SHADOW_PX_MIN || !tiles) return;
    const list = this.town.standing.items;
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
    for (let i = 0; i < this.town.walkers; i++) {
      const a = this.town.actors.out[i] as Actor;
      const cx = (a.x + 0.05) * px - view.left;
      const cy = a.y * px - view.top;
      const rx = px * (a.boat === 'barge' ? 0.75 : a.boat ? 0.5 : 0.12);
      c.moveTo(cx + rx, cy);
      c.ellipse(cx, cy, rx, px * (a.boat ? 0.09 : 0.045), 0, 0, Math.PI * 2);
    }
    c.fillStyle = SHADE;
    c.fill();
  }
}

/** Most tiles anything in the list rises above its footprint. */
export function tallestOf(items: readonly Standing[]): number {
  let tallest = treeHeight();
  for (const { building: b, grown } of items) {
    if (grown) tallest = Math.max(tallest, grown.rise * grown.size);
    if (!b) continue;
    // Homes change rank without the map changing, so allow for the tallest rank now.
    const rise = buildingHeight(b.type, b.level === undefined ? 0 : 5);
    if (rise > tallest) tallest = rise;
  }
  return tallest;
}
