// SPDX-License-Identifier: GPL-3.0-or-later
//
// Requests, decision cards, alerts, the log and the tutorial (technical design 5.13).
//
// This file imports none of the other world modules (ma'at, knowledge, trade, great works, goals), so
// each of them can write to the log through it without an import cycle. That is why the ma'at changes
// of requests and cards are pushed here directly instead of through maat.addMaatMod.
import { NEED_ORDER } from '../content/houses';
import { dayOfYear, seasonOf, yearOf } from './calendar';
import { K } from './constants';
import { foodDays, hasGoods, storeUsed, takeStock } from './economy';
import { declineWarningDays, NEED_BIT, needsMask } from './needs';
import { inReach, reachFactor, reachOfBuilding } from './pathing';
import { hash01, rand, randInt } from './rng';
import {
  type ActiveRequest,
  type Alert,
  type AlertKind,
  type Building,
  type BuildingId,
  type CardDef,
  type CardOptionDef,
  Crop,
  Feature,
  type GameState,
  type GoodId,
  type NeedId,
  type PaintTool,
  type RequestDef,
  type SimContext,
  type StoreClass,
  type TutorialStepDef,
  type Verdict,
  type Why,
} from './types';

type Goods = Partial<Record<GoodId, number>>;

/** Days a ma'at change from a request or a card lasts. */
export const EVENT_MAAT_DAYS = 120;

const LOG_MAX = 100;
const ALERT_MAX = 6;
const STORE_CLASSES: readonly StoreClass[] = ['food', 'goods', 'bulk'];

// ---------------------------------------------------------------- small shared helpers

export function yes(): Verdict {
  return { ok: true, why: 'ok' };
}

export function no(why: Why): Verdict {
  return { ok: false, why };
}

/** The goods of a cost or a reward as pairs, in the order they were written. */
export function goodsList(goods: Goods | undefined): [GoodId, number][] {
  return goods ? (Object.entries(goods) as [GoodId, number][]) : [];
}

/** Finished buildings of one type. */
export function countBuilt(s: GameState, type: BuildingId): number {
  let n = 0;
  for (const b of s.buildings) if (b.type === type && b.built >= 1) n += 1;
  return n;
}

/**
 * Adds goods in full. Gifts, rewards and expedition cargoes are not turned away at the door; whatever
 * is beyond the room in the stores wastes away under the usual rule for overfull stores.
 */
export function giveGoods(s: GameState, goods: Goods | undefined): void {
  for (const [good, n] of goodsList(goods)) s.stock[good] += Math.max(0, n);
}

/** The tile in the middle of a building, for alerts that point at it. */
function centreTile(s: GameState, b: Building): number {
  return (b.y + (b.h >> 1)) * s.map.w + b.x + (b.w >> 1);
}

function eventMaat(s: GameState, amount: number): void {
  s.maat.mods.push({ amount, days: EVENT_MAAT_DAYS });
}

// ---------------------------------------------------------------- the log

/** Adds a line to the log (kept to the last 100). */
export function logEvent(s: GameState, key: string, args?: Record<string, string | number>): void {
  s.events.log.push({ day: s.day, key, args });
  if (s.events.log.length > LOG_MAX) s.events.log.splice(0, s.events.log.length - LOG_MAX);
}

// ---------------------------------------------------------------- requests

function updateRequests(s: GameState, ctx: SimContext): void {
  for (const def of ctx.mission.requests) {
    if (s.day >= def.day && !s.events.requests.some((r) => r.id === def.id)) openRequest(s, def);
  }
  for (const r of s.events.requests) {
    if (r.state === 'open' && s.day > r.dueDay) missRequest(s, ctx, r);
  }
}

function openRequest(s: GameState, def: RequestDef): void {
  s.events.requests.push({
    id: def.id,
    good: def.good,
    n: def.n,
    dueDay: s.day + def.days,
    state: 'open',
  });
  logEvent(s, 'log.request', {
    name: `req.${def.id}.title`,
    n: def.n,
    good: `good.${def.good}`,
    days: def.days,
  });
}

