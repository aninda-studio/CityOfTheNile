// SPDX-License-Identifier: GPL-3.0-or-later
//
// Mission 5: Giza in the reign of Khufu, c. 2570 BC. The greatest of the pyramids: stone from the
// quarries beside it, fine white stone by boat, granite by expedition from Abu, and crews that must
// be fed all the while.
//
// History (docs/research/egypt/02, sections 1 and 8; 07, sections 1 and 3; 08, A1): firm on the size
// of the pyramid, on where its stone came from and on the boats (the logbook of the inspector Merer,
// whose crew of about 40 carried white limestone from Tura late in the reign). Not known: where
// Khufu's own builders lived (the excavated town is best dated to Khafre and Menkaure; the old
// settlement below his pyramid lies under modern houses), how many they were (modern reckonings run
// from a few thousand men who raised the stone to 25,000 people on the whole site), what each was
// given to eat (a modern reckoning too) and how the upper courses were raised. The date holds
// only on the Oxford dates the research uses (Khufu c. 2589 to 2566 BC), and the length of the reign
// is itself uncertain. The pyramids of Khafre and Menkaure were not yet built. The Sphinx is
// attributed to Khafre or to Khufu: the game takes it to be Khafre's and shows none.
//
// What the mission allows was set beside the research (docs/design/notes/history-check-missions-5-8.md).
// Three things rest on later evidence or have no first date, and the history card says so: the
// physician's house, the local court and the star calendar. Boats of planks were some five centuries
// old by now: learning them here is the game's device for bringing the boat crews late, and the card
// says that too. The potter's wheel is some generations younger than this reign, so the discovery is
// shown as the turning stand (`readAs` below).
//
// New in this mission (designer's rulings): the great pyramid, granite by expedition, and boat crews
// late in the work. Copper tools are old by now. No time limit: the design asks for a mastery goal
// for speed instead.
import type { CardOptionDef, MissionDef, TutorialStepDef } from '../../core/types';
import { TURNING_STAND } from '../text/early-crafts.en';
import { FORMS } from './forms';

const TEXT = 'mission.m5';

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
  step('scale', { k: 'tap' }, 'cat.works'),
  step('granite', { k: 'built', b: 'expeditionOffice', n: 1 }, 'cat.civic'),
  step('boats', { k: 'tap' }, 'more'),
];

