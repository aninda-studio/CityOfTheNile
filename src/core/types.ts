// SPDX-License-Identifier: GPL-3.0-or-later
//
// Shared contract for the simulation core, the content tables, the renderer and the interface.
// Everything in src/core is deterministic and free of DOM access so that it runs unchanged in
// tests, in headless bot playthroughs and in the app.
//
// Conventions
//  - A tile index is  i = y * map.w + x.  x grows east (right), y grows south (down the screen).
//    The Nile flows north, so it flows from the bottom of the map to the top.
//  - Heights are stored in quarter cubits (1 cubit = 4 units). River low water is height 0.
//  - One simulation step is one day. Day 0 is the first day of Akhet in year 1.
//  - All randomness comes from GameState.rng through src/core/rng.ts.

// ---------------------------------------------------------------- identifiers

export type GoodId =
  | 'grain'
  | 'fish'
  | 'vegetables'
  | 'meat'
  | 'dates'
  | 'rations'
  | 'reeds'
  | 'mudbrick'
  | 'wood'
  | 'limestone'
  | 'granite'
  | 'copper'
  | 'pottery'
  | 'flax'
  | 'linen'
  | 'papyrus'
  | 'tools'
  | 'jewellery'
  | 'cedar'
  | 'incense'
  | 'gold';

export const GOOD_IDS: readonly GoodId[] = [
  'grain',
  'fish',
  'vegetables',
  'meat',
  'dates',
  'rations',
  'reeds',
  'mudbrick',
  'wood',
  'limestone',
  'granite',
  'copper',
  'pottery',
  'flax',
  'linen',
  'papyrus',
  'tools',
  'jewellery',
  'cedar',
  'incense',
  'gold',
];

/** The five foods that households eat directly. */
export const FOOD_IDS: readonly GoodId[] = ['grain', 'fish', 'vegetables', 'meat', 'dates'];

/** Which kind of store holds a good: granaries hold food, storehouses hold goods and bulk materials. */
export type StoreClass = 'food' | 'goods' | 'bulk';

export type BuildingId =
  // housing
  | 'house'
  // food
  | 'granary'
  | 'fishery'
  | 'garden'
  | 'pasture'
  | 'dateGrove'
  | 'huntersCamp'
  | 'bakery'
  // water
  | 'well'
  | 'nilometer'
  | 'shaduf'
  // materials
  | 'reedCutter'
  | 'brickyard'
  | 'woodcutter'
  | 'quarry'
  // crafts
  | 'potter'
  | 'weaver'
  | 'papyrusMaker'
  | 'coppersmith'
  | 'goldsmith'
  // storage and movement
  | 'storehouse'
  | 'market'
  | 'dock'
  | 'ferry'
  // civic
  | 'townCentre'
  | 'scribes'
  | 'school'
  | 'court'
  | 'physician'
  | 'guardPost'
  | 'expeditionOffice'
  // religion and burial
  | 'shrine'
  | 'temple'
  | 'cemetery'
  // great works
  | 'mastaba'
  | 'whiteWalls'
  | 'stepPyramid'
  | 'pyramid'
  | 'sunTemple'
  | 'greatTemple'
  | 'rockTomb'
  | 'obelisks';

export type BuildCategory =
  'housing' | 'food' | 'water' | 'materials' | 'crafts' | 'storage' | 'civic' | 'religion' | 'works';

export type DiscoveryId =
  | 'nilometer'
  | 'recordKeeping'
  | 'pottersWheel'
  | 'brickMoulds'
  | 'copperTools'
  | 'oxPlough'
  | 'granaryDesign'
  | 'stoneMasonry'
  | 'sledge'
  | 'ramps'
  | 'plankBoats'
  | 'weights'
  | 'medicine'
  | 'starCalendar'
  | 'shaduf'
  | 'bronze';

export type LabourCategory = 'food' | 'services' | 'crafts' | 'building' | 'works';
export const LABOUR_CATEGORIES: readonly LabourCategory[] = [
  'food',
  'services',
  'crafts',
  'building',
  'works',
];

