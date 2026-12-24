// SPDX-License-Identifier: GPL-3.0-or-later
//
// The bench the steward is played on: it steps a game day by day, applies the steward's commands,
// and keeps the table by year and the days on which milestones were reached. The tests and the
// balance notes read their figures from here.
import {
  type AlertKind,
  applyCommand,
  type BuildingId,
  type Command,
  type Content,
  type Difficulty,
  type GameState,
  GOOD_IDS,
  hudView,
  K,
  newGame,
  type SimContext,
  stepDay,
} from '../core';
import { createSteward, type Steward, type StewardOptions } from './steward';

/** One line of the yearly table. */
export interface YearRow {
  year: number;
  people: number;
  /** Finished homes of rank 1 to 5. */
  homes: number[];
  /** Fewest days of food in store on any day of the year. */
  leastFoodDays: number;
  maat: number;
  /** Lowest ma'at on any day of the year. */
  leastMaat: number;
  rank: number;
  /** The peak of the flood, in cubits. */
  peak: number;
  harvest: number;
  hungerDays: number;
  /** Commands the steward gave in Akhet, Peret and Shemu (the five days count with Shemu). */
  decisions: [number, number, number];
  /** Days of the year on which each kind of alert was showing. */
  alertDays: Partial<Record<AlertKind, number>>;
}

export interface Run {
  s: GameState;
  ctx: SimContext;
  steward: Steward;
  rows: YearRow[];
  /** The day of the game on which each milestone was first seen. */
  milestones: Map<string, number>;
  /** Commands of the steward that the game refused, by kind and reason. */
  refused: Map<string, number>;
  /** The first thing found wrong with the state on any day, or ''. */
  broken: string;
  /** The day on which the mission was lost, or -1. */
  lostOn: number;
}

export interface PlayOptions {
  content: Content;
  mission: string;
  difficulty: Difficulty;
  /** Play until the end of this year of the mission. */
  years: number;
  steward?: Partial<StewardOptions>;
  seed?: number;
  /** Carry on with this game, under a new steward, in place of a new one. */
  from?: { s: GameState; ctx: SimContext };
  /** Called after every day. */
  eachDay?: (s: GameState, ctx: SimContext) => void;
}

export function homesByRank(s: GameState): number[] {
  const homes = [0, 0, 0, 0, 0];
  for (const b of s.buildings) if (b.type === 'house' && b.built >= 1) homes[(b.level ?? 1) - 1] += 1;
  return homes;
}

/** Checks what must hold on every day of every game. Returns what is wrong, or ''. */
export function brokenInvariant(s: GameState): string {
  for (const g of GOOD_IDS) {
    if (!Number.isFinite(s.stock[g]) || s.stock[g] < -1e-6) return `stock of ${g} is ${s.stock[g]}`;
  }
  const numbers: [string, number][] = [
    ['people', s.people],
    ['homeless', s.homeless],
    ['maat', s.maat.value],
    ['deben', s.trade.deben],
    ['knowledge', s.knowledge.points],
    ['workers', s.labour.workers],
  ];
  for (const [name, n] of numbers) if (!Number.isFinite(n) || n < 0) return `${name} is ${n}`;
  return s.maat.value > 100 ? `maat is ${s.maat.value}` : '';
}

const built = (s: GameState, type: BuildingId): boolean =>
  s.buildings.some((b) => b.type === type && b.built >= 1);

/** The milestones a player would remember, each with the test that says it has been reached. */
function milestonesReached(s: GameState, ctx: SimContext, rank: number): string[] {
  const homes = homesByRank(s);
  const reached: string[] = [];
  const mark = (name: string, yes: boolean): void => {
    if (yes) reached.push(name);
  };
  mark('first granary', built(s, 'granary'));
  mark('first harvest', s.stats.harvestThisYear > 0 || s.stats.years.some((y) => y.harvest > 0));
  mark('a home of rank 2', homes[1] + homes[2] + homes[3] + homes[4] > 0);
  mark('a home of rank 3', homes[2] + homes[3] + homes[4] > 0);
  mark('a home of rank 4', homes[3] + homes[4] > 0);
  mark('a home of rank 5', homes[4] > 0);
  mark('100 people', s.people >= 100);
  mark('200 people', s.people >= 200);
  mark('300 people', s.people >= 300);
  mark('village', rank >= 1);
  mark('town', rank >= 2);
  mark('first shrine', built(s, 'shrine'));
  mark('first discovery', s.knowledge.known.length > ctx.mission.start.known.length);
  mark('dock', built(s, 'dock'));
  mark('school', built(s, 'school'));
  for (const b of s.buildings) {
    if (!ctx.content.buildings[b.type].monument) continue;
    mark(`${b.type} begun`, true);
    mark(`${b.type} finished`, b.built >= 1);
  }
  mark('mission won', s.outcome === 'won');
  return reached;
}