function missRequest(s: GameState, ctx: SimContext, r: ActiveRequest): void {
  r.state = 'missed';
  const penalty = ctx.mission.requests.find((d) => d.id === r.id)?.penalty.maat ?? 0;
  // Mission tables may write the penalty as 5 or as -5; either way it lowers ma'at.
  if (penalty !== 0) eventMaat(s, -Math.abs(penalty));
  logEvent(s, 'log.requestMissed', { name: `req.${r.id}.title` });
}

/** Can the goods for this request be handed over now? */
export function checkRequest(s: GameState, id: string): Verdict {
  const r = s.events.requests.find((x) => x.id === id);
  if (r?.state !== 'open') return no('unknown');
  return s.stock[r.good] + 1e-9 >= r.n ? yes() : no('noGoods');
}

/** Hands the goods over and pays out the reward. */
export function meetRequest(s: GameState, ctx: SimContext, id: string): Verdict {
  const verdict = checkRequest(s, id);
  const r = s.events.requests.find((x) => x.id === id);
  if (!verdict.ok || !r) return verdict;
  takeStock(s, r.good, r.n);
  r.state = 'met';
  const reward = ctx.mission.requests.find((d) => d.id === id)?.reward;
  if (reward?.maat) eventMaat(s, reward.maat);
  s.trade.deben += Math.max(0, reward?.deben ?? 0);
  giveGoods(s, reward?.goods);
  logEvent(s, 'log.requestMet', { name: `req.${id}.title` });
  return verdict;
}

// ---------------------------------------------------------------- decision cards

/** Every card that can turn up in this mission: the mission's own first, then the common ones. */
export function cardDefs(ctx: SimContext): CardDef[] {
  const out: CardDef[] = [];
  for (const def of [...ctx.mission.cards, ...ctx.content.cards]) {
    if (!out.some((d) => d.id === def.id)) out.push(def);
  }
  return out;
}

export function cardDef(ctx: SimContext, id: string): CardDef | undefined {
  return cardDefs(ctx).find((d) => d.id === id);
}

function seenKey(id: string): string {
  return `seen.${id}`;
}

function updateCards(s: GameState, ctx: SimContext): void {
  const defs = cardDefs(ctx);
  // A card whose definition has gone (an old save, a changed table) must not block the queue.
  s.events.cards = s.events.cards.filter((c) => defs.some((d) => d.id === c.id));
  const year = yearOf(s.day);
  const drawnFor: number | undefined = s.acc.cardYear;
  if (drawnFor !== year) {
    // One draw at new year fixes, for every chance card, the day of the year on which it is tested.
    s.acc.cardYear = year;
    s.acc.cardSeed = randInt(s, 0x40000000);
  }
  const seed = s.acc.cardSeed ?? 0;
  defs.forEach((def, i) => {
    if (cardDue(s, def, i, seed)) queueCard(s, def.id);
  });
}

function cardDue(s: GameState, def: CardDef, index: number, seed: number): boolean {
  if (def.minYear !== undefined && yearOf(s.day) < def.minYear) return false;
  if (def.day !== undefined && s.day < def.day) return false;
  if (def.needsBuilding && countBuilt(s, def.needsBuilding) === 0) return false;
  if (def.chance === undefined) {
    return def.day !== undefined && s.events.flags[seenKey(def.id)] === undefined;
  }
  if (dayOfYear(s.day) !== Math.floor(hash01(seed, index, 7) * K.daysPerYear)) return false;
  if (s.events.cards.some((c) => c.id === def.id)) return false;
  return rand(s) < def.chance;
}

function queueCard(s: GameState, id: string): void {
  s.events.cards.push({ uid: s.events.nextUid, id, day: s.day });
  s.events.nextUid += 1;
  s.events.flags[seenKey(id)] = s.day;
  if (s.events.cards.length === 1) s.fx.push({ k: 'card' });
}

/** True if the stores and the treasury can pay for this choice. */
function canPay(s: GameState, opt: CardOptionDef): boolean {
  const deben = opt.deben ?? 0;
  return hasGoods(s, opt.cost ?? {}) && (deben >= 0 || s.trade.deben + deben >= 0);
}