/** Things a household or workplace can be "within reach of". Each has a distance field (see SimCache). */
export type ReachId =
  | 'store' // storehouse, granary, dock or town centre: where workplaces deliver and collect
  | 'granary' // plain food for rank-1 homes
  | 'market'
  | 'water'
  | 'shrine'
  | 'temple'
  | 'court'
  | 'physician'
  | 'school'
  | 'burial'
  | 'guard';
export const REACH_IDS: readonly ReachId[] = [
  'store',
  'granary',
  'market',
  'water',
  'shrine',
  'temple',
  'court',
  'physician',
  'school',
  'burial',
  'guard',
];

export type NeedId =
  | 'water'
  | 'food1' // at least one kind of food
  | 'food2' // two kinds
  | 'food3' // three kinds
  | 'pottery'
  | 'linen'
  | 'rations' // bread and beer
  | 'fine' // jewellery or incense
  | 'shrine'
  | 'temple'
  | 'court'
  | 'physician'
  | 'school';

export type Season = 0 | 1 | 2 | 3; // Akhet, Peret, Shemu, the five extra days
export type Difficulty = 'gentle' | 'standard' | 'hard';

// ---------------------------------------------------------------- tile codes

export const Terrain = { Water: 0, Marsh: 1, Soil: 2, Sand: 3, Rock: 4 } as const;
export type TerrainId = (typeof Terrain)[keyof typeof Terrain];

/** Ground features. Deposits sit on rock; trees on soil or sand. */
export const Feature = {
  None: 0,
  Road: 1,
  Canal: 2,
  Dike: 3,
  Trees: 4,
  Limestone: 5,
  Granite: 6,
} as const;
export type FeatureId = (typeof Feature)[keyof typeof Feature];

export const Crop = { None: 0, Grain: 1, Flax: 2 } as const;
export type CropId = (typeof Crop)[keyof typeof Crop];

export const CropStage = { Empty: 0, Sown: 1, Growing: 2, Ripe: 3, Stubble: 4 } as const;
export type CropStageId = (typeof CropStage)[keyof typeof CropStage];

/** Tools that paint onto tiles by dragging. */
export type PaintTool = 'road' | 'grain' | 'flax' | 'dike' | 'canal' | 'erase';

// ---------------------------------------------------------------- map

export interface MapState {
  w: number;
  h: number;
  terrain: Uint8Array; // TerrainId
  elev: Uint8Array; // height in quarter cubits above river low water
  wet: Uint8Array; // soil moisture 0..100
  water: Uint8Array; // 1 if under water today (river tiles are always 1)
  floodDays: Uint8Array; // days under water in the current flood year, capped at 255
  feature: Uint8Array; // FeatureId, finished features only
  plan: Uint8Array; // FeatureId being dug or raised (Dike or Canal), 0 if none
  planWork: Uint16Array; // tenths of a labour-day still to do on the plan
  dikeHp: Uint8Array; // 0..100 condition of a dike tile; 0 = breached
  crop: Uint8Array; // CropId: the tile is a field of this crop (0 = not a field)
  cropStage: Uint8Array; // CropStageId
  cropAge: Uint8Array; // days since sowing, on stubble since the harvest; capped at 255
  cropYield: Uint8Array; // expected yield fixed at sowing, in tenths of a unit
  bld: Uint16Array; // id of the building standing here, 0 if none
  /** Bumped when terrain, features, plans or building footprints change. */
  rev: number;
  /** Bumped when `water` changes. */
  waterRev: number;
  /** Bumped when crops change stage. */
  cropRev: number;
}

export interface MapGenParams {
  w: number;
  h: number;
  /** River centre line as a fraction of the width (0..1) at the south edge, and how much it wanders. */
  riverAt: number;
  riverWidth: number; // tiles
  meander: number; // 0..1
  /** Width of the black land on the west and east banks, in tiles. */
  plainWest: number;
  plainEast: number;
  /** Width of low desert before the rock begins, in tiles. */
  desertWest: number;
  desertEast: number;
  marsh: number; // 0..1 share of the banks that are marsh
  mounds: number; // number of low rises inside the plain
  trees: number; // number of groves
  limestone: number; // number of limestone outcrops
  granite: number; // number of granite outcrops
  /** Special shapes: 'valley' is the default; 'lake' adds a side basin (Faiyum); 'delta' splits the river. */
  shape?: 'valley' | 'lake' | 'delta';
}

