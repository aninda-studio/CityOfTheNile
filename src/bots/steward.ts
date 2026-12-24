// SPDX-License-Identifier: GPL-3.0-or-later
//
// The steward: a player who follows the rules, for whole-game tests and for judging the balance.
//
// It is called once a game day and answers with the commands a sensible, unhurried person would give
// that day; the caller applies them. It decides from what is on a player's screen (see sight.ts) and
// places at most one building a day. With the same game and the same options it always gives the
// same commands: nothing here draws a random number or reads a clock.
//
// How it plays: food is kept well ahead of the people (wharves, fields near a granary, gardens),
// homes follow the food, each need the home cards name is met in turn, stores are added before they
// fill, the town is kept on ground the flood does not reach, alerts are mended, and the mission's
// goals, a great work among them, are worked towards. `CARELESS` plays homes first and food late.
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
  setCallUp,
  trade,
  worksAskedFor,
} from './duties';
import { digCanal, dikeLowBuildings, fieldsOf, layStreet, markFields } from './groundwork';
import { CAREFUL, type Deeds, noDeeds, Sight, type StewardOptions } from './sight';
import { type Bearings, bankOf, findSpot, type Spot, streetAt, takeBearings, type Where } from './survey';

export { CAREFUL, CARELESS, type Deeds, type StewardOptions } from './sight';

export interface Steward {
  /** The commands for today. Call once a game day, before the day is stepped, and apply them in order. */
  step(s: GameState, ctx: SimContext): Command[];
  /** What the steward has done so far. */
  readonly deeds: Deeds;
}

// ---------------------------------------------------------------- the steward's rules of thumb

