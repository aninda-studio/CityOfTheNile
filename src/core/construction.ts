// SPDX-License-Identifier: GPL-3.0-or-later
//
// Building, earthworks and repair (technical design 5.7).
//
// The builders are one body of hands. Their day's work goes first to mending what the flood damaged,
// then to building sites in the order they were placed, then to dikes and canals tile by tile.
import { K } from './constants';
import { hasGoods, takeGoods, takeStock, underWater, workWithTools } from './economy';
import { productivity } from './maat';
import { standsInFlood } from './map';
import {
  type Building,
  Crop,
  CropStage,
  Feature,
  type GameState,
  type MapState,
  type SimContext,
} from './types';

/** Builders asked for by each damaged building. */
export const REPAIR_CREW = 2;
/** The most diggers the earthworks ask for, however much is planned. */
export const EARTH_CREW_MAX = 60;
/** Without mud bricks a repair is patched with what lies about, and takes this many times the work. */
const NO_BRICK_SLOWDOWN = 2;
/** Condition this close to full counts as full. */
const HP_NEARLY_FULL = 99.999;

/** Tile codes read in the loops over the whole map, kept at hand so that those loops stay tight. */
const NO_FEATURE = Feature.None;
const DIKE = Feature.Dike;

/** Part of a tenth of a labour-day of digging carried to the next day, in `s.acc`. */
const ACC_EARTH = 'earth';
/** Sites that waited today because the stores could not cover their cost, in `s.acc`. */
export const ACC_SITES_WAITING = 'sitesWaiting';

// ---------------------------------------------------------------- removal

/**
 * Takes a building off the map and out of the state. People living in it become homeless.
 * It gives nothing back; a refund is the business of the demolish command.
 */
export function removeBuilding(s: GameState, ctx: SimContext, b: Building): void {
  const at = s.buildings.indexOf(b);
  if (at < 0) return;
  s.buildings.splice(at, 1);
  const map = s.map;
  for (let y = b.y; y < b.y + b.h; y++) {
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = y * map.w + x;
      if (map.bld[i] === b.id) map.bld[i] = 0;
    }
  }
  const lodgers = b.people ?? 0;
  if (lodgers > 0) {
    s.people = Math.max(0, s.people - lodgers);
    s.homeless += lodgers;
  }
  ctx.cache.byId.delete(b.id);
  map.rev++;
}

// ---------------------------------------------------------------- what the builders are asked for

/** An ordinary building still going up. Great works are raised by their own crews, not by the builders. */
export function isSite(ctx: SimContext, b: Building): boolean {
  return b.built < 1 && !ctx.content.buildings[b.type].monument;
}

/**
 * True while water keeps the builders off a site. A wharf, a dock or a brick pit is made to stand in
 * the water and is built in it: the bank where it must stand is under the flood for a third of the year.
 */
export function siteHeldByWater(s: GameState, ctx: SimContext, b: Building): boolean {
  return !standsInFlood(ctx.content.buildings[b.type]) && underWater(s.map, b);
}

/** A site whose materials have not been taken and are not in store: it waits, and the player is told. */
export function siteWaitsForMaterials(s: GameState, ctx: SimContext, b: Building): boolean {
  return isSite(ctx, b) && !b.paused && !b.paid && !hasGoods(s, ctx.content.buildings[b.type].cost);
}

/**
 * A site the builders can work on today: switched on, not held up by water, and paid for or payable.
 */
export function siteCanProceed(s: GameState, ctx: SimContext, b: Building): boolean {
  if (!isSite(ctx, b) || b.paused || siteHeldByWater(s, ctx, b)) return false;
  return b.paid || hasGoods(s, ctx.content.buildings[b.type].cost);
}

/** Builders a site asks for today: more for more work outstanding, none while it must wait. */
export function siteCrew(s: GameState, ctx: SimContext, b: Building): number {
  if (!siteCanProceed(s, ctx, b)) return 0;
  const workLeft = (1 - b.built) * ctx.content.buildings[b.type].buildWork;
  return Math.max(0, Math.min(K.siteCrewMax, Math.ceil(workLeft * K.siteCrewPerWork - 1e-9)));
}

/**
 * A building the builders can mend today: damaged and out of the water. Sites are mended once they
 * are finished; great works are mended at any stage, because theirs last for years.
 */
export function needsRepair(s: GameState, ctx: SimContext, b: Building): boolean {
  if (b.hp >= 100 || underWater(s.map, b)) return false;
  return b.built >= 1 || ctx.content.buildings[b.type].monument === true;
}

/** Tiles of dike or canal still to be finished. */
export function plannedTiles(map: MapState): number {
  // The array is taken out of the map once: this loop runs over every tile, every day.
  const plan = map.plan;
  let tiles = 0;
  for (let i = 0; i < plan.length; i++) if (plan[i] !== NO_FEATURE) tiles += 1;
  return tiles;
}

