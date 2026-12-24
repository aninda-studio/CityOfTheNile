// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drawing contract between the art (this folder) and the map renderer (src/render).
// Everything is drawn by code onto a 2D canvas context; there are no image files.
//
// Conventions
//  - `tile` is the size of one ground tile in canvas pixels for this drawing.
//  - Region functions are called with the context translated so that tile (rx, ry) has its top-left
//    corner at (0, 0); they draw tiles rx..rx+rw-1 by ry..ry+rh-1 and may read neighbouring tiles
//    outside the region to blend edges, but must not draw outside it.
//  - Standing things (trees, buildings, people, boats) are drawn with the context translated to the
//    top-left corner of their footprint (people and boats: to their feet or waterline centre). They may
//    draw above the footprint, up the screen, by at most the height their `…Height` function reports.
//  - Drawing must depend only on the arguments (and on fixed seeds), so the same input always gives the
//    same picture.
//
// Buildings are drawn by the group modules in `buildings/`; this file only looks the type up and lets
// `buildings/site.ts` dress the drawing as a site, as damaged or as idle. The great works
// (`buildings/works.ts`) are the exception: they show their own stages as they rise. Icons are framed
// by `icons.ts`; the pictures of goods and paint tools come from `icons-goods.ts`. The ground, its
// cover, the water, trees, people and boats each have their own module and are re-exported here, so
// that the renderer has one door into the art.
//
// A mission may show a building with another drawing (`MissionDef.drawAs`: the store pit of the first
// villages in place of the granary). `showDrawingsOf` says which mission is on screen; every lookup
// below then answers with that mission's drawing, and `drawnAs` gives the drawing's name to whoever
// keeps finished pictures, so that one mission's picture is never shown in another.
import type { BuildingId, GoodId, MissionDef, Season } from '../core/types';
import { CIVIC } from './buildings/civic';
import { CRAFTS } from './buildings/crafts';
import { EARLY } from './buildings/early';
import { FOOD } from './buildings/food';
import { HOMES } from './buildings/homes';
import { type ArtGroup, type BuildingArt, Pen } from './buildings/kit';
import { MATERIALS } from './buildings/materials';
import { plainBox } from './buildings/parts';
import { RELIGION } from './buildings/religion';
import { DAMAGED_BELOW, damage, dress } from './buildings/site';
import { STORAGE } from './buildings/storage';
import { WATERWORKS } from './buildings/waterworks';
import { stageAt, WORKS } from './buildings/works';
import { drawBuildingIcon, iconSprite, isBuildingId, isToolId } from './icons';
import { drawGoodIcon, drawToolIcon } from './icons-goods';

export { drawBoat } from './boats';
export { drawGroundCover } from './cover';
export { drawGround } from './ground';
export { drawPerson } from './people';
export { drawTree, treeHeight } from './trees';
export { drawWater } from './water';

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface BuildingSprite {
  type: BuildingId;
  /** Footprint in tiles. */
  w: number;
  h: number;
  /** Home rank 1..5; 0 for other buildings. */
  level: number;
  /** Construction progress 0..1 (below 1 it should look like a building site). */
  built: number;
  /** Great works only: stage index and overall progress 0..1, so that the monument visibly rises. */
  stage: number;
  progress: number;
  /** Condition 0..100; below about 60 it should look damaged. */
  hp: number;
  /** Small integer for visual variety between buildings of one type. */
  variant: number;
  /** Working today (smoke, open doors, people about) or idle. */
  active: boolean;
  season: Season;
  /** Flood water stands on the building's ground: its plot is then shown under water. */
  flooded?: boolean;
}

export type PersonKind = 'farmer' | 'porter' | 'builder' | 'fisher' | 'scribe' | 'priest' | 'hauler';
export type BoatKind = 'skiff' | 'barge';
export type IconId = GoodId | BuildingId | 'road' | 'grain-field' | 'flax-field' | 'dike' | 'canal' | 'erase';

/**
 * Every building that has its own drawing. A new group of buildings is added by spreading its table
 * here; a type that is in no table is drawn as a plain mud-brick box.
 */
const ART: ArtGroup = {
  ...HOMES,
  ...FOOD,
  ...WATERWORKS,
  ...MATERIALS,
  ...CRAFTS,
  ...STORAGE,
  ...CIVIC,
  ...RELIGION,
};

const PLAIN: BuildingArt = { draw: plainBox, rise: 0.25 };

