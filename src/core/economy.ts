// SPDX-License-Identifier: GPL-3.0-or-later
//
// Stores and production (technical design 5.6).
//
// All goods are held in common. Granaries and storehouses give room by class of good; what is kept
// beyond that room wastes away. Every workplace turns a day's work into fractions of a production
// cycle, limited by what the stores can supply and take.
import { seasonOf } from './calendar';
import { K } from './constants';
import { adminFactor, knows } from './knowledge';
import { productivity } from './maat';
import { standsInFlood } from './map';
import { reachFactor, reachOfBuilding } from './pathing';
import {
  type Building,
  type BuildingDef,
  type BuildingId,
  Feature,
  FOOD_IDS,
  type GameState,
  GOOD_IDS,
  type GoodId,
  type MapState,
  type ProductionDef,
  type SimContext,
  type StoreClass,
  Terrain,
} from './types';

type Goods = Partial<Record<GoodId, number>>;

export const STORE_CLASSES: readonly StoreClass[] = ['food', 'goods', 'bulk'];

/** Amounts smaller than this are rounding noise, not goods. */
const EPS = 1e-9;
/** Share of whatever lies beyond the room in the stores that is lost each day. */
const OVERFULL_LOSS = 0.02;
/** Granaries built to the better design hold this much more, and what is in them keeps twice as long. */
const GRANARY_DESIGN_ROOM = 1.25;
const GRANARY_DESIGN_SPOIL = 0.5;
/** A woodcutter needs this many trees within this many tiles to work at full speed. */
const WOOD_TREES_FULL = 8;
const WOOD_RADIUS = 5;
/** Days before a newly planted date grove bears fruit. */
export const DATE_GROVE_BEARS = 730;
/** Hunting thins out as the settlement grows: full at 30 people, a fifth from 150 on. */
const HUNT_BASE = 1.2;
const HUNT_PEOPLE = 150;
const HUNT_MIN = 0.2;
/** Output multiplier for a workplace whose craft a discovery improves. */
const DISCOVERY_BOOST = 1.5;
/** The most `Building.eff` shows; the interface draws it on a scale that ends here. */
const EFF_SHOWN_MAX = 1.5;
/** Days over which the stores' rise and fall is averaged for the stock panel. */
const FLOW_DAYS = 30;

const FLOW_KEY = {} as Record<GoodId, string>;
const WAS_KEY = {} as Record<GoodId, string>;
for (const g of GOOD_IDS) {
  FLOW_KEY[g] = `flow.${g}`;
  WAS_KEY[g] = `was.${g}`;
}

// ---------------------------------------------------------------- stock

/** Units of one store class now in store. */
export function storeUsed(s: GameState, ctx: SimContext, cls: StoreClass): number {
  let n = 0;
  for (const g in ctx.content.goods) {
    const id = g as GoodId;
    if (ctx.content.goods[id].store === cls) n += s.stock[id];
  }
  return n;
}

/**
 * Adds up to `n` of a good, as far as the stores have room and, for a made food, as far as its share
 * of the food stores allows (`madeFoodRoom`). Returns the amount added.
 */
export function addStock(s: GameState, ctx: SimContext, good: GoodId, n: number): number {
  if (n <= 0) return 0;
  const cls = ctx.content.goods[good].store;
  const room = Math.max(0, s.capacity[cls] - storeUsed(s, ctx, cls));
  const add = Math.min(n, room, madeFoodRoom(s, ctx, good));
  s.stock[good] += add;
  return add;
}

/** Removes up to `n` of a good. Returns the amount removed. */
export function takeStock(s: GameState, good: GoodId, n: number): number {
  const take = Math.max(0, Math.min(n, s.stock[good]));
  s.stock[good] -= take;
  return take;
}

export function hasGoods(s: GameState, goods: Goods): boolean {
  for (const g in goods) {
    if (s.stock[g as GoodId] + 1e-9 < (goods[g as GoodId] ?? 0)) return false;
  }
  return true;
}

/** Removes all the goods listed, or none if any is short. */
export function takeGoods(s: GameState, goods: Goods): boolean {
  if (!hasGoods(s, goods)) return false;
  for (const g in goods) s.stock[g as GoodId] = Math.max(0, s.stock[g as GoodId] - (goods[g as GoodId] ?? 0));
  return true;
}

export function totalFood(s: GameState): number {
  let n = 0;
  for (const g of FOOD_IDS) n += s.stock[g];
  return n;
}

