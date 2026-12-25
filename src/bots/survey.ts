// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the steward reads the land. Everything here is what a player sees on the map: the ground, what
// stands on it, the flood lens (the lowest flood that reaches each tile), and the verdict of the
// placement ghost. Nothing here changes the game.
//
// The town is laid out the way the valley asks for. The river has built its banks higher than the
// plain behind them, so the first quarter of the town stands on the crest of the bank, with a street
// behind it; the fields lie in the basin; and when the bank is full a second quarter grows along a
// street at the desert's foot, by wells. A building that touches a street can never be walled in, and
// on a street a market, a well or a store reaches twice as far.
import {
  type BuildingId,
  Crop,
  checkPlacement,
  Feature,
  floodHeights,
  type GameState,
  type SimContext,
  Terrain,
  tileView,
} from '../core';
import { maxReachRadius, reachOfTile } from '../core/pathing';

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
  /**
   * How many tiles wide the level crest of the town's bank is in most rows, as the flood lens shows
   * it. On a crest of three or more a home stands one tile back from the water and the street runs
   * one tile further in: a home at the water's edge cannot be ringed by a dike.
   */
  crest: number;
}

/**
 * Rows on either side of the town centre kept for wharves, gardens, stores, workshops and public
 * buildings. On a crest two tiles wide a wharf and a home cannot share a row, and a wharf wants a
 * free row beside it.
 */
export const WORKS_ROWS = 14;

/** True in the rows kept for the town's work. */
export function inWorksRows(b: Bearings, y: number): boolean {
  return Math.abs(y + 0.5 - b.centre.y) <= WORKS_ROWS;
}

/** Flood heights above this never happen (see the flood lens): such ground is dry for good. */
const NEVER_FLOODS = 255;
/** Tiles of dry ground kept between the street and the rock: room for one row of homes. */
const BEHIND_STREET = 2;

const tileAt = (s: GameState, x: number, y: number): number => y * s.map.w + x;
const onMap = (s: GameState, x: number, y: number): boolean => x >= 0 && y >= 0 && x < s.map.w && y < s.map.h;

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
      return withCrest(s, { centre, inland: -1, crest: 0 });
    if (west >= 0 && s.map.terrain[tileAt(s, west, centre.y)] === Terrain.Water)
      return withCrest(s, { centre, inland: 1, crest: 0 });
  }
  return { centre, inland: 1, crest: 0 };
}

/** A flood below this many cubits leaves the crest of a river bank dry and covers the slope behind it. */
const CREST_DRY_BELOW = 17;

/** Measures the crest of the town's bank: the width it has in the middle row of all that have one. */
function withCrest(s: GameState, b: Bearings): Bearings {
  const widths: number[] = [];
  for (let y = 0; y < s.map.h; y++) {
    const width = crestWidth(s, b, y, CREST_DRY_BELOW);
    if (width > 0) widths.push(width);
  }
  widths.sort((a, c) => a - c);
  return { ...b, crest: widths[widths.length >> 1] ?? 0 };
}

