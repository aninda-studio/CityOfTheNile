// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the steward paints on the ground: the street, the fields, canals and dikes. Each is offered to
// the game through `checkPaint` first, as a player's drag is, and only what would be painted is sent.
import { type Building, checkPaint, Crop, Feature, floodHeights, type PaintTool, Terrain } from '../core';
import type { Sight } from './sight';
import { bankAt, bankOf, lowestFlood, ringAround, type Spot, streetAt, streetTiles, wayToRoad } from './survey';

/** Sends a drag of the tool over the tiles the game would accept. Returns how many were painted. */
function paint(see: Sight, tool: PaintTool, tiles: number[]): number {
  const check = checkPaint(see.s, see.ctx, tool, tiles);
  const wanted = tiles.filter((_, i) => check.tiles[i]);
  if (wanted.length === 0 || !see.send({ t: 'paint', tool, tiles: wanted })) return 0;
  return wanted.length;
}

// ---------------------------------------------------------------- the street

/** Steps the link from the street to the roads round the town centre may take. */
const LINK_REACH = 30;

/**
 * Lays the street along the dry ground from row `north` to row `south`, and joins it to the roads the
 * settlement began with. The street costs nothing and takes no hands; it is the plan of the town.
 */
export function layStreet(see: Sight, north: number, south: number): void {
  const { s, land, opt } = see;
  const tiles = streetTiles(s, land, north, south, opt.safeHeight);
  const x = streetAt(s, land, land.centre.y, opt.safeHeight);
  if (x !== null && tiles.length > 0) {
    // Every tile of the street, old or new, is no place for the link to end.
    const street = new Set<number>(tiles);
    for (let y = north; y <= south; y++) {
      const sx = streetAt(s, land, y, opt.safeHeight);
      if (sx !== null) street.add(y * s.map.w + sx);
    }
    tiles.push(...wayToRoad(s, land.centre.y * s.map.w + x, street, LINK_REACH));
  }
  see.deeds.roadTiles += paint(see, 'road', tiles);
}

// ---------------------------------------------------------------- fields

/** How much further away land across the river counts: it is taken up when the near bank is full. */
const ACROSS_THE_RIVER = 200;
/** Steps from a store beyond which too much of a field's crop is lost on the way. */
const FIELD_REACH = 22;

/** A building that takes in the harvest, with the bank it stands on. */
interface StoreSpot extends Spot {
  bank: number;
}

/** The middle of every granary, storehouse and town centre, finished or going up. */
function storeSpots(see: Sight): StoreSpot[] {
  return see.s.buildings
    .filter((b) => see.def(b.type).storage !== undefined && b.type !== 'dock')
    .map((b) => ({ x: b.x + (b.w - 1) / 2, y: b.y + (b.h - 1) / 2, bank: bankOf(see.s, b.x, b.y) }));
}

/** Steps to the nearest store on the same bank; nobody carries grain across the river. */
function stepsToNearest(spots: StoreSpot[], x: number, y: number, bank: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (const spot of spots) {
    if (spot.bank === bank) best = Math.min(best, Math.abs(spot.x - x) + Math.abs(spot.y - y));
  }
  return best;
}

/** Bare black land that the flood reaches in an ordinary year, with its distance to a store. */
function bareBlackLand(see: Sight): { tile: number; steps: number }[] {
  const { s, opt } = see;
  const map = s.map;
  const floods = floodHeights(map);
  const stores = storeSpots(see);
  const found: { tile: number; steps: number }[] = [];
  for (let tile = 0; tile < map.terrain.length; tile++) {
    if (map.terrain[tile] !== Terrain.Soil || floods[tile] > opt.fieldHeight) continue;
    const free = map.bld[tile] === 0 && map.feature[tile] === Feature.None && map.plan[tile] === 0;
    if (!free || map.crop[tile] !== Crop.None) continue;
    const x = tile % map.w;
    const y = (tile - x) / map.w;
    found.push({ tile, steps: stepsToNearest(stores, x, y, bankOf(s, x, y)) });
  }
  return found.sort((a, b) => a.steps - b.steps || a.tile - b.tile);
}

/** Of the good land out of reach of every store, the tile nearest the town: its own bank comes first. */
function nearestBeyondReach(see: Sight, tiles: number[]): Spot | null {
  const { s, land } = see;
  let best: Spot | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  for (const tile of tiles) {
    const x = tile % s.map.w;
    const y = (tile - x) / s.map.w;
    const across = bankOf(s, x, y) === land.inland ? 0 : ACROSS_THE_RIVER;
    const far = Math.abs(y - land.centre.y) + Math.abs(x - land.centre.x) / 4 + across;
    if (far < bestFar) {
      best = { x, y };
      bestFar = far;
    }
  }
  return best;
}

