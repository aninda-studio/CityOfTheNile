// SPDX-License-Identifier: GPL-3.0-or-later
//
// The steward's smaller duties: answering decision cards, meeting requests, holding festivals,
// choosing discoveries, standing orders at the dock, resting workplaces whose goods pile up, and the
// call-up for great works. Each reads the day's `Sight` and writes commands into it.
import {
  type BuildingId,
  type CardView,
  cardView,
  type DiscoveryId,
  type GoalDef,
  type GoodId,
  K,
  type LabourCategory,
  maatView,
  requestViews,
  tradeView,
} from '../core';
import type { Sight } from './sight';

// ---------------------------------------------------------------- decision cards

/** What a point of ma'at, a person and a point of knowledge are worth to the steward, in measures of grain. */
const MAAT_WORTH = 12;
const PERSON_WORTH = 4;
const KNOWLEDGE_WORTH = 4;
/** Days of food below which the steward will not pay food for anything it can do without. */
const FOOD_TO_SPARE_DAYS = 90;

function goodOfLine(args: Record<string, string | number> | undefined): GoodId | null {
  const name = args?.good;
  return typeof name === 'string' && name.startsWith('good.') ? (name.slice(5) as GoodId) : null;
}

/** The worth of one choice on a card, read from the consequences the card shows. */
function worthOfChoice(see: Sight, option: CardView['options'][number]): number {
  const goods = see.ctx.content.goods;
  let worth = 0;
  for (const line of option.effects) {
    const n = Number(line.args?.n ?? 0);
    const good = goodOfLine(line.args);
    const value = good ? goods[good].value : 0;
    const scarceFood = good !== null && goods[good].store === 'food' && see.hud.foodDays < FOOD_TO_SPARE_DAYS;
    if (line.key === 'line.card.cost') worth -= n * value * (scarceFood ? 4 : 1);
    else if (line.key === 'line.card.gain') worth += n * value;
    else if (line.key === 'line.card.debenCost') worth -= n;
    else if (line.key === 'line.card.debenGain') worth += n;
    else if (line.key === 'line.card.maatUp') worth += n * MAAT_WORTH;
    else if (line.key === 'line.card.maatDown') worth -= n * MAAT_WORTH;
    else if (line.key === 'line.card.peopleCome') worth += n * PERSON_WORTH;
    else if (line.key === 'line.card.peopleLeave') worth -= n * PERSON_WORTH;
    else if (line.key === 'line.card.knowledgeUp') worth += n * KNOWLEDGE_WORTH;
    else if (line.key === 'line.card.knowledgeDown') worth -= n * KNOWLEDGE_WORTH;
  }
  return worth;
}

/** Answers the waiting card with the choice worth most among those the stores can pay for. */
export function answerCard(see: Sight): void {
  const card = cardView(see.s, see.ctx);
  if (!card) return;
  let best = -1;
  let bestWorth = Number.NEGATIVE_INFINITY;
  card.options.forEach((option, i) => {
    if (!option.possible) return;
    const worth = worthOfChoice(see, option);
    if (worth > bestWorth) {
      best = i;
      bestWorth = worth;
    }
  });
  if (best >= 0 && see.send({ t: 'card', uid: card.uid, option: best })) see.deeds.cardsAnswered += 1;
}

// ---------------------------------------------------------------- requests

/** Days of food that must be left after a gift of food. */
const FOOD_LEFT_AFTER_GIFT_DAYS = 100;
/** With this few days left the steward gives if it can do so without going hungry soon. */
const LAST_CALL_DAYS = 8;
const FOOD_LEFT_AT_LAST_CALL_DAYS = 45;

/** Hands over what a request asks for once the settlement can spare it. */
export function meetRequests(see: Sight): void {
  const goods = see.ctx.content.goods;
  for (const r of requestViews(see.s, see.ctx)) {
    if (r.state !== 'open' || r.have < r.n) continue;
    const isFood = goods[r.good].store === 'food' && r.good !== 'rations';
    const eatenPerDay = Math.max(1, see.hud.people) * K.foodPerPersonDay;
    const daysLeftAfter = isFood ? see.hud.foodDays - r.n / eatenPerDay : Number.POSITIVE_INFINITY;
    const needed = r.daysLeft <= LAST_CALL_DAYS ? FOOD_LEFT_AT_LAST_CALL_DAYS : FOOD_LEFT_AFTER_GIFT_DAYS;
    if (daysLeftAfter < needed) continue;
    if (see.send({ t: 'request', id: r.id })) see.deeds.requestsMet += 1;
  }
}

