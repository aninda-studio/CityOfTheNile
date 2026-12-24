// SPDX-License-Identifier: GPL-3.0-or-later
//
// A scripted player who grows the settlement of the development mission from a village into a town,
// and the bench the whole-game tests run it on. The town is laid out as the land asks (technical design
// 5.2): homes, wharves and workshops on the river bank, whose crest an ordinary flood leaves dry; fields
// in the basin behind it; and, once the bank is full, a second quarter at the desert's foot round wells. The player changes the game through commands only
// and decides by what a person could see on the screen. It touches every system of the core: homes,
// three kinds of food, stores, water, crafts, a shrine, a market, a road, earthworks, discoveries,
// trade by river, a festival, decision cards, a request from the Residence and a great work.
import { CONTENT } from '../../../src/content';
import { DEV_MISSION } from '../../../src/content/missions/dev';
import { dayOfYear, seasonOf, yearOf } from '../../../src/core/calendar';
import { applyCommand, checkPlacement } from '../../../src/core/commands';
import { K } from '../../../src/core/constants';
import { floodHeights } from '../../../src/core/flood';
import { prestigeOf, rankOf } from '../../../src/core/objectives';
import { inReach, reachOfBuilding, reachOfTile } from '../../../src/core/pathing';
import { buildingView, hudView, tileView } from '../../../src/core/selectors';
import { cardView, knowledgeView, maatView, requestViews } from '../../../src/core/selectors2';
import { newGame, stepDay } from '../../../src/core/sim';
import {
  type Building,
  type BuildingId,
  type Command,
  type Content,
  Crop,
  CropStage,
  type Difficulty,
  type DiscoveryId,
  Feature,
  FOOD_IDS,
  type GameState,
  GOOD_IDS,
  type GoodId,
  type MissionDef,
  type RequestDef,
  type SimContext,
  Terrain,
} from '../../../src/core/types';
import type { Land, Spot } from './helpers';

// ---------------------------------------------------------------- the mission the town is played on

/** The Residence asks the young town for grain in its third year: the one thing the mission lacks. */
export const TOWN_REQUEST: RequestDef = {
  id: 'residenceGrain',
  day: 2 * K.daysPerYear + 250,
  good: 'grain',
  n: 40,
  days: 150,
  reward: { maat: 4, deben: 40 },
  penalty: { maat: 6 },
};

/** The development mission with the request added; everything else is as the game ships it. */
export const TOWN_MISSION: MissionDef = { ...DEV_MISSION, requests: [TOWN_REQUEST] };
export const TOWN_CONTENT: Content = { ...CONTENT, missions: [TOWN_MISSION] };

// ---------------------------------------------------------------- finding places

interface Where {
  near: Spot;
  within: number;
  /** Every footprint tile must stay dry in a flood below this many cubits (0 = any ground will do). */
  dryBelow?: number;
  /** A home must have water in reach where it stands. */
  water?: boolean;
  /** Take a spot even if it is far from every store. */
  far?: boolean;
  /** The building may take the place of field tiles (wharves and pits on a bank that has been sown). */
  overFields?: boolean;
  /** A further test of the spot, for parts of the town kept for one use. */
  ok?: (x: number, y: number) => boolean;
}

/**
 * Ground that every flood below 18 cubits leaves dry: the crest of the river bank (17.5 cubits and
 * more), the mound and the desert. An ordinary flood peaks at 15, so this is safe in all but the
 * rarest years. Homes and workshops go there.
 */
const SAFE = 18;
/**
 * Gardens need soil and make do with the bank's inland slope, which a flood must pass 15.5 cubits to
 * wet: they leave the crest to homes and wharves, and are planted again after a high flood.
 */
const GARDEN_SAFE = 16;
/** Buildings that belong at the water's edge: the wharves, and the homes with their markets and shrines. */
const AT_THE_EDGE: readonly BuildingId[] = [
  'fishery',
  'reedCutter',
  'brickyard',
  'dock',
  'nilometer',
  'house',
  'market',
  'shrine',
];
/** The widest a river bank is made (technical design 5.2): nothing further from the water is "on the bank". */
const BANK_WIDEST = 8;
/** Ground at or below this height, in cubits, is basin or channel: the foot of the bank has been passed. */
const BASIN_TOP = 15;
/** Ground at or below this height is a flood channel or the back marsh: water stands there in every flood. */
const CHANNEL_TOP = 9.5;

interface Plot {
  x: number;
  y: number;
  w: number;
  h: number;
}

const within = (p: Plot, x: number, y: number): boolean =>
  x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;

/** Open ground a building must be able to walk out onto: fewer tiles than this is a walled-in yard. */
const OPEN_GROUND = 48;

/**
 * True if somebody leaving the plot can walk out into the town, with `taken` built over. Buildings
 * packed side by side can close a yard that no carrier can leave: the workshop inside it then
 * reaches no store, though free ground lies at its door.
 */
function hasWayOut(l: Land, plot: Plot, taken: Plot): boolean {
  const map = l.s.map;
  const seen = new Set<number>();
  const queue: number[] = [];
  const visit = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h || within(taken, x, y)) return;
    const i = y * map.w + x;
    if (seen.has(i) || map.terrain[i] === Terrain.Water || map.bld[i] !== 0) return;
    seen.add(i);
    queue.push(i);
  };
  for (let x = plot.x; x < plot.x + plot.w; x++) {
    visit(x, plot.y - 1);
    visit(x, plot.y + plot.h);
  }
  for (let y = plot.y; y < plot.y + plot.h; y++) {
    visit(plot.x - 1, y);
    visit(plot.x + plot.w, y);
  }
  for (let head = 0; head < queue.length && seen.size < OPEN_GROUND; head++) {
    const i = queue[head] ?? 0;
    const x = i % map.w;
    const y = (i - x) / map.w;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  return seen.size >= OPEN_GROUND;
}

/**
 * True if a careful player would build here: not on a road, on trees or (unless allowed) on a field, with a
 * way out for the new building, and without walling in any building it would stand against.
 */
function standsClear(l: Land, x: number, y: number, w: number, h: number, overFields = false): boolean {
  const { s, ctx } = l;
  const map = s.map;
  const spot: Plot = { x, y, w, h };
  const neighbours = new Set<number>();
  for (let ty = y - 1; ty <= y + h; ty++) {
    for (let tx = x - 1; tx <= x + w; tx++) {
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      const inside = within(spot, tx, ty);
      if (inside && (map.feature[i] === Feature.Road || (!overFields && map.crop[i] !== Crop.None)))
        return false;
      // Building clears the trees under it, and the valley has one small grove: the woodcutter's.
      if (inside && map.feature[i] === Feature.Trees) return false;
      if (!inside && map.bld[i] !== 0) neighbours.add(map.bld[i]);
    }
  }
  if (!hasWayOut(l, spot, spot)) return false;
  for (const id of neighbours) {
    const b = ctx.cache.byId.get(id);
    if (b && !hasWayOut(l, b, spot)) return false;
  }
  return true;
}

