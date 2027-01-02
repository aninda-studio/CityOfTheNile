// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 2: Nekhen (Hierakonpolis), c. 3500 BC. A village becomes a town: crafts, bread and beer,
// a shrine, trade by river, and the first dikes and canals.
//
// History (docs/research/egypt/02, section 5, and 08, entry 20): one of the largest settlements on
// the Nile, spread along the low desert with a river channel at its door; a brewery, a ceremonial
// court and a cemetery for its leaders are well evidenced. There is no writing yet and no ruler's
// name, so nobody is named and nothing is learnt from scribes. The goal is "the town's shrine", not
// the shrine of a named god: that the falcon god was worshipped here this early is inferred from
// later evidence. The market is a guess at this date and the history card says so.
//
// Early or guessed here, and said to be so on the card: dikes and canals (the oldest evidence is a
// macehead of c. 3100 BC: document 1, section 11), and the brickyard and mud-brick homes (the houses
// found at Nekhen were of wooden posts; Nubt had houses and a thick wall of brick in this age). The
// local court and the river trade with Nubt and Tjeni are the game's own, and the card says so.
//
// The potter's wheel of the rules is about a thousand years younger than this town. What potters had
// was a low stand that turns slowly, so missions 2 to 5 show the discovery as that (`readAs` below;
// src/content/text/early-crafts.en.ts), and the note on bread and beer tells of this age's breweries.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';
import { NO_WRITING, TURNING_STAND } from '../text/early-crafts.en';
import { FORMS } from './forms';

const TEXT = 'mission.m2';

/**
 * The potter's wheel is about a thousand years younger than this mission: it is shown as the low
 * turning stand that came before it. The note on bread and beer tells of the breweries of this age, not of
 * the bakeries of Giza, and those on the stores tell of pits and bins, not of the magazines of kings. And there
 * is no writing yet: nobody asks for more scribes.
 */
const READ_AS: Readonly<Record<string, string>> = Object.fromEntries(
  [...TURNING_STAND, ...NO_WRITING, 'b.bakery.h', 'b.granary.h', 'b.storehouse.h'].map((key) => [
    key,
    `${TEXT}.as.${key}`,
  ]),
);

const option = (id: string, n: number, effects: Omit<CardOptionDef, 'key'> = {}): CardOptionDef => ({
  key: `card.${id}.o${n}`,
  ...effects,
});

/** The day of the game on which a day of a year falls (years and days counted from 1). */
const dayOf = (year: number, dayOfYear: number): number => (year - 1) * 365 + dayOfYear - 1;

const step = (name: string, done: TutorialStepDef['done'], point?: string): TutorialStepDef => ({
  id: `${TEXT}.tut.${name}`,
  done,
  point,
});

/** One step for each new thing, then the player is left alone. */
const TUTORIAL: readonly TutorialStepDef[] = [
  step('bricks', { k: 'built', b: 'brickyard', n: 1 }, 'cat.materials'),
  step('potter', { k: 'built', b: 'potter', n: 1 }, 'cat.crafts'),
  step('market', { k: 'built', b: 'market', n: 1 }, 'cat.storage'),
  step('brewery', { k: 'built', b: 'bakery', n: 1 }, 'cat.food'),
  step('shrine', { k: 'built', b: 'shrine', n: 1 }, 'cat.religion'),
  step('dock', { k: 'built', b: 'dock', n: 1 }, 'cat.storage'),
  step('canal', { k: 'tap' }, 'tools'),
];

export const M2_NEKHEN: MissionDef = {
  id: 'm2',
  order: 2,
  text: TEXT,
  yearBC: 3500,
  seed: 3500,
  // The narrow valley of the south: a plain of moderate width on the town's bank (west), and behind
  // it a broad low desert, where the real town lay and where homes need wells.
  map: {
    w: 60,
    h: 80,
    riverAt: 0.6,
    riverWidth: 5,
    meander: 0.5,
    plainWest: 10,
    plainEast: 9,
    desertWest: 12,
    desertEast: 4,
    marsh: 0.3,
    mounds: 3,
    trees: 6,
    limestone: 2,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 30,
    stock: { grain: 160, fish: 40, reeds: 60, mudbrick: 60, wood: 30, pottery: 8 },
    known: [],
    deben: 30,
  },
  allowed: {
    buildings: [
      'house',
      'granary',
      'fishery',
      'garden',
      'huntersCamp',
      'pasture',
      'bakery',
      'well',
      'reedCutter',
      'brickyard',
      'woodcutter',
      'potter',
      'weaver',
      'storehouse',
      'market',
      'dock',
      'ferry',
      'court',
      'shrine',
      'cemetery',
    ],
    discoveries: ['pottersWheel', 'brickMoulds'],
    maxHouseLevel: 3,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  flood: { mean: 15, spread: 1.4 },
  goals: [
    { k: 'rank', n: 2 },
    { k: 'have', b: 'shrine', n: 1 },
    { k: 'stock', good: 'rations', n: 80 },
    { k: 'exports', n: 300 },
  ],
  mastery: [
    { k: 'maat', n: 75, days: 180 },
    { k: 'homes', level: 3, n: 30 },
    { k: 'noFamine', years: 4 },
  ],
  lastYear: 0,
  // Everyday goods by river, to and from the two other towns of the south that had outgrown their
  // neighbours (research document 2, section 5). Neither sells stone or metal.
  partners: [
    {
      id: 'm2.nubt',
      sells: { grain: 1.1, wood: 1.2, flax: 1.2 },
      buys: { rations: 1, pottery: 1, fish: 0.8 },
      every: 60,
      capacity: 140,
    },
    {
      id: 'm2.tjeni',
      sells: { grain: 1.2, reeds: 1.2, pottery: 1.2 },
      buys: { linen: 1, pottery: 0.9, rations: 0.9 },
      every: 75,
      capacity: 180,
    },
  ],
  expeditions: [],
  requests: [
    {
      id: 'm2.nubtGrain',
      day: dayOf(3, 150),
      good: 'grain',
      n: 80,
      days: 150,
      reward: { maat: 5, goods: { wood: 20 } },
      penalty: { maat: -3 },
    },
  ],
  cards: [
    {
      // Feasting at the ceremonial court is what its finds point to (research document 2, section 5).
      id: 'm2.feast',
      chance: 0.5,
      minYear: 2,
      needsBuilding: 'shrine',
      options: [
        option('m2.feast', 1, { cost: { rations: 40 }, maat: 6, people: 6 }),
        option('m2.feast', 2, { cost: { rations: 15 }, maat: 2 }),
        option('m2.feast', 3, { maat: -2 }),
      ],
    },
    {
      // Wild animals were buried at Nekhen about this time, a hartebeest among them (the same section).
      id: 'm2.wildAnimal',
      chance: 0.3,
      minYear: 2,
      needsBuilding: 'cemetery',
      options: [
        option('m2.wildAnimal', 1, { cost: { grain: 25 }, maat: 4 }),
        option('m2.wildAnimal', 2, { goods: { meat: 12 }, maat: 1 }),
        option('m2.wildAnimal', 3),
      ],
    },
  ],
  tutorial: TUTORIAL,
  readAs: READ_AS,
  drawAs: FORMS.m2,
  // The note on bread and beer by the mission's own key: the briefing shows this card before `readAs` holds.
  historyCards: ['b.market.h', `${TEXT}.as.b.bakery.h`, 'note.floodNames', 'note.maat'],
};
