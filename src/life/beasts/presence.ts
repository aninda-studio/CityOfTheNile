// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which wild kind is met in which age, how often, and at what time of the year. The table is that of part 2
// of birds.md, animals-wild.md and small-life.md in docs/research/life, under the names used there; a test reads
// it in the sheets and compares, so that evidence and game cannot drift apart.
import { K } from '../../core/constants';
import { scatter, seedOf, seedOfWord } from '../scatter';
import type { Town } from '../town';

/**
 * How often somebody who lives in the town meets a kind, in the ages of the eight missions: `e` every day,
 * `c` most weeks, `s` a few times a year, `r` once in years, `-` never in the wild.
 */
export const MET: Readonly<Record<string, string>> = {
  // birds.md
  ibis: 'sscccscc',
  glossyibis: 'ssssssss',
  hermitibis: 'sssssr--',
  egret: 'cccccccc',
  heron: 'cccccccc',
  nightheron: 'ssssssss',
  stork: 'rcrrrcrc',
  blackstork: 'rsrrrsrs',
  saddlebill: 'sssrr---',
  spoonbill: 'ssssssss',
  flamingo: 'srrrrrsr',
  pelican: 'ssssssss',
  cormorant: 'cscssscs',
  crane: 'sscccsss',
  goose: 'cscccscs',
  nilegoose: 'ssssssss',
  duck: 'ececccec',
  coot: 'cscssscs',
  moorhen: 'srsssrsr',
  lapwing: 'cccccccc',
  plover: 'scssscsc',
  avocet: 'srsssrss',
  kingfisher: 'cccccccc',
  hoopoe: 'cccccccc',
  dove: 'cccccccc',
  sparrow: 'sceeeeee',
  swallow: 'cccccccc',
  wagtail: 'cccccccc',
  quail: 'cccccccc',
  crow: 'eeeeeeee',
  raven: 'ssssssss',
  kite: 'eeeeeeee',
  vulture: 'cccccccc',
  griffon: 'ssssssss',
  falcon: 'cccccccc',
  owl: 'cccccccc',
  roller: 'ssssssss',
  shrike: 'ssssssss',
  oriole: 'ssssssss',
  beeeater: 'cccccccc',
  bulbul: '------r-',
  lark: 'cccccccc',
  sandgrouse: 'ssssssss',
  swift: 'cccccccc',
  // animals-wild.md
  hippo: 'cccssssr',
  hippocalf: 'cccssssr',
  crocodile: 'cccccccc',
  turtle: 'cccsssss',
  monitor: 'scssscsc',
  cobra: 'ssssssss',
  viper: 'ssssssss',
  watersnake: 'r-rrr-r-',
  lizard: 'eeeeeeee',
  gecko: 'eeeeeeee',
  tortoise: '--------',
  gazelle: 'ccccssss',
  hartebeest: 'srsssrsr',
  oryx: 'rrr---rr',
  addax: 'r-r-----',
  ibex: 'rrrsssrs',
  barbarysheep: 'rsrrrr-r',
  ostrich: 'sssrrrrs',
  aurochs: 's-srr-r-',
  wildass: 'sssrrrrr',
  giraffe: '--------',
  elephant: '--------',
  lion: 'rrrrrrrr',
  leopard: 'rrrrrrr-',
  cheetah: '--------',
  baboon: '--------',
  deer: '--r-----',
  jackal: 'cccccccc',
  fox: 'cccccccc',
  hyena: 'ssssssss',
  wilddog: 'rrr-----',
  hare: 'cccccccc',
  hedgehog: 'cscccscs',
  porcupine: '---rrr--',
  otter: '---rrr--',
  mongoose: 'cscccscs',
  genet: '------rr',
  junglecat: 'cccccccc',
  wildcat: 'ssssssss',
  boar: 's-sss-s-',
  jerboa: 'ssssssss',
  rat: 'cccccccc',
  mouse: 'eeeeeeee',
  bat: 'eeeeeeee',
  // small-life.md
  tilapia: 'eeeeeeee',
  catfish: 'eeeeeeee',
  synodontis: 'cccccccc',
  perch: 'cccssscr',
  mullet: 'rrcccsss',
  silverfish: 'scssscsc',
  elephantfish: 'ssssssss',
  puffer: 'ssssssss',
  eel: 'rrsrrrrr',
  tigerfish: 'ssssssss',
  fry: 'eeeeeeee',
  frog: 'eeeeeeee',
  tadpole: 'eeeeeeee',
  toad: 'cccccccc',
  snail: 'cccccccc',
  mussel: 'cccccccc',
  dragonfly: 'cccccccc',
  butterfly: 'cccccccc',
  bee: 'sssss---',
  wasp: 'cccccccc',
  locust: 'rrrrrrrr',
  grasshopper: 'cccccccc',
  cricket: 'cccccccc',
  scarab: 'cccccccc',
  beetle: 'cccccccc',
  grain: '---ssccc',
  fly: 'eeeeeeee',
  gnat: 'eeeeeeee',
  ant: 'eeeeeeee',
  scorpion: 'cecccece',
  louse: 'eeeeeeee',
  flea: 'eeeeeeee',
  termite: 'rrrrrrrr',
  firefly: '--------',
};

