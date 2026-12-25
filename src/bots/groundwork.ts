// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the steward paints on the ground: the streets, the fields, canals and dikes. Each is offered to
// the game through `checkPaint` first, as a player's drag is, and only what would be painted is sent.
import { type Building, Crop, checkPaint, Feature, floodHeights, type PaintTool, Terrain } from '../core';
import type { Sight } from './sight';
import {
  bankAt,
  bankOf,
  bankStreetAt,
  besideTile,
  crestWidth,
  desertStreetAt,
  fromWater,
  inWorksRows,
  lineTiles,
  lowestFlood,
  ringAround,
  type Spot,
  stretchesOf,
  wayBetween,
} from './survey';

/** Sends a drag of the tool over the tiles the game would accept. Returns how many were painted. */
function paint(see: Sight, tool: PaintTool, tiles: number[]): number {
  const check = checkPaint(see.s, see.ctx, tool, tiles);
  // Ground that a building set out earlier today stands on is left alone: the game would refuse it.
  const wanted = tiles.filter((tile, i) => check.tiles[i] && (tool === 'erase' || !see.isTaken(tile)));
  if (wanted.length === 0 || !see.send({ t: 'paint', tool, tiles: wanted })) return 0;
  return wanted.length;
}

// ---------------------------------------------------------------- the streets

/** Steps the first link from a street to the roads of the town centre may take: across the widest plain. */
const LINK_REACH = 48;
/** Steps a way round whatever stands in a street's line may take before that stretch is left by itself. */
const ROUND_REACH = 16;
/** Tiles at the water's edge that a link keeps off if it can: they are for wharves. */
const KEPT_FOR_WHARVES = 2;

/** True for ground that is not kept for wharves at the water's edge. */
function offTheEdge(see: Sight, i: number): boolean {
  const { s, land } = see;
  return fromWater(s, land, i % s.map.w, Math.floor(i / s.map.w)) >= KEPT_FOR_WHARVES;
}

/**
 * The roads that hang together with the town centre's yard. Those at the water's edge do not count:
 * the first wharf is built over them, and what they joined is left in two.
 */
function townRoads(see: Sight): Set<number> {
  const { s, land } = see;
  const roads: number[] = [];
  for (let i = 0; i < s.map.feature.length; i++) {
    if (s.map.feature[i] === Feature.Road && offTheEdge(see, i)) roads.push(i);
  }
  const x = Math.round(land.centre.x);
  const y = Math.round(land.centre.y);
  const nearCentre = (i: number): number =>
    Math.abs((i % s.map.w) - x) + Math.abs(Math.floor(i / s.map.w) - y);
  roads.sort((a, b) => nearCentre(a) - nearCentre(b));
  return stretchesOf(s, roads)[0] ?? new Set();
}

/**
 * A street's tiles for the whole length of the valley, with every stretch of it joined to the town
 * centre. The first homes fill the mound beside the centre and stand in the street's line; a street
 * left in pieces there cuts a whole quarter off, for in the flood its people would have to wade to the
 * physician, and through flooded reeds, at twelve steps a tile, they do not go.
 */
function joinedStreet(see: Sight, at: (y: number) => number | null): number[] {
  const { s, land } = see;
  const { w } = s.map;
  const rowsAway = (stretch: ReadonlySet<number>): number =>
    Math.min(...[...stretch].map((i) => Math.abs(Math.floor(i / w) - land.centre.y)));
  const offEdge = (i: number): boolean => offTheEdge(see, i);
  const town = townRoads(see);
  const street: number[] = [];
  let reach = LINK_REACH;
  const stretches = stretchesOf(s, lineTiles(s, 0, s.map.h - 1, at));
  for (const stretch of stretches.sort((a, b) => rowsAway(a) - rowsAway(b))) {
    const way =
      wayBetween(s, stretch, town, reach, offEdge) ?? wayBetween(s, stretch, town, reach, () => true);
    street.push(...stretch, ...(way ?? []));
    if (!way) continue;
    for (const i of [...stretch, ...way]) town.add(i);
    reach = ROUND_REACH;
  }
  return street.filter((i) => s.map.feature[i] !== Feature.Road);
}

/**
 * Lays the town's two streets: one behind the first row of buildings on the river bank, and one along
 * the dry ground at the desert's foot. Roads cost nothing and take no hands; they are the plan of the
 * town, and ground that is street is never built over.
 */
