// SPDX-License-Identifier: GPL-3.0-or-later
//
// Views for the top strip, the build bar, building and tile cards, the labour panel and the stores
// (technical design 5.17). The other views are in selectors2.ts.
//
// Every function here only reads the state. Text is returned as keys with arguments; an argument that
// is itself a text key (`good.grain`, `b.shrine`, `labour.food`) is translated before it is put in.
// A building card ends with one piece of advice: the first thing wrong that the player can act on.
import { dayOfMonth, dayOfYear, monthOf, seasonOf, yearOf } from './calendar';
import { buildingAllowed, checkCommand, paintToolAllowed } from './commands';
import { K, QC } from './constants';
import { isSite, siteHeldByWater, siteWaitsForMaterials } from './construction';
import {
  DATE_GROVE_BEARS,
  foodDays,
  madeFoodRoom,
  monthlyChange,
  STORE_CLASSES,
  storeRoom,
  storeUsed,
  underWater,
} from './economy';
import { goodsList } from './events';
import { fieldCounts, fieldDemand, isSowable, SOW_LAST_DAY, sowingFrom, yieldIfSown } from './farming';
import { floodHeights } from './flood';
import {
  declinePatience,
  foodKinds,
  goodsSitesWaitFor,
  homeCapacity,
  isHome,
  maxHomeLevel,
  neededToImprove,
  needMet,
  sitesComeFirst,
} from './housing';
import { adminOver, knows } from './knowledge';
import { worksCalledUp } from './labour';
import { idx, inMap, standsInFlood } from './map';
import { hasWorkToday, monumentOf, stageMissing, stageOf } from './monuments';
import { lossReason, rankOf } from './objectives';
import { ensureCache, inReach, reachFactor, reachOfBuilding, reachOfTile, UNREACHED } from './pathing';
import {
  type Alert,
  type Building,
  type BuildingDef,
  type BuildingId,
  Crop,
  CropStage,
  Feature,
  type GameState,
  GOOD_IDS,
  type GoodId,
  type HouseLevelDef,
  LABOUR_CATEGORIES,
  type NeedId,
  type PaintTool,
  type ReachId,
  type SimContext,
  type StoreClass,
  Terrain,
} from './types';
import type {
  BuildingView,
  BuildOption,
  DateView,
  FloodPhase,
  FloodView,
  HudView,
  LabourView,
  Line,
  NeedView,
  PaintOption,
  StockView,
  TileView,
} from './views';

type Args = Record<string, string | number>;
type Tone = NonNullable<Line['tone']>;
type Goods = Partial<Record<GoodId, number>>;

/** Amounts smaller than this are rounding noise, not goods. */
const EPS = 1e-9;
/** A workplace this far short of its staff, in hands, is told that it lacks workers. */
const SHORT_OF_STAFF = 0.5;
/** Ma'at nearer its target than this is shown as steady. */
const MAAT_STEADY = 0.5;
/** The woodcutter's rule (technical design 5.6): this many trees within this many tiles for full work. */
const WOOD_TREES_FULL = 8;
const WOOD_RADIUS = 5;
/** The hunters' rule (5.6): game grows scarce once the settlement passes this many people. */
const HUNT_FULL_PEOPLE = 30;

const PAINT_TOOLS: readonly PaintTool[] = ['road', 'grain', 'flax', 'dike', 'canal', 'erase'];

