// SPDX-License-Identifier: GPL-3.0-or-later
//
// Commands (technical design 5.15): the only way the interface, the bots and the tests change a game.
//
// Every command is checked before it is carried out, and the check alone can be asked for, so that a
// preview (a ghost building, a painted stretch of dike, a greyed-out button) always gives the verdict
// the command itself would get. This file handles placing, painting, demolishing, switching a building
// off, the order of work and the call-up; everything else goes to commands2.ts.

import { applyWorldCommand } from './commands2';
import { K, QC } from './constants';
import { removeBuilding } from './construction';
import { hasGoods } from './economy';
import { no, yes } from './events';
import { floodSills } from './flood';
import { knows } from './knowledge';
import { idx, inMap, standsInFlood } from './map';
import { rankOf } from './objectives';
import { ensureCache, reachOfBuilding } from './pathing';
import { lookApart, makeBuilding } from './state';
import { expeditionAway } from './trade';
import {
  type Building,
  type BuildingDef,
  type BuildingId,
  type BusyWith,
  type Command,
  Crop,
  CropStage,
  Feature,
  type FeatureId,
  type GameState,
  type GoodId,
  LABOUR_CATEGORIES,
  type LabourCategory,
  type LabourState,
  type MapState,
  type PaintCheck,
  type PaintTool,
  type PlacementCheck,
  type SimContext,
  Terrain,
  type TerrainId,
  type Verdict,
  type Why,
} from './types';

type Warning = PlacementCheck['warnings'][number];

/** Building ids are kept in a 16-bit map array, which sets the most a single game can ever place. */
const LAST_BUILDING_ID = 65535;

const PAINT_TOOLS: readonly PaintTool[] = ['road', 'grain', 'flax', 'dike', 'canal', 'erase'];
const CALL_UP_MODES: readonly LabourState['callUp'][] = ['never', 'akhet', 'always'];

/** How bad each fault of a single footprint tile is: the worst one names the verdict. */
const TILE_FAULT_RANK: Partial<Record<Why, number>> = { offMap: 4, terrain: 3, occupied: 2, underWater: 1 };

// ---------------------------------------------------------------- placing: the checks

/**
 * Whether this kind of building may be built at all just now, wherever it is put: the mission offers
 * it, its discovery is known, the settlement has the standing, and it is not a second unique building.
 */
export function buildingAllowed(s: GameState, ctx: SimContext, type: BuildingId): Why {
  const def: BuildingDef | undefined = ctx.content.buildings[type];
  if (!def || !ctx.mission.allowed.buildings.includes(type)) return 'notAllowed';
  if (def.needsDiscovery && !knows(s, def.needsDiscovery)) return 'needsDiscovery';
  if ((def.needsRank ?? 0) > rankOf(s, ctx)) return 'needsRank';
  if (def.placement.unique && s.buildings.some((b) => b.type === type)) return 'unique';
  if (s.nextId > LAST_BUILDING_ID) return 'unknown';
  return 'ok';
}

/** What is wrong with one tile as part of a footprint, or 'ok'. */
function footprintTileWhy(map: MapState, def: BuildingDef, x: number, y: number): Why {
  if (!inMap(map, x, y)) return 'offMap';
  const i = idx(map, x, y);
  if (!def.placement.terrain.includes(map.terrain[i] as TerrainId)) return 'terrain';
  const feature = map.feature[i];
  if (map.bld[i] !== 0 || map.plan[i] !== 0 || feature === Feature.Canal || feature === Feature.Dike)
    return 'occupied';
  // A wharf, a reed cutter's hut or a brick pit is made to stand in the flood, so it may be ordered on
  // its bank or its marsh while the flood stands over it; anything else waits for dry ground.
  return map.water[i] === 1 && !standsInFlood(def) ? 'underWater' : 'ok';
}

/** Calls `fn` for every tile on the map within `gap` tiles of the footprint, the footprint included. */
function forTilesAround(
  map: MapState,
  x: number,
  y: number,
  def: BuildingDef,
  gap: number,
  fn: (i: number, inside: boolean) => void,
): void {
  const y1 = Math.min(map.h - 1, y + def.h - 1 + gap);
  const x1 = Math.min(map.w - 1, x + def.w - 1 + gap);
  for (let ty = Math.max(0, y - gap); ty <= y1; ty++) {
    for (let tx = Math.max(0, x - gap); tx <= x1; tx++) {
      const inside = tx >= x && tx < x + def.w && ty >= y && ty < y + def.h;
      fn(ty * map.w + tx, inside);
    }
  }
}

