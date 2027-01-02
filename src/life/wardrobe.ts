// SPDX-License-Identifier: GPL-3.0-or-later
//
// What people have on: by the age of the mission, by who they are, and by what they are about. The workshop makes one
// body for each dress (art/blender/live/dress.py). Which dress belongs to which age and work:
// docs/research/visual/people-animals.md, "menDress", "womenDress", "children", "hair", "elders" and part 3; which rank
// wears it: docs/research/life/ranks.md 2; who wraps up when: docs/research/life/weather-and-people.md 3.

/** What somebody has dressed for. */
export type Wear =
  /** The street, the market, clean work under a roof, and the evening before the door. */
  | 'town'
  /** The same for people of a better home. */
  | 'good'
  /** Heavy work out of doors: field, river, mud and stone. */
  | 'toil'
  /** Grain, flour and chaff. */
  | 'dust'
  /** Behind a herd. */
  | 'herd'
  /** On the rope of a net, or of a block of stone. */
  | 'nets'
  | 'ropes'
  /** A cold morning, and nothing to do for the hands. */
  | 'cold'
  /** Whoever oversees, serves in a temple, stands guard, or heads a great house. */
  | 'office'
  | 'temple'
  | 'guard'
  | 'noble';

type Chest = Readonly<Partial<Record<Wear, readonly (readonly string[])[]>>>;

/**
 * One column for each of the eight ages; several names where one is drawn, a common one more than once; `=` as in the
 * age before. What a chest does not hold is worn as in town.
 */
function chest(told: Partial<Record<Wear, string>> & { town: string }): Chest {
  const out: Partial<Record<Wear, readonly (readonly string[])[]>> = {};
  for (const [wear, row] of Object.entries(told)) {
    const ages: (readonly string[])[] = [];
    for (const cell of row.split('|')) {
      const names = cell.trim().split(/\s+/);
      ages.push(names[0] === '=' ? ages[ages.length - 1] : names);
    }
    out[wear as Wear] = ages;
  }
  return out;
}

const MEN = chest({
  town: 'first-man first-man first-caped | early-man | banded | man man curly | = | = | man | man-bob man-bob man',
  // The king's own people and the better homes of the third age have the wrap; field hands still have the band.
  good: 'first-man first-caped | early-man | man | man curly | = | = | man | man-bob',
  // Two men in ten wear the leather net of the eighth age. [guess]
  toil: 'first-man | early-man | banded | worker | = | = | man | worker worker worker worker net',
  // Now and then an older one with a beard and a stiff kilt of matting.
  herd: 'first-man first-caped | early-man | banded | worker worker herdsman | = | = | man | worker',
  nets: 'first-man | early-man | banded | worker | = | = | shirt | worker',
  ropes: 'first-man | early-man | banded | worker | = | = | man | man',
  cold: 'first-caped | early-man | cloaked | = | = | = | = | =',
  office: 'first-caped | early-man | man | official | = | = | official-long | official-fine',
  temple: 'first-caped | early-man | priest | = | = | = | = | =',
  guard: 'first-man | early-man | banded | guard | = | = | = | man-bob',
  noble: 'first-caped | early-man | man | noble | = | = | = | noble-fine',
});

const WOMEN = chest({
  town: 'first-woman | early-woman | woman | = | = | = | = | woman-late',
  // A cloth over the hair, another round the hips.
  dust: 'first-woman | early-woman | workwoman | = | = | = | woman | woman-late',
  cold: 'first-woman | early-woman | cloaked-woman | = | = | = | = | =',
  noble: 'first-woman | early-woman | woman | lady | = | = | = | lady-late',
});

const OLD_MEN = chest({
  town: 'early-elder | = | elder | = | = | = | = | =',
  cold: 'early-elder | = | elder-cloaked | = | = | = | = | =',
});
const OLD_WOMEN = chest({ town: 'early-crone | = | crone | = | = | = | = | =' });
// One boy in three has the lock at the side of the head.
const BOYS = chest({ town: 'early-boy | = | boy boy boy-lock | = | = | = | = | =' });
const GIRLS = chest({ town: 'early-girl | = | girl | = | = | = | = | =' });
const SMALL = chest({ town: 'early-child | = | child child-girl | = | = | = | = | =' });

/** Whose chest it is, by the name of their kind (kinds/people.ts). */
const CHESTS: Readonly<Record<string, Chest>> = {
  man: MEN,
  worker: MEN,
  herdsman: MEN,
  driver: MEN,
  woman: WOMEN,
  workwoman: WOMEN,
  elder: OLD_MEN,
  crone: OLD_WOMEN,
  boy: BOYS,
  girl: GIRLS,
  child: SMALL,
};

/**
 * The body that somebody of a kind has in an age (1 to 8) when dressed for something; `draw`, 0 to 1, stays the same
 * all their life. Empty for kinds that wear nothing but their own coat.
 */
export function dressOf(kind: string, wear: Wear, age: number, draw: number): string {
  const own = CHESTS[kind];
  const row = own?.[wear] ?? own?.town;
  if (!row) return '';
  const names = row[Math.min(row.length, Math.max(1, age)) - 1];
  return names[Math.min(names.length - 1, Math.floor(draw * names.length))];
}

/** What people of a kind have on as a rule. */
export const usualWear = (kind: string): Wear =>
  kind === 'worker' ? 'toil' : kind === 'herdsman' || kind === 'driver' ? 'herd' : 'town';

/** Every dress that is worn in an age, for the tests and for the workshop's list. */
export function wornIn(age: number): ReadonlySet<string> {
  const out = new Set<string>();
  for (const own of Object.values(CHESTS))
    for (const row of Object.values(own)) for (const name of row[age - 1]) out.add(name);
  return out;
}