// ---------------------------------------------------------------- buildings

export interface Building {
  id: number; // unique, > 0, never reused within a game
  type: BuildingId;
  x: number; // west-most tile of the footprint
  y: number; // north-most tile of the footprint
  w: number;
  h: number;
  /** Construction progress 0..1. A building works only at 1. */
  built: number;
  /** True once the construction materials have been taken from the stores. */
  paid: boolean;
  /** Condition 0..100. Flood damage lowers it; builders repair it. At 0 the building is destroyed. */
  hp: number;
  /** Workers assigned today (may be fractional). */
  staff: number;
  /** Efficiency last computed, 0..1.5; for display and for cosmetic activity. */
  eff: number;
  /** Fractional output carried to the next day. */
  buf: number;
  /** Switched off by the player. */
  paused: boolean;
  /** Small fixed number for visual variety. */
  variant: number;
  /**
   * The day (`GameState.day`) on which it was finished. Absent for what stood there when the mission began and
   * in games saved before this was kept: older than anyone needs to know. Only the look of the town asks
   * for it (yards and rubbish grow round what has stood for a while); no rule does.
   */
  since?: number;
  /** Finished, switched on, in repair and staffed well enough to serve: set daily by the labour step. */
  active: boolean;
  /**
   * Days running that it has stood idle because the town had no hands for it, though it asked for
   * some; absent or 0 while it is staffed. The "no workers" alert waits for this to reach
   * `K.shortOfHandsDays`, so that a shortage of a few days does not cry wolf.
   */
  idleDays?: number;
  // --- homes
  level?: number; // 1..5
  people?: number;
  /** Days the needs of the next rank have been met (positive) or the present rank unmet (negative). */
  needDays?: number;
  /** Needs met today, as a bitmask over NEED_ORDER. */
  needsMet?: number;
  // --- great works
  stage?: number; // index of the stage being built
  stageWork?: number; // labour-days done on this stage
  delivered?: Partial<Record<GoodId, number>>; // materials on site for this stage
  // --- workplaces with a private timer (date groves maturing, expeditions waiting)
  timer?: number;
}

export interface PlacementRule {
  /** Every footprint tile must have one of these terrains. */
  terrain: readonly TerrainId[];
  /** At least one tile next to the footprint must be river water. */
  besideWater?: boolean;
  /** At least one tile next to the footprint must be river water or marsh. */
  besideWaterOrMarsh?: boolean;
  /** At least one tile next to the footprint must be marsh: reeds grow nowhere else. */
  besideMarsh?: boolean;
  /**
   * Water that is there all year (the river or a finished well) must lie within this many tiles. A
   * canal does not count: it carries water in the flood and stands dry for the rest of the year.
   */
  waterWithin?: number;
  /**
   * With `waterWithin`: a canal counts too, finished and flowing or not. For the shaduf, which lifts
   * water from whatever stands beside it and rests while a canal beside it is dry.
   */
  canalCounts?: boolean;
  /** The footprint must cover at least one tile carrying one of these features. */
  onDeposit?: readonly FeatureId[];
  /** At least `min` tiles with this feature must lie within `radius` tiles. */
  nearFeature?: { feature: FeatureId; radius: number; min: number };
  /** Only one may exist. */
  unique?: boolean;
}

export interface ProductionDef {
  inputs?: Partial<Record<GoodId, number>>; // consumed per cycle
  outputs: Partial<Record<GoodId, number>>; // made per cycle at efficiency 1
  days: number; // length of a cycle at efficiency 1
  /** Output multipliers for Akhet, Peret and Shemu. */
  seasonal?: readonly [number, number, number];
  /** Handled by special code rather than the plain input-output rule. */
  special?: 'quarry' | 'woodcutter' | 'hunters' | 'dateGrove';
}