/** Rows on either side of the town centre kept for stores, workshops and public buildings. */
const WORKS_ROWS = 8;
/** Rows in a stretch of the street's river side: one stretch for homes, the next kept for the town. */
const PLOT_ROWS = 6;
/** Days before the steward looks again for a spot for a building it found none for. */
const LOOK_AGAIN_AFTER = 15;
/** Days between readings of the cards of homes and workplaces. */
const READ_CARDS_EVERY = 5;
/** Days between looks at the fields. */
const FIELDS_EVERY = 10;
/** Free places in homes at which no more homes are begun. */
const ROOM_ENOUGH = 10;
/** Gardens must stand on soil, which lies lower than the town; they cost nothing to plant again. */
const GARDEN_SAFE = 17;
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
/** The day of the year on which a canal is ordered: the flood is going down and hands are free. */
const CANAL_DAY = 100;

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
  let streetLaid = false;
  /** Set once the careless steward has been frightened into thinking of food. */
  let foodMinded = false;
  const lookAgain: Partial<Record<BuildingId, number>> = {};
  const siteSeen = new Map<number, number>();
  /** Materials that a want higher up the list is waiting for today. */
  let saving = new Set<GoodId>();
  let placedToday = false;
  /** The day the last building was placed, for the steward's unhurried pace. */
  let lastPlaced = -1000;
  /** The place of good land too far from every store, as the last look at the fields found it. */
  let fieldFrontier: Spot | null = null;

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
  const hub = (): Spot => {
    const x = streetAt(see.s, see.land, centre().y, opt.safeHeight);
    return { x: x ?? centre().x + see.land.inland * 6, y: centre().y };
  };
  const inWorksRows = (y: number): boolean => Math.abs(y + 0.5 - centre().y) <= WORKS_ROWS;
  const middleOf = (b: Building): Spot => ({ x: b.x + (b.w - 1) / 2, y: b.y + (b.h - 1) / 2 });

  /** True on the town's own bank: workshops and homes are not scattered across the river. */
  const onTownBank = (x: number, y: number): boolean => bankOf(see.s, x, y) === see.land.inland;
  const acrossTheRiver = (spot: Spot): boolean => bankOf(see.s, spot.x, spot.y) === -see.land.inland;

  /** True on the river side of the street, where the ground is deep enough for stores and workshops. */
  const riverSide = (x: number): boolean => (x - hub().x) * see.land.inland < 0;

  /**
   * The land-use plan along the street. The side against the rock is two tiles deep: homes, and among
   * the workshops the small public buildings. The river side is kept for stores, workshops and public
   * buildings near the centre and, beyond it, in every second stretch of six rows; the stretches
   * between take homes. Without the plan the homes take every plot and no granary finds room later.
   */
  function keptForTown(x: number, y: number): boolean {
    if (inWorksRows(y)) return true;
    if (!riverSide(x)) return false;
    const rowsOut = Math.abs(y + 0.5 - centre().y) - WORKS_ROWS;
    return Math.floor((rowsOut - 0.5) / PLOT_ROWS) % 2 === 1;
  }

  /** On the street among the workshops; failing that, on ground kept for the town; failing that, anywhere. */
  const amongWorks = (): Where[] => [
    { near: hub(), within: WORKS_ROWS + 4, dry: opt.safeHeight, street: true, ok: (_x, y) => inWorksRows(y) },
    { near: hub(), within: 44, dry: opt.safeHeight, street: true, far: true, ok: keptForTown },
    { near: hub(), within: 44, dry: opt.safeHeight - 1, street: true, far: true },
    { near: hub(), within: 44, dry: opt.safeHeight - 1, apart: true, far: true, ok: onTownBank },
  ];

  /** On the street close to a building, for what must be within its reach. */
  const closeTo = (b: Building | Spot, within = 10): Where[] => {
    const near = 'type' in b ? middleOf(b) : b;
    return [
      { near, within, dry: opt.safeHeight, street: true, far: true, ok: keptForTown },
      { near, within, dry: opt.safeHeight, street: true, far: true },
      { near, within: within + 4, dry: opt.safeHeight - 1, apart: true, far: true, ok: onTownBank },
    ];
  };

  /** Beside the river, near the town centre first, and further along the bank if need be. */
  const onBank = (): Where[] => [
    { near: centre(), within: 24, apart: true, overFields: true, ok: onTownBank },
    { near: centre(), within: 44, apart: true, overFields: true, far: true, ok: onTownBank },
  ];

  /** On the rock behind the town, which nothing else can use. */
  const onRock = (): Where[] => {
    const near = { x: hub().x + see.land.inland * 5, y: hub().y };
    return [
      { near, within: 24, rock: true, apart: true, far: true },
      { near, within: 30, dry: opt.safeHeight, apart: true, far: true },
    ];
  };

  const byTrees = (): Where[] => [
    { near: centre(), within: 44, dry: opt.safeHeight - 1, apart: true, far: true, ok: onTownBank },
    { near: centre(), within: 44, dry: GARDEN_SAFE, apart: true, far: true, ok: onTownBank },
  ];

  const forGarden = (): Where[] => [{ near: hub(), within: 36, dry: GARDEN_SAFE, far: true }];

  /** Homes go north and south of the workshops in turn, so that both quarters grow together. */
  function forHome(needWater: boolean): Where[] {
    const north = see.all('house').filter((b) => b.y < centre().y).length;
    const first = north * 2 <= see.count('house') ? -1 : 1;
    return [first, -first].map((side) => ({
      near: { x: hub().x, y: hub().y + side * (WORKS_ROWS + 1) },
      within: 44,
      dry: opt.safeHeight,
      street: true,
      water: needWater,
      ok: (x: number, y: number) => !keptForTown(x, y) && (y - centre().y) * side > 0,
    }));
  }

  /**
   * Where the next granary goes: level with good land that lies too far from every store, on the
   * street if that land is on the town's bank and on the nearest dry ground if it is across the river;
   * or among the workshops when no land is waiting.
   */
  function forGranary(): Where[] {
    const land = fieldFrontier;
    if (!land) return amongWorks();
    if (!acrossTheRiver(land)) return closeTo({ x: hub().x, y: land.y }, 8);
    return [{ near: land, within: 20, dry: opt.safeHeight - 1, apart: true, far: true }];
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

  /** True if this want must wait: not offered, already going up, unaffordable, or looked for lately. */
  function mustWait(want: Want): boolean {
    const type = want.type;
    if (!see.offers(type) || see.day < (lookAgain[type] ?? 0)) return true;
    const going = see.all(type).filter((b) => b.built < 1).length;
    // One site of a kind at a time, so that a shortage of builders shows in one place; homes in pairs.
    if (going >= (type === 'house' ? 2 : 1)) return true;
    if (want.urgent) return false;
    const cost = see.def(type).cost;
    const costs = GOOD_IDS.filter((g) => (cost[g] ?? 0) > 0);
    if (!see.canPay(type)) {
      for (const g of costs) saving.add(g);
      return true;
    }
    return costs.some((g) => saving.has(g));
  }

  function tryToPlace(want: Want): boolean {
    if (mustWait(want)) return false;
    const spot = spotFor(want.type, want.where());
    if (spot) return place(want.type, spot);
    lookAgain[want.type] = see.day + LOOK_AGAIN_AFTER;
    deeds.noSpot[want.type] = (deeds.noSpot[want.type] ?? 0) + 1;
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

  /** No garden spot has water close by: dig a well at the edge of the black land where gardens fit. */
  function roomForGardens(): boolean {
    if (see.siteOf('well') || !see.canPay('well')) return false;
    const map = see.s.map;
    const bare = (x: number, y: number): boolean => {
      const i = y * map.w + x;
      return x >= 0 && y >= 0 && x < map.w && y < map.h && map.terrain[i] === Terrain.Soil && map.bld[i] === 0;
    };
    const gardenFits = (x: number, y: number): boolean =>
      bare(x - see.land.inland, y) && bare(x - 2 * see.land.inland, y) && bare(x - see.land.inland, y + 1);
    const well = spotFor('well', [
      { near: hub(), within: 36, dry: GARDEN_SAFE, apart: true, far: true, ok: gardenFits },
    ]);
    if (!well) return false;
    lookAgain.garden = see.day + 1;
    return place('well', well);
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
    return Math.min(toHarvest, toNextYear);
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
    return Math.min(9, 2 + Math.floor(people / 60) + low);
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
  }

  /** A service placed where the homes that ask for it stand, once those there already are at work. */
  function serviceFor(list: Want[], type: BuildingId, askers: Building[], atLeast = 0): void {
    const idle = see.all(type).some((b) => !b.active);
    const asker = askers[Math.floor(askers.length / 2)];
    if (see.count(type) < atLeast) list.push({ type, where: amongWorks });
    else if (asker && !idle) list.push({ type, where: () => closeTo(asker) });
  }

  /** The careless steward's whole plan: homes, and whatever the alerts shout about. */
  function carelessWants(list: Want[]): void {
    if (see.hasAlert('hunger') || see.hasAlert('lowFood')) foodMinded = true;
    if (see.hasAlert('noMaterials') || see.stock.reeds < 8) {
      if (see.count('reedCutter') < 1) list.push({ type: 'reedCutter', where: onBank, urgent: true });
    }
    if (see.count('house') < homesWanted()) {
      list.push({ type: 'house', where: () => forHome(false), otherwise: roomForHomes });
    }
  }

  function foodWants(list: Want[]): void {
    const more = (type: BuildingId, n: number, where: () => Where[], otherwise?: () => boolean): void => {
      if (see.count(type) < n) list.push({ type, where, otherwise });
    };
    more('reedCutter', 1, onBank);
    more('fishery', fisheriesWanted(), onBank);
    more('granary', 1, amongWorks);
    more('brickyard', worksUnderWay().length > 0 || see.hud.people > 160 ? 2 : 1, onBank);
    more('house', homesWanted(), () => forHome(true), roomForHomes);
    more('woodcutter', see.done('granary') > 0 ? 1 : 0, byTrees);
    more('storehouse', storehousesWanted(), amongWorks);
    const gardens = see.done('granary') > 0 ? Math.min(7, 1 + Math.floor(see.hud.people / 40)) : 0;
    more('garden', gardens, forGarden, roomForGardens);
  }

  function homeNeedWants(list: Want[]): void {
    const people = see.hud.people;
    const more = (type: BuildingId, n: number, where: () => Where[] = amongWorks): void => {
      if (see.count(type) < n) list.push({ type, where });
    };
    more('potter', see.done('storehouse') > 0 || people > 40 ? 1 : 0);
    serviceFor(list, 'market', [...asking('line.adviceMarket'), ...asking('line.adviceFoodReach')]);
    serviceFor(list, 'shrine', asking('line.advicePlace:b.shrine'), people >= SHRINE_FROM_PEOPLE ? 1 : 0);
    const crossingFirst = crossingWants(list);
    more('granary', crossingFirst ? 0 : Math.max(granariesWanted(), openLandGranaries()), forGranary);
    const linenAsked = asking('line.adviceGood.linen').length > 0;
    const breadAsked = asking('line.adviceGood.rations').length > 0;
    more('weaver', see.done('shrine') > 0 || linenAsked ? 1 : 0);
    const bakeries = (worksUnderWay().length > 0 ? 1 : 0) + (people > 200 ? 1 : 0);
    more('bakery', see.done('shrine') > 0 || breadAsked ? 1 + bakeries : 0);
    more('cemetery', see.hud.rank >= 1 ? 1 : 0, onRock);
    serviceFor(list, 'court', asking('line.advicePlace:b.court'), see.done('bakery') > 0 ? 1 : 0);
    more('dock', see.done('bakery') > 0 ? 1 : 0, onBank);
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
      more(work, ready ? 1 : 0, onRock);
    }
    more('school', 1);
    more('nilometer', 1, onBank);
    more('coppersmith', see.done('dock') > 0 ? 1 : 0);
    const stoneAsked = asking('line.adviceMaterials:good.limestone').length > 0 || worksLack('limestone');
    const templeAsked = asking('line.advicePlace:b.temple');
    more('quarry', stoneAsked || templeAsked.length > 0 ? 1 : 0, () => [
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
    const lost = far[0];
    if (lost && far.length >= 2) {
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
    const full = see.sites().length >= opt.sitesAtOnce;
    const resting = see.day - lastPlaced < opt.daysBetweenBuildings;
    for (const want of wants()) {
      if (placedToday) return;
      if ((full || resting) && !want.urgent) continue;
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

  function groundwork(): void {
    if (!streetLaid) {
      // The whole street at once: it costs nothing, and ground that is street is never built over.
      layStreet(see, 0, see.s.map.h - 1);
      streetLaid = true;
    }
    const farming = !opt.homesFirst || foodMinded;
    if (farming && see.day % FIELDS_EVERY === 0) {
      fieldFrontier = markFields(see, grainFieldsWanted(), flaxFieldsWanted());
    }
    if (opt.homesFirst || !see.knows('basinIrrigation')) return;
    if (see.hud.date.dayOfYear === CANAL_DAY) digCanal(see);
    else if (see.day % FIELDS_EVERY === 3) dikeLowBuildings(see);
  }

  function step(s: GameState, ctx: SimContext): Command[] {
    if (s.outcome === 'lost') return [];
    land ??= takeBearings(s);
    if (began < 0) began = s.day;
    see = new Sight(s, ctx, land, opt, deeds, s.day - began);
    placedToday = false;
    readCards();
    answerCard(see);
    meetRequests(see);
    holdFestival(see);
    learn(see);
    setCallUp(see);
    tendGreatWorks();
    mindWorkplaces(see, worksUnderWay().length > 0);
    trade(see);
    groundwork();
    giveUpStuckSites();
    build();
    return see.commands;
  }

  return { step, deeds };
}
