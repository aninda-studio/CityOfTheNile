// SPDX-License-Identifier: GPL-3.0-or-later
//
// The river and its flood (technical design 5.1).
//
// Water spreads from the river across any ground lower than the day's level; a sound dike holds it back
// and a canal carries it. Running a fresh fill every day would repeat the same walk over the map, so the
// walk is done once per change of the map instead: it gives every tile its "sill", the lowest level at
// which water starting from the river can reach it. A tile is then under water exactly when its sill is
// below today's level, which is the same answer a breadth-first fill from the river tiles gives.
import { dayOfYear, yearOf } from './calendar';
import { DIFF_INDEX, K, QC } from './constants';
import { removeBuilding } from './construction';
import { logEvent } from './events';
import { knows } from './knowledge';
import { standsInFlood } from './map';
import { hash01, randNormal } from './rng';
import { emptyReport } from './state';
import {
  type Building,
  type BuildingDef,
  CropStage,
  Feature,
  type GameState,
  type GoodId,
  type MapState,
  type SimContext,
  type StoreClass,
  Terrain,
} from './types';

/** Sills are stored in one byte; anything this high is never reached by water. */
const SILL_MAX = 255;
/** The town centre and the great works are battered by a flood but never swept away. */
const LASTING_HP_FLOOR = 20;
/** How far to one side of the truth a forecast range may sit, as a share of its half-width. */
const FORECAST_SKEW = 0.8;
/** Moisture a canal in flow gives the ground beside it. */
const SEEP_WET = 80;

interface Scratch {
  /** map.rev the sills were worked out for. */
  rev: number;
  sill: Uint8Array;
  /** map.rev and level (quarter cubits) that map.water now shows. */
  shownRev: number;
  shownLevel: number;
  /** Land tiles under water today. */
  landCovered: number;
  heights: Uint8Array | null;
  heightsRev: number;
  // Working memory, allocated once per map.
  seen: Uint8Array;
  head: Int32Array;
  next: Int32Array;
  list: Int32Array;
}

const scratchByMap = new WeakMap<MapState, Scratch>();

function scratchFor(map: MapState): Scratch {
  let st = scratchByMap.get(map);
  if (!st) {
    const n = map.w * map.h;
    st = {
      rev: -1,
      sill: new Uint8Array(n),
      shownRev: -1,
      shownLevel: -1,
      landCovered: 0,
      heights: null,
      heightsRev: -1,
      seen: new Uint8Array(n),
      head: new Int32Array(SILL_MAX + 1),
      next: new Int32Array(n),
      list: new Int32Array(n),
    };
    scratchByMap.set(map, st);
  }
  if (st.rev !== map.rev) {
    buildSills(map, st);
    st.rev = map.rev;
  }
  return st;
}

export function smooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** The level in whole quarter cubits that a tile's sill must be below for the tile to be under water. */
function levelUnits(cubits: number): number {
  return Math.ceil(cubits * QC - 1e-9);
}

/** Height water must exceed to pass over a tile, in quarter cubits. Buildings do not stop water. */
function barrierOf(map: MapState, i: number): number {
  if (map.terrain[i] === Terrain.Water) return 0;
  const ground = map.elev[i];
  const feature = map.feature[i];
  if (feature === Feature.Dike && map.dikeHp[i] > 0) return Math.min(SILL_MAX, ground + K.dikeHeight * QC);
  if (feature === Feature.Canal) return Math.max(0, ground - K.canalBed * QC);
  return ground;
}

/**
 * Works out every tile's sill by letting water rise one step at a time from the river: tiles are taken
 * in order of the level that first reaches them, so each is visited once.
 */
