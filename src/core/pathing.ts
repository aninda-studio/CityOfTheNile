// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reach: walking-distance fields (technical design 5.3).
//
// For every kind of service there is one field holding, for each tile, the cost of the walk to the
// nearest source. People are not simulated walking; homes and workplaces simply read the field at their
// door. The fields are rebuilt only when the ground, the water or the set of working sources changes.
//
// Step costs are small whole numbers, so the search keeps its open tiles in buckets by cost (Dial's
// form of Dijkstra's algorithm): no heap, no sorting, and every array is allocated once per map.
import { K } from './constants';
import {
  type Building,
  type Content,
  Feature,
  type GameState,
  type MapState,
  REACH_IDS,
  type ReachId,
  type SimCache,
  type SimContext,
  Terrain,
} from './types';

/** The value of a tile no source can be walked to from. */
export const UNREACHED = 65535;
/** The largest cost a field can hold. */
const FARTHEST = UNREACHED - 1;
/** The dearest single step: a flooded tile of the slowest ground, or a river crossing. */
const MAX_STEP = Math.max(Math.max(K.costRoad, K.costGround, K.costMarsh) * K.costFloodedFactor, K.ferryCost);

/** Working memory for one cache, allocated once. */
interface Work {
  /** Signature of the sources the fields were last built for. */
  sources: number;
  built: boolean;
  /** Cost of stepping onto each tile; 0 where nobody can walk. */
  enter: Uint8Array;
  /** 1 on the walkable tiles around a finished dock or ferry. */
  landing: Uint8Array;
  landings: Int32Array;
  landingCount: number;
  /** Open tiles by cost: `head` holds the first entry of each bucket, entries chain through `entryNext`. */
  head: Int32Array;
  mask: number;
  entryTile: Int32Array;
  entryNext: Int32Array;
  entries: number;
  live: number;
}

const workByCache = new WeakMap<SimCache, Work>();
const radiiByContent = new WeakMap<Content, Record<ReachId, number>>();

/** The widest radius any building gives each kind of reach, in ground tiles. */
function maxRadii(content: Content): Record<ReachId, number> {
  let radii = radiiByContent.get(content);
  if (radii) return radii;
  radii = {} as Record<ReachId, number>;
  for (const id of REACH_IDS) radii[id] = 0;
  // The river and canals serve as water sources without any building.
  radii.water = K.waterReach;
  for (const type in content.buildings) {
    const def = content.buildings[type as Building['type']];
    for (const r of def.reach ?? []) radii[r.id] = Math.max(radii[r.id], r.radius);
  }
  radiiByContent.set(content, radii);
  return radii;
}

/** The widest radius any building gives this kind of reach, in ground tiles. */
export function maxReachRadius(content: Content, id: ReachId): number {
  return maxRadii(content)[id];
}

function workFor(cache: SimCache, content: Content, n: number): Work {
  let work = workByCache.get(cache);
  if (work && work.enter.length === n) return work;
  // The buckets are used as a ring, which is sound while every open cost lies within one turn of it.
  let widest = MAX_STEP;
  for (const id of REACH_IDS) widest = Math.max(widest, maxReachRadius(content, id) * 2);
  let buckets = 16;
  while (buckets <= widest) buckets *= 2;
  work = {
    sources: 0,
    built: false,
    enter: new Uint8Array(n),
    landing: new Uint8Array(n),
    landings: new Int32Array(n),
    landingCount: 0,
    head: new Int32Array(buckets).fill(-1),
    mask: buckets - 1,
    entryTile: new Int32Array(n * 4),
    entryNext: new Int32Array(n * 4),
    entries: 0,
    live: 0,
  };
  workByCache.set(cache, work);
  return work;
}

/** Docks and ferries carry people across the river once they are finished. */
function isCrossing(b: Building): boolean {
  return (b.type === 'dock' || b.type === 'ferry') && b.built >= 1;
}

/** A number that changes whenever the set of working sources or of river crossings changes. */
function sourceSignature(s: GameState, ctx: SimContext): number {
  let sig = 0x811c9dc5;
  for (const b of s.buildings) {
    if (b.active && ctx.content.buildings[b.type].reach) sig = Math.imul(sig ^ b.id, 0x01000193);
    if (isCrossing(b)) sig = Math.imul(sig ^ (b.id + 0x10000), 0x01000193);
  }
  return sig;
}

