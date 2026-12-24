// SPDX-License-Identifier: GPL-3.0-or-later
//
// Ma'at (technical design 5.10).
//
// Ma'at is the balance of the community, from 0 to 100. Each day a target is worked out from eight
// parts (food, homes, gods, justice, burial, order, great works and passing events) and the value moves
// a little towards it. High ma'at brings willing work and newcomers; very low ma'at brings a stoppage.
import { seasonOf } from './calendar';
import { K } from './constants';
import { foodDays } from './economy';
import { logEvent, no, yes } from './events';
import { adminOver } from './knowledge';
import { rankOf } from './objectives';
import { inReach, reachOfBuilding } from './pathing';
import { rand } from './rng';
import type {
  Building,
  BuildingId,
  GameState,
  GoodId,
  MaatPart,
  MaatState,
  ReachId,
  SimContext,
  Verdict,
} from './types';

/** The parts of the target in the order the ma'at panel lists them. */
export const MAAT_PARTS: readonly MaatPart[] = [
  'food',
  'homes',
  'gods',
  'justice',
  'burial',
  'order',
  'works',
  'events',
];

/** The target with every part at nothing. */
const MAAT_BASE = 50;
/** Standing from which a settlement is expected to have a shrine, a court and a burial ground. */
const VILLAGE = 1;
/** Chance per day of a stoppage while ma'at is below `K.strikeBelow`. */
const STRIKE_CHANCE = 0.05;
/** Days for which unpaid rations are remembered against the settlement. */
const UNPAID_MEMORY_DAYS = 10;
/** A home in worse condition than this counts as run down. */
const SOUND_HOME_HP = 60;
/** Grain taken for a festival in place of each ration that is missing. */
const FESTIVAL_GRAIN_FACTOR = 1.5;
/** Name under which the day of the last festival is kept in `s.acc`. */
const ACC_FESTIVAL_DAY = 'festivalDay';

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function isHome(b: Building): boolean {
  return b.type === 'house' && b.built >= 1;
}

// ---------------------------------------------------------------- the eight parts

/** Hunger weighs heaviest; otherwise the reserve in store decides. */
function foodPart(s: GameState): number {
  if (s.hunger > 0) return -30;
  const days = foodDays(s);
  if (days >= 120) return 12;
  if (days >= 60) return 8;
  if (days >= 30) return 2;
  if (days >= 10) return -6;
  return -15;
}

/** Better homes raise ma'at; homeless people and run-down homes lower it. */
function homesPart(s: GameState): number {
  let homes = 0;
  let levels = 0;
  let runDown = 0;
  for (const b of s.buildings) {
    if (!isHome(b)) continue;
    homes += 1;
    levels += b.level ?? 1;
    if (b.hp < SOUND_HOME_HP) runDown += 1;
  }
  const everyone = s.people + s.homeless;
  const better = homes > 0 ? (levels / homes - 1) * 4 : 0;
  const homeless = everyone > 0 ? (25 * s.homeless) / everyone : 0;
  const neglect = homes > 0 ? (15 * runDown) / homes : 0;
  return better - homeless - neglect;
}

/** Share (0..1) of the people in homes who have a source of this kind within reach. */
export function peopleServed(s: GameState, ctx: SimContext, id: ReachId): number {
  if (s.people <= 0) return 0;
  let served = 0;
  for (const b of s.buildings) {
    if (!isHome(b) || (b.people ?? 0) <= 0) continue;
    if (inReach(ctx, id, reachOfBuilding(s, ctx, b, id))) served += b.people ?? 0;
  }
  return clamp(served / s.people, 0, 1);
}

/**
 * How well the temples are staffed and supplied with offerings, 0..1 (0 with none): the average over
 * finished temples that are switched on. A temple the player has closed is not counted against the
 * others; before, closing a second temple that could not be supplied halved the gods' favour.
 */