export function layStreets(see: Sight): void {
  const { s, land, opt } = see;
  const bank = joinedStreet(see, (y) => bankStreetAt(s, land, y, inWorksRows(land, y)));
  see.deeds.roadTiles += paint(see, 'road', bank);
  const desert = joinedStreet(see, (y) => desertStreetAt(s, land, y, opt.safeHeight));
  see.deeds.roadTiles += paint(see, 'road', desert);
}

/** A good flood, in cubits: the basin and every channel are under it, the crest of the bank is not. */
const GOOD_FLOOD = 16;
/** Tiles that a home's own way to the town may take across low ground. */
const OWN_WAY_REACH = 12;

/**
 * Paves a way out for homes that later buildings have shut in between themselves and a flood channel.
 * In the dry months their people walk out through the reeds, but in a good flood that way is deep
 * water, and the homes lose the physician and the court for weeks. A road over the channel keeps it open.
 */
export function paveWaysOut(see: Sight): void {
  const { s } = see;
  const { w, terrain, feature, bld, crop } = s.map;
  const floods = floodHeights(s.map);
  const firm = (i: number): boolean =>
    terrain[i] !== Terrain.Water &&
    bld[i] === 0 &&
    (floods[i] > GOOD_FLOOD || feature[i] === Feature.Road || feature[i] === Feature.Dike);
  const centre = see.all('townCentre')[0];
  if (!centre) return;
  const town = new Set(ringAround(s, centre.x, centre.y, centre.w, centre.h).filter(firm));
  // A set can grow while it is walked: tiles added on the way are visited in their turn.
  for (const i of town) for (const j of besideTile(s, i)) if (firm(j)) town.add(j);
  const crossable = (i: number): boolean =>
    crop[i] === Crop.None && (feature[i] === Feature.None || firm(i)) && !see.isTaken(i);
  for (const home of see.all('house')) {
    if (ringAround(s, home.x, home.y, home.w, home.h).some((i) => town.has(i))) continue;
    const inside = new Set([home.y * w + home.x, home.y * w + home.x + home.w - 1]);
    const way = wayBetween(s, inside, town, OWN_WAY_REACH, crossable);
    if (way)
      see.deeds.roadTiles += paint(
        see,
        'road',
        way.filter((i) => !firm(i)),
      );
    for (const i of way ?? []) town.add(i);
  }
}

// ---------------------------------------------------------------- fields

/** How much further away land across the river counts: it is taken up when the near bank is full. */
const ACROSS_THE_RIVER = 200;
/** Steps from a store beyond which too much of a field's crop is lost on the way. */
const FIELD_REACH = 22;
/** A flood of this many cubits is a lean one: ground it still covers is watered in every year. */
const LEAN_FLOOD = 12;
/** Steps nearer a store that are worth as much as one cubit lower ground. */
const STEPS_PER_CUBIT = 5;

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

interface BareTile {
  tile: number;
  steps: number;
  /** How good the tile is: the lower the better. Low ground near a store comes first. */
  order: number;
}

/**
 * Bare soil in the basin that the flood reaches in an ordinary year, the best first: the lowest
 * ground is watered even by a lean flood, so it is sown before the higher ground at the bank's foot.
 */
function bareBasin(see: Sight): BareTile[] {
  const { s, opt } = see;
  const map = s.map;
  const floods = floodHeights(map);
  const stores = storeSpots(see);
  const found: BareTile[] = [];
  for (let tile = 0; tile < map.terrain.length; tile++) {
    if (map.terrain[tile] !== Terrain.Soil || floods[tile] > opt.fieldHeight) continue;
    const free = map.bld[tile] === 0 && map.feature[tile] === Feature.None && map.plan[tile] === 0;
    if (!free || map.crop[tile] !== Crop.None) continue;
    const x = tile % map.w;
    const y = (tile - x) / map.w;
    const steps = stepsToNearest(stores, x, y, bankOf(s, x, y));
    const cubitsAboveLean = Math.max(0, floods[tile] - LEAN_FLOOD);
    found.push({ tile, steps, order: steps + cubitsAboveLean * STEPS_PER_CUBIT });
  }
  return found.sort((a, b) => a.order - b.order || a.tile - b.tile);
}

/**
 * Of the good land out of reach of every store, the tile nearest the town: its own bank comes first,
 * unless `acrossOnly` says that no store finds room there.
 */