/** Rebuilds the distance fields in ctx.cache if the map, the water or the active sources changed. */
export function ensureCache(s: GameState, ctx: SimContext): void {
  const cache = ctx.cache;
  const map = s.map;
  const work = workFor(cache, ctx.content, map.w * map.h);
  const sources = sourceSignature(s, ctx);
  const fresh =
    work.built && cache.rev === map.rev && cache.waterRev === map.waterRev && work.sources === sources;
  if (fresh) return;
  priceTiles(map, work.enter);
  findLandings(s, work);
  for (const id of REACH_IDS) buildField(s, ctx, work, id);
  cache.rev = map.rev;
  cache.waterRev = map.waterRev;
  cache.day = s.day;
  work.sources = sources;
  work.built = true;
}

/** Works out the cost of stepping onto every tile (0 = cannot be entered). */
function priceTiles(map: MapState, enter: Uint8Array): void {
  const { terrain, feature, bld, water, dikeHp } = map;
  for (let i = 0; i < enter.length; i++) {
    const t = terrain[i];
    if (t === Terrain.Water || bld[i] !== 0) {
      enter[i] = 0;
      continue;
    }
    const ground = t === Terrain.Marsh ? K.costMarsh : K.costGround;
    const f = feature[i];
    if (f === Feature.Dike) {
      // The top of a dike is a causeway, dry even when the fields beside it are not.
      enter[i] = dikeHp[i] > 0 ? K.costRoad : ground;
      continue;
    }
    const cost = f === Feature.Road ? K.costRoad : ground;
    enter[i] = water[i] === 1 ? cost * K.costFloodedFactor : cost;
  }
}

let ring = new Int32Array(64);

/** Lists the tiles that share an edge with a building's footprint into `ring`; returns how many. */
function ringOf(map: MapState, b: Building): number {
  const need = 2 * (b.w + b.h);
  if (ring.length < need) ring = new Int32Array(need);
  const { w, h } = map;
  let count = 0;
  for (let x = b.x; x < b.x + b.w; x++) {
    if (x < 0 || x >= w) continue;
    if (b.y > 0) ring[count++] = (b.y - 1) * w + x;
    if (b.y + b.h < h) ring[count++] = (b.y + b.h) * w + x;
  }
  for (let y = b.y; y < b.y + b.h; y++) {
    if (y < 0 || y >= h) continue;
    if (b.x > 0) ring[count++] = y * w + b.x - 1;
    if (b.x + b.w < w) ring[count++] = y * w + b.x + b.w;
  }
  return count;
}

function findLandings(s: GameState, work: Work): void {
  const { landing, landings, enter } = work;
  for (let k = 0; k < work.landingCount; k++) landing[landings[k]] = 0;
  let total = 0;
  for (const b of s.buildings) {
    if (!isCrossing(b)) continue;
    const count = ringOf(s.map, b);
    for (let k = 0; k < count; k++) {
      const i = ring[k];
      if (enter[i] === 0 || landing[i] === 1) continue;
      landing[i] = 1;
      landings[total++] = i;
    }
  }
  work.landingCount = total;
}

/** Offers a tile a new, lower cost and puts it among the open tiles if it takes it. */
function open(work: Work, field: Uint16Array, tile: number, cost: number): void {
  if (cost >= field[tile]) return;
  field[tile] = cost;
  if (work.entries === work.entryTile.length) growEntries(work);
  const e = work.entries++;
  const bucket = cost & work.mask;
  work.entryTile[e] = tile;
  work.entryNext[e] = work.head[bucket];
  work.head[bucket] = e;
  work.live++;
}

function growEntries(work: Work): void {
  const tiles = new Int32Array(work.entryTile.length * 2);
  const nexts = new Int32Array(tiles.length);
  tiles.set(work.entryTile);
  nexts.set(work.entryNext);
  work.entryTile = tiles;
  work.entryNext = nexts;
}

function buildField(s: GameState, ctx: SimContext, work: Work, id: ReachId): void {
  const n = s.map.w * s.map.h;
  let field = ctx.cache.reach[id];
  if (field.length !== n) {
    field = new Uint16Array(n);
    ctx.cache.reach[id] = field;
  }
  field.fill(UNREACHED);
  work.entries = 0;
  const widest = maxReachRadius(ctx.content, id);
  // The distance to a store matters however long it is; the other fields only say "within reach".
  const limit = id === 'store' ? FARTHEST : widest * 2;
  seedBuildings(s, ctx, work, id, field, widest);
  if (id === 'water') seedOpenWater(s.map, work, field, (widest - K.waterReach) * 2);
  if (work.live > 0) spread(s.map, work, field, limit);
}

/**
 * Starts the search at the doors of the working sources. A source with a shorter radius than the widest
 * starts with a handicap, so that one test (value <= widest * 2) serves every source of the field.
 */
