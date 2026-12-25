// SPDX-License-Identifier: GPL-3.0-or-later
//
// Homes and people (technical design 5.9).
//
// Households look after themselves: each home reads what is within walking reach of its door, draws
// food and goods from the common stores, and improves or declines with how its needs are met. People
// arrive when there is room, food and balance, and leave when they are hungry or without a roof.
import { K } from './constants';
import { isSite } from './construction';
import { foodDays, hasGoods, takeGoods, takeStock, totalFood } from './economy';
import { logEvent } from './events';
import { declinePatience, NEED_BIT, needMet, needsMask } from './needs';
import { inReach, reachOfBuilding } from './pathing';
import { goodsKeptForJourneys } from './trade';
import {
  type Building,
  FOOD_IDS,
  type GameState,
  type GoodId,
  type HouseLevelDef,
  type NeedId,
  type ReachId,
  type SimContext,
} from './types';

type Goods = Partial<Record<GoodId, number>>;

/** Amounts smaller than this are rounding noise, not goods. */
const EPS = 1e-9;
/** A hut without water or food loses one of its people every so many days. */
const HUT_LOSS_EVERY = 3;
/** Ma'at at which newcomers arrive at the plain rate. */
const ARRIVAL_MAAT = 60;

/** Days in a row that somebody has been without a home, in `s.acc`. */
const ACC_HOMELESS_DAYS = 'homelessDays';

const NO_FOOD: readonly GoodId[] = [];
const FINE_GOODS: readonly GoodId[] = ['jewellery', 'incense'];

/** Needs answered simply by a place within reach, and the reach field that answers each. */
const PLACE_NEEDS: readonly [NeedId, ReachId][] = [
  ['water', 'water'],
  ['shrine', 'shrine'],
  ['temple', 'temple'],
  ['court', 'court'],
  ['physician', 'physician'],
  ['school', 'school'],
];

/** Needs answered by a good drawn through the market, and what a home uses of it. */
const GOODS_NEEDS: readonly { need: NeedId; goods: readonly GoodId[]; perHome: number; perPerson: number }[] =
  [
    { need: 'pottery', goods: ['pottery'], perHome: K.potteryPerHomeDay, perPerson: 0 },
    { need: 'linen', goods: ['linen'], perHome: K.linenPerHomeDay, perPerson: 0 },
    { need: 'rations', goods: ['rations'], perHome: 0, perPerson: K.rationsPerPersonDay },
    { need: 'fine', goods: FINE_GOODS, perHome: K.finePerHomeDay, perPerson: 0 },
  ];

// ---------------------------------------------------------------- queries

export function isHome(b: Building): boolean {
  return b.type === 'house';
}

// The bits of the needs and the people's patience are kept in needs.ts, where the alerts can read
// them too; they are handed on from here for those who think of them as part of the homes.
export { declinePatience, needMet, needsMask };

function levelDef(ctx: SimContext, level: number): HouseLevelDef {
  const levels = ctx.content.houseLevels;
  return levels[Math.max(1, Math.min(levels.length, level)) - 1];
}

/** People a home of this rank holds. */
export function homeCapacity(ctx: SimContext, b: Building): number {
  return levelDef(ctx, b.level ?? 1).capacity;
}

/** The highest rank a home may reach in this mission. */
export function maxHomeLevel(ctx: SimContext): number {
  return Math.min(ctx.mission.allowed.maxHouseLevel, ctx.content.houseLevels.length);
}

/** Kinds of food the stores hold in more than token amounts: the variety a market can offer. */
export function foodKinds(s: GameState): number {
  const enough = 0.5 + s.people * K.foodPerPersonDay * 3;
  let kinds = 0;
  for (const g of FOOD_IDS) if (s.stock[g] > enough) kinds += 1;
  return kinds;
}

// ---------------------------------------------------------------- eating

/**
 * Takes `need` units of food from the stores, from each food listed in proportion to the amount of it
 * in store. So no food runs out before the others: with equal parts the scarcest was eaten up first,
 * and homes went without a second kind of food while the granaries were full. Returns the amount
 * eaten, which is less than `need` only when the stores could not give so much.
 */
