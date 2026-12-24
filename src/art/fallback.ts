// SPDX-License-Identifier: GPL-3.0-or-later
//
// Plain stand-ins for the ground, the water, trees, people and boats, kept so that the renderer can be
// built and tested before the real drawings exist. The art index re-exports them; each is replaced
// there by its real module (ground, cover, water, trees, people, boats) as that module is finished.
import type { MapState } from '../core/types';
import type { BoatKind, Ctx2D, PersonKind } from './index';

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
