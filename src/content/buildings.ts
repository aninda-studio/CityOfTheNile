// SPDX-License-Identifier: GPL-3.0-or-later
//
// The building table. Numbers here are the game's own abstraction, tuned for play; they are not
// historical measurements. One food unit feeds one person for 30 days.
import {
  type BuildCategory,
  type BuildingDef,
  type BuildingId,
  Feature,
  type GoodId,
  type LabourCategory,
  type PlacementRule,
  type ProductionDef,
  type ReachId,
  type StoreClass,
  Terrain,
} from '../core/types';

const { Marsh, Soil, Sand, Rock } = Terrain;
const DRY: PlacementRule = { terrain: [Soil, Sand] };
const BANK: PlacementRule = { terrain: [Soil, Sand, Marsh], besideWater: true };
const MUD: PlacementRule = { terrain: [Soil, Sand, Marsh], besideWaterOrMarsh: true };
/** Where reeds and papyrus are cut: the river's own bank does not do (the designer's ruling). */
const REEDS: PlacementRule = { terrain: [Soil, Sand, Marsh], besideMarsh: true };
const DESERT: PlacementRule = { terrain: [Sand, Rock] };

type Goods = Partial<Record<GoodId, number>>;
interface Extra {
  production?: ProductionDef;
  storage?: Partial<Record<StoreClass, number>>;
  reach?: { id: ReachId; radius: number }[];
  floodProof?: boolean;
  needsDiscovery?: BuildingDef['needsDiscovery'];
  needsRank?: number;
  monument?: boolean;
  usesTools?: boolean;
  adminLoad?: number;
  prestige?: number;
  excused?: boolean;
}

function b(
  id: BuildingId,
  category: BuildCategory,
  w: number,
  h: number,
  placement: PlacementRule,
  cost: Goods,
  buildWork: number,
  jobs: number,
  labour: LabourCategory,
  extra: Extra = {},
): BuildingDef {
  return {
    id,
    category,
    w,
    h,
    placement,
    cost,
    buildWork,
    jobs,
    labour,
    adminLoad: 1,
    prestige: 0,
    ...extra,
  };
}

const make = (outputs: Goods, days: number, inputs?: Goods, seasonal?: readonly [number, number, number]) =>
  ({ outputs, days, inputs, seasonal }) satisfies ProductionDef;