/** True if the footprint would bury good stone, which only a quarry should stand on. */
function coversStone(l: Land, x: number, y: number, w: number, h: number): boolean {
  const map = l.s.map;
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) {
      const feature = map.feature[ty * map.w + tx];
      if (feature === Feature.Limestone || feature === Feature.Granite) return true;
    }
  }
  return false;
}

function staysDry(l: Land, x: number, y: number, w: number, h: number, cubits: number): boolean {
  const floods = floodHeights(l.s.map);
  for (let ty = y; ty < y + h; ty++) {
    for (let tx = x; tx < x + w; tx++) if (floods[ty * l.s.map.w + tx] < cubits) return false;
  }
  return true;
}

/** The nearest spot to `where.near` that the game allows and a careful player would accept. */
function findPlace(l: Land, type: BuildingId, where: Where): Spot | null {
  const { s, ctx } = l;
  const def = ctx.content.buildings[type];
  let best: Spot | null = null;
  let bestFar = Number.POSITIVE_INFINITY;
  const cx = Math.floor(where.near.x);
  const cy = Math.floor(where.near.y);
  for (let y = cy - where.within; y <= cy + where.within; y++) {
    for (let x = cx - where.within; x <= cx + where.within; x++) {
      const far = Math.abs(x + def.w / 2 - where.near.x) + Math.abs(y + def.h / 2 - where.near.y);
      if (far >= bestFar || x < 0 || y < 0) continue;
      if (where.ok && !where.ok(x, y)) continue;
      if (!standsClear(l, x, y, def.w, def.h, where.overFields)) continue;
      if (where.dryBelow && !staysDry(l, x, y, def.w, def.h, where.dryBelow)) continue;
      if (
        type !== 'quarry' &&
        x + def.w <= s.map.w &&
        y + def.h <= s.map.h &&
        coversStone(l, x, y, def.w, def.h)
      )
        continue;
      const check = checkPlacement(s, ctx, type, x, y);
      if (!check.ok || (!where.far && check.warnings.includes('farFromStore'))) continue;
      if (where.water && !tileView(s, ctx, x, y)?.waterInReach) continue;
      best = { x, y };
      bestFar = far;
    }
  }
  return best;
}

// ---------------------------------------------------------------- the player

/** What the player did, for the tests to check that every system was used. */
export interface Deeds {
  cardsAnswered: number;
  requestsMet: number;
  festivals: number;
  discoveries: DiscoveryId[];
  ordersSet: number;
  canalTiles: number[];
  dikeTiles: number[];
  roadTiles: number;
  refused: Partial<Record<string, number>>;
  /** Times a building was wanted and no spot was found for it, by kind. */
  noSpot: Partial<Record<string, number>>;
}

export interface TownPlayer {
  /** Call once a day, before `stepDay`. */
  play(): void;
  deeds: Deeds;
}

/** One kind of building the player wants a number of, once a condition holds. */
interface Want {
  type: BuildingId;
  n: () => number;
  where: () => Where;
  /** Where to look when the first place has no room left. */
  orElse?: () => Where;
}

const RESEARCH_ORDER: readonly DiscoveryId[] = [
  'recordKeeping',
  'copperTools',
  'stoneMasonry',
  'nilometer',
  'pottersWheel',
  'brickMoulds',
  'granaryDesign',
  'weights',
];

/** Workplaces switched off while the stores hold plenty of what they make, and on again below half. */
const KEEP_AT_MOST: readonly [BuildingId, GoodId, number][] = [
  ['reedCutter', 'reeds', 120],
  ['brickyard', 'mudbrick', 320],
  ['potter', 'pottery', 90],
  ['woodcutter', 'wood', 80],
  ['papyrusMaker', 'papyrus', 40],
  ['quarry', 'limestone', 30],
  ['weaver', 'linen', 60],
  ['bakery', 'rations', 160],
  ['coppersmith', 'tools', 12],
];

/** What a careful player expects in a year from a wharf, a garden and a field in an ordinary flood. */
const FISHERY_YEAR = 450;
const GARDEN_YEAR = 190;
const GRAIN_PER_FIELD = 3;
/** A harvest after a poor flood, as a share of the one before: the player does not count on more. */
const LEAN_YEAR = 0.7;
/** Days of food kept in hand beyond what the sums need: for bread and beer, spoiling and a lean flood. */
const SPARE_DAYS = 75;
/** About when the grain comes in, as a day of the year. */
const HARVEST_DAY = 215;
const GRANARY_HOLDS = 600;
const START_HOMES = 8;
/** The town the player is aiming at: well past the two hundred the test asks for. */
const PEOPLE_AIMED_AT = 290;

/** Steps from a well within which the player counts on its water, whatever the flood does. */
const WELL_NEAR = 6;

/** Rows the road runs on beyond the last building, ready for the next quarter. */
const ROAD_AHEAD = 6;

/** Days before the player looks again for a spot for a building it found none for. */
const LOOK_AGAIN_AFTER = 15;

/** Sites the builders may have in hand at once: more would only spread the crews and lock materials. */
const SITES_AT_ONCE = 3;