/** True if a tile sharing an edge with the footprint passes the test. */
function besideFootprint(
  map: MapState,
  x: number,
  y: number,
  def: BuildingDef,
  test: (i: number) => boolean,
): boolean {
  let found = false;
  forTilesAround(map, x, y, def, 1, (i, inside) => {
    if (inside || found) return;
    const tx = i % map.w;
    const ty = (i - tx) / map.w;
    // Corners touch the footprint only at a point, which is not "next to" for a boat or a brick pit.
    const corner = (tx < x || tx >= x + def.w) && (ty < y || ty >= y + def.h);
    if (!corner && test(i)) found = true;
  });
  return found;
}

/**
 * A place to draw water from all year: the river or a finished well. A canal counts only for a
 * building whose rule says so (the shaduf): it carries water in the flood and no other time, so a
 * garden beside one would go unwatered for most of the year (the designer's ruling on placing).
 */
function isWaterSource(s: GameState, ctx: SimContext, i: number, canalCounts: boolean): boolean {
  const map = s.map;
  if (map.terrain[i] === Terrain.Water) return true;
  if (canalCounts && map.feature[i] === Feature.Canal) return true;
  const b = map.bld[i] !== 0 ? ctx.cache.byId.get(map.bld[i]) : undefined;
  return b !== undefined && b.type === 'well' && b.built >= 1;
}

/** What the building's own placement rule finds wrong with the spot, or 'ok'. */
function ruleWhy(s: GameState, ctx: SimContext, def: BuildingDef, x: number, y: number): Why {
  const map = s.map;
  const rule = def.placement;
  const river = (i: number) => map.terrain[i] === Terrain.Water;
  if (rule.besideWater && !besideFootprint(map, x, y, def, river)) return 'needsWater';
  const riverOrReeds = (i: number) => river(i) || map.terrain[i] === Terrain.Marsh;
  if (rule.besideWaterOrMarsh && !besideFootprint(map, x, y, def, riverOrReeds)) return 'needsBank';
  const reeds = (i: number) => map.terrain[i] === Terrain.Marsh;
  if (rule.besideMarsh && !besideFootprint(map, x, y, def, reeds)) return 'needsMarsh';
  if (rule.waterWithin !== undefined) {
    const canalCounts = rule.canalCounts === true;
    let near = false;
    forTilesAround(map, x, y, def, rule.waterWithin, (i, inside) => {
      if (!inside && isWaterSource(s, ctx, i, canalCounts)) near = true;
    });
    if (!near) return canalCounts ? 'tooFarFromWater' : 'needsLastingWater';
  }
  if (rule.onDeposit) {
    let covered = false;
    forTilesAround(map, x, y, def, 0, (i) => {
      if (rule.onDeposit?.includes(map.feature[i] as FeatureId)) covered = true;
    });
    if (!covered) return 'needsDeposit';
  }
  if (rule.nearFeature) {
    const wanted = rule.nearFeature;
    let count = 0;
    // Whatever grows under the footprint is cleared by building, so it does not count.
    forTilesAround(map, x, y, def, wanted.radius, (i, inside) => {
      if (!inside && map.feature[i] === wanted.feature) count += 1;
    });
    if (count < wanted.min) return 'needsTrees';
  }
  return 'ok';
}

/** The river height, in cubits, that a careful builder plans for: the usual peak and one spread more. */
function floodToFear(ctx: SimContext): number {
  return ctx.mission.flood.mean + ctx.mission.flood.spread;
}

/** Advice on a spot that is allowed: it does not stop the building, but the player should know. */
function placementWarnings(s: GameState, ctx: SimContext, def: BuildingDef, x: number, y: number): Warning[] {
  const warnings: Warning[] = [];
  const map = s.map;
  if (!standsInFlood(def)) {
    const sills = floodSills(map);
    const level = floodToFear(ctx) * QC;
    let risky = false;
    forTilesAround(map, x, y, def, 0, (i) => {
      if (sills[i] < level) risky = true;
    });
    if (risky) warnings.push('floodRisk');
  }
  if (def.production) {
    const spot = makeBuilding(ctx.content, 0, def.id, x, y);
    if (reachOfBuilding(s, ctx, spot, 'store') > K.storeNear * 2) warnings.push('farFromStore');
  }
  if (!hasGoods(s, def.cost)) warnings.push('noMaterials');
  if (def.jobs > 0 && s.labour.free < def.jobs) warnings.push('noWorkers');
  return warnings;
}

