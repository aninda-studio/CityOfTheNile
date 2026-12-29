// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 3: White Walls (Inebu-hedj, later Memphis), c. 3100 BC. The new capital where the valley
// meets the Delta: scribes, the river gauge, copper tools, and a flood that tops the bank.
//
// History (docs/research/egypt/02, sections 6 and 7; 07, section 6; 08, entry 9): the thinnest ground
// of the four. That a king called Menes founded the city is later tradition; the date is the modern
// estimate for the start of the First Dynasty; the early city has not been found, so the walls are
// imagined. Copper tools were in use; writing meant labels, seals and the names of years. Stone and
// copper come by the king's expeditions, and the river partners deal in everyday goods.
//
// Early or guessed here, and said to be so on the card: the expedition office (the king's
// expeditions are first recorded some centuries later), the papyrus maker and the scribes' office
// (the oldest written papyri are of Khufu's reign), the market, and the nilometer (annals carved
// later give a flood height for each year back to the First Dynasty; the gauge itself is unknown).
// The plough and better granaries are offered as discoveries: clay models of round brick bins are of
// about this age, while the first plough known is painted in a tomb some centuries younger.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';
import { TURNING_STAND } from '../text/early-crafts.en';
import { FORMS } from './forms';

const TEXT = 'mission.m3';

/**
 * The potter's wheel is about six centuries younger than this mission: it is shown as the low
 * turning stand that came before it. The note on bread and beer tells of the breweries of this age, not of
 * the bakeries of Giza.
 */
const READ_AS: Readonly<Record<string, string>> = Object.fromEntries(
  [...TURNING_STAND, 'b.bakery.h'].map((key) => [key, `${TEXT}.as.${key}`]),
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

/** The year whose flood tops the bank: late enough for a gauge to stand and a town to be worth saving. */
const HIGH_FLOOD_YEAR = 4;

/**
 * The gauge and the scribes wait on discoveries, so the steps that only explain come first and the
 * one step that waits for a finished building comes after them. The walls can be set out on the first
 * day (brick moulds are known), so their step waits for the site and no longer for a tap.
 */
const TUTORIAL: readonly TutorialStepDef[] = [
  step('learn', { k: 'tap' }, 'more'),
  step('walls', { k: 'placed', b: 'whiteWalls', n: 1 }, 'cat.works'),
  step('office', { k: 'tap' }, 'cat.civic'),
  step('gauge', { k: 'built', b: 'nilometer', n: 1 }, 'cat.water'),
  step('dike', { k: 'painted', tool: 'dike', n: 6 }, 'tools'),
];

export const M3_WHITE_WALLS: MissionDef = {
  id: 'm3',
  order: 3,
  text: TEXT,
  yearBC: 3100,
  seed: 3100,
  // Where the valley opens towards the Delta: a broad plain on the city's bank (west), whose crest
  // is wide enough for three rows of buildings and for a ring of dikes behind the water's edge.
  map: {
    w: 76,
    h: 88,
    riverAt: 0.64,
    riverWidth: 5,
    meander: 0.5,
    plainWest: 26,
    plainEast: 10,
    desertWest: 11,
    desertEast: 4,
    marsh: 0.5,
    mounds: 4,
    trees: 7,
    limestone: 2,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 40,
    stock: { grain: 260, fish: 40, reeds: 80, mudbrick: 120, wood: 40, pottery: 16, linen: 6 },
    known: ['pottersWheel', 'brickMoulds'],
    deben: 60,
  },
  allowed: {
    buildings: [
      'house',
      'granary',
      'fishery',
      'garden',
      'huntersCamp',
      'pasture',
      'dateGrove',
      'bakery',
      'well',
      'nilometer',
      'reedCutter',
      'brickyard',
      'woodcutter',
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
      'expeditionOffice',
      'shrine',
      'cemetery',
      'mastaba',
      'whiteWalls',
    ],
    discoveries: ['nilometer', 'recordKeeping', 'copperTools', 'oxPlough', 'granaryDesign'],
    maxHouseLevel: 3,
    paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
  },
  // Three ordinary years, then the flood the city must be protected from: it tops the crest of the
  // bank (17.5 to 18.25 cubits). After that the river is left to chance.
  flood: { mean: 15, spread: 1.4, script: [15.2, 14.7, 15.6, 18] },
  goals: [
    { k: 'monument', b: 'whiteWalls' },
    { k: 'rank', n: 2 },
    { k: 'have', b: 'nilometer', n: 1 },
    { k: 'stock', good: 'tools', n: 6 },
  ],
  mastery: [
    { k: 'monument', b: 'mastaba' },
    { k: 'before', year: 7, goal: { k: 'monument', b: 'whiteWalls' } },
    { k: 'maat', n: 75, days: 200 },
  ],
  lastYear: 0,
  partners: [
    {
      id: 'm3.delta',
      sells: { grain: 1.1, flax: 1.1, wood: 1.2 },
      buys: { linen: 1, pottery: 1, rations: 0.9 },
      every: 60,
      capacity: 220,
    },
    {
      id: 'm3.south',
      sells: { grain: 1.2, pottery: 1.1, linen: 1.2 },
      buys: { papyrus: 1.1, linen: 0.9, fish: 0.8 },
      every: 75,
      capacity: 260,
    },
  ],
  expeditions: [
    {
      // Copper came from Sinai and the eastern desert (research document 5, section 4.3), and pack
      // donkeys are attested by about this date (document 2, section 7). The journey is the game's.
      id: 'm3.sinai',
      days: 100,
      workers: 20,
      rations: 40,
      cost: { pottery: 6 },
      returns: { copper: 30 },
      risk: 0.2,
    },
    {
      // White stone for the plaster of the walls. What the real walls were whitened with is not known.
      id: 'm3.cliffs',
      days: 45,
      workers: 20,
      rations: 20,
      cost: { wood: 6 },
      returns: { limestone: 80 },
      risk: 0.1,
    },
  ],
  requests: [
    {
      id: 'm3.kingsGrain',
      day: dayOf(3, 305),
      good: 'grain',
      n: 150,
      days: 200,
      reward: { maat: 5, goods: { copper: 10 } },
      penalty: { maat: -5 },
    },
  ],
  cards: [
    {
      // The high flood of the scripted year, announced as the river begins to rise.
      id: 'm3.highRiver',
      day: dayOf(HIGH_FLOOD_YEAR, 12),
      options: [option('m3.highRiver', 1, { cost: { rations: 30 }, maat: 3 }), option('m3.highRiver', 2)],
    },
    {
      // Writing at this date: marks on jars, seals and labels (research document 2, section 7).
      id: 'm3.labels',
      chance: 0.4,
      minYear: 2,
      needsBuilding: 'storehouse',
      options: [
        option('m3.labels', 1, { cost: { grain: 30 }, knowledge: 12 }),
        option('m3.labels', 2, { cost: { pottery: 6 }, knowledge: 5 }),
        option('m3.labels', 3),
      ],
    },
  ],
  tutorial: TUTORIAL,
  readAs: READ_AS,
  drawAs: FORMS.m3,
  historyCards: ['b.whiteWalls.h', 'b.scribes.h', 'b.nilometer.h', 'b.market.h', 'b.expeditionOffice.h'],
};
