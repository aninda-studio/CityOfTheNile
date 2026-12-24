// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 1: a farming village in the north, c. 4500 BC. The guided mission: it takes a new player
// from an empty river bank to a village that has come through three floods, one of them poor.
//
// History (docs/research/egypt/02, section 3): the first farmers of the north lived mainly on fish,
// with crops as food that could be stored. They had no mud brick, no metal, no boats that we know of
// and no cemetery; so the mission offers no brickyard, no trade and no burial ground, homes stay
// reed huts, and there is nothing to learn. The flood enters the basin through its old channels by
// itself: nobody digs here yet.
//
// Three things the mission shows under a later name, because the core has one name for each thing in
// every mission: the "granary" (a store pit, itself known only from standard accounts), the "mud
// bricks" that pay for it (slabs of dried mud, as in the huts of Merimde) and the "fishing wharf" (a
// fishing place on the bank: no boats). The history card says so under "what the game changed", and
// docs/design/notes/history-check-missions-1-4.md says what the core would need to name them rightly.
import type { CardDef, CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';

const TEXT = 'mission.m1';

const option = (id: string, n: number, effects: Omit<CardOptionDef, 'key'> = {}): CardOptionDef => ({
  key: `card.${id}.o${n}`,
  ...effects,
});

/**
 * Two common cards speak of boats and of towns downriver, which this age did not have. A card of the
 * mission with the same name takes the common one's place, and a chance of nothing keeps it away.
 */
const never = (id: string): CardDef => ({ id, chance: 0, options: [option(id, 1)] });

/** The day of the game on which a day of a year falls (years and days counted from 1). */
const dayOf = (year: number, dayOfYear: number): number => (year - 1) * 365 + dayOfYear - 1;

const step = (name: string, done: TutorialStepDef['done'], point?: string): TutorialStepDef => ({
  id: `${TEXT}.tut.${name}`,
  done,
  point,
});

/**
 * One instruction at a time, each finished by doing the thing. Homes and food come first: a player
 * who builds only homes loses the village within half a year (the designer's note to mission authors).
 */
const TUTORIAL: readonly TutorialStepDef[] = [
  step('look', { k: 'tap' }),
  step('wharf', { k: 'built', b: 'fishery', n: 1 }, 'cat.food'),
  step('home', { k: 'built', b: 'house', n: 1 }, 'cat.housing'),
  step('reeds', { k: 'built', b: 'reedCutter', n: 1 }, 'cat.materials'),
  step('fields', { k: 'painted', tool: 'grain', n: 12 }, 'tools'),
  step('sowing', { k: 'season', s: 1 }, 'chip.season'),
  step('granary', { k: 'built', b: 'granary', n: 1 }, 'cat.food'),
  step('harvest', { k: 'stock', good: 'grain', n: 90 }, 'chip.food'),
  step('goals', { k: 'tap' }, 'chip.goals'),
  step('flood', { k: 'season', s: 0 }, 'chip.river'),
  step('lens', { k: 'tap' }, 'lens'),
  step('after', { k: 'season', s: 1 }, 'chip.season'),
  step('alone', { k: 'tap' }),
];

export const M1_VILLAGE: MissionDef = {
  id: 'm1',
  order: 1,
  text: TEXT,
  yearBC: 4500,
  seed: 4500,
  // A broad, marshy plain on the settlement's side, as at the edge of the Delta: room for fields in
  // the basin and a bank wide enough for two rows of huts. No stone is needed, so none is placed.
  map: {
    w: 56,
    h: 64,
    riverAt: 0.3,
    riverWidth: 5,
    meander: 0.4,
    plainWest: 6,
    plainEast: 20,
    desertWest: 5,
    desertEast: 6,
    marsh: 0.5,
    mounds: 2,
    trees: 5,
    limestone: 0,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 20,
    // The mud is the game's stand-in for a store pit's lining: it pays for granaries and cannot be
    // made here (see the history card, "what the game changed").
    stock: { fish: 45, grain: 50, reeds: 40, wood: 16, mudbrick: 130 },
    known: [],
    deben: 0,
  },
  allowed: {
    buildings: ['house', 'fishery', 'huntersCamp', 'granary', 'pasture', 'reedCutter', 'woodcutter'],
    discoveries: [],
    maxHouseLevel: 1,
    paint: ['road', 'grain', 'erase'],
  },
  // The first flood is ebbing as play begins; the second is a good one; the third is the poor one
  // the mission is about; the fourth is ordinary, for those who play on.
  flood: { mean: 15, spread: 1.4, script: [15, 15.4, 12.2, 14.6] },
  goals: [
    { k: 'surviveYears', n: 3 },
    { k: 'rank', n: 1 },
    { k: 'fields', n: 40 },
    { k: 'foodDays', n: 120 },
  ],
  mastery: [
    { k: 'noFamine', years: 3 },
    { k: 'stock', good: 'grain', n: 400 },
    { k: 'population', n: 100 },
  ],
  lastYear: 0,
  partners: [],
  expeditions: [],
  requests: [],
  cards: [
    never('newcomers'),
    never('neighbours'),
    {
      // As the Sahara dried, from c. 5300 BC, people left it for the river (research document 2,
      // section 2). That they came as herders with cattle is the research's reading, so the card
      // says only "with their herds"; the event itself is the game's own.
      id: 'm1.herders',
      day: dayOf(1, 300),
      options: [
        option('m1.herders', 1, { cost: { fish: 20 }, people: 8, goods: { meat: 20 }, maat: 2 }),
        option('m1.herders', 2, { cost: { fish: 10 }, maat: 1 }),
        option('m1.herders', 3, { maat: -3 }),
      ],
    },
    {
      // The poor flood of year 3, seen coming by those who watch the river.
      id: 'm1.lowRiver',
      day: dayOf(3, 40),
      options: [
        option('m1.lowRiver', 1, { cost: { reeds: 15 }, goods: { fish: 40 } }),
        option('m1.lowRiver', 2, { maat: 2 }),
      ],
    },
  ],
  tutorial: TUTORIAL,
  // No note on the granary: the general one speaks of tax, rations and brick silos, none of which
  // this age had. The mission's own card says what stored the grain here.
  historyCards: ['note.floodNames', 'note.maat', 'b.fishery.h', 'b.huntersCamp.h', 'note.sources.early'],
};
