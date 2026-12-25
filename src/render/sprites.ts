// SPDX-License-Identifier: GPL-3.0-or-later
//
// Cached pictures of standing things. A building is painted once for each look it can have (type, rank,
// stage of a great work, how far it is built, how damaged, working or idle, season) and copied to the
// screen every frame. Looks are quantised into a few steps so that a site rising by a hair does not
// repaint its picture every day.
//
// A picture is made at one tile size. When the zoom moves on, the old picture is shown stretched until
// its turn comes to be repainted, a few per frame, so a pinch never stalls on a screen full of houses.
import {
  type BuildingSprite,
  buildingHeight,
  type Ctx2D,
  drawBuilding,
  drawPerson,
  drawTree,
  type PersonKind,
  treeHeight,
} from '../art';
import type { Building, Season } from '../core/types';
import { LOOKS } from './actors';
import { contextOf, makeSurface, releaseSurface, type Surface } from './surface';

/** Steps of construction a site is shown in; the last one is the finished building. */
export const BUILT_STEPS = 8;
/** Steps of overall progress a great work is shown in. */
export const PROGRESS_STEPS = 16;
/** Different looks kept for buildings of one type and for trees. */
export const VARIANTS = 4;

/** Frames of a tree's sway; they are played forwards and then backwards, so any motion loops cleanly. */
export const TREE_FRAMES = 6;
const TREE_FRAME_MS = 160;

/**
 * Room kept round a footprint, in tiles, for outlines and for the short shadows the art casts to the
 * south-east. Anything drawn further out than this is cut off.
 */
const SPILL = 0.3;

/**
 * The box a walking figure is drawn in, in tiles from its feet: to each side, above and below. The
 * figure art keeps inside it with its load, hoe or rope (its development sheet checks this).
 */
const PERSON_SIDE = 0.62;
const PERSON_ABOVE = 0.7;
const PERSON_BELOW = 0.06;
const PERSON_KINDS: readonly PersonKind[] = [
  'farmer',
  'porter',
  'builder',
  'fisher',
  'scribe',
  'priest',
  'hauler',
];
/** Keys below this are figures; tree keys lie between it and zero, building keys at zero and above. */
const PERSON_KEY_BASE = -1000;

/** Days a date grove takes to bear fruit; the art shows its palms growing over that time. */
const GROVE_DAYS = 730;

/** A picture bigger than this is not kept; the thing is drawn afresh each frame instead. */
const SPRITE_PIXELS_MAX = 1_600_000;
/** Cached pixels kept before pictures that are no longer shown are dropped (4 bytes each). */
const PIXEL_BUDGET = 9_000_000;
/** Pictures repainted per frame at a new tile size while older ones can stand in. */
const REPAINT_PER_FRAME = 4;
/** Frames a picture may go unshown before it is dropped when memory is short. */
const KEEP_FRAMES = 600;

/** Condition shown for each damage step: sound, damaged, nearly lost. */
const DAMAGE_HP: readonly number[] = [100, 45, 15];

export function builtStep(built: number): number {
  if (built >= 1) return BUILT_STEPS;
  if (!(built > 0)) return 0;
  return Math.min(BUILT_STEPS - 1, Math.floor(built * BUILT_STEPS));
}

export function progressStep(progress: number): number {
  if (progress >= 1) return PROGRESS_STEPS;
  if (!(progress > 0)) return 0;
  return Math.min(PROGRESS_STEPS - 1, Math.floor(progress * PROGRESS_STEPS));
}

/** 0 sound, 1 damaged, 2 nearly lost. The art shows damage below a condition of about 60. */
export function damageStep(hp: number): number {
  if (hp >= 60) return 0;
  return hp >= 30 ? 1 : 2;
}

/**
 * How many different drawings a sprite key can tell apart: the building types, and the drawings a
 * mission shows in place of a type's own, each have a number below this.
 */
export const SPRITE_TYPES_MAX = 64;

/**
 * One number for one look. Every field has a fixed range, so two different looks never share a key:
 * type below 64, level below 8, stage below 16, progress up to 16, built up to 8, damage below 4.
 * `typeIndex` names the drawing: a building type's number, or the number of the drawing a mission
 * shows in its place. `flooded` is the top bit, so every key without it is the number it always was.
 */