function nearestBeyondReach(see: Sight, tiles: number[], acrossOnly: boolean): Spot | null {
  const { s, land } = see;
  let best: Spot | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  for (const tile of tiles) {
    const x = tile % s.map.w;
    const y = (tile - x) / s.map.w;
    const near = bankOf(s, x, y) === land.inland;
    if (near && acrossOnly) continue;
    const across = near ? 0 : ACROSS_THE_RIVER;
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
 * Marks out fields up to the numbers wanted, in the basin where the flood reaches, the lowest ground
 * near a store first. Returns the place of the nearest good land that lies too far from every store,
 * if the wish could not be met without it: a granary there would open it.
 */
export function markFields(
  see: Sight,
  grainWanted: number,
  flaxWanted: number,
  acrossOnly: boolean,
): Spot | null {
  const land = bareBasin(see);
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
  return nearestBeyondReach(
    see,
    land.filter((t) => t.steps > FIELD_REACH).map((t) => t.tile),
    acrossOnly,
  );
}

// ---------------------------------------------------------------- canals

/** The longest canal the steward orders in one year, in tiles. */
const CANAL_LONGEST = 28;
/** A canal shorter than this is not worth digging. */
const CANAL_SHORTEST = 5;
/** Rows from the town centre within which a flood channel is near enough to lead a canal from. */
const CHANNEL_NEAR_ROWS = 40;

/** Rows on either side of the town centre in which the width of the bank is measured. */
const BANK_MEASURED_ROWS = 10;

/**
 * Tiles from the water's edge to the second tile of the basin, measured beside the town where the bank
 * is whole: past the crest and the slope, to the first ground an ordinary flood covers, and one more.
 */
function basinSecondTile(see: Sight): number {
  const { s, land, opt } = see;
  const floods = floodHeights(s.map);
  const votes = new Map<number, number>();
  const cy = Math.round(land.centre.y);
  for (
    let y = Math.max(0, cy - BANK_MEASURED_ROWS);
    y <= Math.min(s.map.h - 1, cy + BANK_MEASURED_ROWS);
    y++
  ) {
    if (crestWidth(s, land, y, opt.safeHeight) === 0) continue;
    const edge = bankAt(s, land, y);
    for (let step = 1; step <= 12; step++) {
      const x = edge + land.inland * step;
      if (x < 0 || x >= s.map.w || s.map.terrain[y * s.map.w + x] !== Terrain.Soil) break;
      if (floods[y * s.map.w + x] > opt.fieldHeight) continue;
      votes.set(step + 1, (votes.get(step + 1) ?? 0) + 1);
      break;
    }
  }
  let best = 5;
  let most = 0;
  for (const [steps, n] of votes) {
    if (n > most || (n === most && steps < best)) {
      best = steps;
      most = n;
    }
  }
  return best;
}

/**
 * The canal's place in a row: the second tile of the basin behind the bank. The highest fields, at the
 * bank's foot, are the first a lean flood misses; a canal there carries water to them whenever the
 * river is up at all.
 */
function canalAt(see: Sight, y: number, fromEdge: number): number | null {
  const { s, land } = see;
  const x = bankAt(s, land, y) + land.inland * fromEdge;
  if (x < 1 || x >= s.map.w - 1) return null;
  const terrain = s.map.terrain[y * s.map.w + x];
  return terrain === Terrain.Soil || terrain === Terrain.Marsh ? x : null;
}

/** True if an old flood channel crosses the canal's line in this row. */
function channelCrosses(see: Sight, y: number, fromEdge: number): boolean {
  const x = canalAt(see, y, fromEdge);
  return x !== null && see.s.map.terrain[y * see.s.map.w + x] === Terrain.Marsh;
}

/** The rows near the town in which a flood channel crosses the basin, the nearest to the town first. */
function channelRows(see: Sight, fromEdge: number): number[] {
  const rows: number[] = [];
  const cy = Math.round(see.land.centre.y);
  for (let d = 2; d <= CHANNEL_NEAR_ROWS; d++) {
    for (const y of [cy - d, cy + d]) {
      if (y < 1 || y >= see.s.map.h - 1 || !channelCrosses(see, y, fromEdge)) continue;
      // A channel two rows wide is one channel: the canal starts from its nearer row.
      if (!rows.some((row) => Math.abs(row - y) <= 2)) rows.push(y);
    }
  }
  return rows;
}

/** The soil tiles of a canal led from a channel's row towards the town, as far as it may be painted. */
function canalFrom(see: Sight, row: number, fromEdge: number): number[] {
  const { s, land } = see;
  const towards = row < land.centre.y ? 1 : -1;
  const far = row + towards * CANAL_LONGEST;
  const line = lineTiles(s, Math.min(row, far), Math.max(row, far), (y) => canalAt(see, y, fromEdge));
  const floods = floodHeights(s.map);
  if (towards < 0) line.reverse();
  const tiles: number[] = [];
  for (const tile of line) {
    const made = s.map.feature[tile] === Feature.Canal || s.map.plan[tile] === Feature.Canal;
    if (s.map.terrain[tile] === Terrain.Marsh || made) {
      // The channel itself, or a canal dug in an earlier year: the new one begins beyond it.
      if (tiles.length > 0) break;
      continue;
    }
    if (s.map.terrain[tile] !== Terrain.Soil || tiles.length >= CANAL_LONGEST) break;
    // The settlement's mound and the rises are no place for a canal: it stops where the basin ends.
    if (floods[tile] > see.opt.fieldHeight + 1 || s.map.bld[tile] !== 0) break;
    tiles.push(tile);
  }
  return tiles;
}

/** A straight cut from the river through the bank and across the basin in one row, as far as the sand. */
function cutThroughBank(see: Sight, y: number): number[] {
  const { s, land } = see;
  const tiles: number[] = [];
  if (y < 1 || y >= s.map.h - 1) return tiles;
  for (let x = bankAt(s, land, y); x >= 0 && x < s.map.w; x += land.inland) {
    const tile = y * s.map.w + x;
    const terrain = s.map.terrain[tile];
    if ((terrain !== Terrain.Soil && terrain !== Terrain.Marsh) || s.map.bld[tile] !== 0) break;
    tiles.push(tile);
  }
  return tiles;
}

/**
 * Orders one canal, in the dry months when the farmers are free. The `nth` canal (0, 1, 2 ...) is led
 * from the nth nearest flood channel along the top of the basin towards the town: the channel already
 * brings the river through the bank. Where no channel is near, a cut is made through the bank itself.
 * Returns true if a canal was ordered.
 */
export function digCanal(see: Sight, nth: number): boolean {
  const fromEdge = basinSecondTile(see);
  const rows = channelRows(see, fromEdge);
  let tiles: number[] = [];
  if (rows.length > 0) {
    if (nth >= rows.length) return false;
    tiles = canalFrom(see, rows[nth], fromEdge);
  } else {
    const side = nth % 2 === 0 ? 1 : -1;
    const rowsOut = (Math.floor(nth / 2) + 1) * 13;
    tiles = cutThroughBank(see, Math.round(see.land.centre.y) + side * rowsOut);
  }
  if (tiles.length < CANAL_SHORTEST) return false;
  const painted = paint(see, 'canal', tiles);
  see.deeds.canalTiles += painted;
  return painted > 0;
}

// ---------------------------------------------------------------- a hollow beyond a ridge

/** Soil this low, in cubits, would be under an ordinary flood if the water could reach it. */
const HOLLOW_LOW = 13;
/** A hollow smaller than this many tiles is not worth a canal (and may be the inside of a dike). */
const HOLLOW_SMALLEST = 80;
/** The widest ridge the steward cuts through, in tiles. */
const RIDGE_WIDEST = 6;
/** Quarter cubits to the cubit: the map keeps its heights in quarters. */
const QUARTERS = 4;

/** One way through a ridge: the tiles to dig, in a single row, from flooded ground to the hollow. */
interface Cut {
  tiles: number[];
  rowsFromTown: number;
}

/**
 * Orders a canal through to low ground that the flood does not reach because higher ground lies
 * between: the basin of the lake country behind its ridge of sand. The steward reads the height of the
 * land here, as a player reads the hollow drawn on the map and the flood lens that leaves it dry. The
 * cut is made where the ridge is narrowest, in the row nearest the town among those. Returns true if
 * a canal was ordered.
 */
export function cutToHollow(see: Sight): boolean {
  const { s, land, opt } = see;
  const map = s.map;
  const floods = floodHeights(map);
  const stranded = (i: number): boolean =>
    map.terrain[i] === Terrain.Soil &&
    map.elev[i] <= HOLLOW_LOW * QUARTERS &&
    floods[i] > opt.fieldHeight + 1;
  let hollow = 0;
  for (let i = 0; i < map.terrain.length; i++) if (stranded(i) && map.bld[i] === 0) hollow += 1;
  if (hollow < HOLLOW_SMALLEST) return false;
  let best: Cut | null = null;
  for (let y = 1; y < map.h - 1; y++) {
    for (let x = 0; x < map.w; x++) {
      const from = y * map.w + x;
      if (floods[from] > opt.fieldHeight || map.terrain[from] === Terrain.Water) continue;
      for (const dir of [-1, 1]) {
        const cut = ridgeCut(see, floods, x, y, dir, stranded);
        if (!cut) continue;
        const rowsFromTown = Math.abs(y - land.centre.y);
        const better =
          !best ||
          cut.length < best.tiles.length ||
          (cut.length === best.tiles.length && rowsFromTown < best.rowsFromTown);
        if (better) best = { tiles: cut, rowsFromTown };
      }
    }
  }
  if (!best) return false;
  const painted = paint(see, 'canal', best.tiles);
  see.deeds.canalTiles += painted;
  return painted > 0;
}

/**
 * The tiles of a cut that starts beside a flooded tile and runs along its row in one direction: bare
 * natural ground too high for the flood, at most `RIDGE_WIDEST` of it, ending on the first tile of the
 * hollow. Null if the row does not lead to a hollow that way.
 */
function ridgeCut(
  see: Sight,
  floods: ArrayLike<number>,
  x0: number,
  y: number,
  dir: number,
  stranded: (i: number) => boolean,
): number[] | null {
  const map = see.s.map;
  const tiles: number[] = [];
  for (let step = 1; step <= RIDGE_WIDEST + 1; step++) {
    const x = x0 + dir * step;
    if (x < 0 || x >= map.w) return null;
    const i = y * map.w + x;
    const bare = map.bld[i] === 0 && map.feature[i] === Feature.None && map.plan[i] === 0;
    if (!bare) return null;
    if (stranded(i)) return tiles.length > 0 ? [...tiles, i] : null;
    const ridge = map.terrain[i] === Terrain.Sand || map.terrain[i] === Terrain.Soil;
    if (!ridge || floods[i] <= see.opt.fieldHeight) return null;
    tiles.push(i);
  }
  return null;
}

// ---------------------------------------------------------------- dikes

/** True if flood water would harm this building. */
function harmedByFlood(see: Sight, b: Building): boolean {
  const def = see.def(b.type);
  const rule = def.placement;
  if (def.floodProof || def.monument || rule.besideWater || rule.besideWaterOrMarsh) return false;
  return b.type !== 'townCentre';
}

/**
 * The buildings a dike could save from a flood that covers ground below `below` cubits: those that
 * the water would harm, that stand on such ground, and that do not stand at the water's edge or
 * beside the reeds of a channel (no dike can be raised in the river, and one across a channel is
 * overtopped every year and shuts the basin off from its water).
 */
function lowBuildings(see: Sight, below: number): Building[] {
  const { s } = see;
  const firm = (i: number): boolean =>
    s.map.terrain[i] !== Terrain.Water && s.map.terrain[i] !== Terrain.Marsh;
  return s.buildings.filter((b) => {
    if (!harmedByFlood(see, b) || lowestFlood(s, b.x, b.y, b.w, b.h) >= below) return false;
    return ringAround(s, b.x, b.y, b.w, b.h).every(firm);
  });
}

/**
 * Rings the buildings that stand on ground lower than `below` cubits with a dike. Buildings side by
 * side share one ring. Ground that is high enough already, or carries a building, is left alone, and
 * a street in the way becomes the dike: its top is a causeway. Returns how many tiles were ordered.
 */
export function dikeLowBuildings(see: Sight, below: number): number {
  const { s } = see;
  const floods = floodHeights(s.map);
  const low = lowBuildings(see, below);
  if (low.length === 0) return 0;
  const inside = new Set<number>();
  for (const b of low) {
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) inside.add(y * s.map.w + x);
  }
  const ring = new Set<number>();
  for (const b of low) {
    for (const i of ringAround(s, b.x, b.y, b.w, b.h)) {
      if (inside.has(i) || s.map.bld[i] !== 0 || floods[i] >= below) continue;
      if (s.map.feature[i] === Feature.Canal || s.map.plan[i] === Feature.Canal) continue;
      ring.add(i);
    }
  }
  const painted = paint(see, 'dike', [...ring]);
  see.deeds.dikeTiles += painted;
  return painted;
}