export function townPlayer(l: Land): TownPlayer {
  const { s, ctx } = l;
  const town = s.buildings[0];
  const centre: Spot = { x: town.x + 1.5, y: town.y + 1.5 };
  const began = s.day;
  const map = s.map;
  const deeds: Deeds = {
    cardsAnswered: 0,
    requestsMet: 0,
    festivals: 0,
    discoveries: [],
    ordersSet: 0,
    canalTiles: [],
    dikeTiles: [],
    roadTiles: 0,
    refused: {},
    noSpot: {},
  };
  /** Which side of the river the town stands on: +1 east, -1 west. */
  const inland = riverSide();
  /** The town's middle is its mound on the bank: stores, workshops and public buildings gather there. */
  const hub: Spot = centre;
  /** The foot of the desert behind the basin: the quarter for the dead, the quarry and later homes. */
  const desertFoot: Spot = { x: centre.x + inland * 9, y: centre.y };

  function riverSide(): number {
    for (let d = 1; d < map.w; d++) {
      const east = Math.floor(centre.x) + d;
      const west = Math.floor(centre.x) - d;
      const row = Math.floor(centre.y) * map.w;
      if (east < map.w && map.terrain[row + east] === Terrain.Water) return -1;
      if (west >= 0 && map.terrain[row + west] === Terrain.Water) return 1;
    }
    return 1;
  }

  function send(cmd: Command): boolean {
    const verdict = applyCommand(s, ctx, cmd);
    if (!verdict.ok)
      deeds.refused[`${cmd.t}:${verdict.why}`] = (deeds.refused[`${cmd.t}:${verdict.why}`] ?? 0) + 1;
    return verdict.ok;
  }

  const all = (type: BuildingId): Building[] => s.buildings.filter((b) => b.type === type);
  const count = (type: BuildingId): number => all(type).length;
  const done = (type: BuildingId): number => all(type).filter((b) => b.built >= 1).length;
  const knows = (d: DiscoveryId): boolean => s.knowledge.known.includes(d);
  const sites = (): number =>
    s.buildings.filter((b) => b.built < 1 && !ctx.content.buildings[b.type].monument).length;
  const canPay = (type: BuildingId): boolean => {
    const cost = ctx.content.buildings[type].cost;
    return GOOD_IDS.every((g) => s.stock[g] >= (cost[g] ?? 0));
  };
  const day = (): number => s.day - began;

  // ---- where things go

  let gardenWells = 0;

  /** True if a well, finished or not, already stands within a few steps of the spot. */
  const wellNear = (x: number, y: number): boolean =>
    all('well').some((b) => Math.abs(b.x - x) + Math.abs(b.y - y) <= WELL_NEAR);

  /**
   * Rows on either side of the town centre kept for wharves, stores, workshops and public buildings.
   * The crest of the bank is two tiles wide here, so a wharf and a home cannot share a row.
   */
  const WORKS_ROWS = 14;
  const inWorksRows = (y: number): boolean => Math.abs(y + 1 - hub.y) <= WORKS_ROWS;
  const nearCentre = (within = 10): Where => ({ near: centre, within, dryBelow: SAFE });
  const nearHub = (within = 30): Where => ({ near: hub, within, dryBelow: SAFE });
  /** The side of the workshops, north (-1) or south (+1), that has fewer homes: both quarters grow together. */
  const homeSide = (): number => {
    const north = all('house').filter((b) => b.y < hub.y).length;
    return north * 2 <= count('house') ? -1 : 1;
  };
  /**
   * Homes go on the crest of the river bank, north and south of the wharves and workshops in turn:
   * dry in all but the rarest floods, and the river at the door for water all year.
   */
  const forHome = (): Where => ({
    near: { x: bankAt(Math.floor(hub.y)), y: hub.y + homeSide() * (WORKS_ROWS + 2) },
    within: 34,
    dryBelow: SAFE,
    water: true,
    ok: (x, y) => !inWorksRows(y) && onTownBank(x, y),
  });
  /**
   * When the bank is full, homes go to the foot of the desert behind the fields. The river is too far
   * to walk to from there, so they stand by a well: the flood at the door does not count, for that
   * water is gone again by the sowing.
   */
  const forHomeInland = (): Where => ({
    near: { x: desertFoot.x, y: hub.y + homeSide() * (WORKS_ROWS + 2) },
    within: 20,
    dryBelow: SAFE,
    water: true,
    ok: (x, y) => !inWorksRows(y) && !onTownBank(x, y) && wellNear(x, y),
  });
  const onBank = (): Where => ({ near: centre, within: WORKS_ROWS + 2, overFields: true });
  // Reeds and papyrus are cut beside a marsh, and the nearest flood channel may lie a little way off.
  const byReeds = (): Where => ({ near: centre, within: 40, overFields: true, far: true });
  const inDesert = (): Where => ({ near: { x: desertFoot.x + inland * 2, y: hub.y }, within: 14, far: true });

  /** The field tile furthest from any store, or the centre if the fields are all near one. */
  function farFields(): Spot {
    let worst = 2 * K.storeNear * 1.5;
    let at = centre;
    for (let i = 0; i < map.crop.length; i++) {
      if (map.crop[i] === Crop.None) continue;
      const far = reachOfTile(s, ctx, i, 'store');
      if (far < 65535 && far > worst) {
        worst = far;
        at = { x: (i % map.w) + inland * 3, y: Math.floor(i / map.w) };
      }
    }
    return at;
  }

  // ---- what to build, in the order a town grows

  const people = (): number => s.people;
  /** The last harvest the player saw brought in, and the year it is counting now. */
  let lastHarvest = 0;
  let harvestSoFar = 0;
  function noteHarvest(): void {
    if (s.stats.harvestThisYear < harvestSoFar) lastHarvest = harvestSoFar;
    harvestSoFar = s.stats.harvestThisYear;
  }

  /**
   * Grain the player expects at the next harvest: from the crop that stands in the fields, or,
   * before the sowing, about what the last harvest gave. Fields only marked out promise nothing yet.
   */
  const grainExpected = (): number => {
    let standing = 0;
    for (let i = 0; i < map.crop.length; i++) {
      const stage = map.cropStage[i];
      if (map.crop[i] === Crop.Grain && stage !== CropStage.Empty && stage !== CropStage.Stubble)
        standing += 1;
    }
    return standing > 0 ? standing * GRAIN_PER_FIELD : lastHarvest * LEAN_YEAR;
  };

  /**
   * How many people the town can feed, as a careful player reckons it. Two sums must both come out:
   * the stores and the wharves must last until the grain comes in, and the stores, the wharves and
   * that harvest together must last until the harvest after it.
   */
  const feedable = (): number => {
    const fresh = done('fishery') * FISHERY_YEAR + done('garden') * GARDEN_YEAR;
    const until = (HARVEST_DAY - dayOfYear(s.day) + 365) % 365 || 365;
    const inStore = FOOD_IDS.reduce((sum, g) => sum + s.stock[g], 0);
    const eatenBy = (days: number): number => K.foodPerPersonDay * (days + SPARE_DAYS);
    const toHarvest = (inStore + (fresh * until) / 365) / eatenBy(until);
    const pastIt = until + 365;
    const toNextYear = (inStore + (fresh * pastIt) / 365 + grainExpected()) / eatenBy(pastIt);
    return Math.min(toHarvest, toNextYear, PEOPLE_AIMED_AT);
  };
  /**
   * Homes grow: with pottery and two foods one holds seven people, and most of those that also have
   * linen, bread and a shrine come to hold nine.
   */
  const homeWillHold = (): number => (count('weaver') > 0 && count('bakery') > 0 ? 8 : 7);
  const homesWanted = (): number =>
    Math.max(count('house'), START_HOMES, Math.ceil(feedable() / homeWillHold()));
  /**
   * The first home that has no source of this kind within reach, if any. While one of that kind is
   * still being built or is short of staff, the answer is "none": that one may yet serve the home.
   */
  const homeWithout = (id: 'market' | 'shrine'): Building | undefined => {
    if (all(id).some((b) => !b.active)) return undefined;
    return all('house').find((b) => b.built >= 1 && !inReach(ctx, id, reachOfBuilding(s, ctx, b, id)));
  };
  const byHomeWithout = (id: 'market' | 'shrine') => (): Where => {
    const home = homeWithout(id) ?? town;
    return { near: { x: home.x + 1, y: home.y + 1 }, within: 12, dryBelow: SAFE };
  };
  /** More fishing wharves as the town grows, and one more when the stores run low. */
  const fisheriesWanted = (): number =>
    Math.min(7, 2 + Math.floor(people() / 50) + (people() > 40 && hudView(s, ctx).foodDays < 100 ? 1 : 0));
  /** Granaries enough to take in the harvest of the fields marked out, beside the fish and the bread. */
  const granariesWanted = (): number =>
    Math.min(7, Math.ceil((fieldsOf(Crop.Grain) * GRAIN_PER_FIELD * 1.8) / GRANARY_HOLDS));
  const wants: Want[] = [
    { type: 'fishery', n: fisheriesWanted, where: onBank },
    { type: 'reedCutter', n: () => 1, where: byReeds },
    { type: 'brickyard', n: () => 1, where: onBank },
    { type: 'granary', n: () => (day() > 20 ? 1 : 0), where: () => nearCentre() },
    { type: 'house', n: homesWanted, where: forHome, orElse: forHomeInland },
    {
      type: 'woodcutter',
      n: () => (done('granary') > 0 ? 1 : 0),
      where: () => ({ near: centre, within: 24, dryBelow: SAFE, far: true }),
    },
    {
      type: 'storehouse',
      n: () => (done('granary') > 0 ? 1 : 0) + (people() > 150 ? 1 : 0),
      where: () => nearHub(30),
    },
    { type: 'potter', n: () => (done('storehouse') > 0 ? 1 : 0), where: () => nearHub() },
    {
      type: 'garden',
      n: () => (done('granary') > 0 ? Math.min(6, 1 + Math.floor(people() / 40)) : 0),
      where: () => ({ near: centre, within: 18, dryBelow: GARDEN_SAFE, ok: behindTheCrest }),
    },
    {
      type: 'market',
      n: () => Math.min(6, count('market') + (people() > 40 && homeWithout('market') ? 1 : 0)),
      where: byHomeWithout('market'),
    },
    {
      type: 'shrine',
      n: () =>
        people() > 55 ? Math.min(5, Math.max(1, count('shrine') + (homeWithout('shrine') ? 1 : 0))) : 0,
      where: byHomeWithout('shrine'),
    },
    {
      type: 'granary',
      n: granariesWanted,
      where: () => ({ near: farFields(), within: 16, dryBelow: SAFE, far: true }),
    },
    { type: 'weaver', n: () => (done('shrine') > 0 ? 1 : 0), where: () => nearHub() },
    {
      type: 'bakery',
      n: () => (done('shrine') > 0 ? 1 : 0) + (count('mastaba') > 0 ? 1 : 0),
      where: () => nearHub(30),
    },
    { type: 'cemetery', n: () => (rankOf(s, ctx) >= 1 ? 1 : 0), where: inDesert },
    { type: 'court', n: () => (rankOf(s, ctx) >= 1 && done('bakery') > 0 ? 1 : 0), where: () => nearHub() },
    { type: 'dock', n: () => (done('bakery') > 0 ? 1 : 0), where: onBank },
    { type: 'papyrusMaker', n: () => (done('dock') > 0 ? 1 : 0), where: byReeds },
    {
      type: 'scribes',
      n: () => (knows('recordKeeping') && s.stock.papyrus >= 2 ? 1 : 0),
      where: () => nearHub(30),
    },
    { type: 'mastaba', n: () => (done('court') > 0 && s.stock.rations > 30 ? 1 : 0), where: inDesert },
    {
      type: 'school',
      n: () => (knows('recordKeeping') && rankOf(s, ctx) >= 2 ? 1 : 0),
      where: () => nearHub(34),
    },
    {
      type: 'coppersmith',
      n: () => (knows('copperTools') && done('dock') > 0 ? 1 : 0),
      where: () => nearHub(30),
    },
    {
      type: 'quarry',
      n: () => (knows('stoneMasonry') ? 1 : 0),
      where: () => ({ near: desertFoot, within: 24, far: true }),
    },
    { type: 'nilometer', n: () => (knows('nilometer') ? 1 : 0), where: onBank },
  ];

  /** Digs a well where the next homes should stand but water is out of reach. */
  function wellForHomes(): void {
    if (all('well').some((b) => b.built < 1) || !canPay('well')) return;
    // Rings of spots round the inland quarter, nearest first: the first that has no water gets the well.
    const home = forHomeInland();
    for (let ring = 0; ring <= 12; ring += 3) {
      for (const [dx, dy] of [
        [0, 0],
        [0, -1],
        [0, 1],
        [1, 0],
        [1, -1],
        [1, 1],
        [-1, 0],
      ] as const) {
        const near = { x: home.near.x + dx * ring * inland, y: home.near.y + dy * ring };
        const spot = findPlace(l, 'house', {
          near,
          within: 2,
          dryBelow: SAFE,
          ok: (x, y) => !inWorksRows(y) && !onTownBank(x, y),
        });
        if (!spot || wellNear(spot.x, spot.y)) continue;
        const well = findPlace(
          l,
          'well',
          mine(
            {
              near: { x: spot.x + 1, y: spot.y + 1 },
              within: 3,
              dryBelow: SAFE,
              ok: (x, y) => Math.abs(x - spot.x) + Math.abs(y - spot.y) <= WELL_NEAR,
            },
            'well',
          ),
        );
        if (well && send({ t: 'place', b: 'well', x: well.x, y: well.y })) return;
      }
    }
  }

  /** Free soil tiles within three steps of a spot: room for gardens round a well dug there. */
  function gardenRoom(x: number, y: number): number {
    let room = 0;
    for (let ty = y - 3; ty <= y + 3; ty++) {
      for (let tx = x - 3; tx <= x + 3; tx++) {
        if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
        const i = ty * map.w + tx;
        const free = map.bld[i] === 0 && map.feature[i] === Feature.None && map.crop[i] === Crop.None;
        if (map.terrain[i] === Terrain.Soil && free && staysDry(l, tx, ty, 1, 1, GARDEN_SAFE)) room += 1;
      }
    }
    return room;
  }

  /**
   * Gardens must stand close to water, on soil that stays dry. Near the town that is the river bank,
   * and they need no well there. When the bank has no room left, the player digs a well on dry soil
   * further off (a rise in the basin, or a free stretch of the bank) and plants the gardens round it.
   */
  function wellForGardens(): void {
    if (gardenWells >= 2 || all('well').some((b) => b.built < 1) || !canPay('well')) return;
    let best: Spot | null = null;
    let bestScore = 0;
    for (let y = Math.floor(centre.y) - 16; y <= Math.floor(centre.y) + 16; y++) {
      for (let x = Math.floor(centre.x) - 10; x <= Math.floor(centre.x) + 10; x++) {
        if (x < 0 || y < 0 || x >= map.w || y >= map.h || !staysDry(l, x, y, 1, 1, GARDEN_SAFE)) continue;
        if (offEdge(x, y, 1) < 2 || !checkPlacement(s, ctx, 'well', x, y).ok) continue;
        const score = gardenRoom(x, y) - (Math.abs(x - centre.x) + Math.abs(y - centre.y)) / 4;
        if (score > bestScore && gardenRoom(x, y) >= 12) {
          best = { x, y };
          bestScore = score;
        }
      }
    }
    if (best && send({ t: 'place', b: 'well', x: best.x, y: best.y })) gardenWells += 1;
  }

  /** How many tiles lie between a footprint and the water's edge in its top row (0 = at the edge). */
  const offEdge = (x: number, y: number, w: number): number =>
    inland > 0 ? x - bankAt(y) : bankAt(y) - (x + w - 1);

  /** True if a two-by-two plot leaves the crest of the bank alone: it starts at the bank street or behind it. */
  function behindTheCrest(x: number, y: number): boolean {
    for (const row of [y, y + 1]) {
      const street = behindCrest(row);
      if (street === null || ((inland > 0 ? x : x + 1) - street) * inland < 0) return false;
    }
    return true;
  }

  /**
   * The same place, kept to the town's own side of the river (nobody can cross without a ferry), clear
   * of the two tiles kept for the ends of the dike and, for all but wharves and homes, one tile back
   * from the water: where the crest is two tiles wide, the water's edge is not spent on a workshop.
   */
  function mine(where: Where, type: BuildingId): Where {
    const def = ctx.content.buildings[type];
    const least = AT_THE_EDGE.includes(type) ? 0 : 1;
    const kept = (x: number, y: number): boolean =>
      dikePlan.some((i) => within({ x, y, w: def.w, h: def.h }, i % map.w, Math.floor(i / map.w)));
    return {
      ...where,
      ok: (x, y) => offEdge(x, y, def.w) >= least && !kept(x, y) && (where.ok?.(x, y) ?? true),
    };
  }

  /** The day the player next looks for a spot for a kind of building it found none for. */
  const lookAgain: Partial<Record<BuildingId, number>> = {};

  function build(): void {
    let open = sites();
    for (const want of wants) {
      if (open >= SITES_AT_ONCE) return;
      if (count(want.type) >= want.n() || !canPay(want.type)) continue;
      // One site of a kind at a time, so that a shortage of builders shows in one place.
      if (all(want.type).some((b) => b.built < 1)) continue;
      if (day() < (lookAgain[want.type] ?? 0)) continue;
      const spot =
        findPlace(l, want.type, mine(want.where(), want.type)) ??
        (want.orElse ? findPlace(l, want.type, mine(want.orElse(), want.type)) : null);
      if (!spot) {
        lookAgain[want.type] = day() + LOOK_AGAIN_AFTER;
        deeds.noSpot[want.type] = (deeds.noSpot[want.type] ?? 0) + 1;
        if (want.type === 'house') wellForHomes();
        if (want.type === 'garden') wellForGardens();
        continue;
      }
      if (send({ t: 'place', b: want.type, x: spot.x, y: spot.y })) open += 1;
    }
  }

  // ---- fields

  /** Free black land the river waters in an ordinary year, nearest the stores first. */
  function freeFieldTiles(most: number, maxFloodAt: number): number[] {
    const floods = floodHeights(map);
    const tiles: { tile: number; far: number }[] = [];
    for (let tile = 0; tile < map.terrain.length; tile++) {
      if (map.terrain[tile] !== Terrain.Soil || floods[tile] > maxFloodAt) continue;
      if (map.bld[tile] !== 0 || map.feature[tile] !== Feature.None || map.crop[tile] !== Crop.None) continue;
      if (map.plan[tile] !== Feature.None) continue;
      const far = reachOfTile(s, ctx, tile, 'store');
      if (far < 65535 && far > 6) tiles.push({ tile, far });
    }
    return tiles
      .sort((a, b) => a.far - b.far || a.tile - b.tile)
      .slice(0, most)
      .map((t) => t.tile);
  }

  /** Grain fields with nothing growing on them, nearest the stores first. */
  function bareGrainTiles(most: number): number[] {
    const tiles: { tile: number; far: number }[] = [];
    for (let tile = 0; tile < map.crop.length; tile++) {
      const stage = map.cropStage[tile];
      if (map.crop[tile] !== Crop.Grain || (stage !== CropStage.Empty && stage !== CropStage.Stubble))
        continue;
      tiles.push({ tile, far: reachOfTile(s, ctx, tile, 'store') });
    }
    return tiles
      .sort((a, b) => a.far - b.far || a.tile - b.tile)
      .slice(0, most)
      .map((t) => t.tile);
  }

  function fieldsOf(crop: number): number {
    let n = 0;
    for (const c of map.crop) if (c === crop) n += 1;
    return n;
  }

  /** Marks out more fields as the town grows: grain for bread and beer as well as for the table. */
  function fields(): void {
    if (day() % 15 !== 2 || count('reedCutter') === 0) return;
    // The fields lead the town: next year's newcomers eat from this year's sowing.
    const grainWanted = Math.min(460, Math.round(90 + people() * 2.2));
    const more = grainWanted - fieldsOf(Crop.Grain);
    const grain = more >= 10 ? freeFieldTiles(more, 15) : [];
    if (grain.length > 0) send({ t: 'paint', tool: 'grain', tiles: grain });
    const flaxWanted = count('weaver') > 0 ? 36 : 0;
    const moreFlax = flaxWanted - fieldsOf(Crop.Flax);
    const flax = moreFlax > 0 ? freeFieldTiles(moreFlax, 15) : [];
    // The basin behind the town is narrow and soon all under grain: then grain fields that stand bare
    // are turned over to flax, nearest the stores first, so that no growing crop is lost.
    if (moreFlax > flax.length) flax.push(...bareGrainTiles(moreFlax - flax.length));
    if (flax.length > 0) send({ t: 'paint', tool: 'flax', tiles: flax });
  }

  // ---- earthworks

  /** A row of free soil tiles running inland from the bank, for a canal; or along the valley, for a dike. */
  function line(x: number, y: number, dx: number, dy: number, length: number): number[] {
    const tiles: number[] = [];
    for (let k = 0; k < length; k++) {
      const tx = x + dx * k;
      const ty = y + dy * k;
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) break;
      const i = ty * map.w + tx;
      if (map.terrain[i] === Terrain.Water) continue;
      if (map.bld[i] !== 0 || map.feature[i] !== Feature.None) break;
      tiles.push(i);
    }
    return tiles;
  }

  /** The first land tile inland of the river in a row: the water's edge on the town's side. */
  function bankAt(y: number): number {
    const row = Math.max(0, Math.min(map.h - 1, y)) * map.w;
    let x = Math.floor(centre.x);
    // Where the river bends under the town's column, the edge lies further inland.
    while (x > 0 && x < map.w - 1 && map.terrain[row + x] === Terrain.Water) x += inland;
    while (x > 0 && x < map.w - 1 && map.terrain[row + x - inland] !== Terrain.Water) x -= inland;
    return x;
  }

  /** True if the spot is on the town's side of the river and no further from the water than a bank is wide. */
  function onTownBank(x: number, y: number): boolean {
    const off = (x - bankAt(y)) * inland;
    return off >= 0 && off < BANK_WIDEST;
  }

  /** The height of a tile in cubits, as its card shows it. */
  const heightAt = (x: number, y: number): number => tileView(s, ctx, x, y)?.height ?? 0;

  /**
   * The first tile behind the crest of the bank in a row: the top of the inland slope, where the bank
   * street runs. Null where a flood channel cuts the bank or the row has no bank.
   */
  function behindCrest(y: number): number | null {
    const edge = bankAt(y);
    const floods = floodHeights(map);
    for (let k = 0; k <= BANK_WIDEST; k++) {
      const x = edge + inland * k;
      if (x < 0 || x >= map.w || heightAt(x, y) <= BASIN_TOP) return null;
      if (floods[y * map.w + x] < SAFE) return k > 0 ? x : null;
    }
    return null;
  }

  /**
   * The second tile of the basin behind the bank in a row, among the highest of the fields: the canal
   * runs there, one tile clear of the bank's slope, where the dike stands.
   */
  function bankFoot(y: number): number {
    let x = bankAt(y);
    for (let k = 0; k < BANK_WIDEST && x > 0 && x < map.w - 1 && heightAt(x, y) > BASIN_TOP; k++) x += inland;
    return x + inland;
  }

  /** True where a flood channel cuts the bank in this row: the land at the water's edge is low. */
  const channelRow = (y: number): boolean => heightAt(bankAt(y), y) <= BASIN_TOP;

  /**
   * A canal that leaves the flood channel in row `yc` and runs along the valley just inside the bank's
   * foot as far as row `y1`, or the next channel. The fields there are the highest of the basin and the
   * first a lean flood misses: the canal carries them water whenever the channel has any.
   */
  function canalAlongFields(yc: number, y1: number): number[] {
    const tiles: number[] = [];
    const step = y1 >= yc ? 1 : -1;
    let x = bankFoot(yc + step);
    // Beside the bank the channel runs straight; if it has turned aside here, one tile joins the canal to it.
    if (heightAt(x, yc) > CHANNEL_TOP) tiles.push(...line(x, yc, 1, 0, 1));
    for (let y = yc + step; y !== y1 + step; y += step) {
      if (y < 1 || y >= map.h - 1 || channelRow(y)) break;
      const target = bankFoot(y);
      // Each row is joined to the one before it, so that the water has an unbroken way.
      const run = line(Math.min(x, target), y, 1, 0, Math.abs(target - x) + 1);
      if (run.length < Math.abs(target - x) + 1) break;
      for (const i of run) if (!tiles.includes(i)) tiles.push(i);
      x = target;
    }
    return tiles;
  }

  /**
   * A dike along the foot of the bank's slope behind the homes south of the workshops, turned in to the
   * crest at both ends. When a high flood fills the basin it keeps the water off the street behind the
   * homes, and its top is a dry path. Decided on the first day, so that the street leaves its ends free.
   */
  function dikeBehindHomes(y0: number, y1: number): number[] {
    const free = (i: number): boolean =>
      map.bld[i] === 0 && map.feature[i] === Feature.None && map.plan[i] === Feature.None;
    let run: number[] = [];
    let best: number[] = [];
    const close = (): void => {
      if (run.length > best.length) best = run;
      run = [];
    };
    for (let y = y0; y <= y1; y++) {
      const street = behindCrest(y);
      const i = street === null ? -1 : y * map.w + street + inland;
      if (street === null || !free(i) || heightAt(street + inland, y) <= BASIN_TOP) close();
      else run.push(i);
    }
    close();
    if (best.length < 4) return [];
    const ends = [best[0] - inland, best[best.length - 1] - inland];
    return ends.every(free) ? [...ends, ...best] : [];
  }
  /** The tiles of the dike, its two ends first. */
  const dikePlan: number[] = dikeBehindHomes(
    Math.floor(centre.y) + WORKS_ROWS + 1,
    Math.floor(centre.y) + WORKS_ROWS + 14,
  );

  /** The first row with a flood channel at or beyond `from`, going north (-1) or south (+1); -1 if none. */
  function channelFrom(from: number, step: number): number {
    for (let y = from; y > 1 && y < map.h - 2; y += step) if (channelRow(y)) return y;
    return -1;
  }

  /**
   * From the second year (the first year's hands are all needed for homes and food; dikes and canals
   * need no discovery), in the last weeks of the flood when hands are free: a canal from the first flood
   * channel south of the town along the high fields, then one to the north the year after, and the dike
   * behind the southern homes.
   */
  function earthworks(): void {
    if (yearOf(s.day) < 2 || seasonOf(s.day) !== 0 || dayOfYear(s.day) !== 100) return;
    const cy = Math.floor(centre.y);
    const south = deeds.canalTiles.length === 0;
    if (deeds.canalTiles.length > 60) return;
    const step = south ? 1 : -1;
    let canal: number[] = [];
    for (
      let yc = channelFrom(cy + step * 4, step);
      yc >= 0 && canal.length < 12;
      yc = channelFrom(yc + step, step)
    )
      canal = canalAlongFields(yc, yc + step * 22);
    if (canal.length < 12) return;
    if (!send({ t: 'paint', tool: 'canal', tiles: canal })) return;
    deeds.canalTiles.push(...canal);
    if (!south) return;
    const free = dikePlan.every(
      (i) => map.bld[i] === 0 && map.feature[i] === Feature.None && map.plan[i] === Feature.None,
    );
    if (dikePlan.length >= 4 && free && send({ t: 'paint', tool: 'dike', tiles: dikePlan }))
      deeds.dikeTiles = dikePlan;
  }

  // ---- the road

  /** The first rock tile inland of the town in a row: ground no building can use, but a road can. */
  function desertEdge(y: number): number {
    let x = Math.floor(desertFoot.x);
    while (x > 0 && x < map.w - 1 && map.terrain[y * map.w + x] !== Terrain.Rock) x += inland;
    return x;
  }

  /** The rows, from first to last, that the buildings of one quarter stand in; null if it has none. */
  function rowsOf(bank: boolean): [number, number] | null {
    let rows: [number, number] | null = null;
    for (const b of s.buildings) {
      if (onTownBank(b.x, b.y) !== bank || (b.x - bankAt(b.y)) * inland < 0) continue;
      rows = rows ? [Math.min(rows[0], b.y), Math.max(rows[1], b.y + b.h - 1)] : [b.y, b.y + b.h - 1];
    }
    return rows;
  }

  /** The free tiles of a road that follows `at(y)` from row to row, a little past the last building. */
  function roadAlong(rows: [number, number], at: (y: number) => number | null): number[] {
    const tiles: number[] = [];
    let from: number | null = null;
    for (let y = Math.max(1, rows[0] - ROAD_AHEAD); y <= Math.min(map.h - 2, rows[1] + ROAD_AHEAD); y++) {
      const to = at(y);
      if (to === null) {
        from = null;
        continue;
      }
      // Each row is joined to the one before it, so that the road has no break where the line bends.
      for (let x = Math.min(from ?? to, to); x <= Math.max(from ?? to, to); x++) {
        const i = y * map.w + x;
        const free = map.bld[i] === 0 && map.feature[i] === Feature.None && map.crop[i] === Crop.None;
        if (!free || map.plan[i] !== Feature.None || map.terrain[i] === Terrain.Water) continue;
        if (!dikePlan.includes(i)) tiles.push(i);
      }
      from = to;
    }
    return tiles;
  }

  /**
   * Lays two roads as the town grows. The bank street runs behind the homes on the crest, north and
   * south of the workshops, at the top of the bank's inland slope: the town is one long row beside the
   * river, and on a road a market, a shrine and a store reach twice as far. The second road follows the edge of the desert once homes stand at
   * its foot; it costs no ground that could carry a building.
   */
  function road(): void {
    if (day() % 30 !== 1) return;
    const bank = rowsOf(true);
    const desert = rowsOf(false);
    const tiles = [
      // Among the wharves and workshops the slope behind the crest is left to the gardens.
      ...(bank ? roadAlong(bank, (y) => (inWorksRows(y) ? null : behindCrest(y))) : []),
      ...(desert ? roadAlong(desert, desertEdge) : []),
    ];
    if (tiles.length > 0 && send({ t: 'paint', tool: 'road', tiles })) deeds.roadTiles += tiles.length;
  }

  // ---- the rest of a ruler's day

  function research(): void {
    const view = knowledgeView(s, ctx);
    for (const d of RESEARCH_ORDER) {
      const item = view.items.find((x) => x.id === d);
      if (!item || item.known) continue;
      if (item.ready && send({ t: 'research', d })) deeds.discoveries.push(d);
      // Points are saved for the next discovery in the list, not spent on a cheaper one further down.
      return;
    }
  }

  function minding(): void {
    for (const [type, good, most] of KEEP_AT_MOST) {
      for (const b of all(type)) {
        if (b.built < 1) continue;
        if (!b.paused && s.stock[good] > most) send({ t: 'pause', id: b.id, paused: true });
        else if (b.paused && s.stock[good] < most / 2) send({ t: 'pause', id: b.id, paused: false });
      }
    }
  }

  function trade(): void {
    if (done('dock') === 0 || day() % 30 !== 5) return;
    const orders: Command[] = [
      { t: 'order', partner: 'abu', good: 'pottery', mode: 'export', amount: 40 },
      { t: 'order', partner: 'delta', good: 'linen', mode: 'export', amount: 30 },
      { t: 'order', partner: 'delta', good: 'wood', mode: 'import', amount: 40 },
    ];
    if (count('coppersmith') > 0)
      orders.push({ t: 'order', partner: 'delta', good: 'copper', mode: 'import', amount: 12 });
    for (const order of orders) {
      if (order.t !== 'order') continue;
      const has = s.trade.orders.some((o) => o.partner === order.partner && o.good === order.good);
      if (!has && send(order)) deeds.ordersSet += 1;
    }
  }

  /** A festival in the five days at the year's end, when it costs half, if the stores can bear it. */
  function festival(): void {
    if (seasonOf(s.day) !== 3) return;
    const view = maatView(s, ctx).festival;
    if (!view.possible || hudView(s, ctx).foodDays < 90) return;
    if (send({ t: 'festival' })) deeds.festivals += 1;
  }

  /** Answers a waiting card with the first choice the stores can pay for that does not cost ma'at. */
  function cards(): void {
    const card = cardView(s, ctx);
    if (!card) return;
    const harmless = card.options.findIndex(
      (o) =>
        o.possible &&
        !o.effects.some((e) => e.key === 'line.card.maatDown' || e.key === 'line.card.peopleLeave'),
    );
    const option = harmless >= 0 ? harmless : card.options.findIndex((o) => o.possible);
    if (option >= 0 && send({ t: 'card', uid: card.uid, option })) deeds.cardsAnswered += 1;
  }

  function requests(): void {
    for (const r of requestViews(s, ctx)) {
      // The grain is handed over once the harvest is in and the town can spare it.
      if (r.state !== 'open' || r.have < r.n + 150) continue;
      if (send({ t: 'request', id: r.id })) deeds.requestsMet += 1;
    }
  }

  /** Reads the cards of homes now and then, as a player would, and digs a well where one asks for water. */
  function wellsWhereAsked(): void {
    if (day() % 10 !== 7 || all('well').some((b) => b.built < 1) || !canPay('well')) return;
    for (const b of all('house')) {
      if (b.built < 1 || buildingView(s, ctx, b.id)?.advice?.key !== 'line.adviceWater') continue;
      const well = findPlace(
        l,
        'well',
        mine({ near: { x: b.x + 1, y: b.y + 1 }, within: 4, dryBelow: SAFE }, 'well'),
      );
      if (well && send({ t: 'place', b: 'well', x: well.x, y: well.y })) return;
    }
  }

  function play(): void {
    if (s.outcome === 'lost') return;
    noteHarvest();
    road();
    build();
    fields();
    earthworks();
    research();
    minding();
    trade();
    festival();
    cards();
    requests();
    wellsWhereAsked();
  }

  return { play, deeds };
}

