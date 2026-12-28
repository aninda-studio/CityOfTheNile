// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where a road meets a canal and goes on beyond it, earth and bundles of stalks lie in the ditch, and people
// cross on them with dry feet. The rules know nothing of it: they let a road end at the bank and go on at the
// other. So the picture and those who live in it ask here. There are no bridges over water in this age.
// (docs/research/life/engineering.md, 5.6)
import { Feature, type MapState } from '../../core/types';

const isRoad = (map: MapState, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < map.w && y < map.h && map.feature[y * map.w + x] === Feature.Road;

/** Half the width of the dam on which a road crosses, in tiles: at its crown, and at its foot in the water. */
export const DAM = { crown: 0.18, foot: 0.38 } as const;

/** Whether a road crosses the canal on a tile: it lies on two sides that face each other. */
export function crosses(map: MapState, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h || map.feature[y * map.w + x] !== Feature.Canal)
    return false;
  return (isRoad(map, x - 1, y) && isRoad(map, x + 1, y)) || (isRoad(map, x, y - 1) && isRoad(map, x, y + 1));
}

/** Whether a point lies on such a dam, and not in the ditch beside it. */
export function onDam(map: MapState, x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (!crosses(map, tx, ty)) return false;
  const half = (DAM.crown + DAM.foot) / 2;
  const across = isRoad(map, tx - 1, ty) && isRoad(map, tx + 1, ty) && Math.abs(y - ty - 0.5) < half;
  const down = isRoad(map, tx, ty - 1) && isRoad(map, tx, ty + 1) && Math.abs(x - tx - 0.5) < half;
  return across || down;
}