/** Of all the time in which a kind could be there, the share in which a group of it is: [guess], after the words above. */
const SHARE: Readonly<Record<string, number>> = { e: 1, c: 0.75, s: 0.2, r: 0.03 };

/** Seconds for which a group stays in the valley, or stays away: a little more than two shown days. */
const VISIT = 400;
/** In the first so many seconds of a town, its first year, nobody comes who is met once in years. */
const EVERYDAY_FIRST = 329;
/** Whoever has not come yet stays away when its time in the valley is all but over: so many days before the end. */
const TOO_LATE = 20;

/** The share for a kind in the age of a town. */
export const shareOf = (kind: string, age: number): number => SHARE[MET[kind]?.[age - 1] ?? '-'] ?? 0;

/**
 * Whether the k-th group of a kind is in the valley at this moment. Each group comes and goes by its own times, by
 * the days for which the town has stood: the same saved game always finds the same guests, and a later one others.
 */
export function visits(
  town: Pick<Town, 'age' | 'seed' | 'stood'>,
  name: string,
  kind: string,
  k: number,
): boolean {
  const share = shareOf(kind, town.age);
  if (share >= 1 || share <= 0) return share > 0;
  if (share <= SHARE.r && town.stood < EVERYDAY_FIRST) return false;
  const seed = seedOf(seedOfWord(name), k, town.seed);
  return scatter(seed, Math.floor(town.stood / VISIT + scatter(seed, 1)), 3) < share;
}

/**
 * A time of the year, as days of the game's year, in which day 0 is the 25th of June. It may go over the turn of the
 * year; and it may hold for the towns of Upper Egypt only.
 */
export type Season = readonly [from: number, to: number, only?: 'south'];

/** The ages whose towns lie in Upper Egypt. */
const SOUTH: ReadonlySet<number> = new Set([2, 6, 8]);
export const inTheSouth = ([a, b]: Season): Season => [a, b, 'south'];

const BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;
const MIDSUMMER = BEFORE[5] + 25;

/** The day of the game's year for a day of the calendar: `on(10, 1)` is the first of October. */
export const on = (month: number, day: number): number =>
  ((BEFORE[month - 1] ?? 0) + day - MIDSUMMER + K.daysPerYear) % K.daysPerYear;

/** From one day of the calendar to another: `from(10, 1, 3, 31)`. */
export const from = (month: number, day: number, toMonth: number, toDay: number): Season => [
  on(month, day),
  on(toMonth, toDay),
];

/** Whether a day of the game's year lies in one of the times, in a town of this age. None given: all the year. */
export function inSeason(day: number, year: readonly Season[] | undefined, age = 0): boolean {
  if (!year) return true;
  return year.some(([a, b, only]) => {
    if (only === 'south' && !SOUTH.has(age)) return false;
    return a <= b ? day >= a && day <= b : day >= a || day <= b;
  });
}

/** When the young of a kind are born, and for how many days they are counted among the young. */
export interface Births {
  readonly born: Season;
  readonly stays: number;
}

/**
 * How many days old one of the young is on a day of the year; -1 when it is not born yet, or no longer among them.
 * `birthday` says when in the time of births its own day is, 0 to 1: so they do not all come in one night, and
 * are not all gone in another.
 */
export function daysOld(day: number, { born: [first, last], stays }: Births, birthday: number): number {
  const year = K.daysPerYear;
  const long = (last - first + year) % year;
  const age = Math.floor((day - first - birthday * long + 2 * year) % year);
  return age < stays ? age : -1;
}

/** Whether it is worth the while still to come: the time in the valley goes on for some weeks. */
export const worthComing = (day: number, year: readonly Season[] | undefined, age = 0): boolean =>
  inSeason(day, year, age) && inSeason((day + TOO_LATE) % K.daysPerYear, year, age);