export interface BuildingDef {
  id: BuildingId;
  category: BuildCategory;
  w: number;
  h: number;
  placement: PlacementRule;
  /** Materials taken from the stores when building starts. */
  cost: Partial<Record<GoodId, number>>;
  /** Labour-days to build. 0 = built at once. */
  buildWork: number;
  jobs: number;
  labour: LabourCategory;
  /** Its people are excused from being called up: a great work never takes them (services only). */
  excused?: boolean;
  production?: ProductionDef;
  storage?: Partial<Record<StoreClass, number>>;
  /** The building is a source for these reach fields, out to `radius` ground tiles of walking. */
  reach?: readonly { id: ReachId; radius: number }[];
  /** Unharmed by flood water. */
  floodProof?: boolean;
  /** Needed before it can be built. */
  needsDiscovery?: DiscoveryId;
  /** Settlement standing needed (0 hamlet .. 4 royal city). */
  needsRank?: number;
  /** True for the staged great works described by MonumentDef. */
  monument?: boolean;
  /** Tools make this workplace faster. */
  usesTools?: boolean;
  /** Administrative load it adds (see scribes). */
  adminLoad: number;
  /** Contribution to the settlement's standing score. */
  prestige: number;
}

export interface HouseLevelDef {
  level: number; // 1..5
  capacity: number;
  needs: readonly NeedId[];
  /** Materials needed to improve to this level. */
  upgradeCost: Partial<Record<GoodId, number>>;
  prestige: number;
}

export interface MonumentStageDef {
  /** Text key for the stage name. */
  key: string;
  materials: Partial<Record<GoodId, number>>;
  /** Labour-days of building once the materials are on site. */
  work: number;
}

export interface MonumentDef {
  id: BuildingId;
  stages: readonly MonumentStageDef[];
  maxWorkers: number;
  /** Ma'at gained for good when finished. */
  maat: number;
}

export interface GoodDef {
  id: GoodId;
  store: StoreClass;
  /** Value in deben, used only for trade. */
  value: number;
  /** Share lost per 30 days in store. */
  spoil: number;
}

export interface DiscoveryDef {
  id: DiscoveryId;
  cost: number; // knowledge points
  needs: readonly DiscoveryId[];
}

// ---------------------------------------------------------------- missions

export type GoalDef =
  | { k: 'population'; n: number }
  | { k: 'rank'; n: number }
  | { k: 'stock'; good: GoodId; n: number }
  | { k: 'foodDays'; n: number } // days of food in store at the start of Akhet
  | { k: 'surviveYears'; n: number }
  | { k: 'maat'; n: number; days: number } // hold ma'at at or above n for this many days in a row
  | { k: 'monument'; b: BuildingId }
  | { k: 'homes'; level: number; n: number } // n homes of at least this rank
  | { k: 'fields'; n: number } // field tiles harvested in a single year
  | { k: 'have'; b: BuildingId; n: number }
  | { k: 'deliver'; request: string } // fulfil the named request
  | { k: 'discover'; d: DiscoveryId }
  | { k: 'exports'; n: number } // total deben of exports
  | { k: 'noFamine'; years: number } // years in a row with no day of hunger
  | { k: 'before'; year: number; goal: GoalDef }; // reach `goal` before the end of this year

export interface PartnerDef {
  id: string; // text key root, e.g. 'abu'
  sells: Partial<Record<GoodId, number>>; // good -> price multiplier (1 = base value)
  buys: Partial<Record<GoodId, number>>;
  /** Days between visits when a dock exists. */
  every: number;
  /** Largest total value in deben exchanged per visit. */
  capacity: number;
  needsDiscovery?: DiscoveryId;
}

export interface ExpeditionDef {
  id: string; // text key root, e.g. 'sinai'
  days: number;
  workers: number;
  rations: number;
  /** Extra materials committed (boats and gear). */
  cost: Partial<Record<GoodId, number>>;
  returns: Partial<Record<GoodId, number>>;
  /** Chance 0..1 of a poor return (half the goods) at standard difficulty. */
  risk: number;
  needsDiscovery?: DiscoveryId;
  /**
   * A great work and the stage of it (by key) that must have been reached before this journey can set
   * out: the boats that bring a pyramid's casing are not sent while its lower courses are laid.
   */
  needsStage?: { b: BuildingId; stage: string };
}

