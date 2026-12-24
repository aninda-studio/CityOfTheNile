// SPDX-License-Identifier: GPL-3.0-or-later
//
// Views for ma'at, goals, knowledge, trade, cards, requests and the tutorial (technical design 5.17).
//
// Every function here only reads the state. Text is returned as keys with arguments; an argument that
// is itself a text key (`good.grain`, `b.mastaba`) is meant to be translated before it is put in.
import { dayOfYear, yearOf } from './calendar';
import { expeditionBusyWith } from './commands';
import { K } from './constants';
import { cardDef, cardOptionPossible, countBuilt, goodsList, tutorialNeedsTap } from './events';
import { adminCapacityOf, adminLoadOf, checkResearch, knowledgePerDay, knows } from './knowledge';
import { checkFestival, festivalCost, festivalDaysUntil, MAAT_PARTS, productivity } from './maat';
import { goalFailed, rankOf } from './objectives';
import { dateView } from './selectors';
import {
  buyPrice,
  checkExpedition,
  daysToVisit,
  expeditionAway,
  hasDock,
  hasOffice,
  partnerOpen,
  sellPrice,
} from './trade';
import type {
  CardOptionDef,
  DiscoveryId,
  ExpeditionDef,
  GameState,
  GoalDef,
  GoalState,
  GoodId,
  PartnerDef,
  SimContext,
} from './types';
import type {
  CardView,
  FloodBand,
  GoalView,
  KnowledgeView,
  Line,
  LogView,
  MaatView,
  PartnerClosed,
  PastFlood,
  RequestView,
  TradeView,
  TutorialView,
} from './views';

type Args = Record<string, string | number>;

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

// ---------------------------------------------------------------- ma'at

export function maatView(s: GameState, ctx: SimContext): MaatView {
  const verdict = checkFestival(s, ctx);
  return {
    value: s.maat.value,
    target: s.maat.target,
    parts: MAAT_PARTS.map((id) => ({ id, amount: s.maat.parts[id] })),
    strike: s.maat.strike,
    festival: {
      possible: verdict.ok,
      why: verdict.why,
      costRations: Math.ceil(festivalCost(s).rations),
      daysUntil: festivalDaysUntil(s),
    },
    productivity: productivity(s),
  };
}

// ---------------------------------------------------------------- goals

function homesAtLevel(s: GameState, level: number): number {
  return s.buildings.filter((b) => b.type === 'house' && b.built >= 1 && (b.level ?? 0) >= level).length;
}

/** The numbers and names a goal's sentence needs; `have` is where the settlement stands today. */
function goalArgs(s: GameState, ctx: SimContext, def: GoalDef, g: GoalState | undefined): Args {
  switch (def.k) {
    case 'population':
      return { n: def.n, have: s.people };
    case 'rank':
      return { n: def.n, rank: `rank.${def.n}`, have: `rank.${rankOf(s, ctx)}` };
    case 'stock':
      return { n: def.n, good: `good.${def.good}`, have: Math.floor(s.stock[def.good]) };
    case 'foodDays':
    case 'fields':
      return { n: def.n };
    case 'surviveYears':
      return { n: def.n, have: Math.min(def.n, Math.floor(s.day / K.daysPerYear)) };
    case 'maat':
      return { n: def.n, days: def.days, have: Math.max(0, g?.count ?? 0) };
    case 'monument':
      return { name: `b.${def.b}` };
    case 'homes':
      return { n: def.n, level: def.level, have: homesAtLevel(s, def.level) };
    case 'have':
      return { n: def.n, name: `b.${def.b}`, have: countBuilt(s, def.b) };
    case 'deliver':
      return { name: `req.${def.request}.title` };
    case 'discover':
      return { name: `disc.${def.d}` };
    case 'exports':
      return { n: def.n, have: Math.floor(s.trade.exported) };
    case 'noFamine':
      return { n: def.years, have: s.stats.yearsWithoutFamine };
    case 'before':
      return beforeArgs(s, ctx, def, g);
  }
}

/** A time limit around a goal adds its year; of two limits around one goal the earlier counts. */
function beforeArgs(
  s: GameState,
  ctx: SimContext,
  def: Extract<GoalDef, { k: 'before' }>,
  g: GoalState | undefined,
): Args {
  const inner = goalArgs(s, ctx, def.goal, g);
  const year = typeof inner.year === 'number' ? Math.min(inner.year, def.year) : def.year;
  return { ...inner, year };
}

/** A goal with a time limit has its own sentence for each kind of goal inside it. */
function goalKey(def: GoalDef): string {
  if (def.k !== 'before') return `goal.${def.k}`;
  return def.goal.k === 'before' ? goalKey(def.goal) : `goal.before.${def.goal.k}`;
}

