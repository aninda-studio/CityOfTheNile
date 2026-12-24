// SPDX-License-Identifier: GPL-3.0-or-later
//
// The steward: a player who follows the rules, for whole-game tests and for judging the balance.
//
// It is called once a game day and answers with the commands a sensible, unhurried person would give
// that day; the caller applies them. It decides from what is on a player's screen (see sight.ts) and
// places at most one building a day. With the same game and the same options it always gives the
// same commands: nothing here draws a random number or reads a clock.
//
// How it plays: food is kept well ahead of the people (wharves, fields in the basin near a granary,
// gardens), homes follow the food, each need the home cards name is met in turn, stores are added
// before they fill, alerts are mended, and the mission's goals, a great work among them, are worked
// towards. `CARELESS` plays homes first and food late.
//
// Where it builds: homes on the crest of the river bank, north and south of the town centre; wharves
// at the water's edge beside the centre with gardens on the slope behind them; stores and workshops
// on the settlement's mound and along a street at the desert's foot; fields in the basin, the lowest
// ground first; and, when the bank is full, more homes at the desert's foot round wells. What stands
// low is ringed with a dike in the dry months, or at once when the forecast is high, and a canal is
// led from a flood channel along the top of the basin.
import {
  type Building,
  type BuildingId,
  buildingView,
  type Command,
  Crop,
  CropStage,
  FOOD_IDS,
  type GameState,
  GOOD_IDS,
  type GoodId,
  K,
  type SimContext,
  Terrain,
} from '../core';
import {
  answerCard,
  holdFestival,
  learn,
  meetRequests,
  mindWorkplaces,
  sendExpeditions,
  setCallUp,
  trade,
  worksAskedFor,
} from './duties';
import { digCanal, dikeLowBuildings, fieldsOf, layStreets, markFields } from './groundwork';
import { CAREFUL, type Deeds, noDeeds, Sight, type StewardOptions } from './sight';
import {
  type Bearings,
  bankAt,
  bankOf,
  desertStreetAt,
  findSpot,
  foodReaches,
  fromWater,
  inWorksRows,
  lowestFlood,
  ringAround,
  type Spot,
  takeBearings,
  type Where,
  WORKS_ROWS,
} from './survey';

export { CAREFUL, CARELESS, type Deeds, type StewardOptions } from './sight';

export interface Steward {
  /** The commands for today. Call once a game day, before the day is stepped, and apply them in order. */
  step(s: GameState, ctx: SimContext): Command[];
  /** What the steward has done so far. */
  readonly deeds: Deeds;
  /** What the steward wanted to build on the last day it was asked, and why each thing waited. */
  readonly thoughts: readonly string[];
}

// ---------------------------------------------------------------- the steward's rules of thumb

/** Tiles from the water's edge that count as the river bank; further in is basin and desert. */
const BANK_DEPTH = 6;
/** Tiles of free ground kept between a workshop or a garden and the water: the edge is for wharves. */
const WHARF_STRIP = 2;
/** On the bank beyond the town's work: rows in a stretch, and how far into each the kept plots begin. */
const BANK_QUARTER_ROWS = 28;
const BANK_PLOTS_FROM = 6;
/** Tiles a service is taken to reach if its table gives no radius. */
const SERVICE_NEAR = 10;
/** Tiles from such a home within which a plot kept for the town is looked for. */
const SERVICE_LOOK = 16;
/** Buildings of one kind of service that are plenty: two, and one more for every forty people. */
const SERVICES_FOR_A_HAMLET = 2;
const PEOPLE_PER_SERVICE = 40;
/** Fishing wharves at most: the water's edge beside the town centre holds no more with a dock. */
const WHARVES_AT_MOST = 6;
/** Wells dug at the edge of the fields for gardens, at most. */
const GARDEN_WELLS_AT_MOST = 2;
const BANK_PLOT_ROWS = 8;
const BAKERIES_AT_MOST = 5;
/** The most of a year's food the steward lets fish, greens and meat stand for; grain is the rest. */
const FRESH_SHARE_AT_MOST = 0.6;
/** Workers for each building site the steward keeps in hand: a hamlet does not build three things at once. */
const WORKERS_PER_SITE = 15;
/** Fishing wharves placed before the dock has its place at the water's edge. */
const WHARVES_BEFORE_DOCK = 3;
/** People from which a settlement is expected to have a dock. */
const DOCK_FROM_PEOPLE = 60;
/** Days before the steward looks again for a spot for a building it found none for. */
const LOOK_AGAIN_AFTER = 15;
const LOOK_AGAIN_AT_MOST = 120;
/** Days between readings of the cards of homes and workplaces. */
const READ_CARDS_EVERY = 5;
/** Days between looks at the fields. */
const FIELDS_EVERY = 10;
/** Free places in homes at which no more homes are begun. */
const ROOM_ENOUGH = 10;
/**
 * Gardens need soil and water close by, and make do with the bank's inland slope, which a flood must
 * pass 15.5 cubits to wet. They leave the crest to homes and wharves, and get a dike of their own.
 */
const GARDEN_SAFE = 16;
/** About when the grain comes in, as a day of the year. */
const HARVEST_DAY = 225;
/** Grain a careful steward counts on from one field in an ordinary year, and in a lean one. */
const GRAIN_PER_FIELD = 3;
const LEAN_YEAR = 0.7;
/** The share of its full work a steward counts on from a workplace over a year. */
const COUNTED_ON = 0.85;
/** Days of food below which the steward thinks of nothing but food. */
const FOOD_SHORT_DAYS = 40;
/** A site that has waited this long for materials is given up. */
const GIVE_UP_SITE_AFTER = 150;
/** Bread and beer in store before a great work is begun, and before a rested one is taken up again. */
const RATIONS_TO_BEGIN = 30;
const RATIONS_TO_RESUME = 40;
/** People from which a settlement is expected to have a shrine. */
const SHRINE_FROM_PEOPLE = 50;
/** The day of the year from which earth is moved: the harvest is in and the farmers are free. */
const DRY_MONTHS_FROM = 245;
/** The day of the year on which a canal is ordered. */
const CANAL_DAY = 250;
const CANALS_AT_MOST = 3;
/** A forecast is taken as a warning once its range is no wider than this many cubits. */
const FORECAST_TRUSTED_WIDTH = 4;

