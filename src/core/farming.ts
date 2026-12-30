// SPDX-License-Identifier: GPL-3.0-or-later
//
// Fields (technical design 5.5): sowing while the ground is damp, growth, harvest into the stores, and
// waste when a ripe crop stands too long.
//
// A crop uses nothing up. In a land without rain it lives on the water the flood left in the soil: one
// crop a year did not exhaust land the flood covered, and land the flood missed could not be sown at
// all. What a field gives depends on how wet its soil is when it is sown, and on nothing else.
//
// A field is a tile with a crop mark. Nothing here walks: the farm hands the labour step grants are
// turned into labour-days and spent on tiles plot after plot (plots.ts), harvest before sowing.
import { dayOfYear, yearOf } from './calendar';
import { K } from './constants';
import { addStock } from './economy';
import { logEvent } from './events';
import { knows } from './knowledge';
import { productivity } from './maat';
import { reachFactor, reachOfTile } from './pathing';
import { plotsOf } from './plots';
import { Crop, CropStage, type GameState, type GoodId, type MapState, type SimContext } from './types';

/** Last day of the year on which seed still has time to ripen before the next flood. */
export const SOW_LAST_DAY = 180;
/**
 * Day of the year from which a crop is sown. Ground that is damp sooner waits for its season: beside a canal the seed
 * would come up in high summer and drown, and what goes in with the first falling water would stand ripe in the cold.
 */
export const sowingFrom = (crop: number): number => (crop === Crop.Flax ? K.flaxFrom : K.grainFrom);
/** Days from sowing until the shoots show. */
const SPROUT_DAYS = 10;
/** Sowing and harvest are each spread over about this many days, which sets the hands they ask for. */
const FIELD_WORK_SPREAD = 15;
/** Harvest effects sent to the renderer in one day; more would only be noise. */
const HARVEST_FX_MAX = 3;
/** Moisture at which a seed gets everything it needs; drier ground gives less, down to half. */
const FULL_YIELD_WET = 80;

/** Labour-days left over from yesterday, in `s.acc`. */
const ACC_FARM = 'farm';
/** The year in which a lost harvest was last written to the log, in `s.acc`. */
const ACC_LOST_YEAR = 'harvestLostYear';
/**
 * Day of the year on which the count of fields reaped starts again. A harvest that comes in late runs
 * over the new year, up to the day on which the river reaches the fields; what is cut in those weeks
 * still belongs to it. Nothing sown this year can be ripe before the water has gone.
 */
export const NEW_HARVEST_DAY = K.fallEnd;

// Tile codes read in the loops over the whole map, kept at hand so that those loops stay tight.
const { Empty, Sown, Growing, Ripe, Stubble } = CropStage;
const NO_CROP = Crop.None;
const FLAX = Crop.Flax;

export interface FieldCounts {
  /** Every tile marked as a field. */
  fields: number;
  /** Fields that could be sown today. */
  sowable: number;
  /** Fields sown or growing. */
  growing: number;
  ripe: number;
}

// ---------------------------------------------------------------- queries

/** 1 on the days a slow change of `rate` a day (below 1) takes a whole step, so that it averages out. */
function slowStep(day: number, rate: number): number {
  return Math.floor((day + 1) * rate) - Math.floor(day * rate);
}

/**
 * True if this field tile can be sown today: bare, out of the water, damp enough, and neither too early nor too late.
 * A field bears one crop a year, as the flooded land of Egypt did: stubble is not sown again, and by
 * the time it has gone the year is too old for sowing. Stubble of last year goes under the flood, or
 * is gone before the sowing where the water did not come.
 */
export function isSowable(map: MapState, tile: number, doy: number): boolean {
  const crop = map.crop[tile];
  if (crop === Crop.None || doy < sowingFrom(crop) || doy > SOW_LAST_DAY) return false;
  if (map.cropStage[tile] !== Empty) return false;
  return map.water[tile] === 0 && map.wet[tile] >= K.sowMoisture;
}