function applyAll(run: Run, commands: Command[]): void {
  for (const cmd of commands) {
    const verdict = applyCommand(run.s, run.ctx, cmd);
    if (verdict.ok) continue;
    const key = `${cmd.t}:${verdict.why}`;
    run.refused.set(key, (run.refused.get(key) ?? 0) + 1);
  }
}

/** Plays a game under a steward to the end of a year, keeping the table and the milestones. */
export function play(options: PlayOptions): Run {
  const game =
    options.from ??
    (() => {
      const g = newGame(options.content, options.mission, options.difficulty, options.seed);
      return { s: g.state, ctx: g.ctx };
    })();
  const { s, ctx } = game;
  const steward = createSteward(options.steward);
  const run: Run = { s, ctx, steward, rows: [], milestones: new Map(), refused: new Map(), broken: '', lostOn: -1 };
  let leastFoodDays = Number.POSITIVE_INFINITY;
  let leastMaat = 100;
  let decisions: [number, number, number] = [0, 0, 0];
  let alertDays: Partial<Record<AlertKind, number>> = {};
  const lastDay = options.years * K.daysPerYear - 1;
  while (s.day < lastDay) {
    const commands = steward.step(s, ctx);
    decisions[Math.min(2, Math.floor((s.day % K.daysPerYear) / K.seasonDays))] += commands.length;
    applyAll(run, commands);
    stepDay(s, ctx);
    s.fx.length = 0;
    const hud = hudView(s, ctx);
    if (!run.broken && brokenInvariant(s)) run.broken = `day ${s.day}: ${brokenInvariant(s)}`;
    if (run.lostOn < 0 && s.outcome === 'lost') run.lostOn = s.day;
    for (const name of milestonesReached(s, ctx, hud.rank)) {
      if (!run.milestones.has(name)) run.milestones.set(name, s.day);
    }
    leastFoodDays = Math.min(leastFoodDays, hud.foodDays);
    leastMaat = Math.min(leastMaat, hud.maat);
    for (const alert of hud.alerts) alertDays[alert.kind] = (alertDays[alert.kind] ?? 0) + 1;
    options.eachDay?.(s, ctx);
    if (hud.date.dayOfYear !== K.daysPerYear - 1) continue;
    run.rows.push({
      year: hud.date.year,
      people: s.people,
      homes: homesByRank(s),
      leastFoodDays,
      maat: hud.maat,
      leastMaat,
      rank: hud.rank,
      peak: s.flood.peak,
      harvest: Math.round(s.stats.harvestThisYear),
      hungerDays: s.stats.hungerDaysThisYear,
      decisions,
      alertDays,
    });
    leastFoodDays = Number.POSITIVE_INFINITY;
    leastMaat = 100;
    decisions = [0, 0, 0];
    alertDays = {};
  }
  return run;
}

const RANK_NAMES = ['hamlet', 'village', 'town', 'city', 'royal city'];

/** The yearly table as text, for the test output and the balance notes. */
export function yearTable(rows: YearRow[]): string {
  const head = 'year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days';
  const lines = rows.map((r) =>
    [
      String(r.year).padStart(4),
      String(r.people).padStart(6),
      r.homes.join(' ').padStart(17),
      String(r.leastFoodDays).padStart(17),
      `${r.maat} (${r.leastMaat})`.padStart(12),
      (RANK_NAMES[r.rank] ?? String(r.rank)).padStart(8),
      r.peak.toFixed(1).padStart(5),
      String(r.harvest).padStart(7),
      String(r.hungerDays).padStart(11),
    ].join('  '),
  );
  return [head, ...lines].join('\n');
}

/** What the steward decided season by season, and the alerts that showed, year by year. */
export function seasonTable(rows: YearRow[]): string {
  const head = 'year  decisions in Akhet, Peret, Shemu  days with an alert showing';
  const lines = rows.map((r) => {
    const alerts = Object.entries(r.alertDays)
      .sort((a, b) => b[1] - a[1])
      .map(([kind, days]) => `${kind} ${days}`)
      .join(', ');
    return `${String(r.year).padStart(4)}  ${r.decisions.join(', ').padStart(32)}  ${alerts || 'none'}`;
  });
  return [head, ...lines].join('\n');
}

/** A day of the game as "year 3, day 120". */
export function dayName(day: number): string {
  return `year ${Math.floor(day / K.daysPerYear) + 1}, day ${(day % K.daysPerYear) + 1}`;
}

/** The milestones in the order they were reached, one to a line. */
export function milestoneList(run: Run): string {
  return [...run.milestones.entries()]
    .sort((a, b) => a[1] - b[1])
    .map(([name, day]) => `  ${name}: ${dayName(day)}`)
    .join('\n');
}
