// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 4: Saqqara in the reign of Djoser, c. 2650 BC. Egypt's first pyramid, in stone: quarries,
// hauling, a monument that rises in stages, crews paid in bread and beer, and the call-up.
//
// History (docs/research/egypt/02, section 8; 07, sections 1 and 6): the firmest ground of the four.
// The Step Pyramid began as a square, flat-topped tomb, was enlarged, then built over with four steps
// and at last six; some of these stages are inferred. The official Imhotep is credited with it; no
// text of his time says who designed it, and his attested title is chancellor. How many people built
// it and how long it took were not found, so the mission sets no time limit.
//
// Guessed or borrowed from later evidence, and said to be so on the card: the call-up paid in bread
// and beer (known from later reigns), sledges and ramps (how this pyramid's stone was moved is not
// recorded), and the physician's house (physicians are known at the courts of the pyramid age, but no
// house of theirs). The king's men did fetch copper from Sinai: their slag and crucibles lie there.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';
import { TURNING_STAND } from '../text/early-crafts.en';
import { FORMS } from './forms';

const TEXT = 'mission.m4';

/**
 * The first potter's wheels known are of a later age than this mission: here the discovery is the low turning
 * stand that came before them.
 */
const READ_AS: Readonly<Record<string, string>> = Object.fromEntries(
  TURNING_STAND.map((key) => [key, `${TEXT}.as.${key}`]),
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

const TUTORIAL: readonly TutorialStepDef[] = [
  step('quarry', { k: 'built', b: 'quarry', n: 1 }, 'cat.materials'),
  step('rations', { k: 'stock', good: 'rations', n: 120 }, 'cat.food'),
  step('site', { k: 'placed', b: 'stepPyramid', n: 1 }, 'cat.works'),
  step('callUp', { k: 'tap' }, 'more'),
];

export const M4_SAQQARA: MissionDef = {
  id: 'm4',
  order: 4,
  text: TEXT,
  yearBC: 2650,
  seed: 2650,
  // The west bank below the desert edge of Saqqara: a broad plain to feed the crews, a wide shelf
  // of low desert for the pyramid and the quarry camps, and limestone in the rock behind.
  map: {
    w: 76,
    h: 92,
    riverAt: 0.66,
    riverWidth: 5,
    meander: 0.45,
    plainWest: 27,
    plainEast: 8,
    desertWest: 13,
    desertEast: 3,
    marsh: 0.4,
    mounds: 3,
    trees: 7,
    limestone: 4,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 60,
    stock: {
      grain: 510,
      fish: 60,
      rations: 60,
      reeds: 100,
      mudbrick: 220,
      wood: 70,
      pottery: 24,
      linen: 12,
      papyrus: 10,
      copper: 8,
      tools: 8,
    },
    known: ['nilometer', 'recordKeeping', 'pottersWheel', 'brickMoulds', 'copperTools', 'stoneMasonry'],
    deben: 100,
  },
  allowed: {
    buildings: [
      'house',
      'granary',
      'fishery',
      'garden',
      'pasture',
      'dateGrove',
      'bakery',
      'well',
      'nilometer',
      'reedCutter',
      'brickyard',
      'woodcutter',
      'quarry',
      'potter',
      'weaver',
      'papyrusMaker',
      'coppersmith',
      'storehouse',
      'market',
      'dock',
      'ferry',
      'scribes',
      'court',
      'physician',
      'guardPost',
      'expeditionOffice',
      'shrine',
      'temple',
      'cemetery',
      'mastaba',
      'stepPyramid',
    ],
    discoveries: [
      'nilometer',
      'recordKeeping',
      'pottersWheel',
      'brickMoulds',
      'copperTools',
      'stoneMasonry',
      'oxPlough',
      'granaryDesign',
      'sledge',
      'weights',
      'medicine',
      'ramps',
    ],
    maxHouseLevel: 4,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  flood: { mean: 15, spread: 1.4 },
  goals: [
    { k: 'monument', b: 'stepPyramid' },
    { k: 'rank', n: 2 },
    { k: 'maat', n: 65, days: 240 },
    { k: 'noFamine', years: 3 },
  ],
  mastery: [
    { k: 'before', year: 8, goal: { k: 'monument', b: 'stepPyramid' } },
    { k: 'deliver', request: 'm4.wallStone' },
    { k: 'homes', level: 4, n: 10 },
  ],
  lastYear: 0,
  partners: [
    {
      id: 'm4.delta',
      sells: { grain: 1.1, flax: 1.1, wood: 1.2 },
      buys: { linen: 1, pottery: 1, papyrus: 1.1 },
      every: 60,
      capacity: 300,
    },
    {
      id: 'm4.south',
      sells: { grain: 1.2, linen: 1.2, pottery: 1.1 },
      buys: { rations: 0.9, papyrus: 1, linen: 0.9 },
      every: 75,
      capacity: 300,
    },
  ],
  expeditions: [
    {
      // State expeditions to Sinai for turquoise are reported from this dynasty on (document 5,
      // section 4.3, a row without a source), and Sneferu's annals record turquoise mining there
      // (document 2, section 8). Copper also came from Sinai (document 5), but that these expeditions
      // fetched it is the game's, which the history card says.
      id: 'm4.sinai',
      days: 100,
      workers: 25,
      rations: 50,
      cost: { pottery: 6 },
      returns: { copper: 40 },
      risk: 0.2,
    },
  ],
  requests: [
    {
      // Fine stone for the casing of the great wall round the pyramid (document 2, section 8).
      id: 'm4.wallStone',
      day: dayOf(3, 130),
      good: 'limestone',
      n: 200,
      days: 300,
      reward: { maat: 6, goods: { copper: 12 } },
      penalty: { maat: -5 },
    },
  ],
  cards: [
    {
      // The plan changed more than once while the tomb was building (document 2, section 8).
      id: 'm4.newPlan',
      chance: 0.35,
      minYear: 2,
      needsBuilding: 'quarry',
      options: [
        option('m4.newPlan', 1, { cost: { rations: 40 }, maat: 4 }),
        option('m4.newPlan', 2, { cost: { limestone: 30 }, maat: 1 }),
        option('m4.newPlan', 3, { maat: -3 }),
      ],
    },
    {
      // The game pays its crews in bread and beer; the complaint itself is the game's own event.
      id: 'm4.crews',
      chance: 0.35,
      minYear: 2,
      needsBuilding: 'bakery',
      options: [
        option('m4.crews', 1, { cost: { rations: 50 }, maat: 5 }),
        option('m4.crews', 2, { cost: { grain: 40 }, maat: 2 }),
        option('m4.crews', 3, { maat: -4 }),
      ],
    },
  ],
  tutorial: TUTORIAL,
  readAs: READ_AS,
  drawAs: FORMS.m4,
  historyCards: ['b.stepPyramid.h', 'b.mastaba.h', 'b.quarry.h', 'note.labour', 'b.expeditionOffice.h'],
};