/** Checks a spot for a building, tile by tile, for the ghost that follows the player's finger. */
export function checkPlacement(
  s: GameState,
  ctx: SimContext,
  type: BuildingId,
  x: number,
  y: number,
): PlacementCheck {
  const def: BuildingDef | undefined = ctx.content.buildings[type];
  if (!def) return { ok: false, why: 'notAllowed', tiles: [], warnings: [] };
  const whole = Number.isInteger(x) && Number.isInteger(y);
  const tiles: boolean[] = [];
  let worst: Why = 'ok';
  for (let ty = y; ty < y + def.h; ty++) {
    for (let tx = x; tx < x + def.w; tx++) {
      const why = whole ? footprintTileWhy(s.map, def, tx, ty) : 'offMap';
      tiles.push(why === 'ok');
      if ((TILE_FAULT_RANK[why] ?? 0) > (TILE_FAULT_RANK[worst] ?? 0)) worst = why;
    }
  }
  let why = buildingAllowed(s, ctx, type);
  if (why === 'ok') why = worst;
  if (why === 'ok') why = ruleWhy(s, ctx, def, x, y);
  const ok = why === 'ok';
  return { ok, why, tiles, warnings: ok ? placementWarnings(s, ctx, def, x, y) : [] };
}

// ---------------------------------------------------------------- placing: the deed

/** Takes a field mark off a tile, with whatever stood on it. Returns true if there was one. */
function clearField(map: MapState, i: number): boolean {
  if (map.crop[i] === Crop.None && map.cropStage[i] === CropStage.Empty) return false;
  map.crop[i] = Crop.None;
  map.cropStage[i] = CropStage.Empty;
  map.cropAge[i] = 0;
  map.cropYield[i] = 0;
  return true;
}

/**
 * Puts a building on the map without asking whether it may stand there: roads, trees and field marks
 * under it give way. `newGame` uses it for the first buildings; `place` uses it after its checks.
 */
export function putBuilding(s: GameState, ctx: SimContext, type: BuildingId, x: number, y: number): Building {
  const map = s.map;
  const b = makeBuilding(ctx.content, s.nextId, type, x, y);
  b.variant = lookApart(s.buildings, b);
  s.nextId += 1;
  let fields = false;
  for (let ty = y; ty < y + b.h; ty++) {
    for (let tx = x; tx < x + b.w; tx++) {
      const i = idx(map, tx, ty);
      map.bld[i] = b.id;
      if (map.feature[i] === Feature.Road || map.feature[i] === Feature.Trees) map.feature[i] = Feature.None;
      if (clearField(map, i)) fields = true;
    }
  }
  s.buildings.push(b);
  ctx.cache.byId.set(b.id, b);
  if (fields) map.cropRev += 1;
  map.rev += 1;
  return b;
}

function place(s: GameState, ctx: SimContext, cmd: Command & { t: 'place' }, checkOnly: boolean): Verdict {
  const check = checkPlacement(s, ctx, cmd.b, cmd.x, cmd.y);
  if (!check.ok || checkOnly) return { ok: check.ok, why: check.why };
  putBuilding(s, ctx, cmd.b, cmd.x, cmd.y);
  ensureCache(s, ctx);
  return yes();
}

// ---------------------------------------------------------------- painting

/**
 * Whether the tool may be used at all: the mission offers it. Dikes and canals need no discovery: a
 * village could always dig them.
 */
export function paintToolAllowed(_s: GameState, ctx: SimContext, tool: PaintTool): Why {
  return PAINT_TOOLS.includes(tool) && ctx.mission.allowed.paint.includes(tool) ? 'ok' : 'notAllowed';
}

/** True if the tile carries something the eraser removes. */
function erasable(map: MapState, i: number): boolean {
  const feature = map.feature[i];
  const made = feature === Feature.Road || feature === Feature.Canal || feature === Feature.Dike;
  return made || map.plan[i] !== Feature.None || map.crop[i] !== Crop.None;
}