/** Can this choice be taken? A choice whose cost cannot be paid is not possible. */
export function cardOptionPossible(s: GameState, def: CardDef, index: number): boolean {
  const opt = def.options[index];
  if (!opt) return false;
  if (canPay(s, opt)) return true;
  // A card nobody can afford to answer would hold up every later card, so the last choice stays open.
  return index === def.options.length - 1 && !def.options.some((o) => canPay(s, o));
}

export function checkCard(s: GameState, ctx: SimContext, uid: number, option: number): Verdict {
  const head = s.events.cards[0];
  if (!head || head.uid !== uid) return no('unknown');
  const def = cardDef(ctx, head.id);
  if (!def?.options[option]) return no('unknown');
  return cardOptionPossible(s, def, option) ? yes() : no('noGoods');
}

/** Applies the chosen option of the waiting card and brings up the next card, if any. */
export function answerCard(s: GameState, ctx: SimContext, uid: number, option: number): Verdict {
  const verdict = checkCard(s, ctx, uid, option);
  const head = s.events.cards[0];
  const opt = head ? cardDef(ctx, head.id)?.options[option] : undefined;
  if (!verdict.ok || !head || !opt) return verdict;
  applyOption(s, ctx, opt);
  s.events.cards.shift();
  logEvent(s, 'log.card', { title: `card.${head.id}.title`, choice: opt.key });
  if (s.events.cards.length > 0) s.fx.push({ k: 'card' });
  return verdict;
}

function applyOption(s: GameState, ctx: SimContext, opt: CardOptionDef): void {
  // takeStock takes what there is, which matters only for the last-resort choice (cardOptionPossible).
  for (const [good, n] of goodsList(opt.cost)) takeStock(s, good, n);
  s.trade.deben = Math.max(0, s.trade.deben + (opt.deben ?? 0));
  if (opt.maat) eventMaat(s, opt.maat);
  giveGoods(s, opt.goods);
  if (opt.people) changePeople(s, ctx, opt.people);
  s.knowledge.points = Math.max(0, s.knowledge.points + (opt.knowledge ?? 0));
  if (opt.flag) s.events.flags[opt.flag] = (s.events.flags[opt.flag] ?? 0) + 1;
}

function changePeople(s: GameState, ctx: SimContext, n: number): void {
  if (n > 0) settlePeople(s, ctx, Math.round(n));
  else removePeople(s, Math.round(-n));
}

/** Newcomers take the free places in finished homes; those who find none wait without a home. */
function settlePeople(s: GameState, ctx: SimContext, n: number): void {
  let left = n;
  for (const b of s.buildings) {
    if (left <= 0) break;
    if (b.type !== 'house' || b.built < 1) continue;
    const capacity = ctx.content.houseLevels[(b.level ?? 1) - 1]?.capacity ?? 0;
    const move = Math.min(left, Math.max(0, capacity - (b.people ?? 0)));
    b.people = (b.people ?? 0) + move;
    s.people += move;
    left -= move;
  }
  s.homeless += left;
}

/** People leave: those without a home first, then from the newest homes. */
function removePeople(s: GameState, n: number): void {
  const fromStreet = Math.min(s.homeless, n);
  s.homeless -= fromStreet;
  let left = n - fromStreet;
  for (let i = s.buildings.length - 1; i >= 0 && left > 0; i--) {
    const b = s.buildings[i];
    if (b?.type !== 'house') continue;
    const move = Math.min(left, b.people ?? 0);
    b.people = (b.people ?? 0) - move;
    s.people -= move;
    left -= move;
  }
}

// ---------------------------------------------------------------- tutorial

/** True if the step waits for the player's tap rather than for something in the settlement. */
export function tutorialNeedsTap(step: TutorialStepDef): boolean {
  // Erasing leaves nothing behind to count, so such a step can only be acknowledged.
  return step.done.k === 'tap' || (step.done.k === 'painted' && step.done.tool === 'erase');
}

function updateTutorial(s: GameState, ctx: SimContext): void {
  const steps = ctx.mission.tutorial;
  if (!steps || s.tutorial < 0) return;
  const step = steps[s.tutorial];
  if (!step) {
    s.tutorial = -1;
    return;
  }
  beginTutorial(s, steps);
  if (stepDone(s, step, s.tutorial)) advanceTutorial(s, steps);
}