function templeSupply(s: GameState, ctx: SimContext): number {
  const jobs = ctx.content.buildings.temple.jobs;
  let temples = 0;
  let sum = 0;
  for (const b of s.buildings) {
    if (b.type !== 'temple' || b.built < 1 || b.paused) continue;
    temples += 1;
    sum += (jobs > 0 ? clamp(b.staff / jobs, 0, 1) : 1) * clamp(b.buf, 0, 1);
  }
  return temples > 0 ? sum / temples : 0;
}

/** True if a finished building of any kind gives this reach: a temple also serves as a shrine. */
function hasSourceOf(s: GameState, ctx: SimContext, id: ReachId): boolean {
  return s.buildings.some(
    (b) => b.built >= 1 && (ctx.content.buildings[b.type].reach ?? []).some((r) => r.id === id),
  );
}

/**
 * True if the mission lets the player build something that gives this reach. A village is not held
 * to account for a shrine or a burial ground that its age did not have and the mission does not offer.
 */
function missionOffers(ctx: SimContext, id: ReachId): boolean {
  return ctx.mission.allowed.buildings.some((type) =>
    (ctx.content.buildings[type].reach ?? []).some((r) => r.id === id),
  );
}

function godsPart(s: GameState, ctx: SimContext, rank: number): number {
  const neglected = rank >= VILLAGE && missionOffers(ctx, 'shrine') && !hasSourceOf(s, ctx, 'shrine');
  return (
    10 * peopleServed(s, ctx, 'shrine') + 4 * templeSupply(s, ctx) + s.maat.festival - (neglected ? 6 : 0)
  );
}

/** True if a great work went short of rations within the last few days. */
function rationsUnpaid(s: GameState): boolean {
  const unpaid: number | undefined = s.events.flags.unpaidDay;
  return unpaid !== undefined && s.day - unpaid < UNPAID_MEMORY_DAYS;
}

function justicePart(s: GameState, ctx: SimContext, rank: number): number {
  let part = rank >= VILLAGE ? 6 * peopleServed(s, ctx, 'court') : 0;
  if (s.labour.callUp === 'always') part += K.callUpAlwaysMaat;
  if (rationsUnpaid(s)) part -= 12;
  return part;
}

/**
 * A hamlet buries its dead beside its huts; from a village up a proper cemetery is expected, where
 * the mission has one to offer.
 */
function burialPart(s: GameState, ctx: SimContext, rank: number): number {
  if (rank < VILLAGE || !missionOffers(ctx, 'burial')) return 0;
  return peopleServed(s, ctx, 'burial') >= 0.5 ? 4 : -5;
}

function orderPart(s: GameState): number {
  let damaged = 0;
  for (const b of s.buildings) if (b.hp < 100) damaged += 1;
  const disrepair = s.buildings.length > 0 ? (20 * damaged) / s.buildings.length : 0;
  return -disrepair - (adminOver(s) ? 4 : 0);
}

function eventsPart(m: MaatState): number {
  let sum = 0;
  for (const mod of m.mods) sum += mod.amount;
  return sum;
}

/** The signed contribution of each part to today's target. */
export function maatParts(s: GameState, ctx: SimContext): Record<MaatPart, number> {
  const rank = rankOf(s, ctx);
  return {
    food: foodPart(s),
    homes: homesPart(s),
    gods: godsPart(s, ctx, rank),
    justice: justicePart(s, ctx, rank),
    burial: burialPart(s, ctx, rank),
    order: orderPart(s),
    works: s.maat.lasting,
    events: eventsPart(s.maat),
  };
}

// ---------------------------------------------------------------- the daily step

function drift(m: MaatState): void {
  const gap = m.target - m.value;
  m.value = Math.abs(gap) <= K.maatDrift ? m.target : m.value + Math.sign(gap) * K.maatDrift;
}

/** Temporary modifiers count for the number of days they were given, then go. */
function ageMods(m: MaatState): void {
  for (const mod of m.mods) mod.days -= 1;
  m.mods = m.mods.filter((mod) => mod.days > 0);
}