/** What stops the tool on one tile, or 'ok'. A tile that already is what the tool makes is refused. */
function paintTileWhy(map: MapState, tool: PaintTool, i: number): Why {
  if (!Number.isInteger(i) || i < 0 || i >= map.terrain.length) return 'offMap';
  const terrain = map.terrain[i];
  const feature = map.feature[i];
  const built = map.bld[i] !== 0;
  switch (tool) {
    case 'road':
      if (terrain === Terrain.Water) return 'terrain';
      if (built || map.plan[i] !== Feature.None) return 'occupied';
      // A road may be cut through a grove, but not laid over a dike, a canal or good stone.
      return feature === Feature.None || feature === Feature.Trees ? 'ok' : 'occupied';
    case 'grain':
    case 'flax':
      if (terrain !== Terrain.Soil) return 'terrain';
      if (built || map.plan[i] !== Feature.None || feature !== Feature.None) return 'occupied';
      return map.crop[i] === cropOf(tool) ? 'occupied' : 'ok';
    case 'dike':
    case 'canal': {
      if (terrain !== Terrain.Soil && terrain !== Terrain.Sand && terrain !== Terrain.Marsh) return 'terrain';
      const made = earthworkOf(tool);
      if (built || map.plan[i] === made) return 'occupied';
      // A breached dike is put back on the list of work by the flood itself, so only sound ones count.
      const standing = feature === made && (made === Feature.Canal || map.dikeHp[i] > 0);
      return standing ? 'occupied' : 'ok';
    }
    case 'erase':
      return erasable(map, i) ? 'ok' : 'unknown';
    default:
      return 'notAllowed';
  }
}

function cropOf(tool: PaintTool): number {
  return tool === 'flax' ? Crop.Flax : Crop.Grain;
}

function earthworkOf(tool: PaintTool): number {
  return tool === 'dike' ? Feature.Dike : Feature.Canal;
}

/** Labour-days one painted tile will take. Only dikes and canals take any. */
function paintWork(tool: PaintTool): number {
  if (tool === 'dike') return K.dikeWork;
  return tool === 'canal' ? K.canalWork : 0;
}

/**
 * Says which of the tiles the tool would paint, for the preview of a drag. A tile named twice is
 * painted once. With a tool that may not be used, nothing is painted.
 */
export function checkPaint(s: GameState, ctx: SimContext, tool: PaintTool, tiles: number[]): PaintCheck {
  const allowed = paintToolAllowed(s, ctx, tool) === 'ok';
  const seen = new Set<number>();
  let count = 0;
  const marks = tiles.map((i) => {
    if (!allowed || seen.has(i) || paintTileWhy(s.map, tool, i) !== 'ok') return false;
    seen.add(i);
    count += 1;
    return true;
  });
  return { tiles: marks, count, work: count * paintWork(tool) };
}

/** Paints one tile. Returns true if it changed something the flood or the reach of buildings depends on. */
function paintTile(map: MapState, tool: PaintTool, i: number): boolean {
  switch (tool) {
    case 'road':
      map.feature[i] = Feature.Road;
      if (clearField(map, i)) map.cropRev += 1;
      return true;
    case 'grain':
    case 'flax':
      // A standing crop of the other kind is ploughed in: the field starts again as bare ground.
      clearField(map, i);
      map.crop[i] = cropOf(tool);
      map.cropRev += 1;
      return false;
    case 'dike':
    case 'canal':
      map.plan[i] = earthworkOf(tool);
      map.planWork[i] = paintWork(tool) * 10;
      return true;
    default: {
      const feature = map.feature[i];
      const made = feature === Feature.Road || feature === Feature.Canal || feature === Feature.Dike;
      const ground = made || map.plan[i] !== Feature.None;
      if (made) {
        map.feature[i] = Feature.None;
        map.dikeHp[i] = 0;
      }
      map.plan[i] = Feature.None;
      map.planWork[i] = 0;
      if (clearField(map, i)) map.cropRev += 1;
      return ground;
    }
  }
}

function paint(s: GameState, ctx: SimContext, cmd: Command & { t: 'paint' }, checkOnly: boolean): Verdict {
  const allowed = paintToolAllowed(s, ctx, cmd.tool);
  if (allowed !== 'ok') return no(allowed);
  if (!Array.isArray(cmd.tiles) || cmd.tiles.length === 0) return no('offMap');
  const check = checkPaint(s, ctx, cmd.tool, cmd.tiles);
  // When nothing at all can be painted, the first tile says why.
  if (check.count === 0) return no(paintTileWhy(s.map, cmd.tool, cmd.tiles[0] ?? -1));
  if (checkOnly) return yes();
  let ground = false;
  cmd.tiles.forEach((tile, k) => {
    if (check.tiles[k] && paintTile(s.map, cmd.tool, tile)) ground = true;
  });
  if (ground) s.map.rev += 1;
  ensureCache(s, ctx);
  return yes();
}

// ---------------------------------------------------------------- demolishing and switching off

/** The town centre is the settlement itself, and a finished great work stands for ever. */
function demolishWhy(ctx: SimContext, b: Building | undefined): Why {
  if (!b) return 'unknown';
  if (b.type === 'townCentre') return 'notAllowed';
  return ctx.content.buildings[b.type].monument && b.built >= 1 ? 'notAllowed' : 'ok';
}