/** One building the steward would like to place today. */
interface Want {
  type: BuildingId;
  /** Places to look, the best first. */
  where: () => Where[];
  /** Placed even when the stores cannot pay yet and other sites are in hand: the site holds its turn. */
  urgent?: boolean;
  /** What to do when no spot was found. Returns true if it placed something else instead. */
  otherwise?: () => boolean;
}

/** What the cards of the buildings said when the steward last read them. */
interface CardsRead {
  day: number;
  /** Buildings by the advice on their card, e.g. 'line.advicePlace:b.shrine'. */
  asks: Map<string, Building[]>;
}

export function createSteward(options: Partial<StewardOptions> = {}): Steward {
  const opt: StewardOptions = { ...CAREFUL, ...options };
  const deeds = noDeeds();
  let land: Bearings | null = null;
  let began = -1;
  let see: Sight;
  let cards: CardsRead = { day: -1000, asks: new Map() };
  const thoughts: string[] = [];
  let streetLaid = false;
  let canalsDug = 0;
  let gardenWells = 0;
  /** Set once the careless steward has been frightened into thinking of food. */
  let foodMinded = false;
  let lookAgain: Partial<Record<BuildingId, number>> = {};
  let lookedInVain: Partial<Record<BuildingId, number>> = {};
  let buildingsYesterday = 0;
  const siteSeen = new Map<number, number>();
  /** Materials that a want higher up the list is waiting for today. */
  let saving = new Set<GoodId>();
  let placedToday = false;
  /** The day the last building was placed, for the steward's unhurried pace. */
  let lastPlaced = -1000;
  /** The place of good land too far from every store, as the last look at the fields found it. */
  let fieldFrontier: Spot | null = null;
  /** Set when good land on the town's bank waits for a granary that finds no room beside it. */
  let nearLandShut = false;

  // ---- reading the cards

  function adviceKey(b: Building): string | null {
    const advice = buildingView(see.s, see.ctx, b.id)?.advice;
    if (!advice) return null;
    const detail = advice.args?.name ?? advice.args?.good ?? advice.args?.n;
    return detail === undefined ? advice.key : `${advice.key}:${detail}`;
  }

  /** Reads the card of every finished building, as a player does on a round of the town. */
  function readCards(): void {
    if (see.s.day - cards.day < READ_CARDS_EVERY) return;
    const asks = new Map<string, Building[]>();
    for (const b of see.s.buildings) {
      if (b.built < 1) continue;
      const key = adviceKey(b);
      if (!key) continue;
      const list = asks.get(key) ?? [];
      list.push(b);
      asks.set(key, list);
    }
    cards = { day: see.s.day, asks };
  }

  /** Buildings whose card gives this advice and that still stand. */
  const asking = (key: string): Building[] =>
    (cards.asks.get(key) ?? []).filter((b) => see.s.buildings.includes(b));

  // ---- where things go

  const centre = (): Spot => see.land.centre;
  /** The desert street's place level with the town centre: the middle of the second quarter. */
  const hub = (): Spot => {
    const x = desertStreetAt(see.s, see.land, centre().y, opt.safeHeight);
    return { x: x ?? centre().x + see.land.inland * 8, y: centre().y };
  };
  const worksRows = (y: number): boolean => inWorksRows(see.land, y);
  /** True on the river bank proper, as against the basin and the desert's foot. */
  const onRiverBank = (x: number, y: number): boolean => fromWater(see.s, see.land, x, y) < BANK_DEPTH;
  const middleOf = (b: Building): Spot => ({ x: b.x + (b.w - 1) / 2, y: b.y + (b.h - 1) / 2 });

  /** True on the town's own bank: workshops and homes are not scattered across the river. */
  const onTownBank = (x: number, y: number): boolean => bankOf(see.s, x, y) === see.land.inland;
  const acrossTheRiver = (spot: Spot): boolean => bankOf(see.s, spot.x, spot.y) === -see.land.inland;

  /** True on the river side of the desert street, where the ground is deep enough for stores. */
  const riverSide = (x: number): boolean => (x - hub().x) * see.land.inland < 0;

  /**
   * The land-use plan. The rows beside the town centre are kept for the town's work on both streets.
   * Beyond them the river bank is homes, but for six rows in every stretch of twenty-eight, which are
   * kept for the market, the shrine and whatever else the homes of that stretch ask for. Along the
   * desert street the side against the rock is two tiles deep: homes. Its river side, three tiles
   * deep, is kept for stores, workshops and public buildings. Without the plan the homes take every
   * plot and no granary finds room later.
   */
  function keptForTown(x: number, y: number): boolean {
    if (worksRows(y)) return true;
    const rowsOut = Math.abs(y + 0.5 - centre().y) - WORKS_ROWS;
    if (!onRiverBank(x, y)) return riverSide(x);
    return (rowsOut + BANK_QUARTER_ROWS - BANK_PLOTS_FROM) % BANK_QUARTER_ROWS < BANK_PLOT_ROWS;
  }

  /**
   * On a street beside the town centre, clear of the water's edge: the mound first. Failing that, on
   * ground kept for the town along the desert street; failing that, anywhere dry.
   */
  const amongWorks = (): Where[] => {
    const street = { dry: opt.safeHeight, street: true, far: true };
    return [
      {
        near: centre(),
        within: WORKS_ROWS + 6,
        dry: opt.safeHeight,
        street: true,
        offWater: WHARF_STRIP,
        ok: (x, y) => worksRows(y) && onTownBank(x, y),
      },
      // Against the rock the dry ground is two tiles deep: it suits a workshop and wastes nothing.
      { ...street, near: hub(), within: WORKS_ROWS + 2, ok: (x, y) => worksRows(y) && !riverSide(x) },
      { ...street, near: hub(), within: 44, ok: keptForTown },
      { near: centre(), within: 44, dry: opt.safeHeight - 1, street: true, far: true },
      { near: centre(), within: 44, dry: opt.safeHeight - 1, apart: true, far: true, ok: onTownBank },
    ];
  };

  /**
   * For stores and whatever else is three tiles deep: the mound, then the river side of the desert
   * street, which alone is deep enough.
   */
  const forStores = (): Where[] => {
    const all = amongWorks();
    return [all[0], all[2], all[3], all[4]];
  };

  /** On the street close to a building, for what must be within its reach. */
  const closeTo = (b: Building | Spot, within = 10): Where[] => {
    const near = 'type' in b ? middleOf(b) : b;
    return [
      { near, within, dry: opt.safeHeight, street: true, far: true, ok: keptForTown },
      { near, within: within + 6, dry: opt.safeHeight, street: true, far: true },
      { near, within: within + 14, dry: opt.safeHeight, street: true, far: true, ok: onTownBank },
      { near, within: within + 4, dry: opt.safeHeight - 1, apart: true, far: true, ok: onTownBank },
    ];
  };

  /** At the water's edge, in the rows beside the town centre first, and further along the bank if need be. */
  const onBank = (): Where[] => [
    {
      near: centre(),
      within: WORKS_ROWS + 2,
      overFields: true,
      overRoads: true,
      ok: (x, y) => worksRows(y) && onTownBank(x, y),
    },
    { near: centre(), within: 44, apart: true, overFields: true, far: true, ok: onTownBank },
  ];

  /**
   * By the reeds of a flood channel or the back marsh, for the reed cutter and the brick pit: they
   * need wet ground, not the river, and so leave the water's edge to the wharves.
   */
  const byReeds = (): Where[] => [
    { near: centre(), within: 16, apart: true, offWater: WHARF_STRIP + 1, ok: onTownBank },
    ...onBank(),
  ];

  /** On the rock behind the town, which nothing else can use. */
  const onRock = (): Where[] => {
    const near = { x: hub().x + see.land.inland * 5, y: hub().y };
    return [
      { near, within: 24, rock: true, apart: true, far: true },
      { near, within: 30, dry: opt.safeHeight, apart: true, far: true },
    ];
  };

  /**
   * For a great work: the rock or the dry ground behind the town if it fits there, else the nearest
   * open ground wide enough, fields included. A city wall is too wide for a narrow desert's edge.
   */
  const forGreatWork = (): Where[] => [
    ...onRock(),
    { near: hub(), within: 60, dry: opt.safeHeight, apart: true, far: true },
    { near: hub(), within: 60, dry: GARDEN_SAFE, apart: true, far: true, overFields: true },
    { near: hub(), within: 60, apart: true, far: true, overFields: true },
  ];

  const byTrees = (): Where[] => [
    { near: centre(), within: 44, dry: opt.safeHeight - 1, apart: true, far: true, ok: onTownBank },
    { near: centre(), within: 44, dry: GARDEN_SAFE, apart: true, far: true, ok: onTownBank },
  ];

  /** On the bank's slope behind the wharves, where the ground is too low for buildings; else on any soil by water. */
  const forGarden = (): Where[] => {
    const onSlope = (x: number, y: number): boolean => lowestFlood(see.s, x, y, 2, 2) < opt.safeHeight;
    // A garden beside the reeds of a channel cannot be ringed with a dike.
    const firm = (x: number, y: number): boolean =>
      ringAround(see.s, x, y, 2, 2).every((i) => see.s.map.terrain[i] !== Terrain.Marsh);
    const garden = { near: centre(), dry: GARDEN_SAFE, far: true, offWater: WHARF_STRIP };
    return [
      {
        ...garden,
        within: WORKS_ROWS + 2,
        ok: (x, y) => worksRows(y) && onTownBank(x, y) && onSlope(x, y) && firm(x, y),
      },
      { ...garden, within: 40, ok: (x, y) => onTownBank(x, y) && firm(x, y) },
    ];
  };

  /**
   * Homes go on the crest of the river bank, north and south of the town's work in turn, so that both
   * quarters grow together: dry in all but the rarest floods, with the river at the door for water all
   * year. When the bank is full they go to the desert street, where they need a well.
   */
  function forHome(needWater: boolean): Where[] {
    if (!see.offers('market')) return hamletHomes(needWater, true);
    const north = see.all('house').filter((b) => b.y < centre().y).length;
    const first = north * 2 <= see.count('house') ? -1 : 1;
    const edge = bankAt(see.s, see.land, Math.round(centre().y));
    const home = (side: number, x: number, bank: boolean): Where => ({
      near: { x, y: centre().y + side * (WORKS_ROWS + 1) },
      within: 44,
      dry: opt.safeHeight,
      street: true,
      water: needWater,
      ok: (hx, hy) => !keptForTown(hx, hy) && (hy - centre().y) * side > 0 && onRiverBank(hx, hy) === bank,
    });
    return [
      home(first, edge, true),
      home(-first, edge, true),
      home(first, hub().x, false),
      home(-first, hub().x, false),
    ];
  }

  /**
   * Homes where no market can be built: on the town's bank, clear of the water's edge, and within
   * reach of a granary or the town centre if `fed` is set, since nothing else hands them food.
   */
  function hamletHomes(needWater: boolean, fed: boolean): Where[] {
    // Asked for plots that are not fed, the steward is looking for where the next granary must go.
    const unfed = (x: number, y: number): boolean => !foodReaches(see.s, see.ctx, x, y, 2, 2);
    // Flood water at the door is water only while the flood lasts: the homes keep to the river bank.
    const lasting = (x: number, y: number): boolean => see.offers('well') || onRiverBank(x, y);
    const home = {
      near: centre(),
      within: 44,
      dry: opt.safeHeight,
      water: needWater,
      fed,
      offWater: WHARF_STRIP,
      ok: (x: number, y: number) => onTownBank(x, y) && lasting(x, y) && (fed || unfed(x, y)),
    };
    // Beyond the rows kept for the wharves a home may stand at the water's edge.
    const atTheEdge = (x: number, y: number): boolean => !worksRows(y) && home.ok(x, y);
    return [{ ...home, street: true }, home, { ...home, offWater: 0, ok: atTheEdge }];
  }

  /**
   * Where the next granary goes: level with good land that lies too far from every store, on the
   * street if that land is on the town's bank and on the nearest dry ground if it is across the river;
   * or among the workshops when no land is waiting.
   */
  function forGranary(): Where[] {
    // With no market, a granary is also what feeds the homes round it: it goes where homes will stand.
    const unfed = see.offers('market') ? null : spotFor('house', hamletHomes(true, false));
    if (unfed) return closeTo(unfed, 6);
    const land = fieldFrontier;
    if (!land) return forStores();
    const dry = { dry: opt.safeHeight, far: true };
    if (!acrossTheRiver(land)) {
      const level = { x: hub().x, y: land.y };
      return [
        { ...dry, near: level, within: 10, street: true, ok: keptForTown },
        // Sooner a granary on a home plot, or out among the fields, than good land left unsown.
        { ...dry, near: level, within: 16, street: true, ok: onTownBank },
        { ...dry, near: land, within: 14, apart: true, overFields: true, ok: onTownBank },
      ];
    }
    const there = (x: number, y: number): boolean => !onTownBank(x, y);
    return [
      { ...dry, near: land, within: 20, apart: true, ok: there },
      { near: land, within: 20, dry: opt.safeHeight - 1, apart: true, far: true, ok: there },
    ];
  }

  /**
   * No granary found room beside the land that waits for one. If that land is on the town's own bank
   * the steward stops waiting for it and looks across the river.
   */
  function giveUpNearLand(): boolean {
    if (fieldFrontier && !acrossTheRiver(fieldFrontier)) nearLandShut = true;
    return false;
  }

  /** A landing on the far bank, level with the land to be opened there. */
  const farLanding = (land: Spot): Where[] => [
    { near: land, within: 30, apart: true, overFields: true, far: true, ok: (x, y) => !onTownBank(x, y) },
  ];

  /**
   * Before the first granary across the river, the crossing: a landing on each bank (the dock counts
   * as one). The harvest of the far bank comes home over it.
   */
  function crossingWants(list: Want[]): boolean {
    const land = fieldFrontier;
    if (!land || !acrossTheRiver(land) || !see.offers('ferry')) return false;
    const landings = [...see.all('ferry'), ...see.all('dock')];
    const near = landings.some((b) => onTownBank(b.x, b.y));
    const far = landings.some((b) => !onTownBank(b.x, b.y));
    if (!near) list.push({ type: 'ferry', where: onBank });
    else if (!far) list.push({ type: 'ferry', where: () => farLanding(land) });
    return !(near && far && landings.every((b) => b.built >= 1));
  }

  /** One granary more than there are, while good land waits for a store and none is going up. */
  function openLandGranaries(): number {
    return fieldFrontier && !see.siteOf('granary') ? Math.min(10, see.count('granary') + 1) : 0;
  }

  // ---- placing

  function place(type: BuildingId, spot: Spot): boolean {
    if (!see.send({ t: 'place', b: type, x: spot.x, y: spot.y })) return false;
    deeds.placed[type] = (deeds.placed[type] ?? 0) + 1;
    placedToday = true;
    lastPlaced = see.day;
    return true;
  }

  function spotFor(type: BuildingId, wheres: Where[]): Spot | null {
    for (const where of wheres) {
      const spot = findSpot(see.s, see.ctx, type, where);
      if (spot) return spot;
    }
    return null;
  }

  /**
   * Why this want must wait, or '' if it need not: not offered, looked for lately, already going up,
   * no hands for it, or unaffordable.
   */
  function whyWait(want: Want): string {
    const type = want.type;
    if (!see.offers(type)) return 'not offered';
    if (see.day < (lookAgain[type] ?? 0)) return 'no place found lately';
    const going = see.all(type).filter((b) => b.built < 1).length;
    // One site of a kind at a time, so that a shortage of builders shows in one place; homes in pairs.
    if (going >= (type === 'house' ? 2 : 1)) return 'one is going up';
    if (want.urgent) return '';
    // The game warns that a new workplace would stand empty: a sensible player waits for more people.
    if (see.def(type).jobs > see.hud.freeWorkers && see.hasAlert('noWorkers')) return 'no free workers';
    const cost = see.def(type).cost;
    const costs = GOOD_IDS.filter((g) => (cost[g] ?? 0) > 0);
    if (!see.canPay(type)) {
      for (const g of costs) saving.add(g);
      return 'saving for it';
    }
    return costs.some((g) => saving.has(g)) ? 'its materials are saved for something else' : '';
  }

  function tryToPlace(want: Want): boolean {
    const why = whyWait(want);
    thoughts.push(why ? `${want.type}: ${why}` : `${want.type}: looking for a place`);
    if (why) return false;
    const spot = spotFor(want.type, want.where());
    if (spot) return place(want.type, spot);
    // Each time in vain, the steward waits longer before it walks the town again for the same thing.
    deeds.noSpot[want.type] = (deeds.noSpot[want.type] ?? 0) + 1;
    const inVain = (lookedInVain[want.type] ?? 0) + 1;
    lookedInVain[want.type] = inVain;
    lookAgain[want.type] = see.day + Math.min(LOOK_AGAIN_AT_MOST, LOOK_AGAIN_AFTER * inVain);
    return want.otherwise?.() ?? false;
  }

  /** Digs a well by the street near a spot, if none is being dug already. */
  function wellNear(spot: Spot): boolean {
    if (see.siteOf('well') || !see.canPay('well')) return false;
    const well = spotFor('well', closeTo(spot, 4));
    return well !== null && place('well', well);
  }

  /** No home spot has water: dig a well where homes could stand. */
  function roomForHomes(): boolean {
    const dry = spotFor('house', forHome(false));
    if (!dry) return false;
    // The homes follow as soon as the well gives water.
    lookAgain.house = see.day + 3;
    return wellNear(dry);
  }

  /**
   * Where no market can be built and no spot within reach of food is left, a granary among the next
   * home plots brings the food to them.
   */
  function granaryForHomes(): boolean {
    if (see.siteOf('granary') || !see.canPay('granary')) return false;
    const spot = spotFor('granary', forGranary());
    // The homes follow once the granary stands and its reach shows.
    lookAgain.house = see.day + 10;
    return spot !== null && place('granary', spot);
  }

  /** What to do when no home finds a place: a well where the ground is dry, or a granary where it is unfed. */
  function roomForMoreHomes(): boolean {
    return see.offers('market') ? roomForHomes() : granaryForHomes();
  }

  /** No garden spot has water close by: dig a well at the edge of the black land where gardens fit. */
  function roomForGardens(): boolean {
    if (gardenWells >= GARDEN_WELLS_AT_MOST || see.siteOf('well') || !see.canPay('well')) return false;
    const map = see.s.map;
    const bare = (x: number, y: number): boolean => {
      const i = y * map.w + x;
      return (
        x >= 0 && y >= 0 && x < map.w && y < map.h && map.terrain[i] === Terrain.Soil && map.bld[i] === 0
      );
    };
    const gardenFits = (x: number, y: number): boolean =>
      bare(x - see.land.inland, y) && bare(x - 2 * see.land.inland, y) && bare(x - see.land.inland, y + 1);
    const well = spotFor('well', [
      { near: hub(), within: 36, dry: GARDEN_SAFE, apart: true, far: true, ok: gardenFits },
    ]);
    if (!well || !place('well', well)) return false;
    lookAgain.garden = see.day + 1;
    gardenWells += 1;
    return true;
  }

  // ---- food sums

  /** Units a finished workplace of this kind brings in over a year, as the steward counts on it. */
  function perYear(type: BuildingId): number {
    const prod = see.def(type).production;
    if (!prod || prod.special === 'dateGrove' || prod.special === 'hunters') return 0;
    const [akhet, peret, shemu] = prod.seasonal ?? [1, 1, 1];
    const season = (akhet * K.seasonDays + peret * K.seasonDays + shemu * (K.seasonDays + 5)) / K.daysPerYear;
    let units = 0;
    for (const g of FOOD_IDS) units += prod.outputs[g] ?? 0;
    return (units / prod.days) * season * K.daysPerYear * COUNTED_ON;
  }

  /** Food the wharves, gardens and pastures bring in over a year. */
  function freshPerYear(): number {
    let sum = 0;
    for (const type of ['fishery', 'garden', 'pasture'] as const) sum += see.done(type) * perYear(type);
    return sum;
  }

  /**
   * Grain the steward expects at the next harvest: from the crop standing in the fields or, before
   * the sowing, a cautious share of the last harvest. Fields only marked out promise nothing yet.
   */
  function grainExpected(): number {
    const { crop, cropStage } = see.s.map;
    let standing = 0;
    for (let i = 0; i < crop.length; i++) {
      const stage = cropStage[i];
      if (crop[i] === Crop.Grain && stage !== CropStage.Empty && stage !== CropStage.Stubble) standing += 1;
    }
    if (standing > 0) return standing * GRAIN_PER_FIELD;
    const years = see.s.stats.years;
    const last = Math.max(years[years.length - 1]?.harvest ?? 0, see.s.stats.harvestThisYear);
    return last * LEAN_YEAR;
  }

  /**
   * How many people the settlement can feed, as a careful steward reckons it. Two sums must both come
   * out: the stores and the wharves must last until the grain comes in, and the stores, the wharves
   * and that harvest together must last until the harvest after it.
   */
  function feedable(): number {
    const fresh = freshPerYear();
    const until = (HARVEST_DAY - see.hud.date.dayOfYear + K.daysPerYear) % K.daysPerYear || K.daysPerYear;
    const inStore = FOOD_IDS.reduce((sum, g) => sum + see.stock[g], 0);
    const eatenBy = (days: number): number => K.foodPerPersonDay * (days + opt.spareFoodDays);
    const toHarvest = (inStore + (fresh * until) / K.daysPerYear) / eatenBy(until);
    const pastIt = until + K.daysPerYear;
    const toNextYear = (inStore + (fresh * pastIt) / K.daysPerYear + grainExpected()) / eatenBy(pastIt);
    // Fish and greens do not keep, and the stores take only so much of them: grain must carry the rest.
    const byGrain = grainExpected() / (K.foodPerPersonDay * K.daysPerYear * (1 - FRESH_SHARE_AT_MOST));
    const grainMatters = see.s.stats.years.length > 0 || see.s.stats.harvestThisYear > 0;
    return Math.min(toHarvest, toNextYear, grainMatters ? byGrain : Number.POSITIVE_INFINITY);
  }

  /** People the homes already built will hold once they are full. */
  function placesInHomes(): number {
    return see.hud.people + see.hud.housingRoom + 4 * see.all('house').filter((b) => b.built < 1).length;
  }

  // ---- how many of each

  function homesWanted(): number {
    const homes = see.count('house');
    if (see.hud.housingRoom >= ROOM_ENOUGH) return homes;
    const limit = opt.peopleAimedAt > 0 ? opt.peopleAimedAt : Number.POSITIVE_INFINITY;
    if (opt.homesFirst) return placesInHomes() < limit ? homes + 1 : homes;
    return placesInHomes() + 4 <= Math.min(feedable(), limit) ? homes + 1 : homes;
  }

  /** More fishing wharves as the settlement grows, and one more when the stores run low. */
  function fisheriesWanted(): number {
    const people = Math.max(see.hud.people, placesInHomes() - 8);
    const low = see.hud.people > 40 && see.hud.foodDays < 100 ? 1 : 0;
    return Math.min(WHARVES_AT_MOST, 2 + Math.floor(people / 60) + low);
  }

  /** Granaries enough to take in the harvest of the fields marked out, beside the fish and the bread. */
  function granariesWanted(): number {
    const forHarvest = Math.ceil((fieldsOf(see, Crop.Grain) * GRAIN_PER_FIELD * 1.8) / 600);
    const full = see.hud.storeUse.food > 0.85 ? see.done('granary') + 1 : 0;
    return Math.min(10, Math.max(1, forHarvest, full));
  }

  function storehousesWanted(): number {
    if (see.done('granary') === 0) return 0;
    const full = Math.max(see.hud.storeUse.goods, see.hud.storeUse.bulk) > 0.85;
    return Math.min(4, Math.max(1 + (see.hud.people > 150 ? 1 : 0), full ? see.done('storehouse') + 1 : 0));
  }

  function grainFieldsWanted(): number {
    const mouths = Math.max(see.hud.people, placesInHomes());
    return Math.round(80 + mouths * 2.2 + see.count('bakery') * 50);
  }

  function flaxFieldsWanted(): number {
    return see.count('weaver') > 0 ? Math.round(14 + see.count('house') * 1.2) : 0;
  }

  // ---- great works

  function worksWanted(): BuildingId[] {
    const works = worksAskedFor([...see.ctx.mission.goals, ...see.ctx.mission.mastery]);
    if (opt.greatWork && !works.includes(opt.greatWork)) works.push(opt.greatWork);
    return works;
  }

  const worksUnderWay = (): Building[] =>
    see.s.buildings.filter((b) => see.def(b.type).monument && b.built < 1);

  /** Materials the stage in hand of any great work still lacks. */
  function worksLack(good: GoodId): boolean {
    return worksUnderWay().some((b) =>
      buildingView(see.s, see.ctx, b.id)?.work?.materials.some((m) => m.good === good && m.have < m.need),
    );
  }

  /**
   * Rests a great work when the bread runs out or food is short, and takes it up again when the
   * bakeries have caught up: a crew that is not paid works at half speed and ma'at pays for it.
   */
  function tendGreatWorks(): void {
    const hungry = !opt.homesFirst && see.hud.foodDays < FOOD_SHORT_DAYS;
    for (const b of worksUnderWay()) {
      const unpaid = see.hasAlert('unpaidRations') && opt.callUp !== 'always';
      if (!b.paused && (unpaid || hungry)) see.send({ t: 'pause', id: b.id, paused: true });
      else if (b.paused && !hungry && see.stock.rations >= RATIONS_TO_RESUME)
        see.send({ t: 'pause', id: b.id, paused: false });
    }
  }

  // ---- the list of wants, the most pressing first

  function foodIsShort(): boolean {
    return see.hasAlert('hunger') || see.hasAlert('lowFood') || see.hud.foodDays < FOOD_SHORT_DAYS;
  }

  /** What cannot wait: food when the stores run out, water where homes have none. */
  function pressingWants(list: Want[]): void {
    if (foodIsShort() && see.hud.people > 0 && see.count('fishery') <= fisheriesWanted()) {
      list.push({ type: 'fishery', where: onBank, urgent: !see.siteOf('fishery') });
    }
    const thirsty = asking('line.adviceWater')[0];
    if (thirsty) list.push({ type: 'well', where: () => closeTo(thirsty, 5), urgent: !see.siteOf('well') });
    // Homes that no granary or market reaches are handed no food at all, whatever the stores hold.
    const unfed = asking('line.adviceFoodReach').filter((home) => !servedBy('market', home));
    const hungry = unfed[Math.floor(unfed.length / 2)];
    if (hungry && !see.all('market').some((b) => !b.active)) {
      // Where the mission has no market, a granary beside the homes hands them their food.
      const type = see.offers('market') ? 'market' : 'granary';
      list.push({ type, where: () => closeTo(hungry, SERVICE_LOOK), urgent: !see.siteOf(type) });
    }
  }

  /**
   * True if a building of this kind stands in the home's own quarter, near enough to be its own. If
   * the home asks all the same, another next to it would not help: something else is wrong.
   */
  function servedBy(type: BuildingId, home: Building): boolean {
    const radius = see.def(type).reach?.[0]?.radius ?? SERVICE_NEAR;
    const sameQuarter = (b: Building): boolean => onRiverBank(b.x, b.y) === onRiverBank(home.x, home.y);
    const near = (b: Building): boolean => Math.abs(b.x - home.x) + Math.abs(b.y - home.y) <= radius;
    return see.all(type).some((b) => sameQuarter(b) && near(b));
  }

  /** A service placed where the homes that ask for it stand, once those there already are at work. */
  function serviceFor(list: Want[], type: BuildingId, askers: Building[], atLeast = 0): void {
    const idle = see.all(type).some((b) => !b.active);
    const unserved = askers.filter((home) => !servedBy(type, home));
    const asker = unserved[Math.floor(unserved.length / 2)];
    // A home that still asks with this many about is cut off by water or by walls: one more beside it
    // would stand as idle as the last, and take a worker from the bakery.
    const plenty = see.count(type) >= SERVICES_FOR_A_HAMLET + Math.floor(see.hud.people / PEOPLE_PER_SERVICE);
    if (see.count(type) < atLeast) list.push({ type, where: amongWorks });
    else if (asker && !idle && !plenty) list.push({ type, where: () => closeTo(asker, SERVICE_LOOK) });
  }

  /** The careless steward's whole plan: homes, and whatever the alerts shout about. */
  function carelessWants(list: Want[]): void {
    if (see.hasAlert('hunger') || see.hasAlert('lowFood')) foodMinded = true;
    if (see.hasAlert('noMaterials') || see.stock.reeds < 8) {
      if (see.count('reedCutter') < 1) list.push({ type: 'reedCutter', where: byReeds, urgent: true });
    }
    if (see.count('house') < homesWanted()) {
      list.push({ type: 'house', where: () => forHome(false), otherwise: roomForHomes });
    }
  }

  function foodWants(list: Want[]): void {
    const more = (type: BuildingId, n: number, where: () => Where[], otherwise?: () => boolean): void => {
      if (see.count(type) < n) list.push({ type, where, otherwise });
    };
    more('reedCutter', 1, byReeds);
    const dockFirst = see.offers('dock') && see.count('dock') === 0 && see.hud.people >= DOCK_FROM_PEOPLE;
    more('fishery', dockFirst ? Math.min(WHARVES_BEFORE_DOCK, fisheriesWanted()) : fisheriesWanted(), onBank);
    more('granary', 1, forStores);
    more('brickyard', worksUnderWay().length > 0 || see.hud.people > 160 ? 2 : 1, byReeds);
    more('house', homesWanted(), () => forHome(true), roomForMoreHomes);
    more('woodcutter', see.done('granary') > 0 ? 1 : 0, byTrees);
    more('storehouse', storehousesWanted(), forStores);
    more('dock', see.done('granary') > 0 && see.hud.people >= DOCK_FROM_PEOPLE ? 1 : 0, onBank);
    more('nilometer', 1, onBank);
    const gardens = see.done('granary') > 0 ? Math.min(7, 1 + Math.floor(see.hud.people / 40)) : 0;
    more('garden', gardens, forGarden, roomForGardens);
  }

  function homeNeedWants(list: Want[]): void {
    const people = see.hud.people;
    const more = (type: BuildingId, n: number, where: () => Where[] = amongWorks): void => {
      if (see.count(type) < n) list.push({ type, where });
    };
    more('potter', see.done('storehouse') > 0 || people > 40 ? 1 : 0);
    serviceFor(list, 'market', asking('line.adviceMarket'));
    serviceFor(list, 'shrine', asking('line.advicePlace:b.shrine'), people >= SHRINE_FROM_PEOPLE ? 1 : 0);
    const crossingFirst = crossingWants(list);
    if (!crossingFirst && see.count('granary') < Math.max(granariesWanted(), openLandGranaries())) {
      list.push({ type: 'granary', where: forGranary, otherwise: giveUpNearLand });
    }
    const linenAsked = asking('line.adviceGood.linen').length > 0;
    const breadAsked = asking('line.adviceGood.rations').length > 0;
    more('weaver', see.done('shrine') > 0 || linenAsked ? 1 : 0);
    // One bakery keeps about 170 people in bread and beer; the crews of a great work eat as much again.
    const bakeries = Math.min(
      BAKERIES_AT_MOST,
      Math.floor(people / 170) + (worksUnderWay().length > 0 ? 1 : 0),
    );
    more('bakery', see.done('shrine') > 0 || breadAsked ? 1 + bakeries : 0, forStores);
    more('cemetery', see.hud.rank >= 1 ? 1 : 0, onRock);
    serviceFor(list, 'court', asking('line.advicePlace:b.court'), see.done('bakery') > 0 ? 1 : 0);
  }

  function knowledgeWants(list: Want[]): void {
    const more = (type: BuildingId, n: number, where: () => Where[] = amongWorks): void => {
      if (see.count(type) < n) list.push({ type, where });
    };
    const scribesAsked = asking('line.adviceScribes').length > 0;
    more('papyrusMaker', see.done('dock') > 0 || see.knows('recordKeeping') ? 1 : 0);
    more('scribes', see.stock.papyrus >= 2 ? 1 + (scribesAsked && see.running('scribes') > 0 ? 1 : 0) : 0);
    for (const work of worksWanted()) {
      const ready = see.hud.rank >= 1 && see.done('bakery') > 0 && see.stock.rations >= RATIONS_TO_BEGIN;
      more(work, ready ? 1 : 0, forGreatWork);
    }
    more('school', 1, forStores);
    // Only the king's office can send for what no river partner sells.
    more('expeditionOffice', see.ctx.mission.expeditions.length > 0 && see.hud.rank >= 2 ? 1 : 0);
    more('coppersmith', see.done('dock') > 0 ? 1 : 0);
    const stoneAsked = asking('line.adviceMaterials:good.limestone').length > 0 || worksLack('limestone');
    const templeAsked = asking('line.advicePlace:b.temple');
    // A great work of stone eats more than one quarry cuts; the second waits for the first to work.
    const quarries = worksLack('limestone') && see.running('quarry') > 0 ? 2 : 1;
    // Stone cut across the river reaches no store: the town's own bank comes first.
    more('quarry', stoneAsked || templeAsked.length > 0 ? quarries : 0, () => [
      { near: centre(), within: 60, far: true, ok: onTownBank },
      { near: centre(), within: 60, far: true },
    ]);
    serviceFor(list, 'physician', asking('line.advicePlace:b.physician'));
    serviceFor(list, 'temple', templeAsked);
    const thirdFood = asking('line.adviceFoodKinds:3').length > 0;
    more('pasture', see.knows('oxPlough') || (thirdFood && see.count('garden') > 3) ? 1 : 0, () => [
      { near: hub(), within: 36, dry: GARDEN_SAFE, apart: true, far: true, ok: onTownBank },
    ]);
    more('goldsmith', asking('line.adviceGood.fine').length > 0 && see.done('dock') > 0 ? 1 : 0);
  }

  /** Stores where the cards of workplaces complain of the way, or of no room. */
  function storeWants(list: Want[]): void {
    const far = [...asking('line.adviceNoStore'), ...asking('line.adviceFarFromStore')];
    // A quarry stands where the stone is, often alone: it is worth a store of its own.
    const lost = far.find((b) => b.type === 'quarry') ?? far[0];
    if (lost && (far.length >= 2 || lost.type === 'quarry')) {
      const type = see.def(lost.type).category === 'food' ? 'granary' : 'storehouse';
      list.push({ type, where: () => closeTo(lost, 12) });
    }
  }

  function wants(): Want[] {
    const list: Want[] = [];
    pressingWants(list);
    if (opt.homesFirst && !foodMinded) {
      carelessWants(list);
      return list;
    }
    foodWants(list);
    homeNeedWants(list);
    knowledgeWants(list);
    storeWants(list);
    return list;
  }

  function build(): void {
    saving = new Set();
    thoughts.length = 0;
    const most = Math.max(1, Math.min(opt.sitesAtOnce, Math.floor(see.hud.workers / WORKERS_PER_SITE)));
    const full = see.sites().length >= most;
    const resting = see.day - lastPlaced < opt.daysBetweenBuildings;
    for (const want of wants()) {
      if (placedToday) return;
      if ((full || resting) && !want.urgent) {
        thoughts.push(`${want.type}: ${full ? 'enough sites in hand' : 'resting'}`);
        continue;
      }
      tryToPlace(want);
    }
  }

  // ---- housekeeping

  /** Gives up sites that have waited too long for materials: they hold up every home's improvement. */
  function giveUpStuckSites(): void {
    for (const b of see.sites()) {
      if (b.paid) continue;
      const since = siteSeen.get(b.id) ?? see.day;
      siteSeen.set(b.id, since);
      if (see.day - since > GIVE_UP_SITE_AFTER) see.send({ t: 'demolish', id: b.id });
    }
  }

  /**
   * The flood height, in cubits, below which a building is ringed with a dike today, or 0 if no earth
   * is moved today. In the dry months after the harvest whatever stands lower than the steward's own
   * safe ground is ringed. Once the forecast has narrowed and its upper end is higher than that,
   * everything the upper end would reach is ringed at once, whatever the season.
   */
  function dikeBelow(): number {
    const forecast = see.hud.flood.forecast;
    const warned = forecast !== null && forecast.hi - forecast.lo <= FORECAST_TRUSTED_WIDTH;
    // The flood lens speaks in whole cubits, and no flood rises above the highest the river can reach.
    const feared = warned ? Math.min(K.floodMax + 1, Math.floor(forecast.hi) + 2) : 0;
    if (feared > opt.safeHeight) return feared;
    return see.hud.date.dayOfYear >= DRY_MONTHS_FROM ? opt.safeHeight : 0;
  }

  function earthworks(): void {
    const doy = see.hud.date.dayOfYear;
    if (doy === CANAL_DAY && see.hud.date.year >= 2 && canalsDug < CANALS_AT_MOST) {
      if (digCanal(see, canalsDug)) canalsDug += 1;
    } else if (see.day % FIELDS_EVERY === 3) {
      const below = dikeBelow();
      if (below > 0) dikeLowBuildings(see, below);
    }
  }

  function groundwork(): void {
    if (!streetLaid) {
      // Both streets at once: they cost nothing, and ground that is street is never built over.
      layStreets(see);
      streetLaid = true;
    }
    const farming = !opt.homesFirst || foodMinded;
    if (farming && see.day % FIELDS_EVERY === 0) {
      fieldFrontier = markFields(see, grainFieldsWanted(), flaxFieldsWanted(), nearLandShut);
    }
    // A careless steward moves no earth.
    if (!opt.homesFirst) earthworks();
  }

  function step(s: GameState, ctx: SimContext): Command[] {
    if (s.outcome === 'lost') return [];
    land ??= takeBearings(s);
    if (began < 0) began = s.day;
    see = new Sight(s, ctx, land, opt, deeds, s.day - began);
    placedToday = false;
    // Where a building has gone (a flood, a fire, the steward's own hand) there is room again.
    if (s.buildings.length < buildingsYesterday) {
      lookAgain = {};
      lookedInVain = {};
    }
    buildingsYesterday = s.buildings.length;
    readCards();
    answerCard(see);
    meetRequests(see);
    holdFestival(see);
    learn(see);
    setCallUp(see);
    tendGreatWorks();
    mindWorkplaces(see, worksUnderWay().length > 0);
    trade(see);
    sendExpeditions(see, worksLack);
    groundwork();
    giveUpStuckSites();
    build();
    return see.commands;
  }

  return { step, deeds, thoughts };
}