export interface RequestDef {
  id: string; // text key root
  day: number; // day the request arrives
  good: GoodId;
  n: number;
  days: number; // time allowed
  reward: { maat?: number; deben?: number; goods?: Partial<Record<GoodId, number>> };
  penalty: { maat?: number };
}

export interface CardOptionDef {
  key: string; // text key
  cost?: Partial<Record<GoodId, number>>;
  maat?: number;
  deben?: number;
  goods?: Partial<Record<GoodId, number>>;
  people?: number;
  knowledge?: number;
  /** Sets a flag that mission scripts and goals can read. */
  flag?: string;
}

/** A decision card: a short situation with two or three choices. */
export interface CardDef {
  id: string; // text key root
  /** Fixed day, or a yearly chance when `chance` is set. */
  day?: number;
  chance?: number; // per year, 0..1
  minYear?: number;
  /** Only when the settlement has this building. */
  needsBuilding?: BuildingId;
  options: readonly CardOptionDef[];
}

export interface TutorialStepDef {
  id: string; // text key root
  /** The step completes when this becomes true. */
  done:
    | { k: 'built'; b: BuildingId; n: number }
    // The site is set out, finished or not: for a great work, which takes years to finish, and for
    // anything else the step is only there to show the player where to find and how to place.
    | { k: 'placed'; b: BuildingId; n: number }
    | { k: 'painted'; tool: PaintTool; n: number }
    | { k: 'day'; n: number }
    | { k: 'season'; s: Season }
    | { k: 'stock'; good: GoodId; n: number }
    | { k: 'tap' }; // acknowledged by the player
  /** Part of the interface to point at. */
  point?: string;
}

export interface MissionDef {
  id: string;
  order: number;
  /**
   * True for a mission that is never shown to a player: a fixture for tests, the test player and the
   * self-test (the development mission). No menu, list, title picture, campaign order, lock rule or
   * "next mission" shows or counts a hidden mission; it can still be started by its id.
   */
  hidden?: boolean;
  /**
   * True if ma'at at its lowest for a season does not end the game here. For the valleys of free
   * building (the designer's answer: a valley of one's own is not lost through ma'at). Everything else
   * that low ma'at does stays: no newcomers, slower work, stoppages; and the valley is still lost
   * when its last people have gone. Every mission with a story leaves this unset.
   */
  maatNeverLoses?: boolean;
  /** Text key root: `${text}.title`, `.place`, `.date`, `.brief`, `.changed`, `.after`. */
  text: string;
  yearBC: number;
  map: MapGenParams;
  seed: number;
  start: {
    people: number;
    stock: Partial<Record<GoodId, number>>;
    known: readonly DiscoveryId[];
    /** Deben in the treasury. */
    deben: number;
    /** Day of the first year on which play begins (default 95: the first flood is ebbing). */
    startDay?: number;
  };
  allowed: {
    buildings: readonly BuildingId[];
    discoveries: readonly DiscoveryId[];
    maxHouseLevel: number;
    paint: readonly PaintTool[];
  };
  flood: {
    mean: number; // cubits
    spread: number; // standard deviation in cubits
    /** Fixed peaks for the first years (used by guided missions and by the lean-years mission). */
    script?: readonly number[];
  };
  goals: readonly GoalDef[];
  mastery: readonly GoalDef[];
  /** The mission is lost if the year passes this. 0 = no limit. */
  lastYear: number;
  partners: readonly PartnerDef[];
  expeditions: readonly ExpeditionDef[];
  requests: readonly RequestDef[];
  cards: readonly CardDef[];
  tutorial?: readonly TutorialStepDef[];
  /**
   * The notes the mission's history card shows after its own three parts (`${text}.known`, `.unsure`
   * and `.changed`), as text keys in the order they are shown, each under the name of its subject:
   * `b.<id>.h` for a building, `good.<id>.h` for a good, `disc.<id>.h` for a discovery, `note.<name>`
   * for a note that stands alone, and `${text}.as.<key>` for a note that this mission reads otherwise
   * (the card is also read in the briefing, before `readAs` holds). A key without text is left out. The
   * works behind each note (src/content/note-works.ts) are listed at the card's end by themselves.
   */
  historyCards: readonly string[];
  /**
   * Words this mission shows in place of others: a text key on the left is shown with the text of the
   * key on the right ('b.granary' as 'b.storePit'), in one step and by the exact key, so every form
   * the interface asks for (name, `.d`, `.h`) is listed by itself. For an age that did not yet have the
   * thing the rules are named after. It changes nothing but words: the rules never read it.
   */
  readAs?: Readonly<Record<string, string>>;
  /**
   * Buildings this mission shows with another drawing: the building on the left is drawn, on the map
   * and as an icon, with the drawing named on the right ('granary' as 'storePit'). That is a name in the
   * list of photographs (src/art/pictures.json); where the old drawings, which still make the icons, do
   * not have it, they keep the building's own. The footprint stays the building's own. A key that begins
   * 'good:' gives a good another picture in the same way ('good:mudbrick' as a heap of dried mud). It
   * changes nothing but pictures: the rules never read it.
   */
  drawAs?: Readonly<Partial<Record<BuildingId | `good:${GoodId}`, string>>>;
}

