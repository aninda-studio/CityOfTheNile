// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 6: a town of Upper Egypt in the lean years, c. 2150 BC. No great work and no help from the
// capital: the town lives on its own granaries through a run of poor floods, and decides whether to
// share its grain with its neighbours.
//
// History (docs/research/egypt/02, section 9; 01, section 8): the kingdom has come apart and
// governors rule their own districts. Why it came apart is argued over: a very long reign, posts that
// passed from father to son and temples freed from tax are the causes most often given, and low
// floods are at most one strain among them. The famine texts of the governors are of the time but
// they are self-praise. So the briefing does not say that poor floods ended the Old Kingdom; it says
// that the game sets a run of poor floods as the test. The town has no name: it stands for many.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';

const TEXT = 'mission.m6';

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
  step('stores', { k: 'built', b: 'granary', n: 3 }, 'cat.storage'),
  step('lowGround', { k: 'tap' }, 'lens'),
  step('canal', { k: 'painted', tool: 'canal', n: 6 }, 'tools'),
];

/**
 * The river's ten years, in cubits. Two ordinary floods to build on, a falling one, then five lean
 * years with the worst in the fifth and the seventh, and a slow return. A flood of 12 waters about
 * three fifths of the basin and one of 11.6 about half: the highest fields stay dry unless a canal
 * reaches them.
 */
const FLOODS: readonly number[] = [14.8, 15.4, 13.6, 12.4, 11.8, 12.8, 11.6, 12.6, 13.8, 15.2];

export const M6_LEAN_YEARS: MissionDef = {
  id: 'm6',
  order: 6,
  text: TEXT,
  yearBC: 2150,
  seed: 2150,
  // The valley of the south: narrower than at White Walls, with the cliffs close on both sides. The
  // town stands on the east bank, which has the wider plain.
  map: {
    w: 72,
    h: 96,
    riverAt: 0.42,
    riverWidth: 5,
    meander: 0.5,
    plainWest: 12,
    plainEast: 20,
    desertWest: 6,
    desertEast: 8,
    marsh: 0.3,
    mounds: 3,
    trees: 6,
    limestone: 3,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 70,
    stock: {
      grain: 500,
      fish: 60,
      rations: 40,
      reeds: 100,
      mudbrick: 200,
      wood: 60,
      pottery: 24,
      linen: 12,
      papyrus: 10,
      copper: 10,
      tools: 16,
    },
    known: [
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
      'rockTomb',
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
      'plankBoats',
      'starCalendar',
    ],
    maxHouseLevel: 4,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  // After the ten scripted years the river is its ordinary self again.
  flood: { mean: 15, spread: 1.4, script: FLOODS },
  goals: [
    { k: 'surviveYears', n: 10 },
    { k: 'noFamine', years: 5 },
    { k: 'maat', n: 60, days: 730 },
    { k: 'rank', n: 2 },
  ],
  mastery: [
    { k: 'deliver', request: 'm6.aid2' },
    { k: 'noFamine', years: 9 },
    { k: 'monument', b: 'rockTomb' },
  ],
  lastYear: 0,
  partners: [
    {
      // Grain can be had from the north, at a price that makes it a last resort.
      id: 'm6.north',
      sells: { grain: 1.7, wood: 1.2 },
      buys: { linen: 1, papyrus: 1, pottery: 0.9 },
      every: 70,
      capacity: 220,
    },
    {
      id: 'm6.south',
      sells: { flax: 1.1, pottery: 1.1, wood: 1.3 },
      buys: { linen: 0.9, rations: 0.9, papyrus: 1 },
      every: 80,
      capacity: 220,
    },
  ],
  expeditions: [
    {
      // Copper came from the eastern desert and Sinai (document 5, section 6). With no king's
      // expedition to rely on, the town sends its own small party; the history card says so.
      id: 'm6.desert',
      days: 70,
      workers: 20,
      rations: 40,
      cost: { pottery: 4 },
      returns: { copper: 16 },
      risk: 0.3,
    },
  ],
  requests: [
    {
      // Governors of this age claim to have sent grain to other towns (document 2, section 9).
      // Refusing is allowed: it costs some ma'at and nothing else.
      id: 'm6.aid1',
      day: dayOf(4, 300),
      good: 'grain',
      n: 150,
      days: 180,
      reward: { maat: 6 },
      penalty: { maat: -3 },
    },
    {
      id: 'm6.aid2',
      day: dayOf(7, 260),
      good: 'grain',
      n: 250,
      days: 240,
      reward: { maat: 8, goods: { copper: 10 } },
      penalty: { maat: -3 },
    },
  ],
  cards: [
    {
      // A royal house ruled from Nen-nesu (Herakleopolis) from c. 2160 BC (document 2, section 9).
      id: 'm6.envoy',
      chance: 0.3,
      minYear: 3,
      options: [
        option('m6.envoy', 1, { cost: { grain: 80 }, maat: 3, goods: { copper: 6 } }),
        option('m6.envoy', 2, { cost: { linen: 8 }, maat: 1 }),
        option('m6.envoy', 3, { maat: -2 }),
      ],
    },
    {
      // The game's own event: who holds grain in a lean year.
      id: 'm6.hoard',
      chance: 0.35,
      minYear: 4,
      needsBuilding: 'granary',
      options: [
        option('m6.hoard', 1, { goods: { grain: 60 }, maat: -2 }),
        option('m6.hoard', 2, { cost: { rations: 20 }, goods: { grain: 40 }, maat: 1 }),
        option('m6.hoard', 3, { maat: -1 }),
      ],
    },
    {
      // Towns of this age fought one another on the river (document 2, section 9). The game shows
      // no battle: only the choice of how to guard the stores.
      id: 'm6.boats',
      chance: 0.25,
      minYear: 5,
      needsBuilding: 'dock',
      options: [
        option('m6.boats', 1, { cost: { rations: 40 }, maat: 3 }),
        option('m6.boats', 2, { cost: { grain: 80 }, maat: 0 }),
        option('m6.boats', 3, { maat: -4 }),
      ],
    },
  ],
  tutorial: TUTORIAL,
  historyCards: [
    'note.flood',
    'note.floodNames',
    'b.granary.h',
    'b.nilometer.h',
    'b.rockTomb.h',
    'note.maat',
    'note.sources.river',
    'note.sources.early',
  ],
};