function demolish(s: GameState, ctx: SimContext, id: number, checkOnly: boolean): Verdict {
  const b = s.buildings.find((x) => x.id === id);
  const why = demolishWhy(ctx, b);
  if (why !== 'ok' || !b) return no(why);
  if (checkOnly) return yes();
  if (b.paid) {
    // Salvage is carried back in full; if the stores are full it wastes under the usual rule.
    const cost = ctx.content.buildings[b.type].cost;
    for (const g in cost) s.stock[g as GoodId] += (cost[g as GoodId] ?? 0) * K.demolishRefund;
  }
  removeBuilding(s, ctx, b);
  ensureCache(s, ctx);
  return yes();
}

/** Homes cannot be switched off, and nor can the town centre: people do not stop living. */
function pauseWhy(b: Building | undefined): Why {
  if (!b) return 'unknown';
  return b.type === 'house' || b.type === 'townCentre' ? 'notAllowed' : 'ok';
}

function pause(s: GameState, ctx: SimContext, id: number, paused: boolean, checkOnly: boolean): Verdict {
  const b = s.buildings.find((x) => x.id === id);
  const why = pauseWhy(b);
  if (why !== 'ok' || !b) return no(why);
  if (checkOnly) return yes();
  b.paused = paused === true;
  if (b.paused) {
    // It stops serving at once; switched on again, it starts when workers are next shared out.
    b.active = false;
    b.staff = 0;
    ensureCache(s, ctx);
  }
  return yes();
}

// ---------------------------------------------------------------- the order of work and the call-up

/** True if the list names each of the five kinds of work exactly once. */
function isFullOrder(order: readonly LabourCategory[]): boolean {
  if (!Array.isArray(order) || order.length !== LABOUR_CATEGORIES.length) return false;
  return LABOUR_CATEGORIES.every((c) => order.includes(c));
}

function setPriority(s: GameState, order: LabourCategory[], checkOnly: boolean): Verdict {
  if (!isFullOrder(order)) return no('unknown');
  if (checkOnly) return yes();
  order.forEach((category, k) => {
    s.labour.priority[category] = k + 1;
  });
  return yes();
}

function setCallUp(s: GameState, mode: LabourState['callUp'], checkOnly: boolean): Verdict {
  if (!CALL_UP_MODES.includes(mode)) return no('unknown');
  if (!checkOnly) s.labour.callUp = mode;
  return yes();
}

// ---------------------------------------------------------------- the two doors

function run(s: GameState, ctx: SimContext, cmd: Command, checkOnly: boolean): Verdict {
  switch (cmd.t) {
    case 'place':
      return place(s, ctx, cmd, checkOnly);
    case 'paint':
      return paint(s, ctx, cmd, checkOnly);
    case 'demolish':
      return demolish(s, ctx, cmd.id, checkOnly);
    case 'pause':
      return pause(s, ctx, cmd.id, cmd.paused, checkOnly);
    case 'priority':
      return setPriority(s, cmd.order, checkOnly);
    case 'callUp':
      return setCallUp(s, cmd.mode, checkOnly);
    case 'expedition':
      return expedition(s, ctx, cmd, checkOnly);
    default:
      return applyWorldCommand(s, ctx, cmd, checkOnly) ?? no('unknown');
  }
}

/**
 * Which of its two meanings `busy` has for an expedition: one to that place is away already, or
 * (the only other cause) too few workers are free to go.
 */
export function expeditionBusyWith(s: GameState, dest: string): BusyWith {
  return expeditionAway(s, dest) ? 'away' : 'noHands';
}

/** An expedition's verdict, with a `busy` told apart. What was away before the command decides. */
function expedition(
  s: GameState,
  ctx: SimContext,
  cmd: Extract<Command, { t: 'expedition' }>,
  checkOnly: boolean,
): Verdict {
  const busyWith = expeditionBusyWith(s, cmd.dest);
  const verdict = applyWorldCommand(s, ctx, cmd, checkOnly) ?? no('unknown');
  return verdict.why === 'busy' ? { ...verdict, busyWith } : verdict;
}

/** Checks a command and, if it may be done, does it. The verdict says whether it was done, or why not. */
export function applyCommand(s: GameState, ctx: SimContext, cmd: Command): Verdict {
  return run(s, ctx, cmd, false);
}

/** The verdict the command would get, without changing anything. */
export function checkCommand(s: GameState, ctx: SimContext, cmd: Command): Verdict {
  return run(s, ctx, cmd, true);
}