export interface Content {
  goods: Record<GoodId, GoodDef>;
  buildings: Record<BuildingId, BuildingDef>;
  houseLevels: readonly HouseLevelDef[]; // index 0 is level 1
  monuments: Partial<Record<BuildingId, MonumentDef>>;
  discoveries: Record<DiscoveryId, DiscoveryDef>;
  /** Decision cards that can turn up in any mission (missions add their own). */
  cards: readonly CardDef[];
  missions: readonly MissionDef[];
}

// ---------------------------------------------------------------- state

export interface FloodReport {
  year: number;
  peak: number; // cubits
  fieldsWatered: number;
  fieldsDry: number;
  buildingsDamaged: number;
  buildingsLost: number;
  dikesBreached: number;
  foodLost: number;
  /** Ripe fields the river took before they were cut. Not there when there were none. */
  ripeLost?: number;
}

export interface FloodState {
  /** This year's peak in cubits, drawn at new year. */
  peak: number;
  /** The coming year's peak, drawn late in Shemu so that a forecast can be made; 0 until drawn. */
  nextPeak: number;
  /** Today's river level in cubits. */
  level: number;
  /** The range the player is shown, or null before any forecast exists. */
  forecast: { lo: number; hi: number } | null;
  /** Peaks of past years, oldest first. */
  history: number[];
  /** Running tally for the report of the current flood. */
  tally: FloodReport;
  lastReport: FloodReport | null;
}

export interface LabourState {
  /** Rank 1 (first served) to 5 for each category. Each gets half of what it asks before any gets all. */
  priority: Record<LabourCategory, number>;
  callUp: 'never' | 'akhet' | 'always';
  // The rest is recomputed every day.
  workers: number;
  demand: Record<LabourCategory, number>;
  assigned: Record<LabourCategory, number>;
  free: number;
  /** Hands given today to the fields (part of 'food'). */
  farmHands: number;
  /** Hands given today to building sites, earthworks and repairs (all of 'building'). */
  buildHands: number;
  /** Hands given today to great works (all of 'works'). */
  worksHands: number;
}

export type MaatPart = 'food' | 'homes' | 'gods' | 'justice' | 'burial' | 'order' | 'works' | 'events';

export interface MaatState {
  value: number; // 0..100
  target: number;
  /** Signed contribution of each part to the target, for the ma'at panel. */
  parts: Record<MaatPart, number>;
  /** Festival glow, fading by the day. */
  festival: number;
  /** Lasting gain from finished monuments. */
  lasting: number;
  /** Days left in a work stoppage; 0 if none. */
  strike: number;
  /** Temporary event modifiers. */
  mods: { amount: number; days: number }[];
}