/**
 * Notes what the settlement already had when the tutorial began. A step such as "build two homes"
 * would otherwise be met by the homes every mission starts with, before the player has done anything.
 */
function beginTutorial(s: GameState, steps: readonly TutorialStepDef[]): void {
  const begun: number | undefined = s.acc.tutDay;
  if (begun !== undefined) return;
  s.acc.tutDay = s.day;
  steps.forEach((step, i) => {
    const d = step.done;
    if (d.k === 'built') s.acc[`tut.${i}`] = countBuilt(s, d.b);
    if (d.k === 'placed') s.acc[`tut.${i}`] = countPlaced(s, d.b);
    if (d.k === 'painted') s.acc[`tut.${i}`] = countPainted(s, d.tool);
  });
}

function advanceTutorial(s: GameState, steps: readonly TutorialStepDef[]): void {
  s.tutorial = s.tutorial + 1 < steps.length ? s.tutorial + 1 : -1;
  s.acc.tutDay = s.day;
}

/**
 * How many are needed in all: the number asked for, or that many more if the settlement had as many
 * before the tutorial began.
 */
function needed(asked: number, before: number): number {
  return asked > before ? asked : before + asked;
}

/** Buildings of one type that stand or are set out: sites count as much as finished ones. */
function countPlaced(s: GameState, type: BuildingId): number {
  let n = 0;
  for (const b of s.buildings) if (b.type === type) n += 1;
  return n;
}

function stepDone(s: GameState, step: TutorialStepDef, index: number): boolean {
  const d = step.done;
  const before = s.acc[`tut.${index}`] ?? 0;
  switch (d.k) {
    case 'built':
      return countBuilt(s, d.b) >= needed(d.n, before);
    case 'placed':
      return countPlaced(s, d.b) >= needed(d.n, before);
    case 'painted':
      return d.tool !== 'erase' && countPainted(s, d.tool) >= needed(d.n, before);
    case 'day':
      // The same idea for time: a day number already past means "this many days from now".
      return s.day >= needed(d.n, s.acc.tutDay ?? s.day);
    case 'season':
      return seasonOf(s.day) === d.s;
    case 'stock':
      return s.stock[d.good] >= d.n;
    case 'tap':
      return false;
  }
}

/** Tiles carrying what a paint tool leaves behind; plans for dikes and canals count as painted. */
function countPainted(s: GameState, tool: PaintTool): number {
  const m = s.map;
  let n = 0;
  for (let i = 0; i < m.terrain.length; i++) {
    if (paintedWith(tool, m.feature[i] ?? 0, m.plan[i] ?? 0, m.crop[i] ?? 0)) n += 1;
  }
  return n;
}

function paintedWith(tool: PaintTool, feature: number, plan: number, crop: number): boolean {
  switch (tool) {
    case 'road':
      return feature === Feature.Road;
    case 'grain':
      return crop === Crop.Grain;
    case 'flax':
      return crop === Crop.Flax;
    case 'dike':
      return feature === Feature.Dike || plan === Feature.Dike;
    case 'canal':
      return feature === Feature.Canal || plan === Feature.Canal;
    case 'erase':
      return false;
  }
}

export function checkTutorialNext(s: GameState, ctx: SimContext): Verdict {
  const step = s.tutorial >= 0 ? ctx.mission.tutorial?.[s.tutorial] : undefined;
  return step && tutorialNeedsTap(step) ? yes() : no('unknown');
}

/** The player has read a step that waits for a tap. */
export function tutorialNext(s: GameState, ctx: SimContext): Verdict {
  const verdict = checkTutorialNext(s, ctx);
  const steps = ctx.mission.tutorial;
  if (!verdict.ok || !steps) return verdict;
  beginTutorial(s, steps);
  advanceTutorial(s, steps);
  return verdict;
}

// ---------------------------------------------------------------- alerts

/** How serious each alert is; the list shown is sorted by this, highest first. */
const SERIOUS = {
  hunger: 100,
  strike: 95,
  foodNearlyGone: 90,
  unpaidRations: 85,
  noWater: 80,
  homeless: 75,
  decline: 72,
  floodDamage: 70,
  requestDueSoon: 65,
  lowFood: 60,
  noStoreRoom: 50,
  noMaterials: 45,
  noWorkers: 40,
  request: 35,
  farFromStore: 20,
} as const;

