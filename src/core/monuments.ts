// SPDX-License-Identifier: GPL-3.0-or-later
//
// Great works (technical design 5.8).
//
// A great work rises in stages. Each day its crew first hauls the stage's materials from the stores to
// the site, then builds with the labour that is left, never getting ahead of what has been delivered.
// The crew is paid in rations of bread and beer; when the rations run short the work slows and the
// shortfall is remembered against the settlement's ma'at.
import { K } from './constants';
import { takeStock } from './economy';
import { goodsList, logEvent } from './events';
import { knows } from './knowledge';
import { productivity } from './maat';
import { reachFactor, reachOfBuilding } from './pathing';
import type {
  Building,
  BuildingId,
  GameState,
  GoodId,
  MonumentDef,
  MonumentStageDef,
  SimContext,
} from './types';

/** Rounding slack: a stage is not held up by the last billionth of a block or a labour-day. */
const EPS = 1e-9;
/** Overall progress stays just below 1 until the last stage has ended, however the sums round. */
const NEARLY_DONE = 0.999;

// ---------------------------------------------------------------- queries

/** The stages of a great work, or undefined for any other building. */
export function monumentOf(ctx: SimContext, b: Building): MonumentDef | undefined {
  return ctx.content.buildings[b.type].monument ? ctx.content.monuments[b.type] : undefined;
}

/** Great works under way: placed, unfinished and switched on, in building order. */
export function worksUnderWay(s: GameState, ctx: SimContext): Building[] {
  return s.buildings.filter((b) => b.built < 1 && !b.paused && monumentOf(ctx, b) !== undefined);
}

/**
 * Great works that have something for a crew to do today (see `hasWorkToday`), in building order. Only
 * these ask for hands; the labour step and the day's work both share the crews out among them.
 */
export function worksWithWork(s: GameState, ctx: SimContext): Building[] {
  return worksUnderWay(s, ctx).filter((b) => hasWorkToday(s, ctx, b));
}

/** Hands the great works under way would like today. */
export function worksDemand(s: GameState, ctx: SimContext): number {
  let n = 0;
  for (const b of worksWithWork(s, ctx)) n += monumentOf(ctx, b)?.maxWorkers ?? 0;
  return n;
}

/**
 * Today's hands for each great work under way, in the order of `worksUnderWay`: the hands given to
 * great works, shared in proportion to the largest crew each can use and never more than that crew.
 * A work with nothing to haul or build gets nobody.
 */
export function crewsToday(s: GameState, ctx: SimContext): number[] {
  const crews = worksUnderWay(s, ctx).map((b) =>
    hasWorkToday(s, ctx, b) ? (monumentOf(ctx, b)?.maxWorkers ?? 0) : 0,
  );
  const wanted = crews.reduce((sum, crew) => sum + crew, 0);
  const hands = Math.max(0, s.labour.worksHands);
  return crews.map((crew) => (wanted > 0 ? Math.min(crew, (hands * crew) / wanted) : 0));
}

/** The stage being built, or undefined once the last has ended. */
export function stageOf(ctx: SimContext, b: Building): MonumentStageDef | undefined {
  return monumentOf(ctx, b)?.stages[b.stage ?? 0];
}

/** True once a great work of this kind stands finished, or its builders have come to the stage named. */
export function stageReached(s: GameState, ctx: SimContext, type: BuildingId, stage: string): boolean {
  const at = ctx.content.monuments[type]?.stages.findIndex((x) => x.key === stage) ?? -1;
  if (at < 0) return false;
  return s.buildings.some((b) => b.type === type && (b.built >= 1 || (b.stage ?? 0) >= at));
}

/** Units of a material still to be brought to the site for the present stage. */
export function stageMissing(b: Building, stage: MonumentStageDef, good: GoodId): number {
  return Math.max(0, (stage.materials[good] ?? 0) - (b.delivered?.[good] ?? 0));
}

/** Share (0..1) of the stage's materials on site, by the material furthest behind; 1 if it needs none. */
export function deliveredShare(b: Building, stage: MonumentStageDef): number {
  let share = 1;
  for (const [good, need] of goodsList(stage.materials)) {
    if (need > 0 && stageMissing(b, stage, good) > EPS)
      share = Math.min(share, 1 - stageMissing(b, stage, good) / need);
  }
  return Math.max(0, share);
}

/** True if the stores hold some of a material the present stage still lacks: there is something to haul. */
function canHaul(s: GameState, b: Building, stage: MonumentStageDef): boolean {
  for (const [good] of goodsList(stage.materials)) {
    if (stageMissing(b, stage, good) > EPS && s.stock[good] > EPS) return true;
  }
  return false;
}

/** True if the materials on site allow more building than has been done. */
function canBuild(b: Building, stage: MonumentStageDef): boolean {
  return (b.stageWork ?? 0) < stage.work * deliveredShare(b, stage) - EPS;
}

/**
 * True if a crew sent to this great work today would have something to do: materials to haul from the
 * stores, or building that the materials on site allow. A work with neither asks for nobody and eats
 * no rations: a crew standing at a tomb that waits for stone kept the hands from every other kind of
 * work, and was fed bread and beer for it.
 */
export function hasWorkToday(s: GameState, ctx: SimContext, b: Building): boolean {
  const stage = stageOf(ctx, b);
  if (!stage || b.built >= 1 || b.paused) return false;
  return canHaul(s, b, stage) || canBuild(b, stage);
}