export const M5_GIZA: MissionDef = {
  id: 'm5',
  order: 5,
  text: TEXT,
  yearBC: 2570,
  seed: 2570,
  // The west bank below the plateau: the widest plain of the campaign so far, to feed the crews; a
  // deep shelf of desert for the pyramid; and limestone in the rock beside it, where the core stone
  // of the real pyramid was cut. There is no granite here: it comes from Abu.
  map: {
    w: 88,
    h: 104,
    riverAt: 0.7,
    riverWidth: 5,
    meander: 0.4,
    plainWest: 28,
    plainEast: 9,
    desertWest: 16,
    desertEast: 5,
    marsh: 0.4,
    mounds: 3,
    trees: 8,
    limestone: 6,
    granite: 0,
    shape: 'valley',
  },
  start: {
    people: 80,
    stock: {
      grain: 720,
      fish: 80,
      rations: 120,
      reeds: 120,
      mudbrick: 320,
      wood: 100,
      limestone: 200,
      pottery: 30,
      linen: 16,
      papyrus: 14,
      copper: 12,
      tools: 14,
    },
    // Everything the builders of Saqqara knew. Copper tools are old by now (ruling 12).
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
      'pyramid',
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
  flood: { mean: 15, spread: 1.4 },
  goals: [
    { k: 'monument', b: 'pyramid' },
    { k: 'homes', level: 3, n: 40 },
    { k: 'maat', n: 60, days: 360 },
    // One journey to Abu brings this much even when it comes back half empty.
    { k: 'stock', good: 'granite', n: 80 },
  ],
  mastery: [
    { k: 'before', year: 8, goal: { k: 'monument', b: 'pyramid' } },
    { k: 'deliver', request: 'm5.harbour' },
    { k: 'rank', n: 3 },
  ],
  lastYear: 0,
  partners: [
    {
      id: 'm5.delta',
      sells: { grain: 1.1, flax: 1.1, wood: 1.2 },
      buys: { linen: 1, pottery: 1, papyrus: 1.1 },
      every: 60,
      capacity: 320,
    },
    {
      id: 'm5.south',
      sells: { grain: 1.2, linen: 1.2, pottery: 1.1 },
      buys: { rations: 0.9, papyrus: 1, linen: 0.9 },
      every: 75,
      capacity: 320,
    },
  ],
  expeditions: [
    {
      // Merer's crew of about 40 carried white limestone from Tura to the pyramid, two or three
      // round trips every ten days (document 7, section 3.2). The boats come late in the work, as
      // the casing stone probably did, so they wait for the casing stage (designer's ruling 10) and
      // for the discovery. The discovery is the game's device and the history card says so: large ships
      // were not new (the annals of Sneferu record one of 100 cubits; document 2, section 8).
      id: 'm5.tura',
      days: 20,
      workers: 40,
      rations: 60,
      cost: { wood: 6 },
      returns: { limestone: 450 },
      risk: 0.1,
      needsDiscovery: 'plankBoats',
      needsStage: { b: 'pyramid', stage: 'casing' },
    },
    {
      // Granite for the king's chamber came by barge from the far south, over 900 km (document 7).
      // How long such a journey took was not found (document 7, "Not found"): the days are the game's.
      id: 'm5.abu',
      days: 110,
      workers: 50,
      rations: 150,
      cost: { wood: 20 },
      returns: { granite: 160 },
      risk: 0.2,
    },
    {
      // Sinai gave turquoise and copper, and royal inscriptions stand at its mines (document 5, the
      // tables of materials and of places abroad). That a party went from Giza for copper in these
      // years is the game's, which the history card says.
      id: 'm5.sinai',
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
      // Merer's log names a harbour at Giza where the stone boats delivered (document 7, section
      // 3.2). The request for bread and beer is the game's own event.
      id: 'm5.harbour',
      day: dayOf(3, 150),
      good: 'rations',
      n: 150,
      days: 240,
      reward: { maat: 5, goods: { limestone: 300 } },
      penalty: { maat: -4 },
    },
  ],
  cards: [
    {
      // Builders were buried in mud-brick tombs beside the pyramids (document 7, section 3.5, from an
      // opened source); that overseers had larger ones there, and officials mastabas round the king's
      // pyramid, rests on works the researchers did not open. The asking is the game's.
      id: 'm5.tombPlot',
      chance: 0.35,
      minYear: 2,
      needsBuilding: 'quarry',
      options: [
        option('m5.tombPlot', 1, { cost: { mudbrick: 80 }, maat: 4 }),
        option('m5.tombPlot', 2, { maat: 1 }),
        option('m5.tombPlot', 3, { maat: -2 }),
      ],
    },
    {
      // The skeletons of pyramid builders show arthritis and worn backs (document 7, section 3.5);
      // healed fractures set with splints are reported too, from pages the researchers did not open.
      // The accident and the choice are the game's.
      id: 'm5.hurt',
      chance: 0.35,
      minYear: 2,
      needsBuilding: 'bakery',
      options: [
        option('m5.hurt', 1, { cost: { rations: 40, linen: 4 }, maat: 5 }),
        option('m5.hurt', 2, { cost: { grain: 40 }, maat: 2 }),
        option('m5.hurt', 3, { maat: -4 }),
      ],
    },
    {
      // The builders worked in named gangs; "Friends of Khufu" is one of the names that survive
      // (document 7, section 3.5). The race between two of them is the game's.
      id: 'm5.gangs',
      chance: 0.3,
      minYear: 3,
      needsBuilding: 'quarry',
      options: [
        option('m5.gangs', 1, { cost: { rations: 30 }, maat: 3 }),
        option('m5.gangs', 2, { maat: 1 }),
        option('m5.gangs', 3, { maat: -1 }),
      ],
    },
  ],
  tutorial: TUTORIAL,
  readAs: READ_AS,
  drawAs: FORMS.m5,
  historyCards: [
    'b.pyramid.h',
    'good.granite.h',
    'b.quarry.h',
    'disc.ramps.h',
    'note.labour',
    'b.expeditionOffice.h',
    // The ship buried beside this pyramid.
    'disc.plankBoats.h',
  ],
};
