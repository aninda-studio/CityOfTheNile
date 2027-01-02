// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 1: a farming village in the north, c. 4500 BC. The guided mission: it takes a new player
// from an empty river bank to a village that has come through three floods, one of them poor.
//
// History (docs/research/egypt/02, section 3): the first farmers of the north lived mainly on fish,
// with crops as food that could be stored. They had no mud brick, no metal and no burial ground apart
// from the village; so the mission offers no brickyard, no trade and no cemetery, homes stay reed
// huts, and there is nothing to learn. They had boats, by a small clay model from Merimde, but what
// one looked like is not known, so none is shown. The flood enters the basin through its old channels
// by itself: nobody digs here yet.
//
// Three things of the rules had not been invented yet, so the mission shows each under the name and
// the drawing of what this age had in its place (designer's ruling 5 of 24 December 2026; `readAs`
// and `drawAs` below): the granary as a store pit (176 of them were dug out in the Faiyum), the mud
// bricks that pay for it as dried mud (lumps of it, as in the round buildings of Merimde) and the
// fishing wharf as a fishing place on the bank, without boats. The rules are untouched: the pit holds
// what a granary holds and costs what a granary costs.
//
// The town centre, which every mission has, is shown in the same way as a meeting ground: an open
// yard with a shade, a hearth and the common store. No such place has been found in these villages;
// its note says so. And the lines that advise a storehouse, which the mission does not offer, or speak of
// scribes, who came with writing, read otherwise here.
import type {
  BuildingId,
  CardDef,
  CardOptionDef,
  GoodId,
  MissionDef,
  TutorialStepDef,
} from '../../core/types';
import { NO_WRITING } from '../text/early-crafts.en';

const TEXT = 'mission.m1';

/**
 * The text keys this mission reads otherwise. Each is read as the key `mission.m1.as.<key>`, whose
 * text is in src/content/text/missions-a.en.ts. A name is three keys (the name, `.d` for what it does,
 * `.h` for its history note), because the interface asks for each by itself. The rest are the note
 * on homes (the general one speaks of brick houses), the note on pastures (the general one speaks of
 * the plough and of Giza), the lines of advice, the alerts and the hints that name a granary, mud
 * bricks, a wharf, a storehouse, scribes, walls, a dike or a town, and the places as the cards of
 * living beings name them ("Works at the store pits").
 */
const READ_OTHERWISE: readonly string[] = [
  'b.granary',
  'b.granary.d',
  'b.granary.h',
  'b.fishery',
  'b.fishery.d',
  'b.fishery.h',
  'good.mudbrick',
  'good.mudbrick.h',
  'b.house.h',
  'b.pasture.h',
  'b.townCentre',
  'b.townCentre.d',
  'b.townCentre.h',
  'alert.lowFood',
  'alert.noStoreRoom',
  'alert.floodDamage',
  'alert.farFromStore',
  'line.adviceFoodReach',
  'line.adviceNoFood',
  'line.adviceFoodKinds',
  'line.adviceNoRoom.food',
  'line.adviceNoRoom.goods',
  'line.adviceNoRoom.bulk',
  'line.adviceEnoughFood',
  'line.adviceNoStore',
  'line.adviceRepair',
  ...NO_WRITING,
  'line.tileRiver',
  'log.harvestLost',
  'card.rebuild.text',
  'panel.stores.noRoom.food',
  'panel.stores.noRoom.goods',
  'panel.stores.noRoom.bulk',
  'play.reach.granary',
  'play.hint.food1',
  'ui.tip.reserve',
  'ui.tip.maat.order',
  'ui.leave.finished',
  'life.place.granary',
  'life.place.fishery',
  'life.place.townCentre',
];

const READ_AS: Readonly<Record<string, string>> = Object.fromEntries(
  READ_OTHERWISE.map((key) => [key, `${TEXT}.as.${key}`]),
);

/**
 * The drawings of this age (src/art/buildings/early.ts), on the footprints of the buildings they stand
 * for. A key that begins 'good:' gives a good another picture: the mud of this age was never moulded.
 */
const DRAW_AS: Readonly<Partial<Record<BuildingId | `good:${GoodId}`, string>>> = {
  granary: 'storePit',
  fishery: 'fishingPlace',
  townCentre: 'meetingGround',
  // The reed cutter's own drawing has a laden skiff; what a boat of this age looked like is not known.
  reedCutter: 'reedBank',
  'good:mudbrick': 'driedMud',
};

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
  step('fishing', { k: 'built', b: 'fishery', n: 1 }, 'cat.food'),
  step('home', { k: 'built', b: 'house', n: 1 }, 'cat.housing'),
  step('reeds', { k: 'built', b: 'reedCutter', n: 1 }, 'cat.materials'),
  step('fields', { k: 'painted', tool: 'grain', n: 12 }, 'tools'),
  step('sowing', { k: 'season', s: 1 }, 'chip.season'),
  step('store', { k: 'built', b: 'granary', n: 1 }, 'cat.food'),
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
    // The mud ("dried mud" on screen) is the game's stand-in for the work of lining a store pit: it
    // pays for the pits and cannot be made here (see the history card, "what the game changed").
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
  // The notes on the store pit, the fishing place and dried mud are the mission's own, listed by
  // their own keys: the card is also read from the menu, where no mission is on screen and nothing
  // is read otherwise. The general notes on granaries, wharves and bricks speak of later ages.
  historyCards: [
    'note.floodNames',
    'note.maat',
    `${TEXT}.as.b.townCentre.h`,
    `${TEXT}.as.b.granary.h`,
    `${TEXT}.as.b.fishery.h`,
    `${TEXT}.as.good.mudbrick.h`,
    'b.huntersCamp.h',
  ],
  readAs: READ_AS,
  drawAs: DRAW_AS,
};
