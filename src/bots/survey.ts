// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the steward reads the land. Everything here is what a player sees on the map: the ground, what
// stands on it, the flood lens (the lowest flood that reaches each tile), and the verdict of the
// placement ghost. Nothing here changes the game.
//
// The town is laid out the way the valley asks for: one street runs along the dry ground between the
// black land and the rock, and every building of the town stands against it. A building that touches
// the street can never be walled in, and on a street a market, a well or a store reaches twice as far.
import {
  type BuildingId,
  checkPlacement,
  Crop,
  Feature,
  floodHeights,
  type GameState,
  type SimContext,
  Terrain,
  tileView,
} from '../core';

export interface Spot {
  x: number;
  y: number;
}

/** Where the town stands and which way the dry ground lies. */
export interface Bearings {
  /** The middle of the town centre. */
  centre: Spot;
  /** +1 if the desert lies east of the town, -1 if west. */
  inland: 1 | -1;
}

/** Flood heights above this never happen (see the flood lens): such ground is dry for good. */
const NEVER_FLOODS = 255;
/** Tiles of dry ground kept between the street and the rock: room for one row of homes. */
const BEHIND_STREET = 2;

const tileAt = (s: GameState, x: number, y: number): number => y * s.map.w + x;
const onMap = (s: GameState, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < s.map.w && y < s.map.h;

/** Finds the town centre and the side of the river it stands on. */
export function takeBearings(s: GameState): Bearings {
  const town = s.buildings.find((b) => b.type === 'townCentre') ?? s.buildings[0];
  const centre = town
    ? { x: town.x + Math.floor(town.w / 2), y: town.y + Math.floor(town.h / 2) }
    : { x: Math.floor(s.map.w / 2), y: Math.floor(s.map.h / 2) };
  for (let d = 1; d < s.map.w; d++) {
    const east = centre.x + d;
    const west = centre.x - d;
    if (east < s.map.w && s.map.terrain[tileAt(s, east, centre.y)] === Terrain.Water)
      return { centre, inland: -1 };
    if (west >= 0 && s.map.terrain[tileAt(s, west, centre.y)] === Terrain.Water) return { centre, inland: 1 };
  }
  return { centre, inland: 1 };
}

/** The first land tile on the town's side of the river in a row. */
export function bankAt(s: GameState, b: Bearings, y: number): number {
  let x = b.centre.x;
  while (onMap(s, x, y) && s.map.terrain[tileAt(s, x, y)] !== Terrain.Water) x -= b.inland;
  return onMap(s, x, y) ? x + b.inland : b.centre.x;
}

/**
 * Which bank a tile lies on: -1 west of the river, +1 east of it, 0 in the water. People and goods do
 * not cross the river on foot, so a store serves only the fields of its own bank.
 */
export function bankOf(s: GameState, x: number, y: number): number {
  const row = y * s.map.w;
  if (s.map.terrain[row + x] === Terrain.Water) return 0;
  for (let d = 1; d < s.map.w; d++) {
    if (x - d >= 0 && s.map.terrain[row + x - d] === Terrain.Water) return 1;
    if (x + d < s.map.w && s.map.terrain[row + x + d] === Terrain.Water) return -1;
  }
  return 1;
}

/** The last tile before the rock (or the edge of the map) inland of the town in a row. */
function lastBeforeRock(s: GameState, b: Bearings, y: number): number {
  let x = bankAt(s, b, y);
  while (onMap(s, x + b.inland, y) && s.map.terrain[tileAt(s, x + b.inland, y)] !== Terrain.Rock)
    x += b.inland;
  return x;
}

/**
 * The street's place in a row: on dry ground, with room for one row of homes between it and the rock.
 * Where the dry ground is narrower than that, the street runs along its river side. Null where the
 * row has no dry ground at all.
 */
export function streetAt(s: GameState, b: Bearings, y: number, safe: number): number | null {
  if (y < 0 || y >= s.map.h) return null;
  const floods = floodHeights(s.map);
  const far = lastBeforeRock(s, b, y);
  let near = far;
  const dry = (x: number): boolean => {
    const i = tileAt(s, x, y);
    const t = s.map.terrain[i];
    return (t === Terrain.Sand || t === Terrain.Soil) && floods[i] >= safe;
  };
  if (!dry(far)) return null;
  while (onMap(s, near - b.inland, y) && dry(near - b.inland)) near -= b.inland;
  const width = Math.abs(far - near) + 1;
  return width > BEHIND_STREET ? far - b.inland * BEHIND_STREET : near;
}

/**
 * The tiles of the street from row `y0` to row `y1`, joined where it steps sideways, leaving out
 * tiles that are road already. Rows without dry ground break the street.
 */
export function streetTiles(s: GameState, b: Bearings, y0: number, y1: number, safe: number): number[] {
  const tiles: number[] = [];
  let before: number | null = null;
  for (let y = Math.max(0, y0); y <= Math.min(s.map.h - 1, y1); y++) {
    const x = streetAt(s, b, y, safe);
    if (x !== null) {
      const from: number = before ?? x;
      for (let tx = Math.min(from, x); tx <= Math.max(from, x); tx++) {
        const i = tileAt(s, tx, y);
        if (s.map.feature[i] !== Feature.Road && s.map.bld[i] === 0) tiles.push(i);
      }
    }
    before = x;
  }
  return tiles;
}

/**
 * The shortest way over open ground from a tile to the nearest road that is not part of `avoid`,
 * as a list of tiles to pave (both ends left out). Empty if there is none within `reach` steps.
 */
export function wayToRoad(s: GameState, from: number, avoid: ReadonlySet<number>, reach: number): number[] {
  const { w, h, terrain, bld, feature } = s.map;
  const cameFrom = new Map<number, number>([[from, -1]]);
  const queue = [from];
  const steps = new Map<number, number>([[from, 0]]);
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    const far = steps.get(i) ?? 0;
    if (i !== from && feature[i] === Feature.Road && !avoid.has(i)) {
      const path: number[] = [];
      for (let at = cameFrom.get(i) ?? -1; at !== -1 && at !== from; at = cameFrom.get(at) ?? -1)
        path.push(at);
      return path;
    }
    if (far >= reach) continue;
    const x = i % w;
    const next = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i < w * (h - 1) ? i + w : -1];
    for (const j of next) {
      if (j < 0 || cameFrom.has(j) || terrain[j] === Terrain.Water || bld[j] !== 0) continue;
      cameFrom.set(j, i);
      steps.set(j, far + 1);
      queue.push(j);
    }
  }
  return [];
}