/** Days of food below which the stores count as low, and as nearly gone. */
const LOW_FOOD_DAYS = 30;
const FOOD_NEARLY_GONE_DAYS = 10;
/** An open request is worth an alert in its last days, and is urgent in the very last. */
const REQUEST_ALERT_DAYS = 30;
const REQUEST_URGENT_DAYS = 10;
/** A store this full has no useful room left. */
const STORE_FULL_SHARE = 0.97;

interface Found {
  rank: number;
  alert: Alert;
}

class AlertList {
  readonly found: Found[] = [];

  add(rank: number, kind: AlertKind, n: number, tile = -1, need?: NeedId): void {
    const alert: Alert = { kind, tile, n };
    if (need !== undefined) alert.need = need;
    this.found.push({ rank, alert });
  }

  /** The most serious first; equal ranks keep the order in which they were found. */
  top(max: number): Alert[] {
    return this.found
      .map((f, i) => ({ f, i }))
      .sort((a, b) => b.f.rank - a.f.rank || a.i - b.i)
      .slice(0, max)
      .map((x) => x.f.alert);
  }
}

function rebuildAlerts(s: GameState, ctx: SimContext): void {
  const list = new AlertList();
  peopleAlerts(s, ctx, list);
  workAlerts(s, ctx, list);
  buildingAlerts(s, ctx, list);
  storeAlerts(s, ctx, list);
  requestAlerts(s, list);
  s.events.alerts = list.top(ALERT_MAX);
}

function peopleAlerts(s: GameState, ctx: SimContext, list: AlertList): void {
  const days = foodDays(s);
  if (s.hunger > 0) list.add(SERIOUS.hunger, 'hunger', s.hunger);
  else if (s.people > 0 && days < FOOD_NEARLY_GONE_DAYS) {
    list.add(SERIOUS.foodNearlyGone, 'lowFood', Math.floor(days));
  } else if (s.people > 0 && days < LOW_FOOD_DAYS) list.add(SERIOUS.lowFood, 'lowFood', Math.floor(days));
  if (s.homeless > 0) list.add(SERIOUS.homeless, 'homeless', Math.ceil(s.homeless));
  const dry = s.buildings.filter(
    (b) => b.type === 'house' && b.built >= 1 && !inReach(ctx, 'water', reachOfBuilding(s, ctx, b, 'water')),
  );
  const first = dry[0];
  if (first) list.add(SERIOUS.noWater, 'noWater', dry.length, centreTile(s, first));
  declineAlert(s, ctx, list);
}

/** The needs of its present rank that a home went without today, as bits. */
function needsLacking(ctx: SimContext, b: Building): number {
  const level = ctx.content.houseLevels[(b.level ?? 1) - 1];
  return level ? needsMask(level.needs) & ~(b.needsMet ?? 0) : 0;
}

/**
 * Warns while homes have gone without a need of their rank for more than a third of the time it
 * takes them to fall back, and names the need most of them lack. Before, the first the player knew
 * of it was a third of the people turned out of their homes.
 */
function declineAlert(s: GameState, ctx: SimContext, list: AlertList): void {
  const warnAfter = declineWarningDays(s);
  const inDanger = s.buildings.filter(
    (b) => b.type === 'house' && b.built >= 1 && -(b.needDays ?? 0) > warnAfter && needsLacking(ctx, b) !== 0,
  );
  if (inDanger.length === 0) return;
  // The need most homes lack; where two are lacked by as many, the more basic one (earlier in the order).
  let worst: NeedId | undefined;
  let most = 0;
  for (const need of NEED_ORDER) {
    const homes = inDanger.filter((b) => (needsLacking(ctx, b) & NEED_BIT[need]) !== 0).length;
    if (homes > most) {
      most = homes;
      worst = need;
    }
  }
  if (worst === undefined) return;
  const bit = NEED_BIT[worst];
  const show = inDanger.find((b) => (needsLacking(ctx, b) & bit) !== 0) ?? inDanger[0];
  list.add(SERIOUS.decline, 'decline', inDanger.length, show ? centreTile(s, show) : -1, worst);
}