/** True if the bank is wide enough for a home to stand one tile back from the water with a street behind. */
export function roomForDike(b: Bearings): boolean {
  return b.crest >= HOME_BACK_FROM_CREST;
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

/** Tiles between a tile and the water's edge on the town's side, in its row: 0 at the edge itself. */
export function fromWater(s: GameState, b: Bearings, x: number, y: number): number {
  return (x - bankAt(s, b, y)) * b.inland;
}

/** The widest river bank a map has (technical design 5.2): dry ground further in is a mound or a rise. */
const BANK_WIDEST = 8;

/**
 * How many tiles of the bank in a row, counted from the water's edge, a flood below `safe` cubits
 * leaves dry: the level crest the river has built, as the flood lens shows it. 0 where a flood channel
 * or low ground meets the river.
 */
export function crestWidth(s: GameState, b: Bearings, y: number, safe: number): number {
  if (y < 0 || y >= s.map.h) return 0;
  const floods = floodHeights(s.map);
  const edge = bankAt(s, b, y);
  let n = 0;
  for (let x = edge; onMap(s, x, y) && n < BANK_WIDEST; x += b.inland) {
    const i = tileAt(s, x, y);
    if (s.map.terrain[i] !== Terrain.Soil || floods[i] < safe) break;
    n += 1;
  }
  return n;
}

/** Tiles from the water's edge to the street behind the first row of the bank's buildings. */
const BANK_STREET = 2;
/**
 * The narrowest crest on which the homes can leave the tile at the water's edge free: one tile for
 * the dike, two for the home, one for the street, and a tile to spare where the crest narrows. On a
 * crest of three (Nekhen, the Faiyum's mouth) the rule left no room for homes at all, and the town
 * stood still for a year.
 */
const HOME_BACK_FROM_CREST = 5;
/** Where gardens stand behind the wharves the street runs this much further inland, round them. */
const ROUND_THE_GARDENS = 2;

/**
 * The bank street's place in a row: the third tile from the water, behind one row of homes or wharves,
 * or the fifth where gardens are to stand behind the wharves. Where the crest is wide enough the
 * homes stand one tile back, leaving room for a dike on the river side, and the street with them.
 * Null where that tile is not land.
 */
export function bankStreetAt(s: GameState, b: Bearings, y: number, gardens: boolean): number | null {
  if (y < 0 || y >= s.map.h) return null;
  const behind = gardens ? ROUND_THE_GARDENS : roomForDike(b) ? 1 : 0;
  const x = bankAt(s, b, y) + b.inland * (BANK_STREET + behind);
  if (!onMap(s, x, y)) return null;
  const terrain = s.map.terrain[tileAt(s, x, y)];
  return terrain === Terrain.Water || terrain === Terrain.Rock ? null : x;
}

/**
 * The desert street's place in a row: on dry ground at the desert's foot, with room for one row of
 * homes between it and the rock. Where the dry ground is narrower than that, the street runs along
 * its river side. Null where the row has no dry ground at all.
 */
export function desertStreetAt(s: GameState, b: Bearings, y: number, safe: number): number | null {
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
 * The tiles of a line that runs along the river from row `y0` to row `y1` at the place `at` gives for
 * each row, joined where it steps sideways. Tiles under buildings are left out. Rows for which `at`
 * gives null break the line.
 */
export function lineTiles(s: GameState, y0: number, y1: number, at: (y: number) => number | null): number[] {
  const tiles: number[] = [];
  let before: number | null = null;
  for (let y = Math.max(0, y0); y <= Math.min(s.map.h - 1, y1); y++) {
    const x = at(y);
    if (x !== null) {
      const from: number = before ?? x;
      for (let tx = Math.min(from, x); tx <= Math.max(from, x); tx++) {
        const i = tileAt(s, tx, y);
        if (s.map.terrain[i] !== Terrain.Water && s.map.bld[i] === 0) tiles.push(i);
      }
    }
    before = x;
  }
  return tiles;
}

/** The tiles that share an edge with a tile and lie on the map. */
export function besideTile(s: GameState, i: number): number[] {
  const { w, h } = s.map;
  const x = i % w;
  return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0 && j < w * h);
}

/** A street's tiles sorted into the stretches that hang together, in the order the street has them. */
export function stretchesOf(s: GameState, line: readonly number[]): Set<number>[] {
  const left = new Set(line);
  const stretches: Set<number>[] = [];
  for (const start of line) {
    if (!left.delete(start)) continue;
    const stretch = new Set([start]);
    // A set can grow while it is walked: tiles added on the way are visited in their turn.
    for (const i of stretch) for (const j of besideTile(s, i)) if (left.delete(j)) stretch.add(j);
    stretches.push(stretch);
  }
  return stretches;
}

/**
 * The shortest way over open ground from one stretch of street to another, as the tiles to pave
 * between them: none if the two touch already, and null if no way of `reach` tiles leads across. Only
 * tiles that pass `open` are crossed.
 */
export function wayBetween(
  s: GameState,
  from: ReadonlySet<number>,
  to: ReadonlySet<number>,
  reach: number,
  open: (i: number) => boolean,
): number[] | null {
  const { terrain, bld } = s.map;
  const cameFrom = new Map<number, number>();
  for (const i of from) {
    if (to.has(i)) return [];
    cameFrom.set(i, -1);
  }
  let frontier = [...from];
  for (let steps = 0; steps <= reach && frontier.length > 0; steps++) {
    const next: number[] = [];
    for (const i of frontier) {
      for (const j of besideTile(s, i)) {
        if (cameFrom.has(j)) continue;
        if (to.has(j)) {
          const way: number[] = [];
          for (let at = i; !from.has(at); at = cameFrom.get(at) ?? -1) way.push(at);
          return way;
        }
        if (terrain[j] === Terrain.Water || bld[j] !== 0 || !open(j)) continue;
        cameFrom.set(j, i);
        next.push(j);
      }
    }
    frontier = next;
  }
  return null;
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
  /** This many tiles round the building must be free of river: the water's edge is kept for wharves. */
  offWater?: number;
  /**
   * No tile that shares an edge with the building may be river or reeds, unless the ground is too
   * high to need a dike: a dike can then ring it.
   */
  dikeRoom?: boolean;
  /** A household standing here must have water within reach. */
  water?: boolean;
  /**
   * A household standing here must have a granary or the town centre within reach, as the reach lens
   * shows it: where a mission has no market, a home is handed food from nowhere else.
   */
  fed?: boolean;
  /** Take a spot even if the game warns that it is far from every store. */
  far?: boolean;
  /** The building may take the place of fields. */
  overFields?: boolean;
  /** The building may take the place of road tiles, as a wharf does on a yard that runs to the water. */
  overRoads?: boolean;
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
      if (feature === Feature.Trees || (feature === Feature.Road && !where.overRoads)) return true;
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

/** True if a road tile shares an edge with the footprint. The top of a dike is a road as well. */
function touchesRoad(s: GameState, x: number, y: number, w: number, h: number): boolean {
  const road = (tx: number, ty: number): boolean => {
    if (!onMap(s, tx, ty)) return false;
    const i = tileAt(s, tx, ty);
    return (
      s.map.feature[i] === Feature.Road || s.map.feature[i] === Feature.Dike || s.map.plan[i] === Feature.Dike
    );
  };
  for (let tx = x; tx < x + w; tx++) if (road(tx, y - 1) || road(tx, y + h)) return true;
  for (let ty = y; ty < y + h; ty++) if (road(x - 1, ty) || road(x + w, ty)) return true;
  return false;
}

/** True if the river lies within `gap` tiles of the footprint in any of its own rows. */
function nearRiver(s: GameState, x: number, y: number, w: number, h: number, gap: number): boolean {
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x - gap; tx < x + w + gap; tx++) {
      if (onMap(s, tx, ty) && s.map.terrain[tileAt(s, tx, ty)] === Terrain.Water) return true;
    }
  }
  return false;
}

