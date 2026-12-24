// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 7: the lake country (the Faiyum) in the reign of Senusret II, c. 1875 BC. New land is
// won with a canal cut through to a low basin, and the planned town of Hetep-Senusret is founded
// beside it, with the first school of scribes of the campaign.
//
// History (docs/research/egypt/03, sections 2.2, 2.3 and 6.5; 08, A2): the town is well known from
// its excavation: a walled grid with a few great houses and many small ones, and papers of accounts,
// census and medicine. The works in the lake country are another matter. Senusret II is the king
// usually credited with beginning them; no text of his time describes them, the dike at the mouth of
// the canal is a modern reconstruction and the land gained is unknown. So the canal, the basin and
// the area asked for are the game's own, and the history card says so. Egyptian names throughout:
// Ta-she, Mer-wer, Ra-henet, Shedet, Itjtawy. Copper is still the everyday metal.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';

const TEXT = 'mission.m7';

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
  step('basin', { k: 'tap' }, 'lens'),
  step('cut', { k: 'painted', tool: 'canal', n: 4 }, 'tools'),
  step('school', { k: 'built', b: 'school', n: 1 }, 'cat.civic'),
];

export const M7_FAIYUM: MissionDef = {
  id: 'm7',
  order: 7,
  text: TEXT,
  yearBC: 1875,
  seed: 1875,
  // A side channel of the river with a narrow plain, and west of it, behind a low ridge of sand, a
  // wide basin that lies lower than the flood but that no water reaches until a canal is cut. The
  // plain alone cannot bear the harvest the mission asks for.
  map: {
    w: 88,
    h: 104,
    riverAt: 0.74,
    riverWidth: 5,
    meander: 0.4,
    plainWest: 10,
    plainEast: 5,
    desertWest: 12,
    desertEast: 4,
    marsh: 0.35,
    mounds: 3,
    trees: 7,
    limestone: 4,
    granite: 0,
    shape: 'lake',
  },
  start: {
    people: 60,
    stock: {
      grain: 450,
      fish: 60,
      rations: 40,
      reeds: 100,
      mudbrick: 240,
      wood: 70,
      pottery: 24,
      linen: 12,
      papyrus: 16,
      copper: 10,
      tools: 12,
    },
    // The school has four things to teach; the rest is old knowledge by now.
    known: [
      'nilometer',
      'recordKeeping',
      'pottersWheel',
      'brickMoulds',
      'copperTools',
      'stoneMasonry',
      'oxPlough',
      'sledge',
      'ramps',
      'plankBoats',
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
      'school',
      'court',
      'physician',
      'guardPost',
      'expeditionOffice',
      'shrine',
      'temple',
      'cemetery',
      'mastaba',
    ],
    discoveries: [
      'nilometer',
      'recordKeeping',
      'pottersWheel',
      'brickMoulds',
      'copperTools',
      'stoneMasonry',
      'oxPlough',
      'sledge',
      'ramps',
      'plankBoats',
      'granaryDesign',
      'weights',
      'medicine',
      'starCalendar',
    ],
    maxHouseLevel: 5,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  flood: { mean: 15, spread: 1.4 },
  goals: [
    { k: 'fields', n: 900 },
    { k: 'rank', n: 2 },
    { k: 'have', b: 'school', n: 1 },
    { k: 'foodDays', n: 150 },
  ],
  mastery: [
    { k: 'fields', n: 1300 },
    { k: 'homes', level: 4, n: 7 },
    { k: 'deliver', request: 'm7.residence' },
  ],
  lastYear: 0,
  partners: [
    {
      id: 'm7.itjtawy',
      sells: { wood: 1.2, linen: 1.2, pottery: 1.1 },
      buys: { grain: 0.9, papyrus: 1.1, linen: 0.9 },
      every: 60,
      capacity: 320,
    },
    {
      id: 'm7.shedet',
      sells: { flax: 1.1, reeds: 1, grain: 1.3 },
      buys: { pottery: 1, rations: 0.9, linen: 1 },
      every: 75,
      capacity: 260,
    },
  ],
  expeditions: [
    {
      // The mines of Sinai were worked under this dynasty (document 8, A5).
      id: 'm7.sinai',
      days: 100,
      workers: 25,
      rations: 50,
      cost: { pottery: 6 },
      returns: { copper: 40 },
      risk: 0.2,
    },
    {
      // Ships for Punt sailed under this dynasty from Saww on the Red Sea, carried there in pieces
      // (document 8, A5). Incense is the fine good the great houses ask for.
      id: 'm7.punt',
      days: 200,
      workers: 50,
      rations: 160,
      cost: { wood: 30, linen: 16 },
      returns: { incense: 30 },
      risk: 0.3,
    },
  ],
  requests: [
    {
      id: 'm7.residence',
      day: dayOf(4, 240),
      good: 'grain',
      n: 400,
      days: 200,
      reward: { maat: 6, goods: { copper: 16 } },
      penalty: { maat: -4 },
    },
  ],
  cards: [
    {
      // The yearly re-survey of fields by rope-stretchers is well attested (document 6).
      id: 'm7.ropes',
      chance: 0.35,
      minYear: 2,
      needsBuilding: 'scribes',
      options: [
        option('m7.ropes', 1, { cost: { papyrus: 4 }, maat: 4 }),
        option('m7.ropes', 2, { cost: { rations: 20 }, maat: 2 }),
        option('m7.ropes', 3, { maat: -3 }),
      ],
    },
    {
      // The game's own event: who comes to farm the new land.
      id: 'm7.settlers',
      chance: 0.35,
      minYear: 2,
      needsBuilding: 'granary',
      options: [
        option('m7.settlers', 1, { cost: { grain: 60 }, people: 12, maat: 2 }),
        option('m7.settlers', 2, { people: 5 }),
        option('m7.settlers', 3, { maat: -1 }),
      ],
    },
  ],
  tutorial: TUTORIAL,
  historyCards: [
    'b.school.h',
    'b.scribes.h',
    'note.land',
    'note.homes',
    'b.physician.h',
    'good.incense.h',
    'note.sources.later',
    'note.sources.society',
  ],
};
