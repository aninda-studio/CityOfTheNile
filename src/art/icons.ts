// SPDX-License-Identifier: GPL-3.0-or-later
//
// Icons for the interface. A building's icon is the building itself, drawn whole, finished and at
// work, fitted into the square. This file frames it; the art index supplies the drawing.
//
// The pictures of goods and of the paint tools belong to `icons-goods.ts`.
import { BUILDINGS } from '../content/buildings';
import { MONUMENTS } from '../content/monuments';
import type { BuildingId, GoodId } from '../core/types';
import type { Ctx2D } from './brush';
import type { Frame } from './buildings/kit';
import type { BuildingSprite, IconId } from './index';

export type ToolIconId = Exclude<IconId, GoodId | BuildingId>;

const TOOLS: readonly ToolIconId[] = ['road', 'grain-field', 'flax-field', 'dike', 'canal', 'erase'];

export function isBuildingId(id: IconId): id is BuildingId {
  return id in BUILDINGS;
}

export function isToolId(id: IconId): id is ToolIconId {
  return (TOOLS as readonly string[]).includes(id);
}

/** Share of the square left clear round the picture. */
const ICON_MARGIN = 0.04;
/**
 * The smallest tile the building pen is asked to draw at. A large building in a small square would
 * need a smaller tile than this, at which outlines a pixel wide would swallow the colour; it is drawn
 * two or more times larger instead (at `ICON_PEN_TILE` or above) and scaled down, so that its outlines
 * thin with it.
 */
const ICON_MIN_TILE = 8;
const ICON_PEN_TILE = 10;

/** The sprite a building's icon shows: finished, sound and working; a great work at its last stage. */
export function iconSprite(type: BuildingId, level: number): BuildingSprite {
  const def = BUILDINGS[type];
  const stages = MONUMENTS[type]?.stages.length ?? 1;
  return {
    type,
    w: def.w,
    h: def.h,
    level,
    built: 1,
    stage: stages - 1,
    progress: 1,
    hp: 100,
    variant: 0,
    active: true,
    season: 1,
  };
}

/**
 * Fit a building into a square of `px` pixels and have it painted there. `frame` is the part of the
 * drawing to show, in tiles from the footprint's top-left corner (the whole drawing: the footprint and
 * its rise above it); `paint` draws the sprite at the given tile size with the context already moved
 * to the footprint's top-left corner.
 */
export function drawBuildingIcon(
  c: Ctx2D,
  sprite: BuildingSprite,
  px: number,
  frame: Frame,
  paint: (sprite: BuildingSprite, tile: number) => void,
): void {
  // Whole pixels per tile, and a whole number of pen pixels per pixel, keep the pen's snapped edges even.
  const tile = Math.max(1, Math.floor((px * (1 - 2 * ICON_MARGIN)) / Math.max(frame.w, frame.h)));
  const shrink = tile >= ICON_MIN_TILE ? 1 : Math.ceil(ICON_PEN_TILE / tile);
  const penTile = tile * shrink;
  const left = Math.round((px - frame.w * tile) / 2);
  const top = Math.round((px - frame.h * tile) / 2);
  c.save();
  c.beginPath();
  c.rect(left - 1, top - 1, Math.ceil(frame.w * tile) + 2, Math.ceil(frame.h * tile) + 2);
  c.clip();
  c.translate(left, top);
  c.scale(1 / shrink, 1 / shrink);
  c.translate(-frame.x * penTile, -frame.y * penTile);
  paint(sprite, penTile);
  c.restore();
}
