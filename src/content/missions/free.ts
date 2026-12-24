// SPDX-License-Identifier: GPL-3.0-or-later
//
// Free building: three valleys with no story and no end. Every building and every discovery is
// offered, there are no main goals (so the game is never "won" and never closed), no requests and no
// time limit, and the mastery goals are a ladder to climb at one's own pace: a town, a city, a royal
// city, and each great work.
//
// The valleys differ in size and in which bank is the wide one. All three have a plain of 25 tiles or
// more on the settlement's side, which gives the widest crest the land has (six tiles, three rows of
// buildings: docs/design/notes/core-land.md), and a second bank wide enough for two rows: the banks
// alone hold more than 1,500 people, so a player who builds for hours does not run out of dry ground
// in the first one. The largest is 96 by 128 tiles, the size the renderer is measured on.
//
// The difficulty chosen at the start sets the river's temper (how far a flood may stray from the
// ordinary), the first stores and the people's patience, as in the campaign. Stone, metal and rare
// goods come by expedition, as the designer's ruling on trade asks; river partners deal in everyday
// goods. Because every age is open at once, the valley has no date of its own, and its card says so.
//
// The menus treat every mission that is not hidden and whose id begins with "free" as a valley for
// free building, and offer the three as a choice of size. Each has its own text root (`mission.<id>`)
// with the usual keys and one more, `.size`.
import type { ExpeditionDef, GoalDef, MapGenParams, MissionDef, PartnerDef } from '../../core/types';
import { BUILD_ORDER } from '../buildings';
import { DISCOVERY_ORDER } from '../discoveries';

const PARTNERS: readonly PartnerDef[] = [
  {
    id: 'free.north',
    sells: { grain: 1.2, wood: 1.2, flax: 1.1, papyrus: 1.2 },
    buys: { linen: 1, pottery: 1, jewellery: 1, grain: 0.7 },
    every: 60,
    capacity: 400,
  },
  {
    id: 'free.south',
    sells: { grain: 1.3, pottery: 1.1, linen: 1.2, reeds: 1 },
    buys: { rations: 0.9, papyrus: 1.1, linen: 0.9, pottery: 0.9 },
    every: 75,
    capacity: 400,
  },
];

const EXPEDITIONS: readonly ExpeditionDef[] = [
  {
    id: 'free.sinai',
    days: 100,
    workers: 25,
    rations: 50,
    cost: { pottery: 6 },
    returns: { copper: 40 },
    risk: 0.2,
  },
  {
    id: 'free.abu',
    days: 110,
    workers: 50,
    rations: 150,
    cost: { wood: 20 },
    returns: { granite: 160 },
    risk: 0.2,
  },
  {
    id: 'free.nubia',
    days: 140,
    workers: 40,
    rations: 90,
    cost: { wood: 15 },
    returns: { gold: 12 },
    risk: 0.25,
  },
  {
    id: 'free.byblos',
    days: 150,
    workers: 40,
    rations: 110,
    cost: { wood: 20, linen: 12 },
    returns: { cedar: 50 },
    risk: 0.25,
    needsDiscovery: 'plankBoats',
  },
  {
    id: 'free.punt',
    days: 210,
    workers: 60,
    rations: 190,
    cost: { wood: 40, linen: 20 },
    returns: { incense: 40, gold: 8 },
    risk: 0.25,
    needsDiscovery: 'plankBoats',
  },
];

const work = (b: MissionDef['allowed']['buildings'][number]): GoalDef => ({ k: 'monument', b });

/** The ladder, from the nearest rung to the furthest: a town, a city, a royal city and every great work. */
const LADDER: readonly GoalDef[] = [
  { k: 'rank', n: 2 },
  work('mastaba'),
  work('rockTomb'),
  work('whiteWalls'),
  work('obelisks'),
  work('sunTemple'),
  work('stepPyramid'),
  { k: 'rank', n: 3 },
  work('greatTemple'),
  work('pyramid'),
  { k: 'rank', n: 4 },
];

function valley(id: string, order: number, seed: number, map: MapGenParams): MissionDef {
  return {
    id,
    order,
    text: `mission.${id}`,
    // The middle of the age of the pyramids: a year for the calendar only, since every age is open.
    yearBC: 2500,
    seed,
    map,
    start: {
      people: 24,
      stock: { grain: 180, fish: 40, reeds: 60, mudbrick: 60, wood: 24, pottery: 10 },
      known: [],
      deben: 100,
    },
    allowed: {
      buildings: BUILD_ORDER,
      discoveries: DISCOVERY_ORDER,
      maxHouseLevel: 5,
      paint: ['road', 'grain', 'flax', 'dike', 'canal', 'erase'],
    },
    flood: { mean: 15, spread: 1.4 },
    // No main goals: nothing to win and so nothing that ends the game.
    goals: [],
    // Nor does low ma'at end it (the designer's answer): the valley is lost only when it is empty.
    maatNeverLoses: true,
    mastery: LADDER,
    lastYear: 0,
    partners: PARTNERS,
    expeditions: EXPEDITIONS,
    requests: [],
    cards: [],
    historyCards: [
      'note.flood',
      'note.land',
      'note.homes',
      'note.labour',
      'note.value',
      'note.maat',
      'disc.shaduf.h',
    ],
  };
}

/** The smallest valley: a wide west bank for the town, and an east bank worth a ferry. */
export const FREE_SMALL: MissionDef = valley('free-small', 101, 20270101, {
  w: 76,
  h: 96,
  riverAt: 0.55,
  riverWidth: 5,
  meander: 0.45,
  plainWest: 25,
  plainEast: 19,
  desertWest: 8,
  desertEast: 6,
  marsh: 0.35,
  mounds: 3,
  trees: 7,
  limestone: 4,
  granite: 0,
  shape: 'valley',
});

/** A wider and longer valley, with its broad bank on the east: room for a city on one side. */
export const FREE_MEDIUM: MissionDef = valley('free-medium', 102, 20270102, {
  w: 88,
  h: 112,
  riverAt: 0.44,
  riverWidth: 5,
  meander: 0.45,
  plainWest: 20,
  plainEast: 27,
  desertWest: 7,
  desertEast: 9,
  marsh: 0.4,
  mounds: 4,
  trees: 9,
  limestone: 5,
  granite: 0,
  shape: 'valley',
});

/** The widest valley in the game: two broad banks, for a city on each side of a ferry. */
export const FREE_LARGE: MissionDef = valley('free-large', 103, 20270103, {
  w: 96,
  h: 128,
  riverAt: 0.53,
  riverWidth: 6,
  meander: 0.45,
  plainWest: 30,
  plainEast: 26,
  desertWest: 10,
  desertEast: 8,
  marsh: 0.4,
  mounds: 6,
  trees: 12,
  limestone: 7,
  granite: 0,
  shape: 'valley',
});

export const FREE_VALLEYS: readonly MissionDef[] = [FREE_SMALL, FREE_MEDIUM, FREE_LARGE];