/** Days the food in store would feed everyone; 999 when nobody is there to eat. */
export function foodDays(s: GameState): number {
  const perDay = (s.people + s.homeless) * K.foodPerPersonDay;
  return perDay <= 0 ? 999 : Math.min(999, totalFood(s) / perDay);
}

// ---------------------------------------------------------------- room and spoilage

/** Room the finished granaries and storehouses give, by class of good. */
export function storeCapacity(s: GameState, ctx: SimContext): Record<StoreClass, number> {
  const cap: Record<StoreClass, number> = { food: 0, goods: 0, bulk: 0 };
  for (const b of s.buildings) {
    const storage = ctx.content.buildings[b.type].storage;
    if (!storage || b.built < 1) continue;
    for (const cls of STORE_CLASSES) cap[cls] += storage[cls] ?? 0;
  }
  if (knows(s, 'granaryDesign')) cap.food *= GRANARY_DESIGN_ROOM;
  return cap;
}

/** Room left in the stores for one class of good. */
export function storeRoom(s: GameState, ctx: SimContext, cls: StoreClass): number {
  return Math.max(0, s.capacity[cls] - storeUsed(s, ctx, cls));
}

/** Every good loses its own small share to damp, mice and rot. */
function spoilGoods(s: GameState, ctx: SimContext): void {
  const keepsLonger = knows(s, 'granaryDesign') ? GRANARY_DESIGN_SPOIL : 1;
  for (const g of GOOD_IDS) {
    const def = ctx.content.goods[g];
    if (def.spoil <= 0 || s.stock[g] <= 0) continue;
    const rate = (def.spoil / 30) * (def.store === 'food' ? keepsLonger : 1);
    s.stock[g] *= 1 - rate;
  }
}

/** What lies outside the stores wastes: each good of an overfull class loses its part of the excess. */
function wasteOverflow(s: GameState, ctx: SimContext): void {
  for (const cls of STORE_CLASSES) {
    const used = storeUsed(s, ctx, cls);
    const excess = used - s.capacity[cls];
    if (excess <= EPS) continue;
    const keep = 1 - (OVERFULL_LOSS * excess) / used;
    for (const g of GOOD_IDS) if (ctx.content.goods[g].store === cls) s.stock[g] *= keep;
  }
}

// ---------------------------------------------------------------- rise and fall of the stores

/** Folds yesterday's change of every good into a running figure for the last 30 days or so. */
function trackFlows(s: GameState): void {
  for (const g of GOOD_IDS) {
    const was: number | undefined = s.acc[WAS_KEY[g]];
    const flow: number | undefined = s.acc[FLOW_KEY[g]];
    if (was !== undefined) s.acc[FLOW_KEY[g]] = (flow ?? 0) * (1 - 1 / FLOW_DAYS) + (s.stock[g] - was);
    s.acc[WAS_KEY[g]] = s.stock[g];
  }
}

/** Net change of a good over about the last 30 days, for the stock panel. */
export function monthlyChange(s: GameState, good: GoodId): number {
  const flow: number | undefined = s.acc[FLOW_KEY[good]];
  return flow ?? 0;
}

// ---------------------------------------------------------------- workplaces

/** True if any tile of the footprint is under water. */
export function underWater(map: MapState, b: Building): boolean {
  for (let y = b.y; y < b.y + b.h; y++) {
    const row = y * map.w;
    for (let x = b.x; x < b.x + b.w; x++) if (map.water[row + x] === 1) return true;
  }
  return false;
}

/**
 * True unless the building lifts water and has none at hand today. A shaduf beside the river or a
 * well always has; one that stands by a canal alone lifts only while the canal carries water, which
 * is while the flood stands in it.
 */
export function hasWaterToLift(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): boolean {
  const rule = def.placement;
  if (!rule.canalCounts || rule.waterWithin === undefined) return true;
  const map = s.map;
  const gap = rule.waterWithin;
  for (let y = Math.max(0, b.y - gap); y <= Math.min(map.h - 1, b.y + b.h - 1 + gap); y++) {
    for (let x = Math.max(0, b.x - gap); x <= Math.min(map.w - 1, b.x + b.w - 1 + gap); x++) {
      const i = y * map.w + x;
      if (map.terrain[i] === Terrain.Water) return true;
      if (map.feature[i] === Feature.Canal && map.water[i] === 1) return true;
      const neighbour = map.bld[i] !== 0 ? ctx.cache.byId.get(map.bld[i]) : undefined;
      if (neighbour?.type === 'well' && neighbour.built >= 1) return true;
    }
  }
  return false;
}