/** How the fields stand today. */
export function fieldCounts(s: GameState): FieldCounts {
  // The arrays are taken out of the map once: this loop runs over every tile, every day.
  const { crop, cropStage, water, wet } = s.map;
  const doy = dayOfYear(s.day);
  const sowing = doy <= SOW_LAST_DAY;
  const grain = sowing && doy >= K.grainFrom;
  const flax = sowing && doy >= K.flaxFrom;
  const damp = K.sowMoisture;
  const counts: FieldCounts = { fields: 0, sowable: 0, growing: 0, ripe: 0 };
  for (let i = 0; i < crop.length; i++) {
    if (crop[i] === NO_CROP) continue;
    counts.fields += 1;
    const stage = cropStage[i];
    if (stage === Ripe) counts.ripe += 1;
    else if (stage === Sown || stage === Growing) counts.growing += 1;
    // The same test as `isSowable`, for a tile already known to be a field.
    else if (stage === Empty && (crop[i] === FLAX ? flax : grain) && water[i] === 0 && wet[i] >= damp)
      counts.sowable += 1;
  }
  return counts;
}

/** Labour-days to sow one tile: fewer once oxen draw the plough, which needs a herd to draw from. */
export function sowWorkOf(s: GameState): number {
  const oxen = knows(s, 'oxPlough') && s.buildings.some((b) => b.type === 'pasture' && b.built >= 1);
  return oxen ? K.sowWork * K.oxPloughSowFactor : K.sowWork;
}

/** Hands the fields ask for today (technical design 5.4). */
export function fieldDemand(s: GameState): number {
  const c = fieldCounts(s);
  const days = c.sowable * sowWorkOf(s) + c.ripe * K.harvestWork;
  // The small allowance keeps rounding noise from asking for one hand too many.
  return Math.max(0, Math.ceil(days / FIELD_WORK_SPREAD + c.growing * K.careWork - 1e-9));
}

/** The yield, in tenths of a unit, a crop sown on this tile today would be given. */
export function yieldIfSown(map: MapState, tile: number): number {
  const base = map.crop[tile] === Crop.Flax ? K.flaxYield : K.grainYield;
  const damp = Math.max(0.5, Math.min(1, map.wet[tile] / FULL_YIELD_WET));
  return Math.round(10 * base * damp);
}

// ---------------------------------------------------------------- growth

/** Days from sowing until a crop is ripe. Flax goes first: it is pulled in the month before the grain is cut. */
export const daysToRipe = (crop: number): number => (crop === Crop.Flax ? K.flaxDays : K.growDays);

function clearCrop(map: MapState, tile: number, stage: number): void {
  map.cropStage[tile] = stage;
  map.cropAge[tile] = 0;
  map.cropYield[tile] = 0;
}

/** Tenths of a unit a ripe crop left standing loses today. The fraction is spread over the days. */
function wasteToday(day: number, tile: number, tenths: number): number {
  const loss = tenths * K.ripeLoss;
  const whole = Math.floor(loss);
  return whole + slowStep(day + tile, loss - whole);
}

/** One day in the life of a standing crop. Returns true if its stage changed. */
function growTile(s: GameState, tile: number): boolean {
  const map = s.map;
  // The flood step clears drowned crops; this covers water that came by any other way.
  if (map.water[tile] === 1 || map.crop[tile] === Crop.None) {
    clearCrop(map, tile, Empty);
    return true;
  }
  const age = Math.min(255, map.cropAge[tile] + 1);
  map.cropAge[tile] = age;
  const stage = map.cropStage[tile];
  const ripeAt = daysToRipe(map.crop[tile]);
  if (stage === Sown && age >= SPROUT_DAYS) {
    map.cropStage[tile] = Growing;
    return true;
  }
  if (stage === Growing && age >= ripeAt) {
    map.cropStage[tile] = Ripe;
    return true;
  }
  if (stage !== Ripe || age <= ripeAt + K.ripeGrace) return false;
  const left = map.cropYield[tile] - wasteToday(s.day, tile, map.cropYield[tile]);
  map.cropYield[tile] = Math.max(0, left);
  // Nothing worth cutting is left: the field is as good as stubble.
  if (left <= 0) clearCrop(map, tile, Stubble);
  return left <= 0;
}