/** Drawings that belong to no building of their own: a mission's `drawAs` names them. */
const OTHER: Readonly<Record<string, BuildingArt>> = { ...EARLY };

/** The drawings the mission on screen shows in place of others, or null when it has none. */
let drawAsNow: MissionDef['drawAs'] | null = null;

/**
 * Says whose drawings are shown from now on: the mission that has just been started or loaded, or
 * null when the game is left. Only the mission's `drawAs` table is kept; the rules are not touched.
 */
export function showDrawingsOf(mission: Pick<MissionDef, 'drawAs'> | null): void {
  drawAsNow = mission?.drawAs ?? null;
}

/**
 * The name of the drawing a building has in the mission on screen: its own id, unless the mission
 * draws it as another. Whoever keeps finished pictures keeps them under this name. A name the art
 * does not have is passed over, so a slip in a mission shows the usual building and not a blank.
 */
export function drawnAs(type: BuildingId): string {
  const other = drawAsNow?.[type];
  return other !== undefined && Object.prototype.hasOwnProperty.call(OTHER, other) ? other : type;
}

/** The names a mission's `drawAs` may use (for tests and the development pictures). */
export function otherDrawings(): string[] {
  return Object.keys(OTHER);
}

/** The drawing the mission on screen shows in place of the building's own, if it has one. */
function standIn(type: BuildingId): BuildingArt | undefined {
  const name = drawnAs(type);
  return name === type ? undefined : OTHER[name];
}

/** The ordinary building types that have their own drawing (for the development sheet and for tests). */
export function drawnBuildings(): BuildingId[] {
  return Object.keys(ART) as BuildingId[];
}

/** The great works, which are drawn stage by stage (for the development sheet and for tests). */
export function greatWorks(): BuildingId[] {
  return Object.keys(WORKS) as BuildingId[];
}

/**
 * The stage a great work is in when its overall progress is `progress` (0 to 1), by the labour-days of
 * its stages. The game keeps the stage itself; this is for showing a work at a chosen point.
 */
export function workStageAt(type: BuildingId, progress: number): number {
  return stageAt(type, progress);
}

/**
 * A great work at the point its stage and progress name. It is never dressed as an ordinary building
 * site; only the marks of a flood are laid over it when its condition is low.
 */
function drawWork(p: Pen, b: BuildingSprite, art: BuildingArt): void {
  p.working = b.active;
  art.draw(p, b);
  if (b.hp < DAMAGED_BELOW) damage(p, b);
}

export function drawBuilding(c: Ctx2D, b: BuildingSprite, tile: number, timeMs: number): void {
  const other = standIn(b.type);
  const work = other ? undefined : WORKS[b.type];
  const pen = new Pen(c, tile, timeMs);
  pen.flooded = b.flooded === true;
  c.save();
  if (work) drawWork(pen, b, work);
  else dress(pen, b, (other ?? ART[b.type] ?? PLAIN).draw);
  c.restore();
}

/** How many tiles a building's drawing may rise above the north edge of its footprint. */
export function buildingHeight(type: BuildingId, level: number): number {
  const rise = (standIn(type) ?? WORKS[type] ?? ART[type] ?? PLAIN).rise;
  return typeof rise === 'number' ? rise : rise(level);
}

/**
 * The name an icon's picture is kept under by whoever keeps finished pictures: the id itself, or, for
 * a building the mission on screen draws as something else, that drawing's name.
 */
export function iconDrawnAs(id: IconId): string {
  return isBuildingId(id) ? drawnAs(id) : id;
}

/** The home rank shown on the build bar: the plain mud-brick house most streets are made of. */
const ICON_HOME_RANK = 2;

/**
 * A square picture of a good, a building or a paint tool for the interface. Cached by the caller.
 * A building is shown whole, finished and at work, as large as the square allows.
 */
export function drawIcon(c: Ctx2D, id: IconId, px: number): void {
  if (isBuildingId(id)) {
    const sprite = iconSprite(id, id === 'house' ? ICON_HOME_RANK : 0);
    const rise = buildingHeight(id, sprite.level);
    const art = standIn(id) ?? WORKS[id] ?? ART[id];
    const frame = art?.icon ?? { x: 0, y: -rise, w: sprite.w, h: sprite.h + rise };
    drawBuildingIcon(c, sprite, px, frame, (s, tile) => drawBuilding(c, s, tile, 0));
  } else if (isToolId(id)) {
    drawToolIcon(c, id, px);
  } else {
    drawGoodIcon(c, id, px);
  }
}
