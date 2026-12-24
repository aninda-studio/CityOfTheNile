// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 8: Waset (Thebes) in the reign of Hatshepsut, c. 1470 BC, running to about 1464 BC. A
// terraced temple under way, a voyage to Punt for incense, and a pair of obelisks of granite raised
// while the temple is still building.
//
// History (docs/research/egypt/03, sections 4.2, 5.1 and 6.6; 07, section 4.3): the voyage to Punt
// (five ships, in year 9 of the reign), the terraced temple Djeser-djeseru and two pairs of obelisks
// at Ipet-sut are all recorded. The obelisk that still stands belongs to the later pair; the
// inscription on its base gives seven months for the work in the quarry. Not found or not settled:
// where Punt lay, the size of the ships, who designed the temple, and what the living town looked
// like. The game gives no years for the building of the temple (designer's ruling). No shaduf, none
// of the later temples and colossi, and nobody calls the king anything but the king.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';

const TEXT = 'mission.m8';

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
  step('temple', { k: 'tap' }, 'cat.works'),
  step('punt', { k: 'built', b: 'expeditionOffice', n: 1 }, 'cat.civic'),
  step('obelisks', { k: 'tap' }, 'cat.works'),
];

export const M8_WASET: MissionDef = {
  id: 'm8',
  order: 8,
  text: TEXT,
  yearBC: 1470,
  seed: 1470,
  // The city stands on the east bank, where the plain is wide; the west bank is narrow, with the
  // cliffs close behind it. Stone is cut in the rock on the city's side. There is no granite: it
  // comes from Abu.
  map: {
    w: 92,
    h: 104,
    riverAt: 0.36,
    riverWidth: 5,
    meander: 0.45,
    plainWest: 12,
    plainEast: 26,
    desertWest: 9,
    desertEast: 13,
    marsh: 0.35,
    mounds: 3,
    trees: 8,
    limestone: 6,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 90,
    stock: {
      grain: 650,
      fish: 80,
      rations: 100,
      reeds: 120,
      mudbrick: 320,
      wood: 100,
      limestone: 100,
      pottery: 30,
      linen: 20,
      papyrus: 16,
      copper: 14,
      tools: 16,
    },
    // Bronze is the one thing left to learn. In history it was already the everyday metal by now:
    // the history card says so.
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
      'ramps',
      'plankBoats',
      'weights',
      'medicine',
      'starCalendar',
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
      'goldsmith',
      'storehouse',
      'market',
      'dock',
      'ferry',
      'scribes',
      'school',
      'court',
      'physician',
      'guardPost',
      'expeditionOffice',
      'shrine',
      'temple',
      'cemetery',
      'rockTomb',
      'greatTemple',
      'obelisks',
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
      'ramps',
      'plankBoats',
      'weights',
      'medicine',
      'starCalendar',
      'bronze',
    ],
    maxHouseLevel: 5,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  flood: { mean: 15, spread: 1.4 },
  goals: [
    { k: 'monument', b: 'greatTemple' },
    { k: 'monument', b: 'obelisks' },
    { k: 'stock', good: 'incense', n: 30 },
    { k: 'maat', n: 65, days: 360 },
  ],
  mastery: [
    { k: 'before', year: 7, goal: { k: 'monument', b: 'obelisks' } },
    { k: 'rank', n: 3 },
    { k: 'homes', level: 5, n: 4 },
  ],
  lastYear: 0,
  partners: [
    {
      id: 'm8.north',
      sells: { grain: 1.1, wood: 1.2, flax: 1.1, papyrus: 1.2 },
      buys: { linen: 1, pottery: 1, jewellery: 1 },
      every: 60,
      capacity: 360,
    },
    {
      id: 'm8.south',
      sells: { grain: 1.2, pottery: 1.1, linen: 1.2 },
      buys: { rations: 0.9, papyrus: 1, linen: 0.9 },
      every: 75,
      capacity: 320,
    },
  ],
  expeditions: [
    {
      // The reliefs of the terraced temple show two obelisks shipped from the south on one barge.
      id: 'm8.abu',
      days: 100,
      workers: 50,
      rations: 140,
      cost: { wood: 20 },
      returns: { granite: 130 },
      risk: 0.2,
    },
    {
      // She sent expeditions to Byblos and to Sinai (document 3, section 4.2).
      id: 'm8.byblos',
      days: 150,
      workers: 40,
      rations: 110,
      cost: { wood: 20, linen: 12 },
      returns: { cedar: 50 },
      risk: 0.25,
    },
    {
      // Five ships; they came home with incense, gold, ebony, ivory and living trees.
      id: 'm8.punt',
      days: 210,
      workers: 60,
      rations: 190,
      cost: { wood: 40, linen: 20 },
      returns: { incense: 40, gold: 8 },
      risk: 0.25,
    },
    {
      id: 'm8.nubia',
      days: 140,
      workers: 40,
      rations: 90,
      cost: { wood: 15 },
      returns: { gold: 12 },
      risk: 0.25,
    },
    {
      id: 'm8.sinai',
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
      // The oldest evidence for the festival of Opet is of this reign (document 3, section 4.2).
      id: 'm8.opet',
      day: dayOf(3, 200),
      good: 'rations',
      n: 160,
      days: 220,
      reward: { maat: 6, goods: { linen: 20 } },
      penalty: { maat: -4 },
    },
  ],
  cards: [
    {
      // An obelisk cracked in the quarry at the cataract and lies there still; whose it was is not
      // certain (document 3, section 4.2), so the card names nobody.
      id: 'm8.crack',
      chance: 0.3,
      minYear: 3,
      needsBuilding: 'expeditionOffice',
      options: [
        option('m8.crack', 1, { cost: { rations: 60 }, maat: 3 }),
        option('m8.crack', 2, { cost: { tools: 4 }, maat: 1 }),
        option('m8.crack', 3, { maat: -3 }),
      ],
    },
    {
      // The reliefs show living myrrh trees carried home from Punt (document 3, section 4.2).
      id: 'm8.trees',
      chance: 0.3,
      minYear: 3,
      needsBuilding: 'expeditionOffice',
      options: [
        option('m8.trees', 1, { cost: { rations: 30 }, maat: 4 }),
        option('m8.trees', 2, { cost: { incense: 6 }, maat: 6 }),
        option('m8.trees', 3, {}),
      ],
    },
  ],
  tutorial: TUTORIAL,
  historyCards: [
    'b.greatTemple.h',
    'b.obelisks.h',
    'good.incense.h',
    'good.cedar.h',
    'disc.bronze.h',
    'disc.shaduf.h',
    'note.labour',
    'note.sources.later',
    'note.sources.monuments',
  ],
};
