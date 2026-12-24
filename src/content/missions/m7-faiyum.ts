// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 7: the lake country (the Faiyum) in the reign of Senusret II, c. 1875 BC. New land is
// won with a canal cut through to a low basin, and the planned town of Hetep-Senusret is founded
// beside it, with the first school of scribes of the campaign.
//
// History (docs/research/egypt/03, sections 2.2, 2.3 and 6.5; 06, section 6.1; 08, A2): the town is
// well known from its excavation: a walled grid with a few great houses and many small ones (seven
// great houses or ten, by the account), and papers of accounts, census and medicine, most of them
// some fifty years later than the mission. The works in the lake country are another matter. Senusret II is the king
// usually credited with beginning them; no text of his time describes them, the dike at the mouth of
// the canal is a modern reconstruction and the land gained is unknown. So the canal, the basin and
// the area asked for are the game's own, and the history card says so. Egyptian names throughout:
// Ta-she, Mer-wer, Ra-henet, Shedet, Itjtawy. Copper is still the everyday metal.
//
// What the mission leaves out, and why (docs/design/notes/missions.md, section 10): the voyage to
// Punt, which the design keeps for mission 8 and which the research records under other kings of this
// dynasty, not this one; the homes of the fifth rank, which want incense or gold that nothing here can
// fetch; the king's pyramid beside the town, which the game has no work for; and every work of the
// later kings in the lake country.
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

// The ridge between the plain and the basin is two tiles wide: the shortest cut that opens the basin
// is two tiles of canal, so the step asks for no more.
const TUTORIAL: readonly TutorialStepDef[] = [
  step('basin', { k: 'tap' }, 'lens'),
  step('cut', { k: 'painted', tool: 'canal', n: 2 }, 'tools'),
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
  // plain alone cannot bear the harvest the mission asks for: an ordinary flood waters about 480
  // tiles of it on the town's bank and 240 across the river, and the basin holds about 890 more.
  // The plain is narrow, so the bank holds one row of homes; the rest stand on sand, by wells, as the
  // real town stood on the desert's edge.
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
    // The fifth rank wants incense or jewellery, and nothing in this mission fetches either.
    maxHouseLevel: 4,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  flood: { mean: 15, spread: 1.4 },
  // 900 fields in one year is more than both banks of the plain bear in an ordinary flood (about
  // 720), so the basin must be opened; a town, because Hetep-Senusret is being founded; its school;
  // and granaries that hold food for five months, as the great houses of the real town held grain for
  // all of it.
  goals: [
    { k: 'fields', n: 900 },
    { k: 'rank', n: 2 },
    { k: 'have', b: 'school', n: 1 },
    { k: 'foodDays', n: 150 },
  ],
  // Seven great houses by one account of the real town, ten by another (document 6, section 6.1):
  // seven homes of the best rank the mission has.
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
      // The mines of Sinai were worked under this dynasty by accounts the research could not check
      // (document 3, section 2.6, "unverified"; document 8, A5, "not re-checked"), and the history
      // card says so. That a party went from this town is the game's own.
      id: 'm7.sinai',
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
      // Asked after the second harvest, so that it falls inside the mission and not after its end.
      id: 'm7.residence',
      day: dayOf(2, 260),
      good: 'grain',
      n: 300,
      days: 150,
      reward: { maat: 6, goods: { copper: 16 } },
      penalty: { maat: -4 },
    },
  ],
  cards: [
    {
      // Scribes measured the fields with knotted ropes every year, since the flood blurred the
      // boundaries (document 6, section 4). The one picture the research cites is in a tomb of
      // c. 1400 BC, some five centuries after this mission, and the history card says so.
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
    {
      // Lists of the households of the town are among the papers found in it (document 3, section
      // 2.3); most of those papers are some fifty years later than the mission, so the count here is
      // the game's own event.
      id: 'm7.census',
      chance: 0.3,
      minYear: 2,
      needsBuilding: 'school',
      options: [
        option('m7.census', 1, { cost: { papyrus: 6 }, knowledge: 12, maat: 2 }),
        option('m7.census', 2, { cost: { papyrus: 2 }, knowledge: 4 }),
        option('m7.census', 3, {}),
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
    'note.sources.later',
    'note.sources.society',
  ],
};
