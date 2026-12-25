// SPDX-License-Identifier: GPL-3.0-or-later
//
// Trade and expeditions (technical design 5.12).
//
// River traders call at the dock at fixed intervals and work through the player's standing orders:
// first they buy what the settlement has above the level it wants to keep, then they sell what it has
// asked for. Nothing is paid in coin; values are reckoned in deben, a weight of metal. State
// expeditions take workers, rations and gear away for a season or more and come back with goods.
import { DIFF_INDEX, K } from './constants';
import { addStock, hasGoods, madeFoodRoom, storeUsed, takeGoods, takeStock } from './economy';
import { giveGoods, goodsList, logEvent, no, yes } from './events';
import { knows } from './knowledge';
import { stageReached } from './monuments';
import { rand } from './rng';
import type {
  Command,
  ExpeditionDef,
  ExpeditionRun,
  GameState,
  GoodId,
  PartnerDef,
  SimContext,
  TradeOrder,
  Verdict,
} from './types';

type OrderCommand = Extract<Command, { t: 'order' }>;

/** Better prices, both selling and buying, once weights and measures are known. */
const WEIGHTS_EDGE = 0.1;
/** Plank boats carry half as much again as boats of bundled reeds. */
const PLANK_BOATS_LOAD = 1.5;
/** Return of an expedition that went badly, as a share of the full cargo. */
const POOR_RETURN = 0.5;
/** Rounding slack when counting whole units out of fractional stores and budgets. */
const EPS = 1e-9;

// ---------------------------------------------------------------- partners and prices

export function partnerDef(ctx: SimContext, id: string): PartnerDef | undefined {
  return ctx.mission.partners.find((p) => p.id === id);
}

/** True once a dock stands finished, whether or not it is staffed today. */
export function hasDock(s: GameState): boolean {
  return s.buildings.some((b) => b.type === 'dock' && b.built >= 1);
}

function hasActiveDock(s: GameState): boolean {
  return s.buildings.some((b) => b.type === 'dock' && b.built >= 1 && b.active);
}

/** A partner calls only at a working dock, and only once the boats it needs are known. */
export function partnerOpen(s: GameState, partner: PartnerDef): boolean {
  return hasActiveDock(s) && (partner.needsDiscovery === undefined || knows(s, partner.needsDiscovery));
}

/** Deben the partner pays for one unit, or 0 if it does not buy the good. */
export function sellPrice(s: GameState, ctx: SimContext, partner: PartnerDef, good: GoodId): number {
  const multiplier = partner.buys[good];
  if (multiplier === undefined) return 0;
  return ctx.content.goods[good].value * multiplier * (knows(s, 'weights') ? 1 + WEIGHTS_EDGE : 1);
}

/** Deben the partner asks for one unit, or 0 if it does not sell the good. */
export function buyPrice(s: GameState, ctx: SimContext, partner: PartnerDef, good: GoodId): number {
  const multiplier = partner.sells[good];
  if (multiplier === undefined) return 0;
  return ctx.content.goods[good].value * multiplier * (knows(s, 'weights') ? 1 - WEIGHTS_EDGE : 1);
}

/** The most, in deben, that can change hands in one visit: sales and purchases together. */
export function visitBudget(s: GameState, partner: PartnerDef): number {
  return partner.capacity * (knows(s, 'plankBoats') ? PLANK_BOATS_LOAD : 1);
}

/** Days until the partner next calls, or -1 while it does not call at all. */
export function daysToVisit(s: GameState, partner: PartnerDef): number {
  if (!partnerOpen(s, partner)) return -1;
  const due: number | undefined = s.trade.nextVisit[partner.id];
  return due === undefined ? partner.every : Math.max(0, due - s.day);
}

// ---------------------------------------------------------------- a visit

function ordersFor(s: GameState, partner: PartnerDef, mode: TradeOrder['mode']): TradeOrder[] {
  return s.trade.orders.filter((o) => o.partner === partner.id && o.mode === mode);
}