// ---------------------------------------------------------------- festivals

/** Ma'at below which a festival is worth its full price at any time of year. */
const FESTIVAL_NEEDED_BELOW = 45;
/** Days of food that must be left after the feast. */
const FOOD_LEFT_AFTER_FEAST_DAYS = 100;

/**
 * Holds a festival in the five days at the year's end, when the feast is half provided for, or at
 * any time when ma'at is low, as long as the stores can bear it.
 */
export function holdFestival(see: Sight): void {
  if (!see.opt.festivals) return;
  const inFiveDays = see.hud.date.season === 3;
  if (!inFiveDays && see.hud.maat >= FESTIVAL_NEEDED_BELOW) return;
  const festival = maatView(see.s, see.ctx).festival;
  if (!festival.possible) return;
  // Without bread and beer the feast is paid in grain, half as much again.
  const inGrain = see.stock.rations < festival.costRations ? festival.costRations * 1.5 : 0;
  const eatenPerDay = Math.max(1, see.hud.people) * K.foodPerPersonDay;
  if (see.hud.foodDays - inGrain / eatenPerDay < FOOD_LEFT_AFTER_FEAST_DAYS) return;
  if (see.send({ t: 'festival' })) see.deeds.festivals += 1;
}

// ---------------------------------------------------------------- discoveries

/**
 * The order in which a growing farming town has most use for what can be learnt. The river gauge comes
 * first: it is the cheapest, and its forecast is the only warning of a flood that tops the bank.
 */
const USEFUL_ORDER: readonly DiscoveryId[] = [
  'nilometer',
  'recordKeeping',
  'granaryDesign',
  'brickMoulds',
  'copperTools',
  'stoneMasonry',
  'medicine',
  'pottersWheel',
  'oxPlough',
  'weights',
  'sledge',
  'plankBoats',
  'starCalendar',
  'ramps',
  'shaduf',
  'bronze',
];

/** Great works the mission's goals name, whether or not a time limit is set around them. */
export function worksAskedFor(goals: readonly GoalDef[]): BuildingId[] {
  const works: BuildingId[] = [];
  for (const goal of goals) {
    const inner = goal.k === 'before' ? goal.goal : goal;
    if (inner.k === 'monument' && !works.includes(inner.b)) works.push(inner.b);
  }
  return works;
}

/** Discoveries the mission's goals cannot be reached without: named outright, or needed to build. */
function discoveriesAskedFor(see: Sight): DiscoveryId[] {
  const asked: DiscoveryId[] = [];
  const add = (d: DiscoveryId | undefined): void => {
    if (d && !asked.includes(d)) asked.push(d);
  };
  const goals = [...see.ctx.mission.goals, ...see.ctx.mission.mastery];
  for (const goal of goals) {
    const inner = goal.k === 'before' ? goal.goal : goal;
    if (inner.k === 'discover') add(inner.d);
    if (inner.k === 'have') add(see.def(inner.b).needsDiscovery);
  }
  const works = worksAskedFor(goals);
  if (see.opt.greatWork) works.push(see.opt.greatWork);
  for (const work of works) add(see.def(work).needsDiscovery);
  return asked;
}

/** A discovery with everything it rests on, the deepest first. */
function withWhatItNeeds(see: Sight, d: DiscoveryId, into: DiscoveryId[]): void {
  for (const need of see.ctx.content.discoveries[d].needs) withWhatItNeeds(see, need, into);
  if (!into.includes(d)) into.push(d);
}

/**
 * Makes the next discovery on the steward's list when the points are there. The points are saved for
 * that one; they are not spent on something cheaper further down.
 */
export function learn(see: Sight): void {
  const order: DiscoveryId[] = [];
  for (const d of [...discoveriesAskedFor(see), ...USEFUL_ORDER]) withWhatItNeeds(see, d, order);
  for (const d of order) {
    const item = see.learning.items.find((x) => x.id === d);
    if (!item || item.known || !item.offered) continue;
    if (item.ready && see.send({ t: 'research', d })) see.deeds.discoveries.push(d);
    return;
  }
}