function seedBuildings(
  s: GameState,
  ctx: SimContext,
  work: Work,
  id: ReachId,
  field: Uint16Array,
  widest: number,
): void {
  for (const b of s.buildings) {
    if (!b.active) continue;
    const reach = ctx.content.buildings[b.type].reach;
    if (!reach) continue;
    for (const r of reach) {
      if (r.id !== id) continue;
      const start = id === 'store' ? 0 : (widest - r.radius) * 2;
      const count = ringOf(s.map, b);
      for (let k = 0; k < count; k++) if (work.enter[ring[k]] !== 0) open(work, field, ring[k], start);
    }
  }
}

/**
 * The river bank is a place to draw water, and so is any ground beside standing water: the flood, which
 * in Akhet comes to the door, and a canal for as long as it carries water. A canal that has run dry gives
 * none: the canals of the time carried flood water and no other (the designer's ruling on homes), so a
 * home away from the river needs a well for the rest of the year.
 */
function seedOpenWater(map: MapState, work: Work, field: Uint16Array, start: number): void {
  const { w, h, terrain, water } = map;
  const n = w * h;
  // A canal in flow is under water like any flooded tile, so one test covers flood and canal alike.
  const gives = (j: number): boolean => terrain[j] === Terrain.Water || water[j] === 1;
  for (let i = 0; i < n; i++) {
    if (work.enter[i] === 0) continue;
    const x = i % w;
    const beside =
      (x > 0 && gives(i - 1)) ||
      (x < w - 1 && gives(i + 1)) ||
      (i >= w && gives(i - w)) ||
      (i < n - w && gives(i + w));
    if (beside) open(work, field, i, start);
  }
}

/** Spreads outward from the open tiles, cheapest first, until nothing within `limit` is left. */
function spread(map: MapState, work: Work, field: Uint16Array, limit: number): void {
  const { enter, head, landing, mask } = work;
  const w = map.w;
  const n = w * map.h;
  let cost = 0;
  // Every crossing is linked to every other, so the first landing reached opens all the rest at once.
  let crossed = false;
  while (work.live > 0) {
    const e = head[cost & mask];
    if (e === -1) {
      cost++;
      continue;
    }
    head[cost & mask] = work.entryNext[e];
    work.live--;
    const i = work.entryTile[e];
    // A tile reached again more cheaply leaves its dearer entry behind; skip it.
    if (field[i] !== cost) continue;
    if (!crossed && landing[i] === 1) {
      crossed = true;
      const far = cost + K.ferryCost;
      if (far <= limit) for (let k = 0; k < work.landingCount; k++) open(work, field, work.landings[k], far);
    }
    const x = i % w;
    if (x > 0 && enter[i - 1] !== 0 && cost + enter[i - 1] <= limit)
      open(work, field, i - 1, cost + enter[i - 1]);
    if (x < w - 1 && enter[i + 1] !== 0 && cost + enter[i + 1] <= limit)
      open(work, field, i + 1, cost + enter[i + 1]);
    if (i >= w && enter[i - w] !== 0 && cost + enter[i - w] <= limit)
      open(work, field, i - w, cost + enter[i - w]);
    if (i < n - w && enter[i + w] !== 0 && cost + enter[i + w] <= limit)
      open(work, field, i + w, cost + enter[i + w]);
  }
}

/** Least walking cost from the tiles around a building to the nearest source of `id`; 65535 if none. */
export function reachOfBuilding(s: GameState, ctx: SimContext, b: Building, id: ReachId): number {
  const field = ctx.cache.reach[id];
  const count = ringOf(s.map, b);
  let best = UNREACHED;
  for (let k = 0; k < count; k++) {
    const v = field[ring[k]];
    if (v < best) best = v;
  }
  return best;
}

/** Walking cost from a tile to the nearest source of `id`; 65535 if none. */
export function reachOfTile(_s: GameState, ctx: SimContext, tile: number, id: ReachId): number {
  const field = ctx.cache.reach[id];
  return tile >= 0 && tile < field.length ? field[tile] : UNREACHED;
}

/** True if a distance-field value counts as "within reach" for this kind of source. */
export function inReach(ctx: SimContext, id: ReachId, value: number): boolean {
  return value <= maxReachRadius(ctx.content, id) * 2;
}

/** Efficiency of hauling over a store distance given in half ground tiles (technical design 5.3). */
export function reachFactor(dist: number): number {
  if (dist >= UNREACHED) return K.storeNone;
  const g = dist / 2;
  if (g <= K.storeNear) return 1;
  if (g >= K.storeFar) return K.storeFarFactor;
  return 1 - ((g - K.storeNear) / (K.storeFar - K.storeNear)) * (1 - K.storeFarFactor);
}