/** Whole units only: a trader does not take part of a jar or of a block. */
function wholeUnits(...limits: number[]): number {
  return Math.max(0, Math.floor(Math.min(...limits) + EPS));
}

/** Sells everything above the level to keep, as far as the budget goes. Returns the deben earned. */
function sellTo(s: GameState, ctx: SimContext, partner: PartnerDef, budget: number): number {
  let earned = 0;
  for (const order of ordersFor(s, partner, 'export')) {
    const price = sellPrice(s, ctx, partner, order.good);
    if (price <= 0) continue;
    const units = wholeUnits(s.stock[order.good] - order.amount, (budget - earned) / price);
    if (units <= 0) continue;
    takeStock(s, order.good, units);
    order.done += units;
    earned += units * price;
  }
  s.trade.deben += earned;
  s.trade.exported += earned;
  return earned;
}

/** Buys up to each order's yearly amount, as far as deben, budget and store room go. Returns the deben spent. */
function buyFrom(s: GameState, ctx: SimContext, partner: PartnerDef, budget: number): number {
  let spent = 0;
  for (const order of ordersFor(s, partner, 'import')) {
    const price = buyPrice(s, ctx, partner, order.good);
    if (price <= 0) continue;
    const cls = ctx.content.goods[order.good].store;
    const units = wholeUnits(
      order.amount - order.done,
      (s.trade.deben - spent) / price,
      (budget - spent) / price,
      s.capacity[cls] - storeUsed(s, ctx, cls),
      // A made food is bought only up to its share of the food stores, like one made at home.
      madeFoodRoom(s, ctx, order.good),
    );
    if (units <= 0) continue;
    const added = addStock(s, ctx, order.good, units);
    order.done += added;
    spent += added * price;
  }
  s.trade.deben = Math.max(0, s.trade.deben - spent);
  return spent;
}

/** A sum in deben for the log: whole, and never shown as nothing when something changed hands. */
function logDeben(value: number): number {
  return Math.max(1, Math.round(value));
}

function logVisit(s: GameState, partner: PartnerDef, sold: number, bought: number): void {
  const name = `partner.${partner.id}`;
  if (sold > 0 && bought > 0) {
    logEvent(s, 'log.trade', { name, sold: logDeben(sold), bought: logDeben(bought) });
  } else if (sold > 0) logEvent(s, 'log.tradeSold', { name, sold: logDeben(sold) });
  else if (bought > 0) logEvent(s, 'log.tradeBought', { name, bought: logDeben(bought) });
  else logEvent(s, 'log.tradeNone', { name });
}

function visit(s: GameState, ctx: SimContext, partner: PartnerDef): void {
  // A call with no orders standing is not worth a line in the log.
  if (!s.trade.orders.some((o) => o.partner === partner.id)) return;
  const budget = visitBudget(s, partner);
  const sold = sellTo(s, ctx, partner, budget);
  const bought = buyFrom(s, ctx, partner, budget - sold);
  logVisit(s, partner, sold, bought);
}

/**
 * The first call comes one interval after the partner can first reach a working dock. A call that
 * falls due while the dock is out of use is made on the first day it works again.
 */
function updateVisits(s: GameState, ctx: SimContext): void {
  for (const partner of ctx.mission.partners) {
    if (!partnerOpen(s, partner)) continue;
    const due: number | undefined = s.trade.nextVisit[partner.id];
    if (due === undefined) {
      s.trade.nextVisit[partner.id] = s.day + partner.every;
    } else if (s.day >= due) {
      visit(s, ctx, partner);
      s.trade.nextVisit[partner.id] = s.day + partner.every;
    }
  }
}

// ---------------------------------------------------------------- standing orders

function findOrder(s: GameState, partner: string, good: GoodId): TradeOrder | undefined {
  return s.trade.orders.find((o) => o.partner === partner && o.good === good);
}