// ---------------------------------------------------------------- the dock

/** Goods the steward sells when a partner buys them, and the amount it keeps for the town. */
const KEEP_WHEN_SELLING: readonly [GoodId, number][] = [
  ['pottery', 30],
  ['linen', 35],
  ['papyrus', 20],
  ['jewellery', 6],
];
/** Days between looks at the standing orders. */
const ORDERS_EVERY = 30;
const WOOD_WANTED = 40;
/** Days of food below which the steward buys grain, and how much more than it has it asks for. */
const GRAIN_BOUGHT_BELOW_DAYS = 45;
const GRAIN_BOUGHT = 300;

/** What is kept in store beyond the dearest journey's cost in a good, so that the town can still use it. */
const BESIDE_A_JOURNEY: Partial<Record<GoodId, number>> = { wood: 20, linen: 12 };

/** The most of a good that any one of the mission's journeys costs; 0 if none asks for it. */
function journeyCost(see: Sight, good: GoodId): number {
  let most = 0;
  for (const journey of see.ctx.mission.expeditions) most = Math.max(most, journey.cost[good] ?? 0);
  return most;
}

/** What must be in store of a good for the dearest journey to leave: 0 if no journey asks for it. */
function keptForJourneys(see: Sight, good: GoodId): number {
  const cost = see.count('expeditionOffice') > 0 ? journeyCost(see, good) : 0;
  return cost > 0 ? cost + (BESIDE_A_JOURNEY[good] ?? 0) : 0;
}

/**
 * What the steward wants to buy this year, by good: wood for building, metal for the smiths, and
 * what the king's journeys cost.
 */
function wantedFromAfar(see: Sight): Partial<Record<GoodId, number>> {
  const wanted: Partial<Record<GoodId, number>> = {};
  const wood = Math.max(WOOD_WANTED, keptForJourneys(see, 'wood'));
  if (see.stock.wood < wood) wanted.wood = wood;
  const linen = keptForJourneys(see, 'linen');
  if (linen > 0 && see.stock.linen < linen) wanted.linen = linen;
  // Grain is bought when the stores run low; the credit comes from what the workshops sell.
  if (see.hud.foodDays < GRAIN_BOUGHT_BELOW_DAYS) wanted.grain = see.stock.grain + GRAIN_BOUGHT;
  if (see.count('coppersmith') > 0) wanted.copper = 12;
  if (see.count('goldsmith') > 0) wanted.gold = 6;
  return wanted;
}

/** Sets standing orders once a dock works: sell what the workshops make too much of, buy what is short. */
export function trade(see: Sight): void {
  if (see.day % ORDERS_EVERY !== 5) return;
  const view = tradeView(see.s, see.ctx);
  if (!view.hasDock) return;
  const has = (partner: string, good: GoodId, mode: string, amount: number): boolean =>
    view.orders.some(
      (o) => o.partner === partner && o.good === good && o.mode === mode && o.amount === amount,
    );
  const wanted = wantedFromAfar(see);
  for (const partner of view.partners) {
    if (!partner.open) continue;
    for (const [good, least] of KEEP_WHEN_SELLING) {
      const keep = Math.max(least, keptForJourneys(see, good) + least);
      if (!partner.buys.some((b) => b.good === good) || has(partner.id, good, 'export', keep)) continue;
      if (see.send({ t: 'order', partner: partner.id, good, mode: 'export', amount: keep }))
        see.deeds.ordersSet += 1;
    }
    for (const g in wanted) {
      const good = g as GoodId;
      const amount = wanted[good] ?? 0;
      if (!partner.sells.some((x) => x.good === good) || has(partner.id, good, 'import', amount)) continue;
      if (see.send({ t: 'order', partner: partner.id, good, mode: 'import', amount }))
        see.deeds.ordersSet += 1;
      delete wanted[good];
    }
  }
}

// ---------------------------------------------------------------- expeditions

/** Days between looks at the expeditions. */
const EXPEDITIONS_EVERY = 5;
/** Days of food below which no crew is sent away with rations. */
const NO_EXPEDITION_BELOW_DAYS = 60;
/**
 * The share of the workers that may be away at once. Every journey takes its people for months: with
 * four parties gone together a town had nobody left to bring the harvest in.
 */
