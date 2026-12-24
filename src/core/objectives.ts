// SPDX-License-Identifier: GPL-3.0-or-later
//
// Goals, standing and the end of a mission (technical design 5.14).
//
// A goal, once reached, stays reached: the mission is won when every goal has been reached at some
// time, and play may go on afterwards. This file must not import maat.ts, which reads the standing
// from here.
import { dayOfYear, yearOf } from './calendar';
import { K } from './constants';
import { foodDays } from './economy';
import { logEvent } from './events';
import type { BuildingId, GameState, GoalDef, GoalState, LossReason, SimContext } from './types';

/** Nobody left in the settlement loses the mission, but not in the first days while people settle in. */
const EMPTY_LOSES_AFTER_DAY = 60;
/** Ma'at at or below this for this many days in a row loses the mission. */
const MAAT_LOST_AT = 3;
const MAAT_LOST_DAYS = 90;
/** Name under which the run of days of lost ma'at is kept in `s.acc`. */
const ACC_MAAT_LOW_DAYS = 'maatLowDays';
/** Value of `GoalState.count` for a goal that can no longer be reached; runs of days count from 0 up. */
const FAILED = -1;
/** Name of the event flag that records why a mission was lost. */
const FLAG_LOSS = 'lostWhy';

/** Why a mission was lost, as kept in the event flags. */
export const LOSS: Record<LossReason, number> = { empty: 1, time: 2, maat: 3, goal: 4 };
export type { LossReason };

// ---------------------------------------------------------------- standing

export function prestigeOf(s: GameState, ctx: SimContext): number {
  let sum = 0;
  for (const b of s.buildings) {
    if (b.built < 1) continue;
    sum += ctx.content.buildings[b.type].prestige;
    if (b.type === 'house') sum += ctx.content.houseLevels[(b.level ?? 1) - 1]?.prestige ?? 0;
  }
  return sum;
}

/** Standing of the settlement: 0 hamlet, 1 village, 2 town, 3 city, 4 royal city. */
export function rankOf(s: GameState, ctx: SimContext): number {
  const prestige = prestigeOf(s, ctx);
  let rank = 0;
  for (let r = 0; r < K.rankPeople.length; r++) {
    if (s.people >= (K.rankPeople[r] ?? 0) && prestige >= (K.rankPrestige[r] ?? 0)) rank = r;
  }
  return rank;
}

// ---------------------------------------------------------------- measuring one goal

interface Mark {
  done: boolean;
  /** A fair 0..1 measure for display. */
  progress: number;
}

function ratio(have: number, want: number): number {
  return want <= 0 ? 1 : Math.min(1, Math.max(0, have / want));
}

/** A goal that is reached when a count reaches a number. */
function reach(have: number, want: number): Mark {
  return { done: have >= want, progress: ratio(have, want) };
}

function countBuilt(s: GameState, type: BuildingId, minLevel = 0): number {
  let n = 0;
  for (const b of s.buildings) if (b.type === type && b.built >= 1 && (b.level ?? 0) >= minLevel) n += 1;
  return n;
}

/** Standing is two thresholds at once, so progress is that of the one further off. */
function rankMark(s: GameState, ctx: SimContext, n: number): Mark {
  const r = Math.min(Math.max(0, Math.floor(n)), K.rankPeople.length - 1);
  const people = ratio(s.people, K.rankPeople[r] ?? 0);
  const prestige = ratio(prestigeOf(s, ctx), K.rankPrestige[r] ?? 0);
  return { done: rankOf(s, ctx) >= n, progress: Math.min(people, prestige) };
}

/** Judged only on the first day of Akhet; on other days the progress shows how things stand. */
function foodDaysMark(s: GameState, n: number): Mark {
  const days = s.people > 0 ? foodDays(s) : 0;
  return { done: dayOfYear(s.day) === 0 && days >= n, progress: ratio(days, n) };
}

/** Counts days in a row at or above the level asked for; one day below starts the count again. */
function maatMark(s: GameState, g: GoalState, n: number, days: number): Mark {
  g.count = s.maat.value >= n ? g.count + 1 : 0;
  return reach(g.count, days);
}

/** Progress of a great work is the furthest any of that kind has come. */
function monumentMark(s: GameState, type: BuildingId): Mark {
  let best = 0;
  for (const b of s.buildings) if (b.type === type) best = Math.max(best, b.built);
  return { done: best >= 1, progress: ratio(best, 1) };
}

/** A request that was missed cannot be delivered later, so the goal fails with it. */
function deliverMark(s: GameState, g: GoalState, request: string): Mark {
  const r = s.events.requests.find((x) => x.id === request);
  if (r?.state === 'missed') g.count = FAILED;
  return { done: r?.state === 'met', progress: r?.state === 'met' ? 1 : 0 };
}

/** The goal inside must be reached while the year named is still running. */
function beforeMark(s: GameState, ctx: SimContext, g: GoalState, year: number, goal: GoalDef): Mark {
  if (yearOf(s.day) > year) {
    g.count = FAILED;
    return { done: false, progress: g.progress };
  }
  return measure(s, ctx, goal, g);
}