export function spriteKey(
  typeIndex: number,
  level: number,
  stage: number,
  progress: number,
  built: number,
  damage: number,
  active: boolean,
  season: number,
  variant: number,
  flooded = false,
): number {
  let k = flooded ? 1 : 0;
  k = k * SPRITE_TYPES_MAX + typeIndex;
  k = k * 8 + level;
  k = k * 16 + stage;
  k = k * 32 + progress;
  k = k * 16 + built;
  k = k * 4 + damage;
  k = k * 2 + (active ? 1 : 0);
  k = k * 4 + season;
  return k * VARIANTS + variant;
}

/** How far a date grove has grown, as the `progress` the art reads; every other ordinary building has none. */
export function growth(b: Building): number {
  return b.type === 'dateGrove' ? Math.min(1, (b.timer ?? 0) / GROVE_DAYS) : 0;
}

/**
 * Fills `out` with the look of a building as it will be drawn, already quantised, and returns its key.
 * Great works carry their overall progress in `built`. `flooded` says that water stands on its plot.
 */
export function describeBuilding(
  out: BuildingSprite,
  b: Building,
  typeIndex: number,
  season: Season,
  flooded = false,
): number {
  const monument = b.stage !== undefined;
  const built = builtStep(b.built);
  const progress = progressStep(monument ? b.built : growth(b));
  const damage = damageStep(b.hp);
  const stage = Math.min(15, b.stage ?? 0);
  const level = Math.min(7, b.level ?? 0);
  const variant = b.variant % VARIANTS;
  const active = b.active && built === BUILT_STEPS;
  out.type = b.type;
  out.w = b.w;
  out.h = b.h;
  out.level = level;
  out.built = built / BUILT_STEPS;
  out.stage = stage;
  out.progress = progress / PROGRESS_STEPS;
  out.hp = DAMAGE_HP[damage] ?? 100;
  out.variant = variant;
  out.active = active;
  out.season = season;
  out.flooded = flooded;
  return spriteKey(typeIndex, level, stage, progress, built, damage, active, season, variant, flooded);
}

/** Which sway frame a tree shows now: there and back again through the frames, each tree out of step. */
export function treeFrame(timeMs: number, offset: number, reducedMotion: boolean): number {
  if (reducedMotion) return 0;
  const period = 2 * (TREE_FRAMES - 1);
  const m = (Math.floor(timeMs / TREE_FRAME_MS) + offset) % period;
  return m < TREE_FRAMES ? m : period - m;
}

export interface Sprite {
  surface: Surface;
  ctx: Ctx2D;
  /** Tile size the picture was painted at, in device pixels. */
  tilePx: number;
  /** Where the footprint's north-west corner lies inside the picture. */
  ox: number;
  oy: number;
  w: number;
  h: number;
  lastUsed: number;
}

/** Copies a sprite so that its footprint's north-west corner lands on (x, y), at tile size `px`. */
export function blitSprite(c: Ctx2D, sp: Sprite, x: number, y: number, px: number): void {
  if (sp.tilePx === px) {
    c.drawImage(sp.surface, x - sp.ox, y - sp.oy);
    return;
  }
  const k = px / sp.tilePx;
  c.drawImage(sp.surface, x - sp.ox * k, y - sp.oy * k, sp.w * k, sp.h * k);
}

export class SpriteCache {
  /** Pictures painted during the present frame. */
  painted = 0;

  private readonly sprites = new Map<number, Sprite>();
  private pixels = 0;
  private frame = 0;
  private buildPx = 0;

  /** Call once per frame before asking for sprites. `buildPx` is the tile size pictures are made at. */
  beginFrame(frame: number, buildPx: number): void {
    this.frame = frame;
    this.buildPx = buildPx;
    this.painted = 0;
  }

  get count(): number {
    return this.sprites.size;
  }

  /**
   * The picture for a look described by `describeBuilding`, or null when it would be too large to keep,
   * in which case the caller draws the building directly.
   */
  building(desc: BuildingSprite, key: number): Sprite | null {
    const t = this.buildPx;
    const sp = this.sprites.get(key);
    if (sp && sp.tilePx === t) {
      sp.lastUsed = this.frame;
      return sp;
    }
    const pad = Math.ceil(t * SPILL);
    const rise = Math.ceil(buildingHeight(desc.type, desc.level) * t);
    const w = desc.w * t + pad * 2;
    const h = desc.h * t + rise + pad * 2;
    if (w * h > SPRITE_PIXELS_MAX) {
      if (sp) this.drop(key, sp);
      return null;
    }
    if (sp && this.painted >= REPAINT_PER_FRAME) {
      sp.lastUsed = this.frame;
      return sp;
    }
    const fresh = this.prepare(key, sp, w, h, pad, pad + rise);
    drawBuilding(fresh.ctx, desc, t, 0);
    fresh.ctx.restore();
    return fresh;
  }