function workAlerts(s: GameState, ctx: SimContext, list: AlertList): void {
  if (s.maat.strike > 0) list.add(SERIOUS.strike, 'strike', s.maat.strike);
  const unpaid: number | undefined = s.events.flags.unpaidDay;
  if (unpaid !== undefined && s.day - unpaid <= 1) {
    const site = s.buildings.find((b) => ctx.content.buildings[b.type].monument && b.built < 1);
    list.add(
      SERIOUS.unpaidRations,
      'unpaidRations',
      Math.floor(s.stock.rations),
      site ? centreTile(s, site) : -1,
    );
  }
  // During a stoppage the missing hands are the stoppage itself, not a shortage of people.
  if (s.maat.strike > 0) return;
  // A growing town is a few hands short on most days, and an alert that shows on most days is not
  // read. So this one waits until some workplace has stood idle for want of hands for days on end,
  // and goes the day that place is staffed again (the labour step keeps the count).
  if (!s.buildings.some((b) => (b.idleDays ?? 0) >= K.shortOfHandsDays)) return;
  let short = 0;
  for (const cat of ['food', 'services', 'crafts', 'building'] as const) {
    short += Math.max(0, s.labour.demand[cat] - s.labour.assigned[cat]);
  }
  list.add(SERIOUS.noWorkers, 'noWorkers', Math.max(1, Math.ceil(short)));
}

function buildingAlerts(s: GameState, ctx: SimContext, list: AlertList): void {
  const damaged = s.buildings.filter((b) => b.hp < 100);
  const waiting = s.buildings.filter((b) => waitsForMaterials(s, ctx, b));
  const far = s.buildings.filter((b) => isFarFromStore(s, ctx, b));
  if (damaged[0]) list.add(SERIOUS.floodDamage, 'floodDamage', damaged.length, centreTile(s, damaged[0]));
  if (waiting[0]) list.add(SERIOUS.noMaterials, 'noMaterials', waiting.length, centreTile(s, waiting[0]));
  if (far[0]) list.add(SERIOUS.farFromStore, 'farFromStore', far.length, centreTile(s, far[0]));
}

/** A site whose materials the stores cannot cover, or a great work with nothing left to haul. */
function waitsForMaterials(s: GameState, ctx: SimContext, b: Building): boolean {
  if (b.built >= 1 || b.paused) return false;
  const def = ctx.content.buildings[b.type];
  if (!def.monument) return !b.paid && !hasGoods(s, def.cost);
  const stage = ctx.content.monuments[b.type]?.stages[b.stage ?? 0];
  return goodsList(stage?.materials).some(([good, n]) => (b.delivered?.[good] ?? 0) < n && s.stock[good] < 1);
}

function isFarFromStore(s: GameState, ctx: SimContext, b: Building): boolean {
  if (b.built < 1 || b.paused || !ctx.content.buildings[b.type].production) return false;
  return reachFactor(reachOfBuilding(s, ctx, b, 'store')) <= K.storeFarFactor;
}

function storeAlerts(s: GameState, ctx: SimContext, list: AlertList): void {
  let fullest = 0;
  for (const cls of STORE_CLASSES) {
    if (s.capacity[cls] > 0) fullest = Math.max(fullest, storeUsed(s, ctx, cls) / s.capacity[cls]);
  }
  if (fullest >= STORE_FULL_SHARE) list.add(SERIOUS.noStoreRoom, 'noStoreRoom', Math.round(fullest * 100));
}

function requestAlerts(s: GameState, list: AlertList): void {
  let soonest = Number.POSITIVE_INFINITY;
  for (const r of s.events.requests) {
    if (r.state === 'open') soonest = Math.min(soonest, r.dueDay - s.day);
  }
  if (soonest <= REQUEST_URGENT_DAYS) list.add(SERIOUS.requestDueSoon, 'request', soonest);
  else if (soonest <= REQUEST_ALERT_DAYS) list.add(SERIOUS.request, 'request', soonest);
}

// ---------------------------------------------------------------- the daily step

export function updateEvents(s: GameState, ctx: SimContext): void {
  updateRequests(s, ctx);
  updateCards(s, ctx);
  updateTutorial(s, ctx);
  rebuildAlerts(s, ctx);
}