function goalView(
  s: GameState,
  ctx: SimContext,
  def: GoalDef,
  g: GoalState | undefined,
  mastery: boolean,
): GoalView {
  const done = g?.done ?? false;
  const failed = g !== undefined && goalFailed(g);
  const tone = done ? 'good' : failed ? 'bad' : 'plain';
  return {
    line: { key: goalKey(def), args: goalArgs(s, ctx, def, g), tone },
    done,
    failed,
    progress: done ? 1 : Math.min(1, Math.max(0, g?.progress ?? 0)),
    mastery,
  };
}

/** The mission's goals, then its mastery goals. */
export function goalViews(s: GameState, ctx: SimContext): GoalView[] {
  return [
    ...ctx.mission.goals.map((def, i) => goalView(s, ctx, def, s.goals[i], false)),
    ...ctx.mission.mastery.map((def, i) => goalView(s, ctx, def, s.mastery[i], true)),
  ];
}

// ---------------------------------------------------------------- knowledge

/**
 * Discoveries to list: what was known before the mission's own list begins (in table order), then
 * what the mission offers, in the mission's order.
 */
function discoveryList(s: GameState, ctx: SimContext): DiscoveryId[] {
  const offered = ctx.mission.allowed.discoveries;
  const all = Object.keys(ctx.content.discoveries) as DiscoveryId[];
  return [...all.filter((d) => knows(s, d) && !offered.includes(d)), ...offered];
}

export function knowledgeView(s: GameState, ctx: SimContext): KnowledgeView {
  const offered = ctx.mission.allowed.discoveries;
  return {
    points: s.knowledge.points,
    perDay: knowledgePerDay(s, ctx),
    items: discoveryList(s, ctx).map((id) => ({
      id,
      cost: ctx.content.discoveries[id].cost,
      known: knows(s, id),
      offered: offered.includes(id),
      ready: checkResearch(s, ctx, id).ok,
      needs: [...ctx.content.discoveries[id].needs],
    })),
    admin: { load: adminLoadOf(s, ctx), capacity: adminCapacityOf(s, ctx) },
  };
}

// ---------------------------------------------------------------- trade

function priceList(
  goods: PartnerDef['sells'],
  price: (good: GoodId) => number,
): { good: GoodId; price: number }[] {
  return goodsList(goods).map(([good]) => ({ good, price: round2(price(good)) }));
}

/** Why a partner does not call, the lasting cause first: no dock, boats not known, the dock not staffed. */
function partnerClosed(s: GameState, p: PartnerDef): PartnerClosed | null {
  if (partnerOpen(s, p)) return null;
  if (!hasDock(s)) return 'noDock';
  if (p.needsDiscovery !== undefined && !knows(s, p.needsDiscovery)) return 'needsDiscovery';
  return 'dockIdle';
}

function partnerView(s: GameState, ctx: SimContext, p: PartnerDef): TradeView['partners'][number] {
  const closed = partnerClosed(s, p);
  return {
    id: p.id,
    open: closed === null,
    closed,
    needs: closed === 'needsDiscovery' ? (p.needsDiscovery ?? null) : null,
    nextVisit: daysToVisit(s, p),
    sells: priceList(p.sells, (good) => buyPrice(s, ctx, p, good)),
    buys: priceList(p.buys, (good) => sellPrice(s, ctx, p, good)),
  };
}

function expeditionView(s: GameState, ctx: SimContext, e: ExpeditionDef): TradeView['expeditions'][number] {
  const verdict = checkExpedition(s, ctx, e.id);
  return {
    id: e.id,
    open: verdict.ok,
    why: verdict.why,
    ...(verdict.why === 'busy' ? { busyWith: expeditionBusyWith(s, e.id) } : {}),
    days: e.days,
    workers: e.workers,
    rations: e.rations,
    cost: goodsList(e.cost).map(([good, n]) => ({ good, n })),
    returns: goodsList(e.returns).map(([good, n]) => ({ good, n })),
    daysLeft: expeditionAway(s, e.id)?.daysLeft ?? -1,
  };
}

export function tradeView(s: GameState, ctx: SimContext): TradeView {
  return {
    deben: Math.floor(s.trade.deben),
    hasDock: hasDock(s),
    partners: ctx.mission.partners.map((p) => partnerView(s, ctx, p)),
    orders: s.trade.orders.map((o) => ({ ...o })),
    hasOffice: hasOffice(s),
    expeditions: ctx.mission.expeditions.map((e) => expeditionView(s, ctx, e)),
  };
}

// ---------------------------------------------------------------- the record: past floods and the log

const BAND_LOW_UNDER = 12;
const BAND_HIGH_OVER = 16;
/** From this many cubits a flood is a good one (gladness and better). */
const BAND_GOOD_FROM = 14;

/** The name of a flood's height on the game's scale: its whole cubits decide. */
export function floodBand(peak: number): FloodBand {
  const cubits = Math.floor(peak + 1e-9);
  if (cubits < BAND_LOW_UNDER) return 'low';
  if (cubits > BAND_HIGH_OVER) return 'high';
  return cubits as FloodBand;
}