/**
 * True if the river or the reeds of a flood channel take a tile that shares an edge with the
 * footprint. No dike stands in the river, and one across a channel would shut the fields off from
 * their water: a building there is one the flood cannot be kept from.
 */
function besideRiver(s: GameState, x: number, y: number, w: number, h: number): boolean {
  const wet = (i: number): boolean =>
    s.map.terrain[i] === Terrain.Water || s.map.terrain[i] === Terrain.Marsh;
  return ringAround(s, x, y, w, h).some(wet);
}

/**
 * True if a building that stands at the water (a wharf, a dock, a reed cutter) shares an edge with
 * the footprint: the flood comes through it as through an open door.
 */
function besideWharf(s: GameState, ctx: SimContext, x: number, y: number, w: number, h: number): boolean {
  return ringAround(s, x, y, w, h).some((i) => {
    const neighbour = s.map.bld[i] === 0 ? undefined : ctx.cache.byId.get(s.map.bld[i]);
    const rule = neighbour ? ctx.content.buildings[neighbour.type].placement : undefined;
    return rule?.besideWater === true || rule?.besideWaterOrMarsh === true || rule?.besideMarsh === true;
  });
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

/** Open ground a building's door must give onto: fewer tiles than this is a walled-in yard. */
const OPEN_GROUND = 40;

interface Plot {
  x: number;
  y: number;
  w: number;
  h: number;
}

const inPlot = (p: Plot, x: number, y: number): boolean =>
  x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;

/**
 * True if somebody leaving the plot can walk out into the town once `taken` is built over. Buildings
 * packed side by side can close a yard that no carrier can leave: the workshop inside it then reaches
 * no store, though free ground lies at its door.
 */
function hasWayOut(s: GameState, plot: Plot, taken: Plot): boolean {
  const { w, terrain, bld } = s.map;
  const open = (i: number): boolean =>
    terrain[i] !== Terrain.Water && bld[i] === 0 && !inPlot(taken, i % w, Math.floor(i / w));
  const seen = new Set<number>();
  const queue = ringAround(s, plot.x, plot.y, plot.w, plot.h).filter(open);
  for (const i of queue) seen.add(i);
  for (let head = 0; head < queue.length && seen.size < OPEN_GROUND; head++) {
    const i = queue[head];
    const x = i % w;
    const y = Math.floor(i / w);
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ]) {
      if (!onMap(s, nx, ny)) continue;
      const j = tileAt(s, nx, ny);
      if (seen.has(j) || !open(j)) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen.size >= OPEN_GROUND;
}

/**
 * True if the new building would wall nothing in: not itself, not a building beside it, and not a
 * pocket of open ground at its side, which may be the only door of a building further along.
 */
function leavesWaysOut(s: GameState, ctx: SimContext, plot: Plot): boolean {
  if (!hasWayOut(s, plot, plot)) return false;
  const beside = new Set<number>();
  for (const i of ringAround(s, plot.x, plot.y, plot.w, plot.h)) {
    if (s.map.bld[i] !== 0) beside.add(s.map.bld[i]);
    else if (s.map.terrain[i] !== Terrain.Water) {
      const tile = { x: i % s.map.w, y: Math.floor(i / s.map.w), w: 1, h: 1 };
      if (!hasWayOut(s, tile, plot)) return false;
    }
  }
  for (const id of beside) {
    const b = ctx.cache.byId.get(id);
    if (b && !hasWayOut(s, b, plot)) return false;
  }
  return true;
}

/** True if nothing can be built on the tile: it is off the map, built over, a road, water, reeds or rock. */
function taken(s: GameState, x: number, y: number): boolean {
  if (!onMap(s, x, y)) return true;
  const i = tileAt(s, x, y);
  const terrain = s.map.terrain[i];
  if (s.map.bld[i] !== 0 || s.map.feature[i] !== Feature.None || s.map.plan[i] !== Feature.None) return true;
  return terrain !== Terrain.Soil && terrain !== Terrain.Sand;
}

/**
 * True if the plot would leave a strip one tile wide between itself and whatever stands next along
 * the river: ground too narrow for anything, lost to the town.
 */
function leavesSliver(s: GameState, plot: Plot): boolean {
  const rowTaken = (y: number): boolean => {
    for (let x = plot.x; x < plot.x + plot.w; x++) if (taken(s, x, y)) return true;
    return false;
  };
  const north = !rowTaken(plot.y - 1) && rowTaken(plot.y - 2);
  const south = !rowTaken(plot.y + plot.h) && rowTaken(plot.y + plot.h + 1);
  return north || south;
}

/** The steward rings with a dike what a flood below this many cubits would reach (the mound is higher). */
const DIKED_BELOW = 19.5;

/** True if the steward would build here: the game allows it and every wish in `where` is met. */
function suits(s: GameState, ctx: SimContext, type: BuildingId, x: number, y: number, where: Where): boolean {
  const def = ctx.content.buildings[type];
  if (!onMap(s, x, y) || !onMap(s, x + def.w - 1, y + def.h - 1)) return false;
  if (where.ok && !where.ok(x, y)) return false;
  if (coversWhatMustStay(s, type, x, y, def.w, def.h, where)) return false;
  if (where.dry && !staysDry(s, x, y, def.w, def.h, where.dry)) return false;
  if (where.street && !touchesRoad(s, x, y, def.w, def.h)) return false;
  if (where.apart && touchesBuilding(s, x, y, def.w, def.h)) return false;
  if (where.offWater && nearRiver(s, x, y, def.w, def.h, where.offWater)) return false;
  // Ground that only the highest floods reach needs no dike, so the water's edge does no harm there.
  const mayFlood = where.dikeRoom && lowestFlood(s, x, y, def.w, def.h) < DIKED_BELOW;
  if (mayFlood && (besideRiver(s, x, y, def.w, def.h) || besideWharf(s, ctx, x, y, def.w, def.h)))
    return false;
  const check = checkPlacement(s, ctx, type, x, y);
  if (!check.ok || (!where.far && check.warnings.includes('farFromStore'))) return false;
  if (where.water && tileView(s, ctx, x, y)?.waterInReach !== true) return false;
  if (where.fed && !foodReaches(s, ctx, x, y, def.w, def.h)) return false;
  return leavesWaysOut(s, ctx, { x, y, w: def.w, h: def.h });
}

/** How many steps further away a plot may be to be preferred because it wastes no ground. */
const SLIVER_COSTS_STEPS = 6;

/**
 * The spot nearest to `where.near` that the game allows and the steward would accept, or null. Along
 * a street a spot that packs tightly against its neighbours is preferred to a slightly nearer one that
 * would leave a strip of waste ground.
 */
export function findSpot(s: GameState, ctx: SimContext, type: BuildingId, where: Where): Spot | null {
  const def = ctx.content.buildings[type];
  const cx = Math.round(where.near.x);
  const cy = Math.round(where.near.y);
  let best: Spot | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  for (let y = cy - where.within; y <= cy + where.within; y++) {
    for (let x = cx - where.within; x <= cx + where.within; x++) {
      let far = Math.abs(x + (def.w - 1) / 2 - where.near.x) + Math.abs(y + (def.h - 1) / 2 - where.near.y);
      if (far >= bestFar) continue;
      if (where.street && leavesSliver(s, { x, y, w: def.w, h: def.h })) far += SLIVER_COSTS_STEPS;
      if (far >= bestFar || !suits(s, ctx, type, x, y, where)) continue;
      best = { x, y };
      bestFar = far;
    }
  }
  return best;
}

/**
 * Steps of reach kept in hand, in the reach field's own measure (half a tile of open ground). While
 * the flood stands in the old channels the way across them is three times as long, and a home at the
 * very edge of a granary's reach goes unfed for the season.
 */
const REACH_IN_HAND = 10;

/** True if a granary or the town centre reaches some tile of the footprint, with steps to spare. */
export function foodReaches(
  s: GameState,
  ctx: SimContext,
  x: number,
  y: number,
  w: number,
  h: number,
): boolean {
  const limit = maxReachRadius(ctx.content, 'granary') * 2 - REACH_IN_HAND;
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) {
      if (reachOfTile(s, ctx, tileAt(s, tx, ty), 'granary') <= limit) return true;
    }
  }
  return false;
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