/** Can this standing order be set (or, with mode 'none', taken away)? */
export function checkOrder(s: GameState, ctx: SimContext, cmd: OrderCommand): Verdict {
  const partner = partnerDef(ctx, cmd.partner);
  if (!partner || !ctx.content.goods[cmd.good]) return no('unknown');
  if (cmd.mode === 'none') return yes();
  if (!Number.isFinite(cmd.amount) || cmd.amount < 0) return no('unknown');
  if (!hasDock(s)) return no('noDock');
  if (partner.needsDiscovery !== undefined && !knows(s, partner.needsDiscovery)) return no('needsDiscovery');
  const offered = cmd.mode === 'export' ? partner.buys[cmd.good] : partner.sells[cmd.good];
  return offered === undefined ? no('notAllowed') : yes();
}

/**
 * Sets the one standing order for a partner and a good. An order that keeps its direction keeps this
 * year's count, so changing the amount does not start the year's allowance again.
 */
export function setOrder(s: GameState, ctx: SimContext, cmd: OrderCommand): Verdict {
  const verdict = checkOrder(s, ctx, cmd);
  if (!verdict.ok) return verdict;
  const old = findOrder(s, cmd.partner, cmd.good);
  if (cmd.mode === 'none') {
    s.trade.orders = s.trade.orders.filter((o) => o !== old);
    return verdict;
  }
  const amount = Math.floor(cmd.amount);
  if (old) {
    if (old.mode !== cmd.mode) old.done = 0;
    old.mode = cmd.mode;
    old.amount = amount;
  } else s.trade.orders.push({ partner: cmd.partner, good: cmd.good, mode: cmd.mode, amount, done: 0 });
  return verdict;
}

// ---------------------------------------------------------------- expeditions

export function expeditionDef(ctx: SimContext, dest: string): ExpeditionDef | undefined {
  return ctx.mission.expeditions.find((e) => e.id === dest);
}

export function hasOffice(s: GameState): boolean {
  return s.buildings.some((b) => b.type === 'expeditionOffice' && b.built >= 1);
}

/**
 * What homes leave in the stores for the king's journeys while his office stands: the cost of the
 * dearest one that could be sent and is not away. Without this every home that improved took the wood
 * as it was cut, and the twenty that the boats to Abu cost did not gather for a year; the player had
 * no way to say that they should wait.
 */
export function goodsKeptForJourneys(s: GameState, ctx: SimContext): Partial<Record<GoodId, number>> {
  const kept: Partial<Record<GoodId, number>> = {};
  if (!hasOffice(s)) return kept;
  for (const def of ctx.mission.expeditions) {
    if (expeditionAway(s, def.id)) continue;
    if (def.needsDiscovery !== undefined && !knows(s, def.needsDiscovery)) continue;
    for (const [good, n] of goodsList(def.cost)) kept[good] = Math.max(kept[good] ?? 0, n);
  }
  return kept;
}

/** The expedition to a place that is away now, if any. */
export function expeditionAway(s: GameState, dest: string): ExpeditionRun | undefined {
  return s.trade.expeditions.find((e) => e.dest === dest);
}

/**
 * Workers who can be sent away today: those with nothing to do and those at the great works. Both an
 * expedition and a great work are service to the state, so a crew can be moved from one to the other;
 * without this a town busy with its monument could never send anyone.
 */
export function handsForExpedition(s: GameState): number {
  return Math.max(0, s.labour.free) + Math.max(0, s.labour.worksHands);
}

/** Chance that an expedition comes back with half its cargo, at this game's difficulty. */
export function poorChance(s: GameState, def: ExpeditionDef): number {
  return Math.min(1, Math.max(0, def.risk * K.diffFloodSpread[DIFF_INDEX[s.difficulty]]));
}