function say(key: string, args?: Args, tone?: Tone): Line {
  const line: Line = { key };
  if (args) line.args = args;
  if (tone) line.tone = tone;
  return line;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function percent(share: number): number {
  return Math.round(share * 100);
}

/** The reach fields exist only once they have been worked out; a game just loaded has none yet. */
function needCache(s: GameState, ctx: SimContext): void {
  if (ctx.cache.rev < 0) ensureCache(s, ctx);
}

function near(s: GameState, ctx: SimContext, b: Building, id: ReachId): boolean {
  return inReach(ctx, id, reachOfBuilding(s, ctx, b, id));
}

// ---------------------------------------------------------------- the top strip

export function dateView(day: number): DateView {
  return {
    day,
    year: yearOf(day),
    season: seasonOf(day),
    month: monthOf(day),
    dayOfMonth: dayOfMonth(day),
    dayOfYear: dayOfYear(day),
  };
}

function floodPhase(doy: number): FloodPhase {
  if (doy < K.riseStart || doy >= K.fallEnd) return 'low';
  if (doy < K.riseEnd) return 'rising';
  return doy <= K.fallStart ? 'peak' : 'falling';
}

function floodView(s: GameState): FloodView {
  const doy = dayOfYear(s.day);
  const phase = floodPhase(doy);
  const inFlood = phase !== 'low';
  const wait = doy < K.riseStart ? K.riseStart - doy : K.daysPerYear - doy + K.riseStart;
  return {
    phase,
    level: s.flood.level,
    peak: inFlood && phase !== 'rising' ? s.flood.peak : null,
    forecast: s.flood.forecast,
    daysToFlood: inFlood ? 0 : wait,
    progress: inFlood ? clamp01((doy - K.riseStart) / (K.fallEnd - K.riseStart)) : 0,
    lastReport: s.flood.lastReport,
    hasNilometer: s.buildings.some((b) => b.type === 'nilometer' && b.active),
  };
}

function housingRoom(s: GameState, ctx: SimContext): number {
  let room = 0;
  for (const b of s.buildings) {
    if (isHome(b) && b.built >= 1) room += Math.max(0, homeCapacity(ctx, b) - (b.people ?? 0));
  }
  return room;
}

function storeUse(s: GameState, ctx: SimContext): Record<StoreClass, number> {
  const use: Record<StoreClass, number> = { food: 0, goods: 0, bulk: 0 };
  for (const cls of STORE_CLASSES) {
    const used = storeUsed(s, ctx, cls);
    // Goods with no store at all to hold them count as a full store.
    use[cls] = s.capacity[cls] > 0 ? clamp01(used / s.capacity[cls]) : used > EPS ? 1 : 0;
  }
  return use;
}

/**
 * An alert as a line of text: its sentence is `alert.<kind>`, with the alert's number as `{n}` and,
 * where the alert names a need of the homes, that need's name as `{need}`.
 */
export function alertLine(alert: Alert): Line {
  const args: Args = { n: alert.n };
  if (alert.need !== undefined) args.need = `need.${alert.need}`;
  return say(`alert.${alert.kind}`, args);
}

export function hudView(s: GameState, ctx: SimContext): HudView {
  const drift = s.maat.target - s.maat.value;
  return {
    date: dateView(s.day),
    people: s.people,
    housingRoom: housingRoom(s, ctx),
    workers: s.labour.workers,
    freeWorkers: Math.floor(s.labour.free + EPS),
    foodDays: Math.floor(foodDays(s)),
    foodKinds: foodKinds(s),
    maat: Math.round(s.maat.value),
    maatTrend: drift > MAAT_STEADY ? 1 : drift < -MAAT_STEADY ? -1 : 0,
    rank: rankOf(s, ctx),
    flood: floodView(s),
    storeUse: storeUse(s, ctx),
    alerts: s.events.alerts,
    goalsDone: s.goals.filter((g) => g.done).length,
    goalsTotal: s.goals.length,
    outcome: s.outcome,
    lossReason: lossReason(s),
  };
}

// ---------------------------------------------------------------- the build bar

function costList(s: GameState, goods: Goods): { good: GoodId; n: number; have: number }[] {
  return goodsList(goods).map(([good, n]) => ({ good, n, have: Math.floor(s.stock[good] + EPS) }));
}

/**
 * Everything that could be built, the mission's own buildings first and in its order. A building the
 * mission leaves out is listed after them as not allowed, so that the interface can choose to show it.
 */
export function buildOptions(s: GameState, ctx: SimContext): BuildOption[] {
  const offered = ctx.mission.allowed.buildings.filter((id) => ctx.content.buildings[id] !== undefined);
  const rest = (Object.keys(ctx.content.buildings) as BuildingId[]).filter(
    (id) => id !== 'townCentre' && !offered.includes(id),
  );
  return [...offered, ...rest].map((id) => {
    const def = ctx.content.buildings[id];
    const why = buildingAllowed(s, ctx, id);
    return {
      id,
      category: def.category,
      available: why === 'ok',
      why,
      cost: costList(s, def.cost),
      jobs: def.jobs,
      buildWork: def.buildWork,
    };
  });
}

export function paintOptions(s: GameState, ctx: SimContext): PaintOption[] {
  return PAINT_TOOLS.map((tool) => {
    const why = paintToolAllowed(s, ctx, tool);
    return { tool, available: why === 'ok', why };
  });
}

// ---------------------------------------------------------------- building cards: shared lines

/** The first good of a list that the stores cannot cover, with the amount still wanted. */
function firstShort(s: GameState, goods: Goods): { good: GoodId; n: number } | null {
  for (const [good, n] of goodsList(goods)) {
    if (s.stock[good] + EPS < n) return { good, n: Math.ceil(n - s.stock[good] - EPS) };
  }
  return null;
}

function waitingFor(s: GameState, goods: Goods): Line | null {
  const short = firstShort(s, goods);
  return short ? say('line.adviceMaterials', { good: `good.${short.good}`, n: short.n }, 'warn') : null;
}

function damageLine(b: Building): Line[] {
  return b.hp < 100 ? [say('line.damaged', { pct: Math.round(b.hp) }, b.hp < 60 ? 'bad' : 'warn')] : [];
}

interface Card {
  lines: Line[];
  advice: Line | null;
}

/** The first piece of advice that applies; the list is written most pressing first. */
function firstAdvice(...found: (Line | null | false | undefined)[]): Line | null {
  for (const line of found) if (line) return line;
  return null;
}

// ---------------------------------------------------------------- building cards: sites

function siteCard(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): Card {
  const lines = [say('line.site', { pct: percent(b.built) })];
  if (b.staff >= SHORT_OF_STAFF) lines.push(say('line.siteCrew', { n: Math.round(b.staff) }));
  const advice = firstAdvice(
    b.paused && say('line.advicePausedSite', undefined, 'warn'),
    siteHeldByWater(s, ctx, b) && say('line.adviceSiteUnderWater', undefined, 'warn'),
    siteWaitsForMaterials(s, ctx, b) && waitingFor(s, def.cost),
    s.maat.strike > 0 && say('line.adviceStrike', undefined, 'bad'),
    b.staff < SHORT_OF_STAFF && say('line.adviceNoBuilders', undefined, 'warn'),
  );
  return { lines, advice };
}

// ---------------------------------------------------------------- building cards: homes

function levelOf(ctx: SimContext, level: number): HouseLevelDef | undefined {
  return ctx.content.houseLevels[level - 1];
}

/** The next rank this home could reach in this mission, if any. */
function nextLevel(ctx: SimContext, b: Building): HouseLevelDef | undefined {
  const level = b.level ?? 1;
  return level < maxHomeLevel(ctx) ? levelOf(ctx, level + 1) : undefined;
}

function homeNeeds(ctx: SimContext, b: Building): NeedView[] {
  const present = levelOf(ctx, b.level ?? 1)?.needs ?? [];
  const next = (nextLevel(ctx, b)?.needs ?? []).filter((need) => !present.includes(need));
  return [
    ...present.map((id) => ({ id, met: needMet(b, id), next: false })),
    ...next.map((id) => ({ id, met: needMet(b, id), next: true })),
  ];
}

/** What to do about a home's unmet need of food. */
function foodAdvice(s: GameState, ctx: SimContext, b: Building): Line {
  // A granary, the town centre or a market hands out every food in store; the home needs one in reach.
  const reached = near(s, ctx, b, 'market') || near(s, ctx, b, 'granary');
  return say(reached ? 'line.adviceNoFood' : 'line.adviceFoodReach', undefined, 'bad');
}

/** What to do about one unmet need of a home. */
function needAdvice(s: GameState, ctx: SimContext, b: Building, need: NeedId, tone: Tone): Line {
  switch (need) {
    case 'water':
      return say('line.adviceWater', undefined, tone);
    case 'food1':
      return foodAdvice(s, ctx, b);
    case 'shrine':
    case 'temple':
    case 'court':
    case 'physician':
    case 'school':
      return say('line.advicePlace', { name: `b.${need}` }, tone);
    default:
      break;
  }
  if (!near(s, ctx, b, 'market')) return say('line.adviceMarket', undefined, tone);
  if (need === 'food2' || need === 'food3')
    return say('line.adviceFoodKinds', { n: need === 'food2' ? 2 : 3 }, tone);
  return say(`line.adviceGood.${need}`, undefined, tone);
}

/** How the home's count of good or bad days stands, in words. */
function homeMood(s: GameState, ctx: SimContext, b: Building): Line[] {
  const days = b.needDays ?? 0;
  const level = b.level ?? 1;
  if (days < 0 && level > 1) {
    const left = Math.max(1, Math.ceil(declinePatience(s) + days));
    return [say('line.homeDeclining', { days: left }, 'bad')];
  }
  if (days < 0) return [say('line.homeLosing', undefined, 'bad')];
  if (!nextLevel(ctx, b)) return [say('line.homeTop', undefined, 'good')];
  if (days >= K.upgradeDays) return [say('line.homeReady', undefined, 'good')];
  return days > 0 ? [say('line.homeImproving', { days: K.upgradeDays - days }, 'good')] : [];
}

/** Why a home that is ready to improve has not done so: sites are served first, or the stores are short. */
function improvementWaits(s: GameState, ctx: SimContext, next: HouseLevelDef): Line | null {
  if (sitesComeFirst(goodsSitesWaitFor(s, ctx), next)) return say('line.adviceSitesFirst', undefined, 'warn');
  return waitingFor(s, neededToImprove(s, ctx, next));
}

function homeCard(s: GameState, ctx: SimContext, b: Building): Card {
  const lines = [
    say('line.homePeople', { people: b.people ?? 0, capacity: homeCapacity(ctx, b) }),
    ...homeMood(s, ctx, b),
    ...damageLine(b),
  ];
  const needs = homeNeeds(ctx, b);
  const failing = needs.find((n) => !n.next && !n.met);
  const wanted = needs.find((n) => n.next && !n.met);
  const next = nextLevel(ctx, b);
  const advice = firstAdvice(
    underWater(s.map, b) && say('line.adviceHomeUnderWater', undefined, 'bad'),
    failing && needAdvice(s, ctx, b, failing.id, 'bad'),
    !wanted && next && (b.needDays ?? 0) >= K.upgradeDays && improvementWaits(s, ctx, next),
    wanted && needAdvice(s, ctx, b, wanted.id, 'plain'),
  );
  return { lines, advice };
}

function homeDetails(s: GameState, ctx: SimContext, b: Building): BuildingView['home'] {
  return {
    level: b.level ?? 1,
    maxLevel: maxHomeLevel(ctx),
    people: b.people ?? 0,
    capacity: homeCapacity(ctx, b),
    needs: homeNeeds(ctx, b),
    upgradeCost: costList(s, nextLevel(ctx, b)?.upgradeCost ?? {}),
  };
}

// ---------------------------------------------------------------- building cards: great works

function workDetails(ctx: SimContext, b: Building): BuildingView['work'] {
  const monument = monumentOf(ctx, b);
  if (!monument) return null;
  const stages = monument.stages.length;
  const index = Math.min(b.stage ?? 0, stages - 1);
  const stage = monument.stages[index];
  const done = b.built >= 1;
  return {
    stage: index,
    stages,
    stageKey: stage ? `stage.${b.type}.${stage.key}` : '',
    materials: goodsList(stage?.materials).map(([good, need]) => ({
      good,
      have: done ? need : Math.min(need, b.delivered?.[good] ?? 0),
      need,
    })),
    workDone: done ? (stage?.work ?? 0) : Math.min(stage?.work ?? 0, b.stageWork ?? 0),
    workNeeded: stage?.work ?? 0,
    workers: done ? 0 : b.staff,
    maxWorkers: monument.maxWorkers,
    progress: clamp01(b.built),
  };
}

/** A material the present stage still lacks that the stores cannot supply at all. */
function missingMaterial(s: GameState, ctx: SimContext, b: Building): GoodId | null {
  const stage = stageOf(ctx, b);
  if (!stage) return null;
  for (const [good] of goodsList(stage.materials)) {
    if (stageMissing(b, stage, good) > EPS && s.stock[good] <= EPS) return good;
  }
  return null;
}

function monumentCard(s: GameState, ctx: SimContext, b: Building): Card {
  if (b.built >= 1) return { lines: [say('line.workDone', undefined, 'good')], advice: null };
  const work = workDetails(ctx, b);
  const crew = monumentOf(ctx, b)?.maxWorkers ?? 0;
  const lines = [
    say('line.workStage', { name: work?.stageKey ?? '', n: (work?.stage ?? 0) + 1, of: work?.stages ?? 1 }),
    say('line.workCrew', { n: Math.round(b.staff), max: crew }),
    ...damageLine(b),
  ];
  const lacking = missingMaterial(s, ctx, b);
  const unpaid = s.events.flags.unpaidDay !== undefined && s.day - s.events.flags.unpaidDay <= 1;
  const shortHanded = b.staff < crew / 2;
  // With nothing to haul and nothing to build the crew is not called at all: say what it waits for.
  const idle = !b.paused && !hasWorkToday(s, ctx, b);
  const advice = firstAdvice(
    b.paused && say('line.advicePaused', undefined, 'warn'),
    idle && lacking && say('line.adviceWorkWaits', { good: `good.${lacking}` }, 'warn'),
    s.maat.strike > 0 && say('line.adviceStrike', undefined, 'bad'),
    unpaid && say('line.adviceRations', undefined, 'bad'),
    lacking && say('line.adviceWorkGood', { good: `good.${lacking}` }, 'warn'),
    shortHanded && !worksCalledUp(s) && say('line.adviceCallUp', undefined, 'warn'),
    shortHanded && say('line.adviceNoWorkers', { cat: 'labour.works' }, 'warn'),
  );
  return { lines, advice };
}

// ---------------------------------------------------------------- building cards: workplaces and services

function treesNear(s: GameState, b: Building): number {
  const map = s.map;
  let trees = 0;
  for (let y = Math.max(0, b.y - WOOD_RADIUS); y <= Math.min(map.h - 1, b.y + b.h - 1 + WOOD_RADIUS); y++) {
    for (let x = Math.max(0, b.x - WOOD_RADIUS); x <= Math.min(map.w - 1, b.x + b.w - 1 + WOOD_RADIUS); x++) {
      if (map.feature[idx(map, x, y)] === Feature.Trees) trees += 1;
    }
  }
  return trees;
}

/** Output multiplier of the season for a workplace; the five extra days count with Shemu. */
function seasonFactor(s: GameState, def: BuildingDef): number {
  const seasonal = def.production?.seasonal;
  return seasonal ? (seasonal[Math.min(2, seasonOf(s.day))] ?? 1) : 1;
}

function hasOutputs(def: BuildingDef): boolean {
  return goodsList(def.production?.outputs).length > 0;
}

function toneOfWork(eff: number): Tone {
  if (eff >= 0.9) return 'good';
  if (eff >= 0.5) return 'plain';
  return eff > 0 ? 'warn' : 'bad';
}

/** Lines that say what a finished workplace or service is doing today. */
function workLines(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): Line[] {
  const lines: Line[] = [];
  if (def.jobs > 0) lines.push(say('line.staff', { staff: Math.round(b.staff), jobs: def.jobs }));
  const inputs = goodsList(def.production?.inputs);
  if (hasOutputs(def)) lines.push(say('line.output', { pct: percent(b.eff) }, toneOfWork(b.eff)));
  else if (inputs[0]) lines.push(say('line.supplied', { pct: percent(b.buf), good: `good.${inputs[0][0]}` }));
  if (hasOutputs(def) && seasonFactor(s, def) < 1) lines.push(say('line.slowSeason'));
  if (def.production?.special === 'dateGrove' && (b.timer ?? 0) < DATE_GROVE_BEARS)
    lines.push(say('line.groveYoung', { days: Math.ceil(DATE_GROVE_BEARS - (b.timer ?? 0)) }));
  for (const cls of STORE_CLASSES) {
    if (!def.storage?.[cls]) continue;
    const full = s.capacity[cls] > 0 ? clamp01(storeUsed(s, ctx, cls) / s.capacity[cls]) : 0;
    lines.push(say(`line.storeFill.${cls}`, { pct: percent(full) }, full > 0.95 ? 'warn' : 'plain'));
  }
  if (def.reach && def.jobs > 0 && !b.active) lines.push(say('line.notServing', undefined, 'warn'));
  if (b.type === 'nilometer') lines.push(forecastLine(s));
  return [...lines, ...damageLine(b)];
}

function forecastLine(s: GameState): Line {
  const range = s.flood.forecast;
  return range ? say('line.forecast', { lo: range.lo, hi: range.hi }) : say('line.forecastNone');
}

/** The first input of the workplace that the stores have run out of. */
function missingInput(s: GameState, def: BuildingDef): GoodId | null {
  for (const [good] of goodsList(def.production?.inputs)) if (s.stock[good] <= EPS) return good;
  return null;
}

/** Room for less than this much of a good counts as none: the stores take a little each day as people eat. */
const ROOM_TO_SPEAK_OF = 2;
/** A made food within this share of all it may fill counts as enough: what is eaten each day frees a little. */
const NEARLY_ENOUGH = 0.9;

/** True if the stores hold about as much of a made food as they may (see `madeFoodRoom`). */
function enoughInStore(s: GameState, ctx: SimContext, good: GoodId): boolean {
  const room = madeFoodRoom(s, ctx, good);
  return room <= ROOM_TO_SPEAK_OF || s.stock[good] >= (s.stock[good] + room) * NEARLY_ENOUGH;
}

/**
 * Advice when the stores can take no more of what is made here. It comes before any word about
 * workers, because a place with nowhere to put its work is sent no hands, and that is not a shortage.
 */
function roomAdvice(s: GameState, ctx: SimContext, def: BuildingDef): Line | null {
  for (const [good] of goodsList(def.production?.outputs)) {
    const cls = ctx.content.goods[good].store;
    if (storeRoom(s, ctx, cls) <= ROOM_TO_SPEAK_OF) return say(`line.adviceNoRoom.${cls}`, undefined, 'warn');
    if (enoughInStore(s, ctx, good)) return say('line.adviceEnoughFood', { good: `good.${good}` });
  }
  return null;
}

/** Advice about carrying: a long way to the nearest store, or none at all. */
function haulAdvice(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): Line | null {
  if (!def.production) return null;
  const dist = reachOfBuilding(s, ctx, b, 'store');
  if (dist >= UNREACHED) return say('line.adviceNoStore', undefined, 'bad');
  return reachFactor(dist) < 1 ? say('line.adviceFarFromStore', undefined, 'warn') : null;
}

/** Advice that belongs to one kind of workplace only. */
function specialAdvice(s: GameState, b: Building, def: BuildingDef): Line | null {
  const special = def.production?.special;
  if (special === 'woodcutter' && treesNear(s, b) < WOOD_TREES_FULL) return say('line.adviceFewTrees');
  if (special === 'hunters' && s.people > HUNT_FULL_PEOPLE) return say('line.adviceHunting');
  return null;
}

function workplaceCard(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): Card {
  const lacking = missingInput(s, def);
  const staffed = def.jobs <= 0 || b.staff >= def.jobs - SHORT_OF_STAFF;
  const idleInStrike = s.maat.strike > 0 && def.labour !== 'food' && def.jobs > 0;
  const advice = firstAdvice(
    b.paused && say('line.advicePaused', undefined, 'warn'),
    !standsInFlood(def) && underWater(s.map, b) && say('line.adviceUnderWater', undefined, 'bad'),
    def.jobs > 0 && lacking && say('line.adviceNoInput', { good: `good.${lacking}` }, 'warn'),
    idleInStrike && say('line.adviceStrike', undefined, 'bad'),
    roomAdvice(s, ctx, def),
    !staffed && say('line.adviceNoWorkers', { cat: `labour.${def.labour}` }, 'warn'),
    haulAdvice(s, ctx, b, def),
    specialAdvice(s, b, def),
    def.usesTools && knows(s, 'copperTools') && s.stock.tools <= EPS && say('line.adviceTools'),
    def.production && adminOver(s) && say('line.adviceScribes', undefined, 'warn'),
    b.hp < 100 && say('line.adviceRepair'),
  );
  return { lines: workLines(s, ctx, b, def), advice };
}

// ---------------------------------------------------------------- building cards: the whole view

function describe(s: GameState, ctx: SimContext, b: Building, def: BuildingDef): Card {
  if (def.monument) return monumentCard(s, ctx, b);
  if (isSite(ctx, b)) return siteCard(s, ctx, b, def);
  return isHome(b) ? homeCard(s, ctx, b) : workplaceCard(s, ctx, b, def);
}

function productionDetails(def: BuildingDef): BuildingView['production'] {
  const p = def.production;
  if (!p) return null;
  const list = (goods: Goods | undefined) => goodsList(goods).map(([good, n]) => ({ good, n }));
  return { inputs: list(p.inputs), outputs: list(p.outputs), perDays: p.days };
}

/** The card for one building, or null if there is no building with that id. */
export function buildingView(s: GameState, ctx: SimContext, id: number): BuildingView | null {
  const b = s.buildings.find((x) => x.id === id);
  if (!b) return null;
  needCache(s, ctx);
  const def = ctx.content.buildings[b.type];
  const card = describe(s, ctx, b, def);
  return {
    id: b.id,
    type: b.type,
    x: b.x,
    y: b.y,
    w: b.w,
    h: b.h,
    built: b.built,
    hp: b.hp,
    paused: b.paused,
    staff: b.staff,
    jobs: def.jobs,
    eff: b.eff,
    lines: card.lines,
    advice: card.advice,
    production: productionDetails(def),
    home: isHome(b) ? homeDetails(s, ctx, b) : null,
    work: workDetails(ctx, b),
    storage: def.storage ?? null,
    reach: [...(def.reach ?? [])],
    canDemolish: checkCommand(s, ctx, { t: 'demolish', id: b.id }).ok,
  };
}

// ---------------------------------------------------------------- tile cards

/** Lines about the crop, or the lack of one, on a field tile. */
function fieldLines(s: GameState, tile: number): Line[] {
  const map = s.map;
  const crop = `crop.${map.crop[tile]}`;
  const stage = map.cropStage[tile];
  if (stage === CropStage.Sown || stage === CropStage.Growing || stage === CropStage.Ripe) {
    const tone: Tone = stage === CropStage.Ripe ? 'good' : 'plain';
    return [say('line.fieldCrop', { crop, stage: `stage.crop.${stage}`, n: map.cropYield[tile] / 10 }, tone)];
  }
  if (stage === CropStage.Stubble) return [say('line.fieldStubble', { crop })];
  if (map.water[tile] === 1) return [say('line.fieldUnderWater', { crop })];
  const doy = dayOfYear(s.day);
  if (isSowable(map, tile, doy))
    return [say('line.fieldSowable', { crop, n: yieldIfSown(map, tile) / 10 }, 'good')];
  if (doy > SOW_LAST_DAY) return [say('line.fieldTooLate', { crop })];
  if (doy < sowingFrom(map.crop[tile]) && map.wet[tile] >= K.sowMoisture)
    return [say(`line.fieldTooEarly.${map.crop[tile]}`)];
  return [say('line.fieldTooDry', { crop }, 'warn')];
}

/** Lines about a road, dike, canal, grove or outcrop, and about work planned on the tile. */
function featureLines(s: GameState, tile: number): Line[] {
  const map = s.map;
  const lines: Line[] = [];
  const feature = map.feature[tile];
  if (feature === Feature.Dike)
    lines.push(
      map.dikeHp[tile] > 0
        ? say('line.dikeSound', { cubits: K.dikeHeight }, 'good')
        : say('line.dikeBreached', undefined, 'bad'),
    );
  else if (feature === Feature.Canal)
    lines.push(map.water[tile] === 1 ? say('line.canalWet', undefined, 'good') : say('line.canalDry'));
  else if (feature !== Feature.None) lines.push(say('line.tileFeature', { name: `feature.${feature}` }));
  if (map.plan[tile] !== Feature.None) {
    const days = Math.ceil(map.planWork[tile] / 10);
    lines.push(say('line.tilePlan', { name: `feature.${map.plan[tile]}`, days }));
  }
  return lines;
}

/** How the flood treats the tile: under water now, or the height at which the river reaches it. */
function floodLine(s: GameState, tile: number, floodsAt: number | null): Line {
  if (s.map.water[tile] === 1) return say('line.tileUnderWater');
  if (floodsAt === null) return say('line.tileNeverFloods', undefined, 'good');
  return say('line.tileFloodsAt', { cubits: floodsAt }, floodsAt <= usualPeak(s) ? 'warn' : 'plain');
}

/** The height of an ordinary flood as this game has seen it: the mean of the peaks so far. */
function usualPeak(s: GameState): number {
  const peaks = [...s.flood.history, s.flood.peak];
  return peaks.reduce((sum, p) => sum + p, 0) / peaks.length;
}

function tileLines(s: GameState, tile: number, floodsAt: number | null, water: boolean): Line[] {
  const map = s.map;
  const terrain = map.terrain[tile];
  if (terrain === Terrain.Water) return [say('line.tileRiver')];
  const lines = [floodLine(s, tile, floodsAt)];
  if (map.crop[tile] !== Crop.None) lines.push(...fieldLines(s, tile));
  else if (terrain === Terrain.Soil)
    lines.push(say('line.tileSoil', { wet: map.wet[tile], need: K.sowMoisture }));
  lines.push(...featureLines(s, tile));
  if (terrain !== Terrain.Rock)
    lines.push(water ? say('line.tileWater') : say('line.tileNoWater', undefined, 'warn'));
  return lines;
}

/** The card for one tile of ground, or null if the tile is off the map. */
export function tileView(s: GameState, ctx: SimContext, x: number, y: number): TileView | null {
  const map = s.map;
  if (!Number.isInteger(x) || !Number.isInteger(y) || !inMap(map, x, y)) return null;
  needCache(s, ctx);
  const tile = idx(map, x, y);
  const height = floodHeights(map)[tile];
  const floodsAt = height === 255 ? null : height;
  const waterInReach = inReach(ctx, 'water', reachOfTile(s, ctx, tile, 'water'));
  return {
    x,
    y,
    terrain: map.terrain[tile],
    feature: map.feature[tile],
    plan: map.plan[tile],
    height: map.elev[tile] / QC,
    moisture: map.wet[tile],
    crop: map.crop[tile],
    cropStage: map.cropStage[tile],
    underWater: map.water[tile] === 1,
    floodsAt,
    buildingId: map.bld[tile],
    waterInReach,
    lines: tileLines(s, tile, floodsAt, waterInReach),
  };
}

// ---------------------------------------------------------------- the labour panel

/** One sentence on what the season asks of the workers today. */
function labourNote(s: GameState): Line {
  const lab = s.labour;
  if (s.maat.strike > 0) return say('line.labourStrike', { days: s.maat.strike }, 'bad');
  const asked = LABOUR_CATEGORIES.reduce((sum, c) => sum + lab.demand[c], 0);
  const short = Math.ceil(asked - lab.workers - EPS);
  if (short > 0) return say('line.labourShort', { n: short }, 'warn');
  const fields = fieldCounts(s);
  if (fields.ripe > 0) return say('line.labourHarvest', { n: fields.ripe });
  if (fields.sowable > 0) return say('line.labourSowing', { n: fields.sowable });
  if (seasonOf(s.day) === 0 && fields.fields > 0 && fields.growing === 0) return say('line.labourAkhet');
  return say('line.labourCalm', { n: Math.floor(lab.free + EPS) });
}

export function labourView(s: GameState, _ctx: SimContext): LabourView {
  const lab = s.labour;
  const rows = [...LABOUR_CATEGORIES]
    .sort((a, b) => lab.priority[a] - lab.priority[b])
    .map((cat) => ({
      cat,
      priority: lab.priority[cat],
      demand: lab.demand[cat],
      assigned: lab.assigned[cat],
    }));
  return {
    workers: lab.workers,
    free: lab.free,
    callUp: lab.callUp,
    rows,
    farmHands: lab.farmHands,
    farmDemand: fieldDemand(s),
    note: labourNote(s),
    callUpCost: callUpCost(s),
  };
}

/** What the crews at the great works eat today, and what a call-up all year does to ma'at. */
function callUpCost(s: GameState): LabourView['callUpCost'] {
  const hands = Math.max(0, s.labour.worksHands);
  return {
    hands,
    rations: hands * K.rationsPerWorksDay,
    handsPerRation: 1 / K.rationsPerWorksDay,
    maatAllYear: K.callUpAlwaysMaat,
  };
}

// ---------------------------------------------------------------- the stores

export function stockView(s: GameState, ctx: SimContext): StockView {
  const used: Record<StoreClass, number> = { food: 0, goods: 0, bulk: 0 };
  for (const cls of STORE_CLASSES) used[cls] = storeUsed(s, ctx, cls);
  return {
    rows: GOOD_IDS.map((good) => ({
      good,
      n: s.stock[good],
      store: ctx.content.goods[good].store,
      perMonth: monthlyChange(s, good),
    })),
    capacity: { ...s.capacity },
    used,
    foodDays: foodDays(s),
  };
}