/** True if every input of a production cycle is to be had from the stores, in whatever amount. */
export function inputsInStore(s: GameState, inputs: Goods | undefined): boolean {
  for (const g in inputs) if (s.stock[g as GoodId] <= EPS) return false;
  return true;
}

/**
 * The gain from tools for a body of workers, who wear some out as they work: 1 without tools in store.
 * Call it once a day for each body, and only if they do work.
 */
export function workWithTools(s: GameState, hands: number): number {
  if (hands <= 0 || s.stock.tools <= EPS) return 1;
  takeStock(s, 'tools', K.toolWear * hands);
  return 1 + K.toolsBonus + (knows(s, 'bronze') ? K.bronzeBonus : 0);
}

function coversFeature(map: MapState, b: Building, feature: number): boolean {
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) if (map.feature[y * map.w + x] === feature) return true;
  }
  return false;
}

/** Trees standing within a few tiles of the footprint. */
function treesNear(map: MapState, b: Building): number {
  const x0 = Math.max(0, b.x - WOOD_RADIUS);
  const x1 = Math.min(map.w - 1, b.x + b.w - 1 + WOOD_RADIUS);
  const y0 = Math.max(0, b.y - WOOD_RADIUS);
  const y1 = Math.min(map.h - 1, b.y + b.h - 1 + WOOD_RADIUS);
  let trees = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) if (map.feature[y * map.w + x] === Feature.Trees) trees += 1;
  }
  return trees;
}

/** The part of efficiency that belongs to one kind of workplace alone. */
function specialFactor(s: GameState, b: Building, prod: ProductionDef): number {
  switch (prod.special) {
    case 'woodcutter':
      return Math.min(1, treesNear(s.map, b) / WOOD_TREES_FULL);
    case 'hunters':
      return Math.max(HUNT_MIN, Math.min(1, HUNT_BASE - s.people / HUNT_PEOPLE));
    case 'dateGrove':
      return (b.timer ?? 0) >= DATE_GROVE_BEARS ? 1 : 0;
    default:
      return 1;
  }
}

/** One granite block a day comes out of a quarry that stands on granite. */
const GRANITE_CYCLE: Goods = { granite: 1 };

/** What a workplace makes in one cycle, before any discovery improves on it. */
function outputsOf(s: GameState, b: Building, prod: ProductionDef): Goods {
  const onGranite = prod.special === 'quarry' && coversFeature(s.map, b, Feature.Granite);
  return onGranite ? GRANITE_CYCLE : prod.outputs;
}

/** What a workplace makes in one cycle at efficiency 1, with what the discoveries add. */
export function cycleOutputs(s: GameState, b: Building, prod: ProductionDef): Goods {
  const outputs = outputsOf(s, b, prod);
  const boost = outputBoost(s, b.type);
  if (boost === 1) return outputs;
  const boosted: Goods = {};
  for (const g in outputs) boosted[g as GoodId] = (outputs[g as GoodId] ?? 0) * boost;
  return boosted;
}

/** How much more a cycle yields once the discovery that improves this craft is known. */
function outputBoost(s: GameState, type: BuildingId): number {
  if (type === 'potter' && knows(s, 'pottersWheel')) return DISCOVERY_BOOST;
  if (type === 'brickyard' && knows(s, 'brickMoulds')) return DISCOVERY_BOOST;
  return 1;
}

/** The settlement-wide part of today's efficiency, the same for every workplace. */
interface Today {
  /** Akhet, Peret or Shemu; the five extra days count with Shemu. */
  season: 0 | 1 | 2;
  /** Willingness to work (ma'at) times how well the scribes keep up. */
  mood: number;
}

/** Today's efficiency of a finished, switched-on workplace (technical design 5.6). */
function efficiencyOf(s: GameState, ctx: SimContext, b: Building, def: BuildingDef, today: Today): number {
  const prod = def.production;
  if (!prod || (!standsInFlood(def) && underWater(s.map, b))) return 0;
  const staffed = def.jobs > 0 ? Math.max(0, Math.min(1, b.staff / def.jobs)) : 1;
  const seasonal = prod.seasonal ? prod.seasonal[today.season] : 1;
  const condition = Math.max(0, Math.min(1, b.hp / 100));
  const eff =
    staffed *
    reachFactor(reachOfBuilding(s, ctx, b, 'store')) *
    today.mood *
    condition *
    seasonal *
    specialFactor(s, b, prod);
  // Tools are picked up, and worn, only where there is work to do with them.
  return eff > 0 && def.usesTools ? eff * workWithTools(s, b.staff) : eff;
}