function pastFlood(year: number, peak: number): PastFlood {
  const band = floodBand(peak);
  const tone = band === 'low' || band === 'high' ? 'bad' : band >= BAND_GOOD_FROM ? 'good' : 'warn';
  return { year, peak, band, tone };
}

/** True once this year's flood has reached its peak, so that its height is no longer a secret. */
function peakKnown(s: GameState): boolean {
  return dayOfYear(s.day) >= K.riseEnd;
}

/**
 * The floods so far, oldest first: one for each year that has ended, and this year's once its peak
 * has been reached (a mission that begins after the flood has its first report instead).
 */
export function floodRecord(s: GameState, _ctx: SimContext): PastFlood[] {
  const floods = s.flood.history.map((peak, i) => pastFlood(i + 1, peak));
  const year = yearOf(s.day);
  if (floods.length >= year) return floods;
  const report = s.flood.lastReport;
  if (peakKnown(s)) floods.push(pastFlood(year, s.flood.peak));
  else if (report && report.year === year) floods.push(pastFlood(year, report.peak));
  return floods;
}

/** The newest `limit` events, newest first, and how many older ones the game still remembers. */
export function logView(s: GameState, _ctx: SimContext, limit = 60): LogView {
  const log = s.events.log;
  const shown = Math.max(0, Math.floor(limit));
  const entries = (shown > 0 ? log.slice(-shown) : [])
    .reverse()
    .map((entry) => ({ date: dateView(entry.day), line: lineOf(entry.key, entry.args) }));
  return { entries, older: Math.max(0, log.length - entries.length) };
}

function lineOf(key: string, args: Args | undefined): Line {
  return args ? { key, args: { ...args } } : { key };
}

// ---------------------------------------------------------------- decision cards

/** One line for a number that can go either way, with a key for each direction. */
function signedLine(n: number | undefined, up: string, down: string): Line[] {
  if (!n) return [];
  return [{ key: n > 0 ? up : down, args: { n: Math.abs(n) }, tone: n > 0 ? 'good' : 'bad' }];
}

/** What a choice costs and gives, costs first. A cost the stores cannot cover is marked as trouble. */
function effectLines(s: GameState, opt: CardOptionDef): Line[] {
  const lines: Line[] = [];
  for (const [good, n] of goodsList(opt.cost)) {
    const short = s.stock[good] + 1e-9 < n;
    lines.push({ key: 'line.card.cost', args: { n, good: `good.${good}` }, tone: short ? 'bad' : 'warn' });
  }
  if (opt.deben !== undefined && opt.deben < 0) {
    const short = s.trade.deben + opt.deben < 0;
    lines.push({ key: 'line.card.debenCost', args: { n: -opt.deben }, tone: short ? 'bad' : 'warn' });
  }
  for (const [good, n] of goodsList(opt.goods)) {
    lines.push({ key: 'line.card.gain', args: { n, good: `good.${good}` }, tone: 'good' });
  }
  if (opt.deben !== undefined && opt.deben > 0) {
    lines.push({ key: 'line.card.debenGain', args: { n: opt.deben }, tone: 'good' });
  }
  lines.push(...signedLine(opt.maat, 'line.card.maatUp', 'line.card.maatDown'));
  lines.push(...signedLine(opt.people, 'line.card.peopleCome', 'line.card.peopleLeave'));
  lines.push(...signedLine(opt.knowledge, 'line.card.knowledgeUp', 'line.card.knowledgeDown'));
  if (lines.length === 0) lines.push({ key: 'line.card.nothing', tone: 'plain' });
  return lines;
}

/** The card waiting for a decision, or null. */
export function cardView(s: GameState, ctx: SimContext): CardView | null {
  const head = s.events.cards[0];
  const def = head ? cardDef(ctx, head.id) : undefined;
  if (!head || !def) return null;
  return {
    uid: head.uid,
    id: head.id,
    options: def.options.map((opt, i) => ({
      key: opt.key,
      possible: cardOptionPossible(s, def, i),
      effects: effectLines(s, opt),
    })),
  };
}

// ---------------------------------------------------------------- requests and the tutorial

/** Every request so far, in the order they arrived; open ones show the days left. */
export function requestViews(s: GameState, _ctx: SimContext): RequestView[] {
  return s.events.requests.map((r) => ({
    id: r.id,
    good: r.good,
    n: r.n,
    have: Math.floor(s.stock[r.good]),
    daysLeft: r.state === 'open' ? Math.max(0, r.dueDay - s.day) : 0,
    state: r.state,
  }));
}

export function tutorialView(s: GameState, ctx: SimContext): TutorialView | null {
  const steps = ctx.mission.tutorial;
  const step = s.tutorial >= 0 ? steps?.[s.tutorial] : undefined;
  if (!steps || !step) return null;
  return {
    step: s.tutorial,
    steps: steps.length,
    id: step.id,
    point: step.point ?? null,
    tap: tutorialNeedsTap(step),
  };
}
