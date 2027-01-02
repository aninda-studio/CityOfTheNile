// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the card of a living being says beside what it is and what it is doing: whose it is, with how many it
// lives, in which year of its life it is, and what is particular about it. Each company puts its own card together
// from these few helpers; the words stand in src/content/text/life.en.ts (`life.line`, `life.age`, `life.temper`).
//
// Only what is so may be said: a trait is told of somebody only where it changes what they do.
import type { Building } from '../core/types';
import type { Being } from './being';
import { scatter } from './scatter';
import type { Words } from './types';

// ---------------------------------------------------------------- how many, and where

/** From two to so many a number is written as a word. */
const IN_WORDS = 12;
/** Homes hold no more than this; the words for them end here. */
const LARGEST_HOME = 16;

const numeral = (n: number): string | number => (n >= 2 && n <= IN_WORDS ? `life.n.${n}` : n);

/** A plain line: `life.line.<name>`, with the place that it names if it names one. */
export const line = (name: string, place?: string): Words =>
  place === undefined ? { key: `life.line.${name}` } : { key: `life.line.${name}`, args: { place } };

/** A line that counts: "One of {n} kept at {place}", and `life.line.<name>.one` where there is only this one. */
export function counted(name: string, n: number, place?: string): Words {
  if (n <= 1) return line(`${name}.one`, place);
  const args = { n: numeral(n) };
  return { key: `life.line.${name}`, args: place === undefined ? args : { ...args, place } };
}

/** For those who go together of their own accord: alone, one of a pair, one of so many. */
export function together(name: string, n: number): Words {
  if (n <= 1) return line('alone');
  return n === 2 ? line('pair') : counted(name, n);
}

/** A building as it stands inside a sentence: a home by the number of its people, any other by its sort. */
export function placeOf(b: Building): string {
  const people = Math.round(b.people ?? 0);
  return b.type === 'house' && people >= 2 && people <= LARGEST_HOME
    ? `life.house.${people}`
    : `life.place.${b.type}`;
}

/** How many of its kind there are in the town now. */
export function kindred(me: Being): number {
  let n = 0;
  for (const m of me.company.town.beings) if (m.kind === me.kind && !m.leaving) n++;
  return n;
}

// ---------------------------------------------------------------- its age

interface Years {
  readonly from: number;
  /** The last year that one of them sees in the town, and the first in which it counts as old. */
  readonly to: number;
  readonly old?: number;
}

/**
 * In which year of their lives they are, for those that are born in keeping: of a wild one, and of one that was
 * caught wild, nobody knows it. The years themselves are guesses.
 */
const YEARS: Readonly<Record<string, Years>> = {
  cow: { from: 3, to: 14, old: 13 },
  ox: { from: 3, to: 14, old: 13 },
  donkey: { from: 3, to: 20, old: 18 },
  sheep: { from: 2, to: 8, old: 8 },
  ram: { from: 2, to: 8, old: 8 },
  goat: { from: 2, to: 8, old: 8 },
  pig: { from: 2, to: 3 },
  dog: { from: 2, to: 11, old: 10 },
  cur: { from: 2, to: 11, old: 10 },
  hound: { from: 2, to: 9, old: 9 },
  cat: { from: 2, to: 10, old: 10 },
  goose: { from: 2, to: 6 },
};
const FIRST_YEAR: ReadonlySet<string> = new Set(['calf', 'foal', 'lamb', 'kid']);
const YEAR = 365;
const MONTH = 30;

/** The line on its age, if there is anything to say. Each has a birthday of its own; after its last year another follows it. */
export function ageOfOne(me: Being): Words[] {
  const { name } = me.kind;
  if (FIRST_YEAR.has(name)) {
    const month = 1 + Math.floor(me.days / MONTH);
    return [{ key: 'life.age.month', args: { nth: `life.nth.${Math.max(1, Math.min(13, month))}` } }];
  }
  const years = YEARS[name];
  if (!years) return [];
  const span = years.to - years.from + 1;
  const lived = scatter(me.seed, 41) * span + me.company.town.state.day / YEAR;
  const nth = years.from + Math.floor(lived % span);
  const old = years.old !== undefined && nth >= years.old;
  return [{ key: old ? 'life.age.old' : 'life.age', args: { nth: `life.nth.${nth}` } }];
}

// ---------------------------------------------------------------- what is particular about it

type Trait = 'bold' | 'shy' | 'lively' | 'lazy';
/** The word for each trait that has an effect in this company: `life.temper.<word>`. */
export type Traits = Readonly<Partial<Record<Trait, string>>>;

/** Birds that go up together: the shyest sees the danger, the quick are up first (flock.ts). */
export const OF_A_FLOCK: Traits = { shy: 'shy.wild', lively: 'lively.flock', lazy: 'lazy.flock' };
/** Beasts of the wild that go together: the boldest sets out first (band.ts). */
export const OF_A_BAND: Traits = { shy: 'shy.wild', bold: 'bold.band' };
/** Those of whom each minds for itself how near it lets one come. */
export const OF_THE_WILD: Traits = { shy: 'shy.wild', bold: 'bold.wild' };
const OF_ONE_ALONE: Traits = { shy: 'shy.wild.one', bold: 'bold.wild.one' };

/** So far from the middle a trait is worth a sentence when nobody is there to be compared with. */
const MARKED = 0.35;

function degree(me: Being, trait: Trait): number {
  const { bold, lively } = me.temper;
  if (trait === 'bold') return bold - 0.5;
  if (trait === 'shy') return 0.5 - bold;
  return trait === 'lively' ? lively - 0.5 : 0.5 - lively;
}

/** The most marked of those traits that have a word and pass the test. */
function strongest(me: Being, traits: Traits, passes: (trait: Trait) => boolean, ending = ''): Words[] {
  let word = '';
  let most = 0;
  for (const [trait, name] of Object.entries(traits) as [Trait, string][]) {
    const much = degree(me, trait);
    if (much <= most || !passes(trait)) continue;
    most = much;
    word = name;
  }
  return word ? [{ key: `life.temper.${word}${ending}` }] : [];
}

/** One sentence on somebody who is unlike most of its kind; nothing about the others. */
export const temperOf = (me: Being, traits: Traits): Words[] =>
  strongest(me, traits, (trait) => degree(me, trait) > MARKED);

/**
 * Among several it is said of the one that is the boldest of them, the shyest, the quickest, the slowest; and
 * where there are only two, in the words for two (`life.temper.<word>.two`).
 */
export function temperAmong(me: Being, all: readonly Being[], traits: Traits): Words[] {
  const others = all.filter((m) => m !== me && !m.leaving);
  if (others.length === 0) return traits.shy ? temperOf(me, OF_ONE_ALONE) : [];
  const most = (trait: Trait): boolean => others.every((m) => degree(m, trait) < degree(me, trait));
  return strongest(me, traits, most, others.length === 1 ? '.two' : '');
}
