// SPDX-License-Identifier: GPL-3.0-or-later
//
// Scribes and knowledge (technical design 5.11).
//
// Scribes' offices let the settlement run so many fields and workplaces well; beyond that, work slows a
// little. Schools turn papyrus into knowledge points, which are spent on discoveries.
import { K } from './constants';
import { logEvent, no, yes } from './events';
import type { BuildingId, DiscoveryId, GameState, SimContext, Verdict } from './types';

/** Names under which the administrative load and capacity of the day are kept in `s.acc`. */
const ACC_LOAD = 'adminLoad';
const ACC_CAPACITY = 'adminCap';

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

function fieldTiles(s: GameState): number {
  let n = 0;
  for (const crop of s.map.crop) if (crop !== 0) n += 1;
  return n;
}

/**
 * How many buildings of a type are doing their job in full, counting each by its share of staff and by
 * how well it is supplied with what it uses.
 */
function workingShare(s: GameState, ctx: SimContext, type: BuildingId): number {
  const jobs = ctx.content.buildings[type].jobs;
  let sum = 0;
  for (const b of s.buildings) {
    if (b.type !== type || b.built < 1 || b.paused) continue;
    sum += (jobs > 0 ? clamp01(b.staff / jobs) : 1) * clamp01(b.buf);
  }
  return sum;
}

/** Records to keep: every finished building adds its load, and every field tile a little. */
export function adminLoadOf(s: GameState, ctx: SimContext): number {
  let load = fieldTiles(s) * K.adminFieldLoad;
  for (const b of s.buildings) {
    if (b.built >= 1) load += ctx.content.buildings[b.type].adminLoad;
  }
  return load;
}

/** Records the settlement can keep: a little without scribes, much more with staffed, supplied offices. */
export function adminCapacityOf(s: GameState, ctx: SimContext): number {
  return K.adminBase + K.adminPerOffice * workingShare(s, ctx, 'scribes');
}

/** Knowledge points gained per day. */
export function knowledgePerDay(s: GameState, ctx: SimContext): number {
  return (
    K.knowledgeBase + s.people * K.knowledgePerHead + K.knowledgePerSchool * workingShare(s, ctx, 'school')
  );
}

export function updateKnowledge(s: GameState, ctx: SimContext): void {
  s.acc[ACC_LOAD] = adminLoadOf(s, ctx);
  s.acc[ACC_CAPACITY] = adminCapacityOf(s, ctx);
  s.knowledge.points += knowledgePerDay(s, ctx);
}

export function knows(s: GameState, d: DiscoveryId): boolean {
  return s.knowledge.known.includes(d);
}

/** Efficiency multiplier from administration: 1 when the scribes keep up, less when over capacity. */
export function adminFactor(s: GameState): number {
  const load: number | undefined = s.acc[ACC_LOAD];
  const capacity: number | undefined = s.acc[ACC_CAPACITY];
  if (load === undefined || capacity === undefined || capacity <= 0) return 1;
  return 1 - K.adminOverPenalty * clamp01((load - capacity) / capacity);
}

/** True when administrative load is above capacity. */
export function adminOver(s: GameState): boolean {
  const load: number | undefined = s.acc[ACC_LOAD];
  const capacity: number | undefined = s.acc[ACC_CAPACITY];
  return load !== undefined && capacity !== undefined && load > capacity;
}

/** Can this discovery be made now? */
export function checkResearch(s: GameState, ctx: SimContext, d: DiscoveryId): Verdict {
  const def = ctx.content.discoveries[d];
  if (!def) return no('unknown');
  if (knows(s, d)) return no('alreadyKnown');
  if (!ctx.mission.allowed.discoveries.includes(d)) return no('notAllowed');
  if (!def.needs.every((need) => knows(s, need))) return no('needsDiscovery');
  if (s.knowledge.points + 1e-9 < def.cost) return no('noPoints');
  return yes();
}

/** Spends the points and makes the discovery. */
export function research(s: GameState, ctx: SimContext, d: DiscoveryId): Verdict {
  const verdict = checkResearch(s, ctx, d);
  if (!verdict.ok) return verdict;
  s.knowledge.points = Math.max(0, s.knowledge.points - ctx.content.discoveries[d].cost);
  s.knowledge.known.push(d);
  logEvent(s, 'log.discovery', { name: `disc.${d}` });
  return verdict;
}