function buildSills(map: MapState, st: Scratch): void {
  const { w, h } = map;
  const n = w * h;
  const { sill, seen, head, next } = st;
  sill.fill(SILL_MAX);
  seen.fill(0);
  head.fill(-1);
  for (let i = 0; i < n; i++) {
    if (map.terrain[i] !== Terrain.Water) continue;
    sill[i] = 0;
    seen[i] = 1;
    next[i] = head[0];
    head[0] = i;
  }
  const reach = (j: number, level: number): void => {
    if (seen[j] === 1) return;
    seen[j] = 1;
    const barrier = barrierOf(map, j);
    const need = Math.max(barrier, level);
    sill[j] = need;
    next[j] = head[need];
    head[need] = j;
  };
  for (let level = 0; level <= SILL_MAX; level++) {
    let i = head[level];
    while (i !== -1) {
      head[level] = next[i];
      const x = i % w;
      if (x > 0) reach(i - 1, level);
      if (x < w - 1) reach(i + 1, level);
      if (i >= w) reach(i - w, level);
      if (i < n - w) reach(i + w, level);
      i = head[level];
    }
  }
}

/** For each tile, the lowest river level (in quarter cubits) above which water reaches it. Read only. */
export function floodSills(map: MapState): Uint8Array {
  return scratchFor(map).sill;
}

/** The flood peak for a year: the mission's script if it has one for that year, otherwise drawn. */
export function drawPeak(s: GameState, ctx: SimContext, year: number): number {
  const flood = ctx.mission.flood;
  const scripted = flood.script?.[year - 1];
  if (scripted !== undefined) return scripted;
  const spread = flood.spread * K.diffFloodSpread[DIFF_INDEX[s.difficulty]];
  // Good and lean years come in runs: part of last year's departure from the mean carries over.
  const r = K.floodPersistence;
  const last = year <= 1 ? flood.mean : s.flood.peak;
  const raw = flood.mean + r * (last - flood.mean) + spread * Math.sqrt(1 - r * r) * randNormal(s);
  return Math.round(Math.min(K.floodMax, Math.max(K.floodMin, raw)) * 10) / 10;
}

/** The river's height in cubits on a day of the year, for a year whose flood peaks at `peak`. */
export function riverLevel(peak: number, doy: number): number {
  if (doy < K.riseStart || doy >= K.fallEnd) return K.lowWater;
  const swell = peak - K.lowWater;
  if (doy < K.riseEnd) return K.lowWater + swell * smooth((doy - K.riseStart) / (K.riseEnd - K.riseStart));
  if (doy <= K.fallStart) return peak;
  return peak - swell * smooth((doy - K.fallStart) / (K.fallEnd - K.fallStart));
}

/** Tiles under water (1) if the river stood at `cubits`, as things are built now. A fresh array. */
export function floodReachAt(map: MapState, cubits: number): Uint8Array {
  const sill = scratchFor(map).sill;
  const level = levelUnits(cubits);
  const out = new Uint8Array(sill.length);
  for (let i = 0; i < out.length; i++) out[i] = sill[i] < level ? 1 : 0;
  return out;
}

/**
 * For each tile, the lowest whole flood height from K.floodMin to K.floodMax that covers it, or 255 if
 * none does. Cached until the map changes; treat the result as read only.
 */
export function floodHeights(map: MapState): Uint8Array {
  const st = scratchFor(map);
  if (st.heights && st.heightsRev === map.rev) return st.heights;
  const out = st.heights ?? new Uint8Array(st.sill.length);
  for (let i = 0; i < out.length; i++) {
    const cubits = Math.max(K.floodMin, Math.floor(st.sill[i] / QC) + 1);
    out[i] = cubits > K.floodMax ? 255 : cubits;
  }
  st.heights = out;
  st.heightsRev = map.rev;
  return out;
}

/** True if any tile of the footprint is under water. */
export function footprintWet(map: MapState, b: Building): boolean {
  for (let y = b.y; y < b.y + b.h; y++) {
    const row = y * map.w;
    for (let x = b.x; x < b.x + b.w; x++) if (map.water[row + x] === 1) return true;
  }
  return false;
}

/** 1 on the days a slow change of `rate` a day (below 1) takes a whole step, so that it averages out. */
export function slowStep(day: number, rate: number): number {
  return Math.floor((day + 1) * rate) - Math.floor(day * rate);
}