/** True for a food that is made all year round and not harvested: every good in the food stores but grain. */
export function isMadeFood(ctx: SimContext, good: GoodId): boolean {
  return good !== 'grain' && ctx.content.goods[good].store === 'food';
}

/** Units of made food (everything in the food stores but grain) now in store. */
export function madeFoodInStore(s: GameState, ctx: SimContext): number {
  let n = 0;
  for (const g of GOOD_IDS) if (isMadeFood(ctx, g)) n += s.stock[g];
  return n;
}

/**
 * Room the food stores still give to the made foods taken together: they may fill three quarters and
 * no more, so that the grain harvest always finds a quarter of the granaries kept for it, however many
 * kinds of made food the settlement has.
 */
export function madeFoodTotalRoom(s: GameState, ctx: SimContext): number {
  return Math.max(0, s.capacity.food * K.madeFoodTotalMax - madeFoodInStore(s, ctx));
}

/**
 * Room the food stores still give to one food that workplaces make (fish, vegetables, meat, dates,
 * bread and beer). Each may fill only a share of the granaries, and all of them together a larger
 * share: the rest is kept for the harvest, which comes all at once and would otherwise find the
 * stores full of fish and be left to rot. Grain is never held back, nor is any good outside the food
 * stores.
 */
export function madeFoodRoom(s: GameState, ctx: SimContext, good: GoodId): number {
  if (!isMadeFood(ctx, good)) return Number.POSITIVE_INFINITY;
  const own = Math.max(0, s.capacity.food * K.madeFoodShareMax - s.stock[good]);
  return Math.min(own, madeFoodTotalRoom(s, ctx));
}

/** The most cycles the stores allow: inputs to hand, and room for what would be made. */
function cyclesAllowed(
  s: GameState,
  ctx: SimContext,
  inputs: Goods | undefined,
  outputs: Goods,
  boost: number,
): number {
  let most = Number.POSITIVE_INFINITY;
  const gain: Record<StoreClass, number> = { food: 0, goods: 0, bulk: 0 };
  for (const g in inputs) {
    const n = inputs[g as GoodId] ?? 0;
    if (n <= 0) continue;
    most = Math.min(most, s.stock[g as GoodId] / n);
    gain[ctx.content.goods[g as GoodId].store] -= n;
  }
  for (const g in outputs) {
    const made = (outputs[g as GoodId] ?? 0) * boost;
    gain[ctx.content.goods[g as GoodId].store] += made;
    if (made > EPS) most = Math.min(most, madeFoodRoom(s, ctx, g as GoodId) / made);
  }
  // What a cycle takes out of a class of store makes room there for what it puts in.
  for (const cls of STORE_CLASSES) {
    if (gain[cls] > EPS) most = Math.min(most, storeRoom(s, ctx, cls) / gain[cls]);
  }
  return Math.max(0, most);
}

/** Runs one workplace for the day: sets `eff` and `buf`, takes its inputs and stores what it makes. */
function runWorkplace(s: GameState, ctx: SimContext, b: Building, def: BuildingDef, today: Today): void {
  const prod = def.production;
  if (!prod) return;
  // Palms grow whether or not anyone tends them.
  if (prod.special === 'dateGrove' && b.built >= 1) b.timer = (b.timer ?? 0) + 1;
  if (b.built < 1 || b.paused) {
    b.eff = 0;
    return;
  }
  const eff = efficiencyOf(s, ctx, b, def, today);
  const outputs = outputsOf(s, b, prod);
  const boost = outputBoost(s, b.type);
  const wanted = eff / prod.days;
  const cycles = Math.min(wanted, cyclesAllowed(s, ctx, prod.inputs, outputs, boost));
  for (const g in prod.inputs) takeStock(s, g as GoodId, (prod.inputs[g as GoodId] ?? 0) * cycles);
  for (const g in outputs) addStock(s, ctx, g as GoodId, (outputs[g as GoodId] ?? 0) * boost * cycles);
  b.eff = Math.min(EFF_SHOWN_MAX, eff);
  b.buf = wanted > EPS ? cycles / wanted : 1;
}

// ---------------------------------------------------------------- the daily step

export function updateProduction(s: GameState, ctx: SimContext): void {
  trackFlows(s);
  s.capacity = storeCapacity(s, ctx);
  spoilGoods(s, ctx);
  wasteOverflow(s, ctx);
  const season = seasonOf(s.day);
  const today: Today = { season: season === 3 ? 2 : season, mood: productivity(s) * adminFactor(s) };
  for (const b of s.buildings) runWorkplace(s, ctx, b, ctx.content.buildings[b.type], today);
}