/** Ages every crop. Returns the number of ripe tiles. */
function growAll(s: GameState): number {
  const map = s.map;
  const cropStage = map.cropStage;
  let ripe = 0;
  let changed = false;
  for (let i = 0; i < cropStage.length; i++) {
    const stage = cropStage[i];
    if (stage === Empty) continue;
    if (stage === Stubble) {
      // Grazed off and trodden down, whatever the calendar says; the flood takes it sooner.
      map.cropAge[i] += 1;
      if (map.cropAge[i] >= K.stubbleDays) {
        clearCrop(map, i, Empty);
        changed = true;
      }
      continue;
    }
    if (growTile(s, i)) changed = true;
    if (cropStage[i] === Ripe) ripe += 1;
  }
  if (changed) map.cropRev += 1;
  return ripe;
}

// ---------------------------------------------------------------- harvest and sowing

/** Cuts one ripe tile and carries the crop to the stores. Returns the units that found no room. */
function harvestTile(s: GameState, ctx: SimContext, tile: number): number {
  const map = s.map;
  const good: GoodId = map.crop[tile] === Crop.Flax ? 'flax' : 'grain';
  // A long carry to the store costs part of the crop: spilt, eaten on the way, left for the birds.
  const amount = (map.cropYield[tile] / 10) * reachFactor(reachOfTile(s, ctx, tile, 'store'));
  const stored = addStock(s, ctx, good, amount);
  clearCrop(map, tile, Stubble);
  s.stats.harvestThisYear += stored;
  s.stats.fieldsHarvestedThisYear += 1;
  return amount - stored;
}

/** Tells the player, once a year, that part of the harvest was left to rot for want of room. */
function noteHarvestLost(s: GameState, lost: number): void {
  const year = yearOf(s.day);
  if (lost < 0.05 || s.acc[ACC_LOST_YEAR] === year) return;
  s.acc[ACC_LOST_YEAR] = year;
  logEvent(s, 'log.harvestLost', { n: Math.max(1, Math.round(lost)) });
}

/** Spends labour-days on ripe tiles, plot after plot. Returns what is left and whether ripe tiles remain. */
function harvest(
  s: GameState,
  ctx: SimContext,
  days: number,
  ripe: number,
): { days: number; waiting: boolean } {
  const map = s.map;
  const cropStage = map.cropStage;
  const { order } = plotsOf(map, s.missionId);
  let left = ripe;
  let cut = 0;
  let lost = 0;
  for (let k = 0; k < order.length && left > 0 && days >= K.harvestWork; k++) {
    const i = order[k];
    if (cropStage[i] !== Ripe) continue;
    lost += harvestTile(s, ctx, i);
    days -= K.harvestWork;
    left -= 1;
    cut += 1;
    if (cut <= HARVEST_FX_MAX) s.fx.push({ k: 'harvest', tile: i });
  }
  if (cut > 0) map.cropRev += 1;
  noteHarvestLost(s, lost);
  return { days, waiting: left > 0 };
}

function sowTile(map: MapState, tile: number): void {
  map.cropYield[tile] = Math.min(255, yieldIfSown(map, tile));
  map.cropStage[tile] = Sown;
  map.cropAge[tile] = 0;
}

/** Spends labour-days on sowable tiles, plot after plot. Returns what is left. */
function sow(s: GameState, days: number): number {
  const map = s.map;
  const doy = dayOfYear(s.day);
  const work = sowWorkOf(s);
  if (doy < Math.min(K.grainFrom, K.flaxFrom) || doy > SOW_LAST_DAY) return days;
  const crop = map.crop;
  const { order } = plotsOf(map, s.missionId);
  let sown = 0;
  for (let k = 0; k < order.length && days >= work; k++) {
    const i = order[k];
    if (crop[i] === NO_CROP || !isSowable(map, i, doy)) continue;
    sowTile(map, i);
    days -= work;
    sown += 1;
  }
  if (sown > 0) map.cropRev += 1;
  return days;
}

// ---------------------------------------------------------------- the day

export function updateFarming(s: GameState, ctx: SimContext): void {
  if (dayOfYear(s.day) === NEW_HARVEST_DAY) s.stats.fieldsHarvestedThisYear = 0;
  const ripe = growAll(s);
  const hands = Math.max(0, s.labour.farmHands);
  const carried: number | undefined = s.acc[ACC_FARM];
  const reaped = harvest(s, ctx, hands * productivity(s) + (carried ?? 0), ripe);
  // While ripe grain waits, what is left of the day is kept for it and not spent on sowing.
  const left = reaped.waiting ? reaped.days : sow(s, reaped.days);
  s.acc[ACC_FARM] = Math.min(left, K.harvestWork);
}