export interface TradeOrder {
  partner: string;
  good: GoodId;
  mode: 'import' | 'export';
  /** Import: the most to buy per year. Export: the level to keep in store. */
  amount: number;
  /** Units traded so far this year. */
  done: number;
}

export interface ExpeditionRun {
  dest: string;
  daysLeft: number;
  workers: number;
  /** 0.5 for a poor return, 1 for a full one; fixed when it sets out. */
  outcome: number;
}

export interface TradeState {
  deben: number;
  orders: TradeOrder[];
  /** Day of the next visit for each partner id. */
  nextVisit: Record<string, number>;
  expeditions: ExpeditionRun[];
  exported: number; // total deben of goods sold, for goals
}

export interface ActiveRequest {
  id: string;
  good: GoodId;
  n: number;
  dueDay: number;
  state: 'open' | 'met' | 'missed';
}

export interface PendingCard {
  uid: number;
  id: string;
  day: number;
}

export type AlertKind =
  | 'hunger'
  | 'lowFood'
  | 'noWater'
  | 'noStoreRoom'
  | 'floodDamage'
  | 'noWorkers'
  | 'noMaterials'
  | 'farFromStore'
  | 'strike'
  | 'request'
  | 'unpaidRations'
  | 'homeless'
  /** Homes have gone without a need of their rank for a while and will fall back if nothing is done. */
  | 'decline';

export interface Alert {
  kind: AlertKind;
  /** Tile to show, or -1. */
  tile: number;
  /** A number for the message (for example days of food left). */
  n: number;
  /** For `decline` only: the need most of the homes lack. The message takes it as `need.<id>`. */
  need?: NeedId;
}

/**
 * Why a mission was lost: nobody is left, the last year passed without a win, ma'at stayed lost for a
 * season, or a main goal can no longer be reached. Each has its sentence, `log.lost.<reason>`.
 */
export type LossReason = 'empty' | 'time' | 'maat' | 'goal';

export interface LogEntry {
  day: number;
  /** Text key and parameters. */
  key: string;
  args?: Record<string, string | number>;
}

export interface EventState {
  nextUid: number;
  cards: PendingCard[];
  requests: ActiveRequest[];
  alerts: Alert[];
  log: LogEntry[];
  flags: Record<string, number>;
}

export interface GoalState {
  done: boolean;
  /** Progress for display, 0..1. */
  progress: number;
  /** Counter used by goals that need a run of days or years. */
  count: number;
}

export interface YearRecord {
  year: number;
  people: number;
  peak: number;
  harvest: number;
  maat: number;
  hungerDays: number;
}

export interface StatsState {
  years: YearRecord[];
  /** Units of grain and flax that reached the stores since the new year. */
  harvestThisYear: number;
  /** Fields reaped in the latest harvest: the count starts again when the flood has gone, not at the new year. */
  fieldsHarvestedThisYear: number;
  hungerDaysThisYear: number;
  yearsWithoutFamine: number;
  /** Days in a row with ma'at at or above each goal's threshold are kept in GoalState.count. */
}

/** Short-lived happenings for sound and visual effects. Cleared by the app after each step; never saved. */
export type Fx =
  | { k: 'built'; id: number }
  | { k: 'upgraded'; id: number }
  | { k: 'declined'; id: number }
  | { k: 'destroyed'; tile: number }
  | { k: 'harvest'; tile: number }
  | { k: 'floodPeak' }
  | { k: 'floodStart' }
  | { k: 'floodEnd' }
  | { k: 'stage'; id: number }
  | { k: 'monument'; id: number }
  | { k: 'arrivals'; n: number }
  | { k: 'card' }
  | { k: 'goal' }
  | { k: 'won' }
  | { k: 'lost' };

