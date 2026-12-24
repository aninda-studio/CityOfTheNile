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
  checkPaint,
  checkPlacement,
  type Difficulty,
  type GameState,
  GOOD_IDS,
  hudView,
  K,
  type NeedId,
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
  /** How full the stores of food, goods and bulk were at the year's end, in hundredths. */
  storesFull: [number, number, number];
  /** Days on which homes were about to fall back a rank, by the need most of them lacked. */
  lacking: Partial<Record<NeedId, number>>;
  /** The most homes, and the most buildings of any kind, that stood under water on one day of the year. */
  homesFlooded: number;
  buildingsFlooded: number;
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
  /** Days to play beyond the end of the last year. */
  moreDays?: number;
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
  mark('eight discoveries', s.knowledge.known.length >= ctx.mission.start.known.length + 8);
  mark('every discovery', s.knowledge.known.length >= ctx.mission.allowed.discoveries.length);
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

/** Homes, and buildings of every kind the water harms, with a tile under water today. */
function underWater(s: GameState, ctx: SimContext): { homes: number; all: number } {
  let homes = 0;
  let all = 0;
  for (const b of s.buildings) {
    const def = ctx.content.buildings[b.type];
    const rule = def.placement;
    if (def.floodProof || def.monument || rule.besideWater || rule.besideWaterOrMarsh) continue;
    let wet = false;
    for (let y = b.y; y < b.y + b.h && !wet; y++) {
      for (let x = b.x; x < b.x + b.w && !wet; x++) wet = s.map.water[y * s.map.w + x] === 1;
    }
    if (!wet) continue;
    all += 1;
    if (b.type === 'house') homes += 1;
  }
  return { homes, all };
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
  const run: Run = {
    s,
    ctx,
    steward,
    rows: [],
    milestones: new Map(),
    refused: new Map(),
    broken: '',
    lostOn: -1,
  };
  let leastFoodDays = Number.POSITIVE_INFINITY;
  let leastMaat = 100;
  let decisions: [number, number, number] = [0, 0, 0];
  let alertDays: Partial<Record<AlertKind, number>> = {};
  let lacking: Partial<Record<NeedId, number>> = {};
  let homesFlooded = 0;
  let buildingsFlooded = 0;
  const lastDay = options.years * K.daysPerYear - 1 + (options.moreDays ?? 0);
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
    for (const alert of hud.alerts) {
      alertDays[alert.kind] = (alertDays[alert.kind] ?? 0) + 1;
      if (alert.kind === 'decline' && alert.need) lacking[alert.need] = (lacking[alert.need] ?? 0) + 1;
    }
    const wet = underWater(s, ctx);
    homesFlooded = Math.max(homesFlooded, wet.homes);
    buildingsFlooded = Math.max(buildingsFlooded, wet.all);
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
      storesFull: [
        Math.round(hud.storeUse.food * 100),
        Math.round(hud.storeUse.goods * 100),
        Math.round(hud.storeUse.bulk * 100),
      ],
      lacking,
      homesFlooded,
      buildingsFlooded,
    });
    lacking = {};
    homesFlooded = 0;
    buildingsFlooded = 0;
    leastFoodDays = Number.POSITIVE_INFINITY;
    leastMaat = 100;
    decisions = [0, 0, 0];
    alertDays = {};
  }
  return run;
}

/** True if the game would take this building on some tile of the map. */
function fitsSomewhere(s: GameState, ctx: SimContext, type: BuildingId): boolean {
  for (let y = 0; y < s.map.h; y++) {
    for (let x = 0; x < s.map.w; x++) if (checkPlacement(s, ctx, type, x, y).ok) return true;
  }
  return false;
}

/** True if the game would take a field on some tile of the map. */
function fieldFitsSomewhere(s: GameState, ctx: SimContext): boolean {
  for (let i = 0; i < s.map.terrain.length; i++) if (checkPaint(s, ctx, 'grain', [i]).count > 0) return true;
  return false;
}

/**
 * Says why nothing more can be done in this game, or '' while a player still has a move: the mission
 * is not lost, somebody lives in the town, and there is ground left for a home or for a field.
 */
export function deadEnd(s: GameState, ctx: SimContext): string {
  if (s.outcome === 'lost') return 'the mission is lost';
  if (s.people < 1) return 'nobody lives in the town';
  if (!fitsSomewhere(s, ctx, 'house') && !fieldFitsSomewhere(s, ctx))
    return 'no ground is left for a home or a field';
  return '';
}

const RANK_NAMES = ['hamlet', 'village', 'town', 'city', 'royal city'];

/** The yearly table as text, for the test output and the balance notes. */
export function yearTable(rows: YearRow[]): string {
  const head =
    'year  people  homes by rank 1-5  food days (least)  maat (least)  standing  flood  harvest  hunger days';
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
  const head =
    'year  decisions in Akhet, Peret, Shemu  days with an alert showing; stores of food/goods/bulk at the year end';
  const lines = rows.map((r) => {
    const alerts = Object.entries(r.alertDays)
      .sort((a, b) => b[1] - a[1])
      .map(([kind, days]) => `${kind} ${days}`)
      .join(', ');
    const lacking = Object.entries(r.lacking)
      .map(([need, days]) => `${need} ${days}`)
      .join(', ');
    const more = `stores ${r.storesFull.join('/')}%${lacking ? `; homes lacked ${lacking}` : ''}`;
    const wet = r.buildingsFlooded > 0 ? `; under water ${r.buildingsFlooded} (${r.homesFlooded} homes)` : '';
    return `${String(r.year).padStart(4)}  ${r.decisions.join(', ').padStart(32)}  ${alerts || 'none'}; ${more}${wet}`;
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
