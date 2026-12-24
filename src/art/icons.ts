// SPDX-License-Identifier: GPL-3.0-or-later
//
// Icons for the interface. A building's icon is the building itself, drawn whole, finished and at
// work, fitted into the square. This file frames it; the art index supplies the drawing.
//
// The pictures of goods and of the paint tools belong to `icons-goods.ts`. Until that module is wired
// into the art index, the plain marks at the foot of this file stand in for them under the same names,
// so that switching over is a change of one import.
import { BUILDINGS } from '../content/buildings';
import { MONUMENTS } from '../content/monuments';
import type { BuildingId, GoodId } from '../core/types';
import { type Ctx2D, lineW } from './brush';
import type { Frame } from './buildings/kit';
import type { BuildingSprite, IconId } from './index';
import { PAL } from './palette';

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

// ---- plain stand-ins for goods and paint tools

type Tone = readonly [fill: string, mark: string];

/** One colour pair per good: the fill of its token and the mark on it. */
const GOOD_TONES: Record<GoodId, Tone> = {
  grain: [PAL.grainRipe, PAL.grainRipeDark],
  fish: [PAL.shallows, PAL.riverDeep],
  vegetables: [PAL.leaf, PAL.leafDark],
  meat: [PAL.red, PAL.redDeep],
  dates: [PAL.yellow, PAL.red],
  rations: [PAL.mudbrickLight, PAL.grainRipeDark],
  reeds: [PAL.reed, PAL.marshDark],
  mudbrick: [PAL.mudbrick, PAL.mudbrickDark],
  wood: [PAL.wood, PAL.woodDark],
  limestone: [PAL.limestone, PAL.limestoneShade],
  granite: [PAL.granite, PAL.graniteDark],
  copper: ['#cc7a42', PAL.redDeep],
  pottery: ['#c47c4e', '#9c5c38'],
  flax: [PAL.flaxFlower, PAL.blue],
  linen: [PAL.linen, PAL.plasterShade],
  papyrus: [PAL.plaster, PAL.papyrus],
  tools: [PAL.rockDark, PAL.woodDark],
  jewellery: [PAL.turquoise, PAL.gold],
  cedar: [PAL.woodDark, PAL.wood],
  incense: [PAL.sandLight, PAL.yellow],
  gold: [PAL.gold, PAL.grainRipeDark],
};

function inked(c: Ctx2D, px: number, fill: string): void {
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = lineW(px);
  c.lineJoin = 'round';
  c.strokeStyle = PAL.ink;
  c.stroke();
}

/** Stand-in picture of a good: a round token in the good's colour with a darker heart. */
export function drawGoodIcon(c: Ctx2D, id: GoodId, px: number): void {
  const [fill, mark] = GOOD_TONES[id];
  c.save();
  c.beginPath();
  c.arc(px / 2, px / 2, px * 0.36, 0, Math.PI * 2);
  inked(c, px, fill);
  c.beginPath();
  c.arc(px / 2, px / 2, px * 0.14, 0, Math.PI * 2);
  c.fillStyle = mark;
  c.fill();
  c.restore();
}

const TOOL_TONES: Record<Exclude<ToolIconId, 'erase'>, Tone> = {
  road: [PAL.road, PAL.roadEdge],
  'grain-field': [PAL.grainRipe, PAL.grainRipeDark],
  'flax-field': [PAL.shoot, PAL.flaxFlower],
  dike: [PAL.siltDry, PAL.siltPale],
  canal: [PAL.riverLight, PAL.foam],
};

/** Stand-in picture of a paint tool: a square of what it paints, ruled with three lines; a cross for erase. */
export function drawToolIcon(c: Ctx2D, id: ToolIconId, px: number): void {
  const m = px * 0.16;
  const side = px - 2 * m;
  c.save();
  c.lineCap = 'round';
  if (id === 'erase') {
    c.strokeStyle = PAL.red;
    c.lineWidth = Math.max(2, px * 0.12);
    c.beginPath();
    c.moveTo(m * 1.4, m * 1.4);
    c.lineTo(px - m * 1.4, px - m * 1.4);
    c.moveTo(px - m * 1.4, m * 1.4);
    c.lineTo(m * 1.4, px - m * 1.4);
    c.stroke();
    c.restore();
    return;
  }
  const [fill, mark] = TOOL_TONES[id];
  c.beginPath();
  c.rect(Math.round(m), Math.round(m), Math.round(side), Math.round(side));
  inked(c, px, fill);
  c.strokeStyle = mark;
  for (let i = 1; i <= 3; i++) {
    const y = Math.round(m + (side * i) / 4);
    c.beginPath();
    c.moveTo(m + side * 0.14, y);
    c.lineTo(m + side * 0.86, y);
    c.stroke();
  }
  c.restore();
}