// ---------------------------------------------------------------- the daily step

export function updateFlood(s: GameState, ctx: SimContext): void {
  const doy = dayOfYear(s.day);
  const flood = s.flood;
  if (doy === K.forecastStartDay && flood.nextPeak === 0) {
    flood.nextPeak = drawPeak(s, ctx, yearOf(s.day) + 1);
  }
  flood.level = riverLevel(flood.peak, doy);
  const st = scratchFor(s.map);
  const level = levelUnits(flood.level);
  if (st.shownRev !== s.map.rev || st.shownLevel !== level) showWater(s.map, st, level);
  soakAndDry(s, st);
  waterByShaduf(s, ctx);
  if (st.landCovered > 0) floodBuildings(s, ctx);
  flood.forecast = forecast(s, doy);
  if (doy === K.riseStart) s.fx.push({ k: 'floodStart' });
  if (doy === K.riseEnd) {
    s.fx.push({ k: 'floodPeak' });
    logEvent(s, 'log.floodPeak', { peak: flood.peak });
  }
  if (doy === K.fallEnd + 1) report(s);
}

/** New-year work: the forecast peak becomes this year's, and the tallies start again. */
export function newYearFlood(s: GameState, ctx: SimContext): void {
  const flood = s.flood;
  const year = yearOf(s.day);
  flood.history.push(flood.peak);
  flood.peak = flood.nextPeak > 0 ? flood.nextPeak : drawPeak(s, ctx, year);
  flood.nextPeak = 0;
  s.map.floodDays.fill(0);
  flood.tally = emptyReport(year);
}

function showWater(map: MapState, st: Scratch, level: number): void {
  const { sill } = st;
  const { water, terrain } = map;
  let changed = false;
  let land = 0;
  for (let i = 0; i < sill.length; i++) {
    const river = terrain[i] === Terrain.Water;
    const v = river || sill[i] < level ? 1 : 0;
    if (water[i] !== v) {
      water[i] = v;
      changed = true;
    }
    if (v === 1 && !river) land++;
  }
  if (changed) map.waterRev++;
  st.landCovered = land;
  st.shownRev = map.rev;
  st.shownLevel = level;
}

/**
 * Moisture where the water stands, drying where it does not, and the strain on dikes. Nothing else in
 * the ground changes: the flood leaves water in the soil, and a crop lives on that water (technical
 * design 5.5).
 */
function soakAndDry(s: GameState, st: Scratch): void {
  const map = s.map;
  const { terrain, water, wet, floodDays, feature, cropStage } = map;
  const n = map.w * map.h;
  const drying = slowStep(s.day, K.wetDecay);
  let cropsLost = false;
  let ripeLost = 0;
  let canals = 0;
  for (let i = 0; i < n; i++) {
    const t = terrain[i];
    if (t === Terrain.Water) continue;
    const f = feature[i];
    if (water[i] === 1) {
      if (floodDays[i] < 255) floodDays[i]++;
      // The ground drinks for as long as the water stands on it: a flood that only passes over a
      // field leaves it too dry to sow, and one that stays a fortnight leaves it less than full.
      if (wet[i] < 100) wet[i] = Math.min(100, wet[i] + K.soakPerDay);
      // A crop drowns, and the silt lies over last year's stubble.
      if (cropStage[i] !== CropStage.Empty) {
        if (cropStage[i] === CropStage.Ripe) ripeLost++;
        clearCrop(map, i);
        cropsLost = true;
      }
      if (f === Feature.Canal) st.list[canals++] = i;
    } else if (drying > 0 && wet[i] > 0) {
      wet[i] = Math.max(0, wet[i] - drying);
    }
    if (f === Feature.Dike && map.dikeHp[i] > 0 && st.landCovered > 0) strainDike(s, i);
  }
  if (canals > 0) seep(map, st, canals);
  if (cropsLost) map.cropRev++;
  if (ripeLost > 0) s.flood.tally.ripeLost = (s.flood.tally.ripeLost ?? 0) + ripeLost;
}