// ---------------------------------------------------------------- a careless player

/**
 * A player who builds homes and nothing else: no wharf, no field, no well. With `greatWork` the same
 * player also orders a tomb and calls the workers up all year, with no bread to pay them.
 */
export function carelessPlayer(l: Land, greatWork = false): () => void {
  const { s, ctx } = l;
  const town = s.buildings.find((b) => b.type === 'townCentre');
  const near: Spot = { x: (town?.x ?? 0) + 1.5, y: (town?.y ?? 0) + 1.5 };
  const began = s.day;
  return () => {
    if (s.outcome !== 'playing') return;
    const day = s.day - began;
    if (greatWork && day === 0) applyCommand(s, ctx, { t: 'callUp', mode: 'always' });
    if (greatWork && day === 30) {
      const spot = findPlace(l, 'mastaba', { near, within: 24, far: true });
      if (spot) applyCommand(s, ctx, { t: 'place', b: 'mastaba', x: spot.x, y: spot.y });
    }
    if (day % 12 !== 0 || s.buildings.filter((b) => b.type === 'house').length >= 24) return;
    const spot = findPlace(l, 'house', { near, within: 16, dryBelow: SAFE });
    if (spot) applyCommand(s, ctx, { t: 'place', b: 'house', x: spot.x, y: spot.y });
  };
}