// ---------------------------------------------------------------- finding a place for a building

/** What the steward asks of a spot beyond what the game itself demands. */
export interface Where {
  near: Spot;
  within: number;
  /** A flood below this many cubits must leave every tile of the building dry (0 = any ground). */
  dry?: number;
  /** The building must stand against a road. */
  street?: boolean;
  /** The building must touch no other building, not even at a corner. */
  apart?: boolean;
  /** A household standing here must have water within reach. */
  water?: boolean;
  /** Take a spot even if the game warns that it is far from every store. */
  far?: boolean;
  /** The building may take the place of fields. */
  overFields?: boolean;
  /** Every tile must be rock: ground that nothing else can use. */
  rock?: boolean;
  /** A further test of the spot. */
  ok?: (x: number, y: number) => boolean;
}

/** True if any tile of the footprint is a road, trees or good stone, or a field that must be kept. */
function coversWhatMustStay(
  s: GameState,
  type: BuildingId,
  x: number,
  y: number,
  w: number,
  h: number,
  where: Where,
): boolean {
  const map = s.map;
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) {
      const i = ty * map.w + tx;
      const feature = map.feature[i];
      if (feature === Feature.Road || feature === Feature.Trees) return true;
      if (type !== 'quarry' && (feature === Feature.Limestone || feature === Feature.Granite)) return true;
      if (!where.overFields && map.crop[i] !== Crop.None) return true;
      if (where.rock && map.terrain[i] !== Terrain.Rock) return true;
    }
  }
  return false;
}