function clearCrop(map: MapState, i: number): void {
  map.cropStage[i] = CropStage.Empty;
  map.cropAge[i] = 0;
  map.cropYield[i] = 0;
}

/** Ground within K.canalSeep tiles of a canal in flow is moistened. */
function seep(map: MapState, st: Scratch, canals: number): void {
  const { w, h, terrain, water, wet } = map;
  const r = K.canalSeep;
  for (let k = 0; k < canals; k++) {
    const i = st.list[k];
    const cx = i % w;
    const cy = (i - cx) / w;
    for (let y = Math.max(0, cy - r); y <= Math.min(h - 1, cy + r); y++) {
      for (let x = Math.max(0, cx - r); x <= Math.min(w - 1, cx + r); x++) {
        const j = y * w + x;
        if (water[j] === 0 && terrain[j] !== Terrain.Water && wet[j] < SEEP_WET) wet[j] = SEEP_WET;
      }
    }
  }
}

/** A sound dike with water against it and the river at or above its top is worn down, then breached. */
function strainDike(s: GameState, i: number): void {
  const map = s.map;
  const top = map.elev[i] + K.dikeHeight * QC;
  if (s.flood.level * QC < top) return;
  if (map.water[i] !== 1 && !besideFlood(map, i)) return;
  const hp = map.dikeHp[i] - K.dikeBreachDamage;
  if (hp > 0) {
    map.dikeHp[i] = hp;
    return;
  }
  map.dikeHp[i] = 0;
  // The builders will raise it again by themselves once the water has gone.
  map.plan[i] = Feature.Dike;
  map.planWork[i] = K.dikeWork * 10;
  map.rev++;
  s.flood.tally.dikesBreached++;
}

function besideFlood(map: MapState, i: number): boolean {
  const { w, h, water } = map;
  const x = i % w;
  return (
    (x > 0 && water[i - 1] === 1) ||
    (x < w - 1 && water[i + 1] === 1) ||
    (i >= w && water[i - w] === 1) ||
    (i < w * (h - 1) && water[i + w] === 1)
  );
}

/** A staffed shaduf keeps the soil around it damp enough to sow. */
function waterByShaduf(s: GameState, ctx: SimContext): void {
  const map = s.map;
  const r = K.shadufRadius;
  for (const b of s.buildings) {
    if (b.type !== 'shaduf' || !b.active) continue;
    const def = ctx.content.buildings[b.type];
    for (let y = Math.max(0, b.y - r); y <= Math.min(map.h - 1, b.y + def.h - 1 + r); y++) {
      for (let x = Math.max(0, b.x - r); x <= Math.min(map.w - 1, b.x + def.w - 1 + r); x++) {
        const i = y * map.w + x;
        if (map.terrain[i] === Terrain.Soil && map.wet[i] < K.shadufWet) map.wet[i] = K.shadufWet;
      }
    }
  }
}

// ---------------------------------------------------------------- buildings and stores

function floodBuildings(s: GameState, ctx: SimContext): void {
  const tally = s.flood.tally;
  // Backwards, so that removing a destroyed building does not disturb the walk.
  for (let k = s.buildings.length - 1; k >= 0; k--) {
    const b = s.buildings[k];
    const def = ctx.content.buildings[b.type];
    if (standsInFlood(def) || !footprintWet(s.map, b)) continue;
    if (def.storage && b.built >= 1) tally.foodLost += spoilStore(s, ctx, def);
    if (b.hp >= 100) tally.buildingsDamaged++;
    b.hp -= K.floodDamagePerDay;
    if (b.hp > 0) continue;
    if (def.monument || b.type === 'townCentre') {
      b.hp = Math.max(b.hp, LASTING_HP_FLOOR);
      continue;
    }
    const tile = (b.y + (b.h >> 1)) * s.map.w + b.x + (b.w >> 1);
    removeBuilding(s, ctx, b);
    tally.buildingsLost++;
    s.fx.push({ k: 'destroyed', tile });
  }
}