// ---------------------------------------------------------------- the bench

/** One line of the yearly table. */
export interface YearRow {
  year: number;
  people: number;
  workers: number;
  /** Fewest days of food in store on any day of the year. */
  leastFoodDays: number;
  maat: number;
  homes: number[];
  peak: number;
  harvest: number;
  hungerDays: number;
  rank: number;
  prestige: number;
}

export interface TownRun {
  s: GameState;
  ctx: SimContext;
  player: TownPlayer;
  rows: YearRow[];
  /** Milliseconds of each `stepDay`, in order. */
  stepMs: number[];
  /** Lowest and highest ma'at seen on any day. */
  maatMin: number;
  maatMax: number;
  /** The first broken invariant, or '' if none. */
  broken: string;
}

export function homesByLevel(s: GameState): number[] {
  const homes = [0, 0, 0, 0, 0];
  for (const b of s.buildings) if (b.type === 'house' && b.built >= 1) homes[(b.level ?? 1) - 1] += 1;
  return homes;
}

/** Checks what must hold on every day of every game. Returns what is wrong, or ''. */
export function brokenInvariant(s: GameState): string {
  for (const g of GOOD_IDS) {
    if (!Number.isFinite(s.stock[g])) return `stock of ${g} is ${s.stock[g]}`;
    if (s.stock[g] < -1e-6) return `stock of ${g} is negative: ${s.stock[g]}`;
  }
  const numbers: [string, number][] = [
    ['people', s.people],
    ['homeless', s.homeless],
    ['maat', s.maat.value],
    ['maat target', s.maat.target],
    ['deben', s.trade.deben],
    ['knowledge', s.knowledge.points],
    ['workers', s.labour.workers],
    ['free workers', s.labour.free],
  ];
  for (const [name, n] of numbers) if (!Number.isFinite(n) || n < 0) return `${name} is ${n}`;
  if (s.maat.value > 100) return `maat is ${s.maat.value}`;
  if (!Number.isInteger(s.people)) return `people is ${s.people}`;
  let housed = 0;
  for (const b of s.buildings) {
    if (
      !Number.isFinite(b.hp) ||
      !Number.isFinite(b.staff) ||
      !Number.isFinite(b.built) ||
      !Number.isFinite(b.eff)
    )
      return `building ${b.id} (${b.type}) has a number that is not finite`;
    if (b.staff < 0 || b.built < 0 || b.built > 1) return `building ${b.id} (${b.type}) is out of range`;
    housed += b.type === 'house' && b.built >= 1 ? (b.people ?? 0) : 0;
  }
  return housed === s.people ? '' : `people ${s.people} but ${housed} in homes`;
}