/** Can this expedition set out today? `busy` means it is already away or too few workers are free. */
export function checkExpedition(s: GameState, ctx: SimContext, dest: string): Verdict {
  const def = expeditionDef(ctx, dest);
  if (!def) return no('unknown');
  if (!hasOffice(s)) return no('noOffice');
  if (def.needsDiscovery !== undefined && !knows(s, def.needsDiscovery)) return no('needsDiscovery');
  if (def.needsStage && !stageReached(s, ctx, def.needsStage.b, def.needsStage.stage))
    return no('needsStage');
  if (expeditionAway(s, dest)) return no('busy');
  if (handsForExpedition(s) + EPS < def.workers) return no('busy');
  if (!hasGoods(s, { ...def.cost, rations: def.rations + (def.cost.rations ?? 0) })) return no('noGoods');
  return yes();
}

/**
 * The workers leave at once: today's count of free hands (and, after it, of hands at the great works)
 * falls now, so a second expedition ordered the same day cannot count the same people again.
 */
function sendWorkers(s: GameState, n: number): void {
  const l = s.labour;
  const fromFree = Math.min(Math.max(0, l.free), n);
  const fromWorks = Math.min(Math.max(0, l.worksHands), n - fromFree);
  l.free -= fromFree;
  l.worksHands -= fromWorks;
  l.assigned.works = Math.max(0, l.assigned.works - fromWorks);
  l.workers = Math.max(0, l.workers - n);
}

/** Commits workers, rations and gear. How the journey will go is settled now, not on the way home. */
export function startExpedition(s: GameState, ctx: SimContext, dest: string): Verdict {
  const verdict = checkExpedition(s, ctx, dest);
  const def = expeditionDef(ctx, dest);
  if (!verdict.ok || !def) return verdict;
  takeGoods(s, { ...def.cost, rations: def.rations + (def.cost.rations ?? 0) });
  sendWorkers(s, def.workers);
  const outcome = rand(s) < poorChance(s, def) ? POOR_RETURN : 1;
  s.trade.expeditions.push({ dest, daysLeft: def.days, workers: def.workers, outcome });
  logEvent(s, 'log.expeditionOut', { name: `exp.${dest}`, n: def.workers, days: def.days });
  return verdict;
}

/** What an expedition brings home for a given outcome, in whole units. */
export function expeditionCargo(def: ExpeditionDef, outcome: number): [GoodId, number][] {
  return goodsList(def.returns).map(([good, n]) => [good, Math.round(n * outcome)]);
}

function comeHome(s: GameState, ctx: SimContext, run: ExpeditionRun): void {
  const def = expeditionDef(ctx, run.dest);
  // The destination can be missing only if the mission table changed under an old save.
  if (!def) return;
  const cargo = expeditionCargo(def, run.outcome);
  giveGoods(s, Object.fromEntries(cargo));
  logEvent(s, run.outcome < 1 ? 'log.expeditionPoor' : 'log.expeditionBack', { name: `exp.${run.dest}` });
  for (const [good, n] of cargo) logEvent(s, 'log.cargo', { n, good: `good.${good}` });
}

function updateExpeditions(s: GameState, ctx: SimContext): void {
  for (const run of s.trade.expeditions) {
    run.daysLeft -= 1;
    if (run.daysLeft <= 0) comeHome(s, ctx, run);
  }
  s.trade.expeditions = s.trade.expeditions.filter((run) => run.daysLeft > 0);
}

// ---------------------------------------------------------------- the daily step

export function updateTrade(s: GameState, ctx: SimContext): void {
  updateVisits(s, ctx);
  updateExpeditions(s, ctx);
}

/** Workers away on expeditions today. */
export function workersAway(s: GameState): number {
  let n = 0;
  for (const e of s.trade.expeditions) n += e.workers;
  return n;
}

/** New-year bookkeeping: yearly order counters start again. */
export function newYearTrade(s: GameState): void {
  for (const o of s.trade.orders) o.done = 0;
}