/** A flooded store loses a share of what it holds. Returns the food lost. */
function spoilStore(s: GameState, ctx: SimContext, def: BuildingDef): number {
  let foodLost = 0;
  for (const key in def.storage) {
    const cls = key as StoreClass;
    const total = s.capacity[cls];
    if (total <= 0) continue;
    const share = Math.min(1, (def.storage[cls] ?? 0) / total) * K.floodStoreLoss;
    for (const g in ctx.content.goods) {
      const good = g as GoodId;
      if (ctx.content.goods[good].store !== cls) continue;
      const lost = s.stock[good] * share;
      s.stock[good] -= lost;
      if (cls === 'food') foodLost += lost;
    }
  }
  return foodLost;
}

// ---------------------------------------------------------------- forecast and report

/** Share of the rise in time at which the river has gained 60% of its height. */
const RISE_SHARE_60 = (() => {
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 30; k++) {
    const mid = (lo + hi) / 2;
    if (smooth(mid) < 0.6) lo = mid;
    else hi = mid;
  }
  return hi;
})();

/** Days from the first forecast to the day the range is at its narrowest. */
const FORECAST_SPAN =
  K.daysPerYear - K.forecastStartDay + K.riseStart + RISE_SHARE_60 * (K.riseEnd - K.riseStart);

function forecast(s: GameState, doy: number): { lo: number; hi: number } | null {
  if (!s.buildings.some((b) => b.type === 'nilometer' && b.active)) return null;
  const ahead = doy >= K.forecastStartDay;
  if (!ahead && doy >= K.riseEnd) return null;
  const peak = ahead ? s.flood.nextPeak : s.flood.peak;
  if (peak <= 0) return null;
  const year = yearOf(s.day) + (ahead ? 1 : 0);
  const days = ahead ? doy - K.forecastStartDay : doy + K.daysPerYear - K.forecastStartDay;
  const wide = K.forecastWide * (knows(s, 'starCalendar') ? 0.5 : 1);
  const t = Math.min(1, days / FORECAST_SPAN);
  const half = Math.max(K.forecastNarrow, wide + (K.forecastNarrow - wide) * t);
  // The same skew all year keeps the range steady while it narrows around the truth.
  const centre = peak + (hash01(s.seed, year, 7919) * 2 - 1) * FORECAST_SKEW * half;
  // Clamped to the heights the river can reach, but never so far that the truth (which a mission's
  // script may put outside them) falls out of the range.
  return {
    lo: Math.min(peak, Math.max(K.floodMin, Math.floor((centre - half) * 10) / 10)),
    hi: Math.max(peak, Math.min(K.floodMax, Math.ceil((centre + half) * 10) / 10)),
  };
}

function report(s: GameState): void {
  const map = s.map;
  const tally = s.flood.tally;
  let watered = 0;
  let dry = 0;
  for (let i = 0; i < map.crop.length; i++) {
    if (map.crop[i] === 0) continue;
    // Watered: damp enough to sow today, or sown already while it was.
    const stage = map.cropStage[i];
    const sown = stage === CropStage.Sown || stage === CropStage.Growing || stage === CropStage.Ripe;
    if (sown || map.wet[i] >= K.sowMoisture) watered++;
    else dry++;
  }
  tally.year = yearOf(s.day);
  tally.peak = s.flood.peak;
  tally.fieldsWatered = watered;
  tally.fieldsDry = dry;
  s.flood.lastReport = { ...tally, foodLost: Math.round(tally.foodLost) };
  logEvent(s, 'log.floodReport', { peak: tally.peak, watered, dry });
  if (tally.ripeLost) logEvent(s, 'log.floodRipe', { n: tally.ripeLost });
  if (tally.buildingsDamaged + tally.buildingsLost + tally.dikesBreached > 0) {
    logEvent(s, 'log.floodDamage', {
      damaged: tally.buildingsDamaged,
      lost: tally.buildingsLost,
      breached: tally.dikesBreached,
    });
  }
  s.fx.push({ k: 'floodEnd' });
}