/** Hooks for the tests that look into a run while it goes. */
export interface RunOptions {
  years: number;
  difficulty: Difficulty;
  /** Called after every day step. */
  eachDay?: (s: GameState, ctx: SimContext, day: number) => void;
  /** A game to carry on with, in place of a new one (for the test of saving and loading). */
  from?: { s: GameState; ctx: SimContext; player: TownPlayer };
}

/** Plays the scripted town and keeps the yearly table. */
export function runTown(options: RunOptions): TownRun {
  const game = options.from ?? startTown(options.difficulty);
  const { s, ctx, player } = game;
  const run: TownRun = { s, ctx, player, rows: [], stepMs: [], maatMin: 100, maatMax: 0, broken: '' };
  let leastFoodDays = Number.POSITIVE_INFINITY;
  const lastDay = options.years * K.daysPerYear - 1;
  for (let day = 0; s.day < lastDay; day++) {
    player.play();
    const t0 = performance.now();
    stepDay(s, ctx);
    run.stepMs.push(performance.now() - t0);
    s.fx.length = 0;
    if (!run.broken) run.broken = brokenInvariant(s) && `day ${s.day}: ${brokenInvariant(s)}`;
    run.maatMin = Math.min(run.maatMin, s.maat.value);
    run.maatMax = Math.max(run.maatMax, s.maat.value);
    leastFoodDays = Math.min(leastFoodDays, hudView(s, ctx).foodDays);
    options.eachDay?.(s, ctx, day);
    if (dayOfYear(s.day) !== K.daysPerYear - 1) continue;
    run.rows.push({
      year: yearOf(s.day),
      people: s.people,
      workers: s.labour.workers,
      leastFoodDays: Math.round(leastFoodDays),
      maat: Math.round(s.maat.value),
      homes: homesByLevel(s),
      peak: s.flood.peak,
      harvest: Math.round(s.stats.harvestThisYear),
      hungerDays: s.stats.hungerDaysThisYear,
      rank: rankOf(s, ctx),
      prestige: prestigeOf(s, ctx),
    });
    leastFoodDays = Number.POSITIVE_INFINITY;
  }
  return run;
}

export function startTown(difficulty: Difficulty): { s: GameState; ctx: SimContext; player: TownPlayer } {
  const { state: s, ctx } = newGame(TOWN_CONTENT, 'dev', difficulty);
  return { s, ctx, player: townPlayer({ s, ctx }) };
}

/** The yearly table as text, for the test output and the notes. */
export function yearTable(rows: YearRow[]): string {
  const head =
    'year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days';
  const lines = rows.map((r) =>
    [
      String(r.year).padStart(4),
      String(r.people).padStart(6),
      String(r.workers).padStart(7),
      String(r.leastFoodDays).padStart(17),
      String(r.maat).padStart(4),
      r.homes.join(' ').padStart(17),
      r.peak.toFixed(1).padStart(6),
      String(r.harvest).padStart(7),
      String(r.hungerDays).padStart(11),
    ].join('  '),
  );
  return [head, ...lines].join('\n');
}