  /** The picture of a grove tree: `variant` below VARIANTS, `frame` below TREE_FRAMES. */
  tree(variant: number, frame: number): Sprite {
    const t = this.buildPx;
    // Tree keys are negative so that they can never meet a building's.
    const key = -(1 + variant * TREE_FRAMES + frame);
    const sp = this.sprites.get(key);
    if (sp && (sp.tilePx === t || this.painted >= REPAINT_PER_FRAME)) {
      sp.lastUsed = this.frame;
      return sp;
    }
    const pad = Math.ceil(t * SPILL);
    const rise = Math.ceil(treeHeight() * t);
    const fresh = this.prepare(key, sp, t + pad * 2, t + rise + pad * 2, pad, pad + rise);
    drawTree(fresh.ctx, t, variant, frame * TREE_FRAME_MS);
    fresh.ctx.restore();
    return fresh;
  }

  /**
   * The picture of a walking figure at one of its two steps. A figure's picture depends on nothing
   * else, so a street full of people costs one small copy each instead of some thirty strokes.
   */
  person(kind: PersonKind, facing: -1 | 1, phase: number, look: number): Sprite {
    const t = this.buildPx;
    const step = phase - Math.floor(phase) < 0.5 ? 0 : 1;
    const which = ((PERSON_KINDS.indexOf(kind) * LOOKS + look) * 2 + step) * 2 + (facing < 0 ? 0 : 1);
    const key = PERSON_KEY_BASE - which;
    const sp = this.sprites.get(key);
    if (sp && (sp.tilePx === t || this.painted >= REPAINT_PER_FRAME)) {
      sp.lastUsed = this.frame;
      return sp;
    }
    const side = Math.ceil(t * PERSON_SIDE);
    const above = Math.ceil(t * PERSON_ABOVE);
    const fresh = this.prepare(key, sp, side * 2, above + Math.ceil(t * PERSON_BELOW), side, above);
    drawPerson(fresh.ctx, kind, facing, step * 0.5, t, look);
    fresh.ctx.restore();
    return fresh;
  }

  /** Call once per frame after drawing: frees pictures that are no longer shown if memory is short. */
  endFrame(): void {
    if (this.pixels <= PIXEL_BUDGET) return;
    this.evict(this.frame - KEEP_FRAMES);
    if (this.pixels > PIXEL_BUDGET) this.evict(this.frame);
  }

  reset(): void {
    for (const sp of this.sprites.values()) releaseSurface(sp.surface);
    this.sprites.clear();
    this.pixels = 0;
  }

  /**
   * A cleared surface of the given size registered under `key`, with its context saved and moved to the
   * footprint's corner. The caller paints and then restores the context.
   */
  private prepare(
    key: number,
    old: Sprite | undefined,
    w: number,
    h: number,
    ox: number,
    oy: number,
  ): Sprite {
    let sp = old;
    if (sp && (sp.w !== w || sp.h !== h)) {
      this.drop(key, sp);
      sp = undefined;
    }
    if (!sp) {
      const surface = makeSurface(w, h);
      sp = { surface, ctx: contextOf(surface), tilePx: 0, ox: 0, oy: 0, w, h, lastUsed: 0 };
      this.sprites.set(key, sp);
      this.pixels += w * h;
    }
    sp.tilePx = this.buildPx;
    sp.ox = ox;
    sp.oy = oy;
    sp.lastUsed = this.frame;
    this.painted++;
    const k = sp.ctx;
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.clearRect(0, 0, w, h);
    k.save();
    k.translate(ox, oy);
    return sp;
  }

  private drop(key: number, sp: Sprite): void {
    this.pixels -= sp.w * sp.h;
    releaseSurface(sp.surface);
    this.sprites.delete(key);
  }

  /** Drops every picture last shown before `frame`. */
  private evict(frame: number): void {
    for (const [key, sp] of this.sprites) {
      if (sp.lastUsed < frame) this.drop(key, sp);
    }
  }
}