const AWAY_SHARE_AT_MOST = 0.3;
/** Bread and beer that must be left in store when a party has taken its rations. */
const RATIONS_LEFT_AT_HOME = 30;
/** A workshop's raw material is fetched from afar when fewer than this many are in store. */
const FETCH_BELOW = 8;

/** True if a standing workshop is fed with the good, as the coppersmith is with copper. */
function workshopsUse(see: Sight, good: GoodId): boolean {
  return see.s.buildings.some((b) => b.built >= 1 && (see.def(b.type).production?.inputs?.[good] ?? 0) > 0);
}

/** How much a journey's cargo is wanted: not at all, soon, or by work that waits for it today. */
export type Wanted = 0 | 1 | 2;

/**
 * Sends an expedition for what the town cannot make or buy: metal for a workshop that stands idle
 * for want of it, and whatever a great work or a goal lacks (`lacks` is the steward's reading of
 * them). A journey that work waits for today goes first, and while it waits for its own cost to be
 * gathered no lesser journey may spend the same goods.
 */
export function sendExpeditions(see: Sight, lacks: (good: GoodId) => Wanted): void {
  if (see.ctx.mission.expeditions.length === 0 || see.day % EXPEDITIONS_EVERY !== 2) return;
  if (see.hud.foodDays < NO_EXPEDITION_BELOW_DAYS) return;
  const journeys = tradeView(see.s, see.ctx).expeditions;
  let away = 0;
  for (const journey of journeys) if (journey.daysLeft >= 0) away += journey.workers;
  const mayBeAway = Math.floor(see.hud.people * K.workerShare * AWAY_SHARE_AT_MOST);
  const wanted = (journey: (typeof journeys)[number]): Wanted => {
    let most: Wanted = 0;
    for (const { good } of journey.returns) {
      const forShops = workshopsUse(see, good) && see.stock[good] < FETCH_BELOW ? 1 : 0;
      most = Math.max(most, lacks(good), forShops) as Wanted;
    }
    return most;
  };
  const held = new Set<GoodId>();
  for (const journey of journeys) {
    if (wanted(journey) < 2 || journey.daysLeft >= 0 || journey.why !== 'noGoods') continue;
    for (const { good } of journey.cost) held.add(good);
    if (see.stock.rations < journey.rations + RATIONS_LEFT_AT_HOME) held.add('rations');
  }
  for (const pressing of [2, 1]) {
    for (const journey of journeys) {
      if (wanted(journey) !== pressing || !journey.open || away + journey.workers > mayBeAway) continue;
      // The crews at home are paid from the same bread: a journey must leave them some.
      if (see.stock.rations - journey.rations < RATIONS_LEFT_AT_HOME) continue;
      const spendsHeld = held.has('rations') || journey.cost.some(({ good }) => held.has(good));
      if (pressing < 2 && spendsHeld) continue;
      if (see.send({ t: 'expedition', dest: journey.id })) {
        see.deeds.expeditions += 1;
        return;
      }
    }
  }
}

// ---------------------------------------------------------------- resting workplaces

/** Days of food below which no grain goes into bread and beer. */
const NO_BAKING_BELOW_DAYS = 50;

/** How full the stores of bulk goods must be before the steward asks what fills them. */
const BULK_NEARLY_FULL = 0.9;
/** Wood in store below which a full store is shutting the woodcutter out. */
const WOOD_SHUT_OUT_BELOW = 8;
/** The workplaces whose goods crowd wood out of a small store, and how much of each is enough meanwhile. */
const CROWD_OUT_WOOD: readonly BuildingId[] = ['brickyard', 'reedCutter'];
const ENOUGH_FOR_NOW = 40;

