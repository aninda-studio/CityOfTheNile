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
// The bodies below are plain placeholders so that the renderer can be built and tested before the real
// art exists. The art work replaces them and may split this file into modules that it re-exports here.
import type { BuildingId, GoodId, MapState, Season } from '../core/types';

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
}

export type PersonKind = 'farmer' | 'porter' | 'builder' | 'fisher' | 'scribe' | 'priest' | 'hauler';
export type BoatKind = 'skiff' | 'barge';
export type IconId = GoodId | BuildingId | 'road' | 'grain-field' | 'flax-field' | 'dike' | 'canal' | 'erase';

const GROUND = ['#2f6f9f', '#6f8f4a', '#3b2f25', '#d9b77a', '#b08a5a'];

/** Static ground: terrain, shores, height shading, stone outcrops. */
export function drawGround(
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tile: number,
): void {
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const tx = rx + x;
      const ty = ry + y;
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      c.fillStyle = GROUND[map.terrain[i] ?? 3] ?? '#d9b77a';
      c.fillRect(x * tile, y * tile, tile, tile);
      if ((map.feature[i] ?? 0) >= 5) {
        c.fillStyle = map.feature[i] === 5 ? '#efe6cf' : '#b9777a';
        c.fillRect(x * tile + tile * 0.25, y * tile + tile * 0.25, tile * 0.5, tile * 0.5);
      }
    }
  }
}

/** Things lying on the ground that change during play: field marks and crops, roads, canals, dikes, plans. */
export function drawGroundCover(
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tile: number,
  _dayOfYear: number,
): void {
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const tx = rx + x;
      const ty = ry + y;
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      const px = x * tile;
      const py = y * tile;
      if (map.crop[i]) {
        const stage = map.cropStage[i] ?? 0;
        c.fillStyle = ['#4a3a2c', '#5b5a2f', '#5f8f3a', '#d8b548', '#9a8452'][stage] ?? '#4a3a2c';
        c.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      }
      const f = map.feature[i] || map.plan[i];
      if (f === 1) {
        c.fillStyle = '#c9a66b';
        c.fillRect(px, py + tile * 0.3, tile, tile * 0.4);
      } else if (f === 2) {
        c.fillStyle = map.plan[i] ? 'rgba(60,130,170,0.4)' : '#3c82aa';
        c.fillRect(px + tile * 0.2, py, tile * 0.6, tile);
      } else if (f === 3) {
        c.fillStyle = map.plan[i] ? 'rgba(120,90,60,0.4)' : '#785a3c';
        c.fillRect(px, py + tile * 0.2, tile, tile * 0.6);
      }
    }
  }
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
  _timeMs: number,
  _reducedMotion: boolean,
): void {
  c.fillStyle = 'rgba(47,111,159,0.8)';
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const tx = rx + x;
      const ty = ry + y;
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      if (map.water[i] && map.terrain[i] !== 0) c.fillRect(x * tile, y * tile, tile, tile);
    }
  }
}

/** A grove tile (feature Trees). */
export function drawTree(c: Ctx2D, tile: number, _variant: number, _timeMs: number): void {
  c.fillStyle = '#3f6b35';
  c.beginPath();
  c.arc(tile / 2, tile / 4, tile * 0.4, 0, Math.PI * 2);
  c.fill();
}

/** Tiles a tree rises above its own tile. */
export function treeHeight(): number {
  return 1;
}

export function drawBuilding(c: Ctx2D, b: BuildingSprite, tile: number, _timeMs: number): void {
  const rise = buildingHeight(b.type, b.level) * tile * Math.max(0.15, b.built);
  c.fillStyle = b.built < 1 ? '#bfa57a' : '#e8d9b0';
  c.fillRect(1, -rise, b.w * tile - 2, b.h * tile + rise - 1);
  c.strokeStyle = '#3b2a1a';
  c.strokeRect(1, -rise, b.w * tile - 2, b.h * tile + rise - 1);
}

/** How many tiles a building's drawing may rise above the north edge of its footprint. */
export function buildingHeight(_type: BuildingId, _level: number): number {
  return 0.6;
}

/** A small figure; origin at the feet. `phase` 0..1 is the walk cycle; `facing` -1 left, 1 right. */
export function drawPerson(c: Ctx2D, _kind: PersonKind, _facing: -1 | 1, _phase: number, tile: number): void {
  c.fillStyle = '#7a3b1e';
  c.fillRect(-tile * 0.08, -tile * 0.4, tile * 0.16, tile * 0.4);
}

/** A boat; origin at the centre of its waterline. */
export function drawBoat(c: Ctx2D, _kind: BoatKind, _facing: -1 | 1, _phase: number, tile: number): void {
  c.fillStyle = '#8a5a2b';
  c.fillRect(-tile * 0.6, -tile * 0.15, tile * 1.2, tile * 0.3);
}

/** A square picture of a good, a building or a paint tool for the interface. Cached by the caller. */
export function drawIcon(c: Ctx2D, _id: IconId, px: number): void {
  c.fillStyle = '#c9a66b';
  c.fillRect(px * 0.15, px * 0.15, px * 0.7, px * 0.7);
}