const works = (id: BuildingId, w: number, h: number, placement: PlacementRule, extra: Extra = {}) =>
  b(id, 'works', w, h, placement, {}, 0, 0, 'works', { monument: true, adminLoad: 0, ...extra });

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  // ---- housing
  house: b('house', 'housing', 2, 2, DRY, { reeds: 4 }, 4, 0, 'services', { adminLoad: 0.25 }),

  // ---- food
  granary: b('granary', 'food', 3, 3, DRY, { mudbrick: 30, wood: 4 }, 40, 2, 'services', {
    storage: { food: 900 },
    reach: [
      { id: 'store', radius: 12 },
      { id: 'granary', radius: 14 },
    ],
  }),
  fishery: b('fishery', 'food', 2, 2, BANK, { reeds: 6, wood: 2 }, 12, 4, 'food', {
    production: make({ fish: 4 }, 3, undefined, [1.4, 1.1, 0.7]),
    floodProof: true,
  }),
  garden: b('garden', 'food', 2, 2, { terrain: [Soil], waterWithin: 3 }, {}, 6, 2, 'food', {
    production: make({ vegetables: 3 }, 5, undefined, [0.4, 1.2, 1.2]),
  }),
  pasture: b('pasture', 'food', 3, 3, { terrain: [Soil, Marsh, Sand] }, { reeds: 8 }, 15, 3, 'food', {
    production: make({ meat: 2 }, 6),
  }),
  dateGrove: b('dateGrove', 'food', 3, 3, { terrain: [Soil, Sand], waterWithin: 4 }, {}, 20, 2, 'food', {
    production: { outputs: { dates: 12 }, days: 30, seasonal: [0, 0.2, 2.8], special: 'dateGrove' },
    floodProof: true,
  }),
  huntersCamp: b('huntersCamp', 'food', 2, 2, { terrain: [Soil, Sand, Marsh] }, { reeds: 4 }, 8, 3, 'food', {
    production: { outputs: { meat: 2 }, days: 4, special: 'hunters' },
  }),
  bakery: b('bakery', 'food', 3, 2, DRY, { mudbrick: 20, pottery: 4 }, 30, 5, 'food', {
    production: make({ rations: 4 }, 2, { grain: 5 }),
  }),

  // ---- water
  well: b('well', 'water', 1, 1, DRY, { mudbrick: 6 }, 10, 0, 'services', {
    reach: [{ id: 'water', radius: 10 }],
    adminLoad: 0,
  }),
  nilometer: b(
    'nilometer',
    'water',
    1,
    2,
    { terrain: [Soil, Sand], besideWater: true, unique: true },
    { mudbrick: 20 },
    30,
    1,
    'services',
    {
      floodProof: true,
      needsDiscovery: 'nilometer',
      prestige: 10,
    },
  ),
  shaduf: b(
    'shaduf',
    'water',
    1,
    1,
    { terrain: [Soil], waterWithin: 1, canalCounts: true },
    { wood: 3, reeds: 2 },
    8,
    1,
    'food',
    {
      floodProof: true,
      needsDiscovery: 'shaduf',
    },
  ),

  // ---- materials
  reedCutter: b('reedCutter', 'materials', 2, 2, REEDS, {}, 6, 3, 'crafts', {
    production: make({ reeds: 4 }, 2),
    floodProof: true,
  }),
  brickyard: b('brickyard', 'materials', 3, 2, MUD, { reeds: 6 }, 12, 5, 'crafts', {
    production: make({ mudbrick: 10 }, 2, undefined, [0.5, 1, 1.2]),
    floodProof: true,
  }),
  woodcutter: b(
    'woodcutter',
    'materials',
    2,
    2,
    { terrain: [Soil, Sand], nearFeature: { feature: Feature.Trees, radius: 5, min: 3 } },
    { reeds: 4 },
    10,
    3,
    'crafts',
    { production: { outputs: { wood: 2 }, days: 3, special: 'woodcutter' }, usesTools: true },
  ),
  quarry: b(
    'quarry',
    'materials',
    3,
    3,
    { terrain: [Rock, Sand], onDeposit: [Feature.Limestone, Feature.Granite] },
    { wood: 6 },
    50,
    12,
    'crafts',
    {
      production: { outputs: { limestone: 4 }, days: 1, special: 'quarry' },
      usesTools: true,
      needsDiscovery: 'stoneMasonry',
    },
  ),

  // ---- crafts
  potter: b('potter', 'crafts', 2, 2, DRY, { mudbrick: 10 }, 15, 3, 'crafts', {
    production: make({ pottery: 2 }, 3),
  }),
  weaver: b('weaver', 'crafts', 2, 2, DRY, { mudbrick: 12, wood: 2 }, 18, 4, 'crafts', {
    production: make({ linen: 2 }, 4, { flax: 3 }),
  }),
  papyrusMaker: b('papyrusMaker', 'crafts', 2, 2, REEDS, { mudbrick: 10 }, 15, 3, 'crafts', {
    production: make({ papyrus: 2 }, 4, { reeds: 4 }),
    // It stands at the marsh, which goes under every year, as the reed cutter's hut does.
    floodProof: true,
  }),
  coppersmith: b('coppersmith', 'crafts', 2, 2, DRY, { mudbrick: 16, pottery: 2 }, 25, 4, 'crafts', {
    production: make({ tools: 2 }, 5, { copper: 1, wood: 1 }),
    needsDiscovery: 'copperTools',
  }),
  goldsmith: b('goldsmith', 'crafts', 2, 2, DRY, { mudbrick: 16, tools: 1 }, 25, 3, 'crafts', {
    production: make({ jewellery: 1 }, 8, { gold: 1 }),
    needsRank: 2,
  }),

  // ---- storage and movement
  storehouse: b('storehouse', 'storage', 3, 3, DRY, { mudbrick: 24, wood: 4 }, 35, 2, 'services', {
    storage: { goods: 300, bulk: 600 },
    reach: [{ id: 'store', radius: 12 }],
  }),
  market: b('market', 'storage', 2, 2, DRY, { reeds: 6, wood: 2 }, 12, 3, 'services', {
    reach: [{ id: 'market', radius: 14 }],
    prestige: 3,
  }),
  dock: b('dock', 'storage', 3, 2, BANK, { wood: 10, mudbrick: 10 }, 40, 4, 'services', {
    storage: { bulk: 300 },
    reach: [{ id: 'store', radius: 10 }],
    floodProof: true,
    prestige: 5,
  }),
  ferry: b('ferry', 'storage', 1, 2, BANK, { wood: 4, reeds: 4 }, 10, 1, 'services', {
    floodProof: true,
    adminLoad: 0,
  }),

  // ---- civic
  townCentre: b('townCentre', 'civic', 3, 3, { terrain: [Soil, Sand], unique: true }, {}, 0, 0, 'services', {
    storage: { food: 200, goods: 100, bulk: 200 },
    reach: [
      { id: 'store', radius: 12 },
      { id: 'granary', radius: 12 },
      { id: 'market', radius: 10 },
    ],
    adminLoad: 0,
    prestige: 10,
  }),
  scribes: b('scribes', 'civic', 2, 2, DRY, { mudbrick: 20, papyrus: 2 }, 25, 3, 'services', {
    excused: true,
    production: make({}, 10, { papyrus: 1 }),
    needsDiscovery: 'recordKeeping',
    adminLoad: 0,
    prestige: 6,
  }),
  school: b('school', 'civic', 3, 2, DRY, { mudbrick: 30, wood: 4, papyrus: 4 }, 40, 4, 'services', {
    excused: true,
    production: make({}, 6, { papyrus: 1 }),
    reach: [{ id: 'school', radius: 16 }],
    needsDiscovery: 'recordKeeping',
    needsRank: 2,
    prestige: 12,
  }),
  court: b('court', 'civic', 2, 2, DRY, { mudbrick: 20, wood: 2 }, 25, 2, 'services', {
    excused: true,
    reach: [{ id: 'court', radius: 16 }],
    needsRank: 1,
    prestige: 8,
  }),
  physician: b('physician', 'civic', 2, 2, DRY, { mudbrick: 16, pottery: 2 }, 20, 2, 'services', {
    excused: true,
    reach: [{ id: 'physician', radius: 14 }],
    needsDiscovery: 'medicine',
    prestige: 6,
  }),
  guardPost: b(
    'guardPost',
    'civic',
    1,
    1,
    { terrain: [Soil, Sand, Rock] },
    { mudbrick: 8 },
    10,
    2,
    'services',
    {
      excused: true,
      reach: [{ id: 'guard', radius: 14 }],
    },
  ),
  expeditionOffice: b(
    'expeditionOffice',
    'civic',
    3,
    2,
    { terrain: [Soil, Sand], unique: true },
    { mudbrick: 30, wood: 6, papyrus: 2 },
    40,
    2,
    'services',
    { needsRank: 2, prestige: 10 },
  ),

  // ---- religion and burial
  shrine: b('shrine', 'religion', 2, 2, DRY, { mudbrick: 16 }, 20, 1, 'services', {
    excused: true,
    reach: [{ id: 'shrine', radius: 14 }],
    prestige: 5,
  }),
  temple: b('temple', 'religion', 4, 5, DRY, { mudbrick: 80, limestone: 60, wood: 10 }, 400, 8, 'services', {
    excused: true,
    production: make({}, 10, { rations: 2 }),
    reach: [
      { id: 'temple', radius: 24 },
      { id: 'shrine', radius: 24 },
    ],
    needsDiscovery: 'stoneMasonry',
    needsRank: 2,
    prestige: 40,
  }),
  cemetery: b('cemetery', 'religion', 3, 3, DESERT, {}, 15, 1, 'services', {
    reach: [{ id: 'burial', radius: 40 }],
    floodProof: true,
    prestige: 4,
  }),

  // ---- great works (stages are in monuments.ts)
  mastaba: works('mastaba', 4, 3, DESERT, { prestige: 60 }),
  whiteWalls: works('whiteWalls', 6, 6, DRY, { prestige: 200, needsDiscovery: 'brickMoulds' }),
  stepPyramid: works('stepPyramid', 8, 8, DESERT, { prestige: 500, needsDiscovery: 'stoneMasonry' }),
  pyramid: works('pyramid', 12, 12, DESERT, { prestige: 1500, needsDiscovery: 'ramps' }),
  sunTemple: works('sunTemple', 6, 8, DESERT, { prestige: 400, needsDiscovery: 'stoneMasonry' }),
  greatTemple: works('greatTemple', 8, 10, DRY, { prestige: 900, needsDiscovery: 'stoneMasonry' }),
  rockTomb: works('rockTomb', 3, 3, { terrain: [Rock] }, { prestige: 250, needsDiscovery: 'stoneMasonry' }),
  obelisks: works('obelisks', 4, 2, DRY, { prestige: 350, needsDiscovery: 'sledge' }),
};

/** The order in which buildings are offered in each category of the build bar. */
export const BUILD_ORDER: readonly BuildingId[] = [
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
  'shaduf',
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
  'court',
  'school',
  'physician',
  'guardPost',
  'expeditionOffice',
  'shrine',
  'temple',
  'cemetery',
  'mastaba',
  'whiteWalls',
  'stepPyramid',
  'pyramid',
  'sunTemple',
  'greatTemple',
  'rockTomb',
  'obelisks',
];