function eat(s: GameState, foods: readonly GoodId[], need: number): number {
  if (need <= EPS) return 0;
  let inStore = 0;
  for (const g of foods) inStore += Math.max(0, s.stock[g]);
  if (inStore <= EPS) return 0;
  const share = Math.min(1, need / inStore);
  let eaten = 0;
  for (const g of foods) eaten += takeStock(s, g, s.stock[g] * share);
  return eaten;
}

/**
 * Foods this home can draw: everything in store, whether a working granary, the town centre or a
 * working market is within reach. A village whose stores hold only fish eats fish.
 */
function foodsFor(market: boolean, granary: boolean): readonly GoodId[] {
  return market || granary ? FOOD_IDS : NO_FOOD;
}

/** Feeds a home for the day. An empty home counts as fed when there is food it could draw. */
function feedHome(s: GameState, b: Building, foods: readonly GoodId[]): boolean {
  const need = (b.people ?? 0) * K.foodPerPersonDay;
  if (need <= EPS) return foods.some((g) => s.stock[g] > EPS);
  return eat(s, foods, need) >= need - 1e-6;
}

// ---------------------------------------------------------------- needs

function anyInStore(s: GameState, goods: readonly GoodId[]): boolean {
  return goods.some((g) => s.stock[g] > EPS);
}

/** Works out which needs the home has met today, feeding it on the way. */
function needsToday(s: GameState, ctx: SimContext, b: Building, kinds: number): number {
  const near = (id: ReachId) => inReach(ctx, id, reachOfBuilding(s, ctx, b, id));
  const market = near('market');
  let met = 0;
  for (const [need, place] of PLACE_NEEDS) if (near(place)) met |= NEED_BIT[need];
  if (feedHome(s, b, foodsFor(market, near('granary')))) met |= NEED_BIT.food1;
  if (!market) return met;
  if (kinds >= 2) met |= NEED_BIT.food2;
  if (kinds >= 3) met |= NEED_BIT.food3;
  for (const use of GOODS_NEEDS) if (anyInStore(s, use.goods)) met |= NEED_BIT[use.need];
  return met;
}

/** Draws the goods a lived-in home of this rank uses in a day, where the market can supply them. */
function useGoods(s: GameState, b: Building, level: HouseLevelDef, met: number): void {
  const people = b.people ?? 0;
  if (people <= 0) return;
  for (const use of GOODS_NEEDS) {
    if (!level.needs.includes(use.need) || (met & NEED_BIT[use.need]) === 0) continue;
    let want = use.perHome + use.perPerson * people;
    for (const g of use.goods) want -= takeStock(s, g, want);
  }
}

// ---------------------------------------------------------------- improving and declining

/**
 * The materials that unpaid building sites are waiting for. Sites come before home improvements:
 * otherwise the homes spend every mud brick as it is made, and the granary site never gets its thirty.
 * A site that is switched off waits for the player, not for materials, and holds nothing back.
 */
export function goodsSitesWaitFor(s: GameState, ctx: SimContext): ReadonlySet<GoodId> {
  const goods = new Set<GoodId>();
  for (const b of s.buildings) {
    if (!isSite(ctx, b) || b.paused || b.paid) continue;
    const cost = ctx.content.buildings[b.type].cost;
    for (const g in cost) if ((cost[g as GoodId] ?? 0) > 0) goods.add(g as GoodId);
  }
  return goods;
}

/** True if an unpaid site is waiting for one of the materials this improvement costs. */
export function sitesComeFirst(reserved: ReadonlySet<GoodId>, next: HouseLevelDef): boolean {
  if (reserved.size === 0) return false;
  for (const g in next.upgradeCost) {
    if ((next.upgradeCost[g as GoodId] ?? 0) > 0 && reserved.has(g as GoodId)) return true;
  }
  return false;
}