/** The most of each made good worth keeping; above it the workplace rests, below half it works again. */
function mostWorthKeeping(see: Sight, building: boolean): [BuildingId, GoodId, number][] {
  const homes = see.count('house');
  return [
    ['reedCutter', 'reeds', 90],
    ['brickyard', 'mudbrick', building ? 700 : 260],
    ['potter', 'pottery', 40 + homes],
    ['woodcutter', 'wood', 90],
    ['papyrusMaker', 'papyrus', 40],
    ['weaver', 'linen', 50 + homes],
    ['bakery', 'rations', Math.max(60, see.hud.people * 0.6) + (building ? 200 : 0)],
    ['coppersmith', 'tools', 14],
    ['quarry', 'limestone', building ? 300 : 80],
    ['goldsmith', 'jewellery', 12],
  ];
}

/**
 * Rests workplaces whose goods pile up, so that their hands go where they are needed and the stores
 * keep room, and sets them to work again when the pile has gone down. A workshop also rests while a
 * great work still needs more of its raw material than the stores hold (`keptForWorks` says how much
 * the works need): a goldsmith must not turn the temple's gold into collars.
 */
export function mindWorkplaces(
  see: Sight,
  greatWorkUnderWay: boolean,
  keptForWorks: (good: GoodId) => number = () => 0,
  keptShut: (id: number) => boolean = () => false,
): void {
  const hungry = see.hud.foodDays < NO_BAKING_BELOW_DAYS;
  // Bricks and reeds are quick to make and fill a small store to the roof; then the woodcutter has
  // nowhere to put wood, and without wood no storehouse can be built to make room.
  const woodShutOut = see.hud.storeUse.bulk >= BULK_NEARLY_FULL && see.stock.wood < WOOD_SHUT_OUT_BELOW;
  for (const [type, good, most] of mostWorthKeeping(see, greatWorkUnderWay)) {
    const inputs = Object.keys(see.def(type).production?.inputs ?? {}) as GoodId[];
    const kept = inputs.some((input) => keptForWorks(input) > 0 && see.stock[input] <= keptForWorks(input));
    const crowding = woodShutOut && CROWD_OUT_WOOD.includes(type) && see.stock[good] > ENOUGH_FOR_NOW;
    for (const b of see.all(type)) {
      if (b.built < 1 || keptShut(b.id)) continue;
      const rest = kept || crowding || see.stock[good] > most || (type === 'bakery' && hungry);
      const wake = !kept && !crowding && see.stock[good] < most / 2 && !(type === 'bakery' && hungry);
      if (!b.paused && rest) see.send({ t: 'pause', id: b.id, paused: true });
      else if (b.paused && wake) see.send({ t: 'pause', id: b.id, paused: false });
    }
  }
}

// ---------------------------------------------------------------- the call-up

/** Ma'at below which even a greedy steward lets the people go home outside the flood season. */
const CALL_UP_RELENTS_BELOW = 30;

/** Sets the call-up as the steward's temper asks, and relents when the people are close to a stoppage. */
export function setCallUp(see: Sight): void {
  const relent = see.hud.maat < CALL_UP_RELENTS_BELOW || see.hasAlert('strike');
  const mode = relent ? 'akhet' : see.opt.callUp;
  if (see.s.labour.callUp !== mode) see.send({ t: 'callUp', mode });
}

// ---------------------------------------------------------------- the order of work

const USUAL_ORDER: readonly LabourCategory[] = ['services', 'food', 'building', 'crafts', 'works'];
const HARVEST_ORDER: readonly LabourCategory[] = ['food', 'services', 'building', 'crafts', 'works'];
const REBUILDING_ORDER: readonly LabourCategory[] = ['building', 'services', 'food', 'crafts', 'works'];

/**
 * Puts the harvest before everything else while more ripe crop stands than a week's reaping, and
 * goes back to the usual order when it is in. Grain left standing for a month begins to waste, and a
 * town with a party of quarrymen away can lose a third of its year's bread that way. A town that is
 * `rebuilding` after a disaster puts its builders first: each new home brings hands for all the rest.
 */
export function orderWork(see: Sight, ripeFields: number, rebuilding = false): void {
  const reapedInAWeek = (see.hud.workers * K.fieldsShareMax * 7) / K.harvestWork;
  const usual = ripeFields > reapedInAWeek ? HARVEST_ORDER : USUAL_ORDER;
  const order = rebuilding ? REBUILDING_ORDER : usual;
  const rank = see.s.labour.priority;
  if (order.some((cat, i) => rank[cat] !== i + 1)) see.send({ t: 'priority', order: [...order] });
}