function staysDry(s: GameState, x: number, y: number, w: number, h: number, cubits: number): boolean {
  const floods = floodHeights(s.map);
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) if (floods[ty * s.map.w + tx] < cubits) return false;
  }
  return true;
}

/** True if a road tile shares an edge with the footprint. */
function touchesRoad(s: GameState, x: number, y: number, w: number, h: number): boolean {
  const road = (tx: number, ty: number): boolean =>
    onMap(s, tx, ty) && s.map.feature[tileAt(s, tx, ty)] === Feature.Road;
  for (let tx = x; tx < x + w; tx++) if (road(tx, y - 1) || road(tx, y + h)) return true;
  for (let ty = y; ty < y + h; ty++) if (road(x - 1, ty) || road(x + w, ty)) return true;
  return false;
}

/** True if a building stands on any tile around the footprint, corners included. */
function touchesBuilding(s: GameState, x: number, y: number, w: number, h: number): boolean {
  for (let ty = y - 1; ty <= y + h; ty++) {
    for (let tx = x - 1; tx <= x + w; tx++) {
      if (onMap(s, tx, ty) && s.map.bld[tileAt(s, tx, ty)] !== 0) return true;
    }
  }
  return false;
}

/** True if the steward would build here: the game allows it and every wish in `where` is met. */
function suits(s: GameState, ctx: SimContext, type: BuildingId, x: number, y: number, where: Where): boolean {
  const def = ctx.content.buildings[type];
  if (!onMap(s, x, y) || !onMap(s, x + def.w - 1, y + def.h - 1)) return false;
  if (where.ok && !where.ok(x, y)) return false;
  if (coversWhatMustStay(s, type, x, y, def.w, def.h, where)) return false;
  if (where.dry && !staysDry(s, x, y, def.w, def.h, where.dry)) return false;
  if (where.street && !touchesRoad(s, x, y, def.w, def.h)) return false;
  if (where.apart && touchesBuilding(s, x, y, def.w, def.h)) return false;
  const check = checkPlacement(s, ctx, type, x, y);
  if (!check.ok || (!where.far && check.warnings.includes('farFromStore'))) return false;
  return !where.water || tileView(s, ctx, x, y)?.waterInReach === true;
}

/** The spot nearest to `where.near` that the game allows and the steward would accept, or null. */
export function findSpot(s: GameState, ctx: SimContext, type: BuildingId, where: Where): Spot | null {
  const def = ctx.content.buildings[type];
  const cx = Math.round(where.near.x);
  const cy = Math.round(where.near.y);
  let best: Spot | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  for (let y = cy - where.within; y <= cy + where.within; y++) {
    for (let x = cx - where.within; x <= cx + where.within; x++) {
      const far = Math.abs(x + (def.w - 1) / 2 - where.near.x) + Math.abs(y + (def.h - 1) / 2 - where.near.y);
      if (far >= bestFar || !suits(s, ctx, type, x, y, where)) continue;
      best = { x, y };
      bestFar = far;
    }
  }
  return best;
}

/** True if no flood ever reaches the tile. */
export function neverFloods(s: GameState, tile: number): boolean {
  return floodHeights(s.map)[tile] === NEVER_FLOODS;
}

/** The lowest flood, in cubits, that reaches any tile of a footprint (255 if none ever does). */
export function lowestFlood(s: GameState, x: number, y: number, w: number, h: number): number {
  const floods = floodHeights(s.map);
  let lowest = NEVER_FLOODS;
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) lowest = Math.min(lowest, floods[ty * s.map.w + tx]);
  }
  return lowest;
}

/** The tiles that share an edge with a footprint, on the map. */
export function ringAround(s: GameState, x: number, y: number, w: number, h: number): number[] {
  const tiles: number[] = [];
  const add = (tx: number, ty: number): void => {
    if (onMap(s, tx, ty)) tiles.push(tileAt(s, tx, ty));
  };
  for (let tx = x; tx < x + w; tx++) {
    add(tx, y - 1);
    add(tx, y + h);
  }
  for (let ty = y; ty < y + h; ty++) {
    add(x - 1, ty);
    add(x + w, ty);
  }
  return tiles;
}