/** Diggers the planned dikes and canals ask for today. */
export function earthCrew(map: MapState): number {
  return Math.min(EARTH_CREW_MAX, plannedTiles(map) * K.earthCrewPerTile);
}

// ---------------------------------------------------------------- repair

/** Mends one building with what is left of the day. Returns the labour-days still unspent. */
function repair(s: GameState, b: Building, days: number): number {
  const withBricks = Math.min(100 - b.hp, days / K.repairWorkPerHp, s.stock.mudbrick / K.repairBrickPerHp);
  takeStock(s, 'mudbrick', withBricks * K.repairBrickPerHp);
  b.hp += withBricks;
  days -= withBricks * K.repairWorkPerHp;
  const slowWork = K.repairWorkPerHp * NO_BRICK_SLOWDOWN;
  const without = Math.min(100 - b.hp, days / slowWork);
  b.hp += without;
  days -= without * slowWork;
  if (b.hp >= HP_NEARLY_FULL) b.hp = 100;
  return Math.max(0, days);
}

function repairAll(s: GameState, ctx: SimContext, days: number): number {
  for (const b of s.buildings) {
    if (days <= 0) break;
    if (needsRepair(s, ctx, b)) days = repair(s, b, days);
  }
  return days;
}

// ---------------------------------------------------------------- sites

function finishSite(s: GameState, b: Building): void {
  b.built = 1;
  b.since = s.day;
  s.fx.push({ k: 'built', id: b.id });
  // The reach fields and the renderer's caches are keyed on the map revision.
  s.map.rev += 1;
}

/**
 * Pays for and works on the sites in the order they were placed. Materials are taken when a site's
 * turn comes, labour or no labour, so that stores set aside for an early site are not spent on a later
 * one. Returns the labour-days still unspent.
 */
function buildSites(s: GameState, ctx: SimContext, days: number): number {
  let waiting = 0;
  for (const b of s.buildings) {
    if (!isSite(ctx, b) || b.paused || siteHeldByWater(s, ctx, b)) continue;
    const def = ctx.content.buildings[b.type];
    if (!b.paid) b.paid = takeGoods(s, def.cost);
    if (!b.paid) {
      waiting += 1;
      continue;
    }
    const workLeft = (1 - b.built) * def.buildWork;
    const spent = Math.min(days, workLeft);
    days -= spent;
    if (spent >= workLeft - 1e-9) finishSite(s, b);
    else b.built += spent / def.buildWork;
  }
  s.acc[ACC_SITES_WAITING] = waiting;
  return days;
}

// ---------------------------------------------------------------- earthworks

/** A breached dike is put back on the list of work, if the flood step has not already done so. */
function replanBreach(map: MapState, tile: number): void {
  map.plan[tile] = Feature.Dike;
  map.planWork[tile] = K.dikeWork * 10;
}

/** The planned dike or canal on this tile is done. Whatever grew or ran there before gives way to it. */
function finishPlan(map: MapState, tile: number): void {
  const made = map.plan[tile];
  map.feature[tile] = made;
  map.plan[tile] = Feature.None;
  map.planWork[tile] = 0;
  map.dikeHp[tile] = made === Feature.Dike ? 100 : 0;
  if (map.crop[tile] === Crop.None) return;
  map.crop[tile] = Crop.None;
  map.cropStage[tile] = CropStage.Empty;
  map.cropAge[tile] = 0;
  map.cropYield[tile] = 0;
  map.cropRev += 1;
}

/** Digs and raises the planned tiles in index order with the labour-days that are left. */
function digEarthworks(s: GameState, days: number): void {
  const map = s.map;
  const carried: number | undefined = s.acc[ACC_EARTH];
  // Work on a tile is counted in tenths of a labour-day; the fraction of a tenth is carried over.
  const tenths = days * 10 + (carried ?? 0);
  let budget = Math.floor(tenths);
  let changed = false;
  // The arrays are taken out of the map once: this loop runs over every tile, every day.
  const { plan, planWork, feature, dikeHp } = map;
  for (let i = 0; i < plan.length; i++) {
    if (plan[i] === NO_FEATURE) {
      if (feature[i] !== DIKE || dikeHp[i] > 0) continue;
      replanBreach(map, i);
      changed = true;
    }
    const done = Math.min(budget, planWork[i]);
    planWork[i] -= done;
    budget -= done;
    if (planWork[i] > 0) continue;
    finishPlan(map, i);
    changed = true;
  }
  s.acc[ACC_EARTH] = tenths - Math.floor(tenths);
  // The flood and the reach fields both follow the map revision.
  if (changed) map.rev += 1;
}

// ---------------------------------------------------------------- the daily step

export function updateConstruction(s: GameState, ctx: SimContext): void {
  const hands = Math.max(0, s.labour.buildHands);
  // Copper tools speed the builders as they do any workplace that uses them, and wear in the same way.
  let days = hands * productivity(s) * workWithTools(s, hands);
  days = repairAll(s, ctx, days);
  days = buildSites(s, ctx, days);
  digEarthworks(s, days);
}