export function fieldsOf(see: Sight, crop: number): number {
  let n = 0;
  for (const c of see.s.map.crop) if (c === crop) n += 1;
  return n;
}

/**
 * Marks out fields up to the numbers wanted, on black land the flood reaches, nearest the stores
 * first. Returns the place of the nearest good land that lies too far from every store, if the
 * wish could not be met without it: a granary there would open it.
 */
export function markFields(see: Sight, grainWanted: number, flaxWanted: number): Spot | null {
  const land = bareBlackLand(see);
  const near = land.filter((t) => t.steps <= FIELD_REACH).map((t) => t.tile);
  const moreGrain = Math.max(0, grainWanted - fieldsOf(see, Crop.Grain));
  const moreFlax = Math.max(0, flaxWanted - fieldsOf(see, Crop.Flax));
  // A few tiles at a time are not worth a drag; the steward waits until the wish has grown.
  // Flax first: it is little land, and without it the weaver stands idle.
  const flax = moreFlax > 0 ? near.slice(0, moreFlax) : [];
  const grain = moreGrain >= 8 ? near.slice(flax.length, flax.length + moreGrain) : [];
  if (grain.length > 0) see.deeds.fieldsMarked += paint(see, 'grain', grain);
  if (flax.length > 0) see.deeds.fieldsMarked += paint(see, 'flax', flax);
  if (grain.length >= moreGrain && flax.length >= moreFlax) return null;
  return nearestBeyondReach(see, land.filter((t) => t.steps > FIELD_REACH).map((t) => t.tile));
}

// ---------------------------------------------------------------- canals and dikes

/** Rows between the town centre and the first canal, and between one canal and the next. */
const CANAL_ROWS_APART = 11;
const CANALS_AT_MOST = 4;
/** A canal shorter than this is not worth digging. */
const CANAL_SHORTEST = 5;
/** Ground a flood of this many cubits reaches is low: what stands on it gets a dike. */
const LOW_GROUND = 18;

/** A straight cut from the bank inland through the black land in one row, as far as the sand. */
function canalRow(see: Sight, y: number): number[] {
  const { s, land } = see;
  const tiles: number[] = [];
  if (y < 1 || y >= s.map.h - 1) return tiles;
  for (let x = bankAt(s, land, y); x >= 0 && x < s.map.w; x += land.inland) {
    const tile = y * s.map.w + x;
    const terrain = s.map.terrain[tile];
    if (terrain !== Terrain.Soil && terrain !== Terrain.Marsh) break;
    if (s.map.bld[tile] !== 0) break;
    tiles.push(tile);
  }
  return tiles;
}

function countCanalRows(see: Sight): number {
  const { s } = see;
  const rows = new Set<number>();
  for (let i = 0; i < s.map.feature.length; i++) {
    if (s.map.feature[i] === Feature.Canal || s.map.plan[i] === Feature.Canal) rows.add(Math.floor(i / s.map.w));
  }
  return rows.size;
}

/**
 * Orders one canal a year, late in the flood when the farmers are free: a cut from the river through
 * the fields beside the town, north and south in turn. In a lean year it carries water to the fields
 * on either side of it, and it brings water close to the gardens and the homes at its end.
 */
export function digCanal(see: Sight): void {
  const dug = countCanalRows(see);
  if (dug >= CANALS_AT_MOST) return;
  const side = dug % 2 === 0 ? 1 : -1;
  const rowsOut = CANAL_ROWS_APART * (Math.floor(dug / 2) + 1);
  const tiles = canalRow(see, see.land.centre.y + side * rowsOut);
  if (tiles.length < CANAL_SHORTEST) return;
  see.deeds.canalTiles += paint(see, 'canal', tiles);
}

/** True if the flood would harm this building and it stands on low ground. */
function standsLow(see: Sight, b: Building): boolean {
  const def = see.def(b.type);
  if (def.floodProof || def.monument || b.type === 'townCentre') return false;
  return lowestFlood(see.s, b.x, b.y, b.w, b.h) < LOW_GROUND;
}

/**
 * Rings every building that stands on low ground with a dike, one building a day. The steward keeps
 * its own buildings off such ground; this is for the huts the settlement began with and for anything
 * that had to go where the land allowed.
 */
export function dikeLowBuildings(see: Sight): void {
  const { s } = see;
  for (const b of s.buildings) {
    if (!standsLow(see, b)) continue;
    const ring = ringAround(s, b.x, b.y, b.w, b.h).filter(
      (i) => s.map.feature[i] !== Feature.Dike && s.map.plan[i] !== Feature.Dike && s.map.bld[i] === 0,
    );
    const painted = paint(see, 'dike', ring);
    see.deeds.dikeTiles += painted;
    if (painted > 0) return;
  }
}