/** What must be in store before a home takes the cost of its next rank: that, and what it leaves for journeys. */
export function neededToImprove(s: GameState, ctx: SimContext, next: HouseLevelDef): Goods {
  const kept = goodsKeptForJourneys(s, ctx);
  const needed: Goods = {};
  for (const g in next.upgradeCost) {
    const good = g as GoodId;
    needed[good] = (next.upgradeCost[good] ?? 0) + (kept[good] ?? 0);
  }
  return needed;
}

function improve(s: GameState, ctx: SimContext, b: Building, next: HouseLevelDef, today: Today): void {
  // The wait is over but the materials may not be there yet: the home stays ready until they are.
  b.needDays = K.upgradeDays;
  if (sitesComeFirst(today.reserved, next) || !hasGoods(s, neededToImprove(s, ctx, next))) return;
  takeGoods(s, next.upgradeCost);
  b.level = next.level;
  b.needDays = 0;
  s.fx.push({ k: 'upgraded', id: b.id });
}

/** Puts people out of a home. They stay in the settlement, without a roof, for a while. */
function turnOut(s: GameState, b: Building, n: number): void {
  const out = Math.min(n, b.people ?? 0);
  if (out <= 0) return;
  b.people = (b.people ?? 0) - out;
  s.homeless += out;
}

function decline(s: GameState, ctx: SimContext, b: Building): void {
  b.level = (b.level ?? 1) - 1;
  b.needDays = 0;
  turnOut(s, b, (b.people ?? 0) - homeCapacity(ctx, b));
  s.fx.push({ k: 'declined', id: b.id });
}

/** A day on which a need of the present rank went unmet. */
function badDay(s: GameState, ctx: SimContext, b: Building): void {
  const days = Math.min(b.needDays ?? 0, 0) - 1;
  b.needDays = days;
  const level = b.level ?? 1;
  if (level > 1) {
    if (-days >= declinePatience(s)) decline(s, ctx, b);
    return;
  }
  // A hut cannot sink lower; without water or food its people drift away instead.
  if (-days % HUT_LOSS_EVERY === 0) turnOut(s, b, 1);
}

/** What every home's day needs to know about the settlement, worked out once. */
interface Today {
  /** Kinds of food in store, for the needs of the better homes. */
  kinds: number;
  /** Materials that unpaid building sites are waiting for. */
  reserved: ReadonlySet<GoodId>;
}

/** Moves the home's counter: down while a present need fails, up while the next rank's are all met. */
function judge(s: GameState, ctx: SimContext, b: Building, met: number, today: Today): void {
  const level = b.level ?? 1;
  const days = b.needDays ?? 0;
  const present = needsMask(levelDef(ctx, level).needs);
  if ((met & present) !== present) {
    badDay(s, ctx, b);
    return;
  }
  const next = level < maxHomeLevel(ctx) ? levelDef(ctx, level + 1) : undefined;
  const wanted = next ? needsMask(next.needs) : 0;
  if (!next || (met & wanted) !== wanted) {
    // Neither failing nor ready: the counter runs back towards nought, a day at a time.
    b.needDays = days - Math.sign(days);
    return;
  }
  b.needDays = Math.max(days, 0) + 1;
  if (b.needDays >= K.upgradeDays) improve(s, ctx, b, next, today);
}

function homeDay(s: GameState, ctx: SimContext, b: Building, today: Today): void {
  const met = needsToday(s, ctx, b, today.kinds);
  b.needsMet = met;
  useGoods(s, b, levelDef(ctx, b.level ?? 1), met);
  judge(s, ctx, b, met, today);
}

// ---------------------------------------------------------------- coming and going

/** Free places in a home that has water and food today; none in a home that lacks either. */
function freePlaces(ctx: SimContext, b: Building): number {
  if (!needMet(b, 'water') || !needMet(b, 'food1')) return 0;
  return Math.max(0, homeCapacity(ctx, b) - (b.people ?? 0));
}

