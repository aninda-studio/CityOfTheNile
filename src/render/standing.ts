// SPDX-License-Identifier: GPL-3.0-or-later
//
// The things that stand up from the ground and hide what is behind them: grove trees, buildings and
// great works. They are drawn from the back of the map to the front, ordered by the south edge of
// their footprint, so that a house hides the lower part of whatever stands to its north.
//
// Trees and buildings move only when the map changes, so their order is worked out once per change
// and walked every frame. Walking figures and boats are sorted separately each frame (there are few)
// and slipped into this order as it is handed out; see `Town.visit` in scene/town.ts.
import type { Building, BuildingId, MapState } from '../core/types';
import { Feature } from '../core/types';

export interface Standing {
  /** A grove tree; otherwise a building. */
  tree: boolean;
  /** Footprint in tiles. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The row just south of the footprint (y + h): what it is sorted by. */
  south: number;
  building: Building | null;
  /** Index of the building's type in the content table, for sprite keys. */
  typeIndex: number;
  /** Trees: which of the looks to use, and how far out of step its sway is. */
  variant: number;
  sway: number;
}

/**
 * Back to front. Things whose footprints end on the same row are taken from west to east, which keeps
 * the order steady from frame to frame; a tree goes before a building on the same spot.
 */
export function compareStanding(a: Standing, b: Standing): number {
  return a.south - b.south || a.x - b.x || (a.tree ? 0 : 1) - (b.tree ? 0 : 1);
}

/** Stateless scatter for tree looks, the same for a tile every time. */
function tileHash(x: number, y: number): number {
  let h = Math.imul(x + 1, 0x27d4eb2d) ^ Math.imul(y + 1, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Every tree and building on the map, sorted back to front. */
export function collectStanding(
  map: MapState,
  buildings: readonly Building[],
  typeIndexOf: (type: BuildingId) => number,
): Standing[] {
  const list: Standing[] = [];
  for (let i = 0; i < map.feature.length; i++) {
    if (map.feature[i] !== Feature.Trees || map.bld[i]) continue;
    const x = i % map.w;
    const y = (i - x) / map.w;
    const hash = tileHash(x, y);
    list.push({
      tree: true,
      x,
      y,
      w: 1,
      h: 1,
      south: y + 1,
      building: null,
      typeIndex: 0,
      variant: hash & 3,
      sway: (hash >>> 2) % 10,
    });
  }
  for (const b of buildings) {
    list.push({
      tree: false,
      x: b.x,
      y: b.y,
      w: b.w,
      h: b.h,
      south: b.y + b.h,
      building: b,
      typeIndex: typeIndexOf(b.type),
      variant: 0,
      sway: 0,
    });
  }
  return list.sort(compareStanding);
}

/** Index of the first entry whose south edge lies beyond `row`, in a list sorted by `compareStanding`. */
export function firstSouthOf(list: readonly Standing[], row: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const item = list[mid];
    if (item && item.south <= row) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The sorted list for the present map, rebuilt only when the map or the set of buildings changes. */
export class StandingList {
  items: Standing[] = [];
  /** Tallest footprint in the list, in tiles: how far past the view the walk must look. */
  deepest = 1;

  private terrain: Uint8Array | null = null;
  private buildings: readonly Building[] | null = null;
  private rev = -1;
  private count = -1;

  ensure(map: MapState, buildings: readonly Building[], typeIndexOf: (type: BuildingId) => number): void {
    const same =
      this.terrain === map.terrain &&
      this.buildings === buildings &&
      this.rev === map.rev &&
      this.count === buildings.length;
    if (same) return;
    this.items = collectStanding(map, buildings, typeIndexOf);
    this.deepest = 1;
    for (const item of this.items) if (item.h > this.deepest) this.deepest = item.h;
    this.terrain = map.terrain;
    this.buildings = buildings;
    this.rev = map.rev;
    this.count = buildings.length;
  }

  reset(): void {
    this.items = [];
    this.terrain = null;
    this.buildings = null;
  }
}
