// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which beasts people kept in which age, and at which homes they stand. The table is that of part 2 of
// docs/research/life/animals-kept.md; a test reads it there and compares. How many homes of a sort keep a
// kind is a guess that keeps to its words.
import type { Building } from '../../core/types';
import { scatter, seedOfWord } from '../scatter';
import type { Town } from '../town';

/**
 * How common a kept kind is in the place of each of the eight missions: `e` everywhere, `c` common, `s` some,
 * `g` in the yards of the great, `r` rare, `-` not there.
 */
export const KEEPS = {
  ox: 'sccccscc',
  cow: 'sccccscc',
  donkey: '-rsccccc',
  sheep: 'escccsss',
  goat: 'sccccccc',
  pig: 'cscsrssc',
  hound: '-rssssss',
  dog: 'cccccccc',
  cat: '-r----rs',
  // In the ages of the fourth to the seventh mission they belong to the estates.
  goose: '--rsssss',
  gosling: '----rrrs',
  tamecrane: '---ggggr',
  oryx: '-rrgggrr',
  ibex: '-rrgggrr',
  gazelle: '-rrgggrr',
  monkey: '-r-rrrrr',
  baboon: '-r--rrrr',
} as const satisfies Readonly<Record<string, string>>;

export type KeptKind = keyof typeof KEEPS;

/** The letter of a kind in an age. */
export const kept = (kind: KeptKind, age: number): string => KEEPS[kind][age - 1] ?? '-';

/** Of the places that there are for a kind, the share that it fills: [guess], after the words of the table. */
const SHARE: Readonly<Record<string, number>> = { e: 1, c: 0.7, s: 0.3, r: 0.04 };

/** How likely a kind is at a place that would suit it; what belongs to the great is met only in their yards. */
export function likelihood(kind: KeptKind, age: number, great: boolean): number {
  const letter = kept(kind, age);
  if (letter === 'g') return great ? 0.5 : 0;
  if (kind === 'goose' && age < 8 && !great) return 0;
  return SHARE[letter] ?? 0;
}

/** In the first villages there was one goat to twenty sheep (part 1 of the sheet); later the table tells. */
export const ofAFlock = (kind: KeptKind, age: number, great: boolean): number =>
  kind === 'goat' && age === 1 ? 0.05 : likelihood(kind, age, great);

/**
 * Of all homes of small people so many have sheep, or goats, in their own yard: [guess], after the words of the table.
 * "Everywhere" is most yards, "common" about every fourth, and "some" a few on the map.
 */
const WITH_A_FLOCK: Readonly<Record<string, number>> = { e: 0.8, c: 0.25, s: 0.08, r: 0.015 };
/** The higher the rank, the seldomer: the beasts of the great stand elsewhere. [guess] */
const BY_RANK: Readonly<Record<number, number>> = { 1: 1, 2: 1, 3: 0.7, 4: 0.4, 5: 0.15 };

/** How many sheep and goats a home keeps in its yard: two or three where everybody has some, else one or two. */
export function flockOf(town: Town, b: Building): number {
  const [sheep, goats] = [kept('sheep', town.age), kept('goat', town.age)];
  const none = (1 - (WITH_A_FLOCK[sheep] ?? 0)) * (1 - (WITH_A_FLOCK[goats] ?? 0));
  if (!chosen(town, b, 'flock', (1 - none) * (BY_RANK[b.level ?? 1] ?? 0))) return 0;
  const least = sheep === 'e' || goats === 'e' ? 2 : 1;
  return least + (chosen(town, b, 'one more', 0.5) ? 1 : 0);
}

/** Days without food in a year after which few beasts are left in the yards, and what is left then: [guess]. */
const EATEN_UP = 40;
const SPARED = 0.3;

/**
 * What hunger has left of the beasts at home: 1 where nobody has gone without. A lean year empties the yards of
 * the small people house by house, and in the course of the next good one they fill again.
 */
export function leftBy(town: Town): number {
  const { years, hungerDaysThisYear } = town.state.stats;
  const before = years.length > 0 ? years[years.length - 1].hungerDays : 0;
  const days = hungerDaysThisYear + before * (1 - town.day / 365);
  return 1 - (1 - SPARED) * Math.min(1, days / EATEN_UP);
}

/** Whether a building is one of so many in a hundred that have something: always the same ones. */
export const chosen = (town: Town, b: Building, what: string, share: number): boolean =>
  scatter(b.id, seedOfWord(what), town.seed) < share;

/** The house of the governor, the stores, and the homes of the highest rank: there are yards for show. */
export function isGreat(town: Town, b: Building | undefined): boolean {
  if (!b) return false;
  if (b.type === 'townCentre' || b.type === 'storehouse' || b.type === 'court') return true;
  const rank = b.type === 'house' ? (b.level ?? 1) : 0;
  return rank >= 5 || (rank === 4 && chosen(town, b, 'estate', 0.12));
}

/** Finished homes, and the governor's house. */
export function homes(town: Town): Building[] {
  return [...town.buildings('townCentre'), ...town.buildings('house')].filter((b) => b.built >= 1);
}

/** Tiles from the wall of the nearest temple or shrine to a building. */
export function fromTemples(town: Town, b: Building): number {
  let least = Number.POSITIVE_INFINITY;
  for (const type of ['shrine', 'temple', 'greatTemple', 'sunTemple'] as const) {
    for (const t of town.buildings(type)) {
      const dx = Math.max(t.x - (b.x + b.w), b.x - (t.x + t.w), 0);
      const dy = Math.max(t.y - (b.y + b.h), b.y - (t.y + t.h), 0);
      least = Math.min(least, Math.hypot(dx, dy));
    }
  }
  return least;
}