/** Settles up to `n` people in the homes with free places, in building order. Returns how many found one. */
function moveIn(ctx: SimContext, homes: Building[], n: number): number {
  let left = n;
  for (const b of homes) {
    if (left <= 0) break;
    const take = Math.min(left, freePlaces(ctx, b));
    b.people = (b.people ?? 0) + take;
    left -= take;
  }
  return n - left;
}

function peopleIn(homes: Building[]): number {
  let people = 0;
  for (const b of homes) people += b.people ?? 0;
  return people;
}

/** Those without a roof take the free places first; they are here already and ask nobody's leave. */
function houseTheHomeless(s: GameState, ctx: SimContext, homes: Building[]): void {
  if (s.homeless <= 0) return;
  s.homeless -= moveIn(ctx, homes, Math.floor(s.homeless));
}

/** Newcomers by river: only while there is room, food in store and reasonable ma'at. */
function welcomeArrivals(s: GameState, ctx: SimContext, homes: Building[]): void {
  let places = 0;
  for (const b of homes) places += freePlaces(ctx, b);
  if (places <= 0 || foodDays(s) < K.arrivalMinFoodDays || s.maat.value < K.arrivalMinMaat) return;
  s.arrivals += ((K.arrivalBase + peopleIn(homes) * K.arrivalPerHead) * s.maat.value) / ARRIVAL_MAAT;
  const came = moveIn(ctx, homes, Math.floor(s.arrivals));
  // Whoever found no place goes on down the river; only the fraction of a person waits.
  s.arrivals -= Math.floor(s.arrivals);
  if (came > 0) s.fx.push({ k: 'arrivals', n: came });
}

/** People leave the settlement for good, from the newest homes first. */
function leave(homes: Building[], n: number): number {
  let left = n;
  for (let i = homes.length - 1; i >= 0 && left > 0; i--) {
    const b = homes[i];
    const go = Math.min(left, b.people ?? 0);
    b.people = (b.people ?? 0) - go;
    left -= go;
  }
  return n - left;
}

/** Counts the days with no food at all in store; after a few, people start to leave every day. */
function hungerDay(s: GameState, homes: Building[], foodAtDawn: number): void {
  if (foodAtDawn > EPS || peopleIn(homes) + s.homeless <= 0) {
    s.hunger = 0;
    return;
  }
  s.hunger += 1;
  s.stats.hungerDaysThisYear += 1;
  if (s.hunger <= K.leaveHungerDays) return;
  const gone = leave(homes, Math.ceil(peopleIn(homes) * K.leaveShare));
  if (gone > 0 && s.hunger === K.leaveHungerDays + 1) logEvent(s, 'log.hungerLeaving', { n: gone });
}

/** People without a roof wait a while for a place, then go. */
function homelessDay(s: GameState): void {
  if (s.homeless <= 0) {
    s.homeless = 0;
    s.acc[ACC_HOMELESS_DAYS] = 0;
    return;
  }
  const waited: number | undefined = s.acc[ACC_HOMELESS_DAYS];
  const days = (waited ?? 0) + 1;
  s.acc[ACC_HOMELESS_DAYS] = days;
  if (days < K.homelessLeaveDays) return;
  logEvent(s, 'log.homelessLeft', { n: Math.ceil(s.homeless) });
  s.homeless = 0;
  s.acc[ACC_HOMELESS_DAYS] = 0;
}

// ---------------------------------------------------------------- the daily step

export function updateHousing(s: GameState, ctx: SimContext): void {
  const homes = s.buildings.filter((b) => isHome(b) && b.built >= 1);
  const foodAtDawn = totalFood(s);
  const today: Today = { kinds: foodKinds(s), reserved: goodsSitesWaitFor(s, ctx) };
  for (const b of homes) homeDay(s, ctx, b, today);
  // People without a roof eat from the stores like everyone else, whatever food there is.
  eat(s, FOOD_IDS, s.homeless * K.foodPerPersonDay);
  houseTheHomeless(s, ctx, homes);
  welcomeArrivals(s, ctx, homes);
  hungerDay(s, homes, foodAtDawn);
  homelessDay(s);
  s.people = peopleIn(homes);
}