/** Units a labour-day of hauling moves from the stores to this site. */
export function haulRate(s: GameState, ctx: SimContext, b: Building): number {
  const sledge = knows(s, 'sledge') ? 1 + K.sledgeBonus : 1;
  return K.haulPerDay * reachFactor(reachOfBuilding(s, ctx, b, 'store')) * sledge;
}

/** Overall progress by labour-days of building: finished stages plus the work done on this one. */
function overallProgress(def: MonumentDef, b: Building): number {
  let total = 0;
  let done = 0;
  def.stages.forEach((stage, i) => {
    total += stage.work;
    if (i < (b.stage ?? 0)) done += stage.work;
    else if (i === (b.stage ?? 0)) done += Math.min(stage.work, b.stageWork ?? 0);
  });
  return total > 0 ? Math.min(NEARLY_DONE, done / total) : 0;
}

// ---------------------------------------------------------------- pay and tools

/**
 * Feeds the crews: takes what rations there are and returns the share that was paid (1 if nobody is
 * at work). A short day is noted so that ma'at and the alerts can speak of unpaid rations.
 */
function payRations(s: GameState, hands: number): number {
  const need = hands * K.rationsPerWorksDay;
  if (need <= 0) return 1;
  const paid = takeStock(s, 'rations', need) / need;
  if (paid < 1 - EPS) {
    s.events.flags.unpaidDay = s.day;
    return paid;
  }
  return 1;
}

/** Copper tools in store speed the work and wear out as they are used, as at any workplace. */
function toolsFactor(s: GameState, hands: number): number {
  if (hands <= 0 || s.stock.tools <= 0) return 1;
  takeStock(s, 'tools', K.toolWear * hands);
  return 1 + K.toolsBonus + (knows(s, 'bronze') ? K.bronzeBonus : 0);
}

// ---------------------------------------------------------------- one work, one day

/**
 * Moves missing materials from the stores to the site, in the order the stage lists them.
 * Returns the labour-days left over for building.
 */
function haul(s: GameState, b: Building, stage: MonumentStageDef, labour: number, rate: number): number {
  let left = labour;
  const delivered = b.delivered ?? {};
  b.delivered = delivered;
  for (const [good] of goodsList(stage.materials)) {
    if (left <= EPS || rate <= 0) break;
    const want = Math.min(stageMissing(b, stage, good), left * rate);
    const moved = takeStock(s, good, want);
    delivered[good] = (delivered[good] ?? 0) + moved;
    left -= moved / rate;
  }
  return Math.max(0, left);
}

/** Builds with the labour given, but never beyond what the materials on site allow. */
function build(b: Building, stage: MonumentStageDef, labour: number): void {
  const limit = stage.work * deliveredShare(b, stage);
  const done = b.stageWork ?? 0;
  // Work already done is never taken back, even if the limit has somehow fallen below it.
  b.stageWork = Math.max(done, Math.min(limit, done + labour));
}

function stageComplete(b: Building, stage: MonumentStageDef): boolean {
  return (b.stageWork ?? 0) >= stage.work - EPS && deliveredShare(b, stage) >= 1;
}

/** Ends a stage: on to the next, or, after the last, the great work stands and ma'at gains for good. */
function finishStage(s: GameState, b: Building, def: MonumentDef, stage: MonumentStageDef): void {
  const name = `b.${b.type}`;
  const index = b.stage ?? 0;
  if (index + 1 < def.stages.length) {
    b.stage = index + 1;
    b.stageWork = 0;
    b.delivered = {};
    s.fx.push({ k: 'stage', id: b.id });
    logEvent(s, 'log.stage', { name, stage: `stage.${b.type}.${stage.key}` });
    return;
  }
  // The stage index stays on the last stage, so the finished work is drawn in its final form.
  b.stageWork = stage.work;
  b.built = 1;
  s.maat.lasting += def.maat;
  s.fx.push({ k: 'monument', id: b.id });
  logEvent(s, 'log.monument', { name, n: def.maat });
}

function workOn(s: GameState, ctx: SimContext, b: Building, def: MonumentDef, labour: number): void {
  const stage = def.stages[b.stage ?? 0];
  if (!stage) return;
  const rest = haul(s, b, stage, labour, haulRate(s, ctx, b));
  build(b, stage, rest * (knows(s, 'ramps') ? 1 + K.rampsBonus : 1));
  b.built = overallProgress(def, b);
  if (stageComplete(b, stage)) finishStage(s, b, def, stage);
}

// ---------------------------------------------------------------- the daily step

export function updateMonuments(s: GameState, ctx: SimContext): void {
  const works = worksUnderWay(s, ctx);
  if (works.length === 0) return;
  const hands = crewsToday(s, ctx);
  const crew = hands.reduce((sum, n) => sum + n, 0);
  const paid = payRations(s, crew);
  // Each worker's day, in labour-days: the settlement's mood, the pay and the tools all count.
  const perHand =
    productivity(s) * (K.unpaidWorkFactor + (1 - K.unpaidWorkFactor) * paid) * toolsFactor(s, crew);
  works.forEach((b, i) => {
    const def = monumentOf(ctx, b);
    const n = hands[i] ?? 0;
    // The crew is shown on the building's card like the staff of any workplace.
    b.staff = n;
    b.eff = n > 0 ? Math.min(1.5, perHand) : 0;
    if (def) workOn(s, ctx, b, def, n * perHand);
  });
}
