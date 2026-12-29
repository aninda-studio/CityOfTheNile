// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 8: Waset (Thebes) in the reign of Hatshepsut, c. 1470 BC, running to about 1464 BC. The
// temple of Amun at Ipet-sut (Karnak) is enlarged, ships go to Punt for incense, and a pair of
// obelisks of granite is raised while the temple is still building.
//
// History (docs/research/egypt/03, sections 4.2, 5.1 and 6.6; 07, section 4.3): the voyage to Punt
// (five ships, in year 9 of the reign), her terraced temple Djeser-djeseru across the river and two
// pairs of obelisks at Ipet-sut are all recorded. The obelisk that still stands belongs to the later
// pair, of years 15 to 16 of the reign (c. 1465 to 1464 BC); the inscription on its base gives seven
// months for the work in the quarry, and the journey to Abu in this mission takes as long. Not found
// or not settled: where Punt lay, how many men the ships carried, whether Senenmut designed the
// terraced temple whose building he directed, and what the living town looked like. No shaduf, none
// of the later temples and colossi, and nobody calls the king anything but the king.
//
// The great temple of this mission is Amun's at Ipet-sut, not her terraced temple, which stood on the
// other bank and looked nothing like the game's drawing (designer's ruling 1 of 24 December 2026).
// The terraced temple is spoken of in the briefing and is not built. Nothing calls the great temple
// hers; the history card says that it is drawn as the great temples of later reigns came to look.
//
// The mission begins about year 10 of the reign, so the end of its seventh year is year 16, when the
// later obelisks stood: that is the mastery goal for speed. The king's own fleet had sailed to Punt
// the year before the mission begins (year 9; the research does not say when it came home); the
// voyage the player sends is the game's own, and the history card says so.
//
// The obelisks' last stage takes gold. By the inscription on the standing obelisk's base the upper
// parts of the pair were of electrum (Breasted, Ancient Records II, §§ 304 to 321; designer's ruling 3
// of the historians' reports), and two tombs of the time show such obelisks red below and yellow
// above. How far down the metal went is not known, and nothing says that a whole shaft was gilded.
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

/**
 * The great temple under its own name: in this mission the interface shows 'b.greatTemple', its
 * description and its history note with the texts of the mission (designer's ruling 1 of the
 * historians' reports). The common note describes the terraced temple, which is not built here.
 */
const READ_AS: Readonly<Record<string, string>> = Object.fromEntries(
  ['b.greatTemple', 'b.greatTemple.d', 'b.greatTemple.h'].map((key) => [key, `${TEXT}.as.${key}`]),
);

const TUTORIAL: readonly TutorialStepDef[] = [
  step('temple', { k: 'placed', b: 'greatTemple', n: 1 }, 'cat.works'),
  step('punt', { k: 'built', b: 'expeditionOffice', n: 1 }, 'cat.civic'),
  step('obelisks', { k: 'placed', b: 'obelisks', n: 1 }, 'cat.works'),
];

export const M8_WASET: MissionDef = {
  id: 'm8',
  order: 8,
  text: TEXT,
  yearBC: 1470,
  seed: 1470,
  // The city and the temple of Amun stand on the east bank, where the plain is wide; the west bank
  // is narrow, with the cliffs close behind it. Stone is cut in the rock on the city's side. There
  // is no granite: it comes from Abu.
  map: {
    w: 100,
    h: 116,
    riverAt: 0.33,
    riverWidth: 5,
    meander: 0.45,
    plainWest: 12,
    plainEast: 30,
    desertWest: 9,
    desertEast: 17,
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
      grain: 780,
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
    // Half a cargo from Punt: a voyage that comes home poor still meets it.
    { k: 'stock', good: 'incense', n: 20 },
    { k: 'maat', n: 65, days: 360 },
  ],
  // The obelisks by the end of the seventh year, as in the record; a city; and homes of the highest
  // rank, which first appear here: they want incense or jewellery, a temple and a school.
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
      // The reliefs of the terraced temple show the shipping of two obelisks from Abu (that they lay
      // on one barge is unverified: document 7, section 4.3), and the inscription on the standing
      // obelisk's base gives seven months for the work in the quarry (document 3, section 4.2): 210
      // days. One cargo is the granite of both works (240).
      id: 'm8.abu',
      days: 210,
      workers: 50,
      rations: 200,
      cost: { wood: 20 },
      returns: { granite: 260 },
      risk: 0.15,
    },
    {
      // She sent expeditions to Byblos and to Sinai (document 3, section 4.2). One cargo of cedar is
      // enough for the temple's hall and the raising of the obelisks (80).
      id: 'm8.byblos',
      days: 150,
      workers: 40,
      rations: 110,
      cost: { wood: 20, linen: 8 },
      returns: { cedar: 90 },
      risk: 0.25,
    },
    {
      // Five ships; they brought back incense, gold, ebony, ivory and living trees. How long the
      // voyage took is not in the research: the half year is the game's own.
      id: 'm8.punt',
      days: 180,
      workers: 50,
      rations: 160,
      cost: { wood: 30, linen: 12 },
      returns: { incense: 40, gold: 8 },
      risk: 0.25,
    },
    {
      // Gold came from Nubia (document 3, section 5.5).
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
      // The oldest evidence for the festival of Opet is of this reign, and it fell in the second month
      // of the flood season (document 3, section 5.1): the bread and beer are due on day 45 of year 3.
      id: 'm8.opet',
      day: dayOf(2, 300),
      good: 'rations',
      n: 160,
      days: 110,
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
      // Live myrrh trees were among the cargo from Punt (document 3, section 4.2). The king's fleet
      // sailed the year before the mission begins, so the card speaks of her ships, not yours; that
      // the trees were shown to the people is the card's invention.
      id: 'm8.trees',
      chance: 0.3,
      minYear: 2,
      needsBuilding: 'shrine',
      options: [
        option('m8.trees', 1, { cost: { rations: 30 }, maat: 4 }),
        option('m8.trees', 2, { cost: { incense: 6 }, maat: 6 }),
        option('m8.trees', 3, {}),
      ],
    },
    {
      // The Beautiful Festival of the Valley, at the new moon of the second month of the harvest
      // season: families went to the tombs of their dead with flowers, food and drink (document 3,
      // section 5.1). The research gives no date for that custom; the festival itself is traced back
      // to the Middle Kingdom.
      id: 'm8.valley',
      chance: 0.3,
      minYear: 2,
      needsBuilding: 'cemetery',
      options: [
        option('m8.valley', 1, { cost: { rations: 40 }, maat: 5 }),
        option('m8.valley', 2, { maat: 1 }),
        option('m8.valley', 3, { maat: -2 }),
      ],
    },
  ],
  tutorial: TUTORIAL,
  readAs: READ_AS,
  historyCards: [
    // The mission's own note, by its own key: the briefing shows this card before the mission is on screen.
    `${TEXT}.as.b.greatTemple.h`,
    'b.obelisks.h',
    // The mission offers a rock-cut tomb: the hidden tombs of this age lay opposite Waset.
    'b.rockTomb.h',
    'good.incense.h',
    'good.cedar.h',
    'disc.bronze.h',
    'disc.shaduf.h',
    'note.labour',
  ],
};