/** The festival glow fades in a straight line, whatever height it was set to. */
function fadeFestival(m: MaatState): void {
  const left = m.festival - K.festivalMaat / K.festivalFade;
  // The small margin swallows rounding, so the glow ends at exactly nothing.
  m.festival = left > 1e-9 ? left : 0;
}

/**
 * A stoppage runs its days and ends; a new one can begin only while ma'at is below the threshold.
 * The generator is used only then, so a contented settlement draws no random numbers here.
 */
function updateStrike(s: GameState): void {
  const m = s.maat;
  if (m.strike > 0) {
    m.strike -= 1;
    if (m.strike === 0) logEvent(s, 'log.strikeOver');
    return;
  }
  if (m.value < K.strikeBelow && rand(s) < STRIKE_CHANCE) {
    m.strike = K.strikeDays;
    logEvent(s, 'log.strike', { days: K.strikeDays });
  }
}

export function updateMaat(s: GameState, ctx: SimContext): void {
  const m = s.maat;
  m.parts = maatParts(s, ctx);
  let sum = 0;
  for (const part of MAAT_PARTS) sum += m.parts[part];
  m.target = clamp(MAAT_BASE + sum, 0, 100);
  drift(m);
  ageMods(m);
  fadeFestival(m);
  updateStrike(s);
}

/** Multiplier on all work from the present ma'at. */
export function productivity(s: GameState): number {
  const share = clamp(s.maat.value, 0, 100) / 100;
  return K.productivityMin + (K.productivityMax - K.productivityMin) * share;
}

/** Adds a temporary change to the ma'at target. */
export function addMaatMod(s: GameState, amount: number, days: number): void {
  if (amount === 0 || days <= 0) return;
  s.maat.mods.push({ amount, days });
}

// ---------------------------------------------------------------- the festival command

/** What a festival held today would take from the stores: rations, or grain where rations are short. */
export function festivalCost(s: GameState): { good: GoodId; n: number; rations: number } {
  // During the five days at the year's end the feast is already half provided for.
  const share = seasonOf(s.day) === 3 ? 0.5 : 1;
  const rations = s.people * K.festivalCostRations * share;
  if (s.stock.rations + 1e-9 >= rations) return { good: 'rations', n: rations, rations };
  return { good: 'grain', n: rations * FESTIVAL_GRAIN_FACTOR, rations };
}

/** Days still to wait before another festival may be held; 0 if one may be held now. */
export function festivalDaysUntil(s: GameState): number {
  const last: number | undefined = s.acc[ACC_FESTIVAL_DAY];
  return last === undefined ? 0 : Math.max(0, last + K.festivalGap - s.day);
}

function hasBuilt(s: GameState, types: readonly BuildingId[]): boolean {
  return s.buildings.some((b) => b.built >= 1 && types.includes(b.type));
}

/** Can a festival be held today? */
export function checkFestival(s: GameState, _ctx: SimContext): Verdict {
  if (!hasBuilt(s, ['shrine', 'temple'])) return no('noShrine');
  if (festivalDaysUntil(s) > 0) return no('tooSoon');
  const cost = festivalCost(s);
  return s.stock[cost.good] + 1e-9 >= cost.n ? yes() : no('noGoods');
}

/** Holds a festival: the stores pay for the feast and the gods' part of ma'at glows for a season. */
export function holdFestival(s: GameState, ctx: SimContext): Verdict {
  const verdict = checkFestival(s, ctx);
  if (!verdict.ok) return verdict;
  const cost = festivalCost(s);
  s.stock[cost.good] = Math.max(0, s.stock[cost.good] - cost.n);
  s.maat.festival = K.festivalMaat;
  s.acc[ACC_FESTIVAL_DAY] = s.day;
  logEvent(s, 'log.festival');
  return verdict;
}