export interface GameState {
  /** Save format version. */
  v: number;
  missionId: string;
  difficulty: Difficulty;
  seed: number;
  /** Generator state (a 32-bit unsigned integer). */
  rng: number;
  day: number;
  map: MapState;
  flood: FloodState;
  buildings: Building[];
  nextId: number;
  stock: Record<GoodId, number>;
  /** Room in the stores, recomputed daily. */
  capacity: Record<StoreClass, number>;
  people: number;
  homeless: number;
  /** Fractional people waiting to arrive. */
  arrivals: number;
  /** Days in a row with no food at all. */
  hunger: number;
  labour: LabourState;
  maat: MaatState;
  knowledge: { points: number; known: DiscoveryId[] };
  trade: TradeState;
  events: EventState;
  goals: GoalState[];
  mastery: GoalState[];
  stats: StatsState;
  /** Fractional carry-overs between days (farm labour, knowledge and so on), by name. */
  acc: Record<string, number>;
  /** Tutorial step index, or -1 when there is no tutorial or it is finished. */
  tutorial: number;
  outcome: 'playing' | 'won' | 'lost';
  /** Not saved. */
  fx: Fx[];
}

// ---------------------------------------------------------------- derived data (never saved)

export interface SimCache {
  /** map.rev and map.waterRev the fields were built for. */
  rev: number;
  waterRev: number;
  day: number;
  /** Walking cost from each tile to the nearest source, in half ground tiles (road tile = 1, ground = 2); 65535 = out of reach. */
  reach: Record<ReachId, Uint16Array>;
  /** Buildings by id for quick lookup. */
  byId: Map<number, Building>;
}

export interface SimContext {
  content: Content;
  mission: MissionDef;
  cache: SimCache;
}

// ---------------------------------------------------------------- commands (the only way the interface changes the game)

export type Command =
  | { t: 'place'; b: BuildingId; x: number; y: number }
  | { t: 'paint'; tool: PaintTool; tiles: number[] }
  | { t: 'demolish'; id: number }
  | { t: 'pause'; id: number; paused: boolean }
  | { t: 'priority'; order: LabourCategory[] } // first served first
  | { t: 'callUp'; mode: LabourState['callUp'] }
  | { t: 'research'; d: DiscoveryId }
  | { t: 'order'; partner: string; good: GoodId; mode: 'import' | 'export' | 'none'; amount: number }
  | { t: 'expedition'; dest: string }
  | { t: 'festival' }
  | { t: 'card'; uid: number; option: number }
  | { t: 'request'; id: string } // hand over the goods for an open request
  | { t: 'tutorialNext' };

/** Why something cannot be done. The value is a text key under `why.` */
export type Why =
  | 'ok'
  | 'offMap'
  | 'occupied'
  | 'terrain'
  | 'needsWater'
  | 'needsBank'
  | 'needsMarsh'
  | 'needsDeposit'
  | 'needsTrees'
  | 'tooFarFromWater'
  | 'needsLastingWater'
  | 'notAllowed'
  | 'needsDiscovery'
  | 'needsRank'
  | 'needsStage'
  | 'unique'
  | 'underWater'
  | 'noPoints'
  | 'alreadyKnown'
  | 'noDock'
  | 'noOffice'
  | 'noGoods'
  | 'busy'
  | 'noShrine'
  | 'tooSoon'
  | 'unknown';

/**
 * The two things `busy` can mean for an expedition: it is away already, or too few workers are free
 * to go with it. (They are told apart beside `why`, not inside it: `busy` keeps its meaning for
 * everything that already reads it.)
 */
export type BusyWith = 'away' | 'noHands';

export interface Verdict {
  ok: boolean;
  why: Why;
  /** With `why: 'busy'` from `checkCommand` or `applyCommand` for an expedition: which of the two it is. */
  busyWith?: BusyWith;
}

export interface PlacementCheck extends Verdict {
  /** For each footprint tile, in row order: true if that tile is acceptable. */
  tiles: boolean[];
  /** Advice that does not prevent building, for example 'floodRisk' or 'farFromStore'. */
  warnings: ('floodRisk' | 'farFromStore' | 'noWorkers' | 'noMaterials')[];
}

export interface PaintCheck {
  /** For each tile passed in: true if it will be painted. */
  tiles: boolean[];
  count: number;
  /** Labour-days the work will take (dikes and canals). */
  work: number;
}