/** Evaluates one goal as its comment in types.ts says. `g.count` carries runs of days between calls. */
function measure(s: GameState, ctx: SimContext, def: GoalDef, g: GoalState): Mark {
  switch (def.k) {
    case 'population':
      return reach(s.people, def.n);
    case 'rank':
      return rankMark(s, ctx, def.n);
    case 'stock':
      return reach(s.stock[def.good], def.n);
    case 'foodDays':
      return foodDaysMark(s, def.n);
    case 'surviveYears':
      return reach(s.day, def.n * K.daysPerYear);
    case 'maat':
      return maatMark(s, g, def.n, def.days);
    case 'monument':
      return monumentMark(s, def.b);
    case 'homes':
      return reach(countBuilt(s, 'house', def.level), def.n);
    case 'fields':
      return reach(s.stats.fieldsHarvestedThisYear, def.n);
    case 'have':
      return reach(countBuilt(s, def.b), def.n);
    case 'deliver':
      return deliverMark(s, g, def.request);
    case 'discover':
      return reach(s.knowledge.known.includes(def.d) ? 1 : 0, 1);
    case 'exports':
      return reach(s.trade.exported, def.n);
    case 'noFamine':
      return reach(s.stats.yearsWithoutFamine, def.years);
    case 'before':
      return beforeMark(s, ctx, g, def.year, def.goal);
  }
}

/** True if the goal can no longer be reached: its year has passed or its request was missed. */
export function goalFailed(g: GoalState): boolean {
  return !g.done && g.count === FAILED;
}

// ---------------------------------------------------------------- the daily step

/** Brings a list of goal states up to date. Returns how many goals were reached today. */
function judge(s: GameState, ctx: SimContext, defs: readonly GoalDef[], states: GoalState[]): number {
  let reached = 0;
  defs.forEach((def, i) => {
    let g = states[i];
    if (!g) {
      // A save from before a goal was added to the mission still gets a state for it.
      g = { done: false, progress: 0, count: 0 };
      states[i] = g;
    }
    if (g.done || goalFailed(g)) return;
    const mark = measure(s, ctx, def, g);
    g.progress = mark.done ? 1 : mark.progress;
    if (!mark.done) return;
    g.done = true;
    reached += 1;
  });
  return reached;
}

/** The mission is won when every goal (mastery goals aside) has been reached. */
function hasWon(s: GameState, ctx: SimContext): boolean {
  const goals = ctx.mission.goals;
  return goals.length > 0 && goals.every((_, i) => s.goals[i]?.done === true);
}

/** Ma'at lost for a whole season means the community has fallen apart. */
function maatLostTooLong(s: GameState): boolean {
  const low = s.maat.value <= MAAT_LOST_AT ? (s.acc[ACC_MAAT_LOW_DAYS] ?? 0) + 1 : 0;
  s.acc[ACC_MAAT_LOW_DAYS] = low;
  return low >= MAAT_LOST_DAYS;
}

/**
 * True if a main goal can no longer be reached. The mission cannot be won after that, so it ends at
 * once and says why; before, the player could play on for years towards a win that was out of reach.
 * Mastery goals are extras: one of those failing ends nothing.
 */
function mainGoalFailed(s: GameState, ctx: SimContext): boolean {
  return ctx.mission.goals.some((_, i) => {
    const g = s.goals[i];
    return g !== undefined && goalFailed(g);
  });
}

function lossToday(s: GameState, ctx: SimContext): LossReason | null {
  const maatLost = maatLostTooLong(s);
  if (s.day > EMPTY_LOSES_AFTER_DAY && s.people + s.homeless <= 0) return 'empty';
  if (ctx.mission.lastYear > 0 && yearOf(s.day) > ctx.mission.lastYear) return 'time';
  if (maatLost && !ctx.mission.maatNeverLoses) return 'maat';
  return mainGoalFailed(s, ctx) ? 'goal' : null;
}

const LOSS_REASONS: readonly LossReason[] = ['empty', 'time', 'maat', 'goal'];

/** Why the mission was lost, or null if it was not. */
export function lossReason(s: GameState): LossReason | null {
  if (s.outcome !== 'lost') return null;
  const code = s.events.flags[FLAG_LOSS];
  return LOSS_REASONS.find((why) => LOSS[why] === code) ?? null;
}

function win(s: GameState): void {
  s.outcome = 'won';
  s.fx.push({ k: 'won' });
  logEvent(s, 'log.won');
}

function lose(s: GameState, why: LossReason): void {
  s.outcome = 'lost';
  s.events.flags[FLAG_LOSS] = LOSS[why];
  s.fx.push({ k: 'lost' });
  logEvent(s, `log.lost.${why}`);
}

export function updateObjectives(s: GameState, ctx: SimContext): void {
  // A lost mission is over: nothing is judged after it. A won one goes on, for the mastery goals.
  if (s.outcome === 'lost') return;
  const reached = judge(s, ctx, ctx.mission.goals, s.goals) + judge(s, ctx, ctx.mission.mastery, s.mastery);
  for (let i = 0; i < reached; i++) s.fx.push({ k: 'goal' });
  if (reached > 0) logEvent(s, 'log.goal', { n: reached });
  if (s.outcome !== 'playing') return;
  // The win is looked at first, so a goal reached on the very last day still counts.
  if (hasWon(s, ctx)) {
    win(s);
    return;
  }
  const why = lossToday(s, ctx);
  if (why) lose(s, why);
}
