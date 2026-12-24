// SPDX-License-Identifier: GPL-3.0-or-later
//
// A scripted player who grows the settlement of the development mission from a village into a town,
// and the bench the whole-game tests run it on. The player uses commands and views only, as a person
// does, and touches every system of the core: homes, three kinds of food, stores, water, crafts, a
// shrine, a market, earthworks, discoveries, trade by river, a festival, decision cards, a request
// from the Residence and a great work.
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
  type Difficulty,
  type DiscoveryId,
  Feature,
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
}

/** Ground that a flood of 19 cubits leaves dry: safe in all but the rarest years. Homes go there. */
const SAFE = 19;
/** Workshops and gardens make do with ground a cubit lower, at the edge of the black land. */
const FAIRLY_SAFE = 18;

/** True if the footprint keeps clear of roads and fields, and no building touches it, corners included. */
function standsClear(l: Land, x: number, y: number, w: number, h: number, overFields = false): boolean {
  const map = l.s.map;
  for (let ty = y - 1; ty <= y + h; ty++) {
    for (let tx = x - 1; tx <= x + w; tx++) {
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) continue;
      const i = ty * map.w + tx;
      const inside = tx >= x && tx < x + w && ty >= y && ty < y + h;
      const taken = map.feature[i] === Feature.Road || (!overFields && map.crop[i] !== Crop.None);
      if (inside ? taken : map.bld[i] !== 0) return false;
    }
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
      if (!standsClear(l, x, y, def.w, def.h, where.overFields)) continue;
      if (where.dryBelow && !staysDry(l, x, y, def.w, def.h, where.dryBelow)) continue;
      if (type !== 'quarry' && x + def.w <= s.map.w && y + def.h <= s.map.h && coversStone(l, x, y, def.w, def.h))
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
  refused: Partial<Record<string, number>>;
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
}

const RESEARCH_ORDER: readonly DiscoveryId[] = [
  'basinIrrigation',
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
  ['coppersmith', 'tools', 12],
];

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
    refused: {},
  };
  /** Which side of the river the town stands on: +1 east, -1 west. Dry ground lies away from the river. */
  const inland = riverSide();
  const hub: Spot = { x: centre.x + inland * 7, y: centre.y };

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
    if (!verdict.ok) deeds.refused[`${cmd.t}:${verdict.why}`] = (deeds.refused[`${cmd.t}:${verdict.why}`] ?? 0) + 1;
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

  const nearCentre = (within = 10): Where => ({ near: centre, within, dryBelow: FAIRLY_SAFE });
  const nearHub = (within = 16): Where => ({ near: hub, within, dryBelow: FAIRLY_SAFE });
  const onBank = (): Where => ({ near: centre, within: 14, overFields: true });
  const inDesert = (): Where => ({ near: { x: hub.x + inland * 4, y: hub.y }, within: 14, far: true });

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
  const homesWanted = (): number => {
    const hud = hudView(s, ctx);
    // Room for newcomers only while the stores can feed them.
    const room = hud.foodDays > 90 ? 14 : hud.foodDays > 50 ? 6 : 0;
    return Math.min(46, Math.ceil((people() + room) / 4.5));
  };
  /** The first home that has no source of this kind within reach, if any. */
  const homeWithout = (id: 'market' | 'shrine'): Building | undefined =>
    all('house').find((b) => b.built >= 1 && !inReach(ctx, id, reachOfBuilding(s, ctx, b, id)));
  const byHomeWithout = (id: 'market' | 'shrine') => (): Where => {
    const home = homeWithout(id) ?? town;
    return { near: { x: home.x + 1, y: home.y + 1 }, within: 10, dryBelow: FAIRLY_SAFE };
  };
  /** More fishing wharves as the town grows, and one more when the stores run low. */
  const fisheriesWanted = (): number =>
    1 + Math.floor(people() / 60) + (people() > 40 && hudView(s, ctx).foodDays < 100 ? 1 : 0);
  const wants: Want[] = [
    { type: 'fishery', n: fisheriesWanted, where: onBank },
    { type: 'reedCutter', n: () => 1, where: onBank },
    { type: 'brickyard', n: () => 1, where: onBank },
    { type: 'granary', n: () => (day() > 20 ? 1 : 0), where: () => nearCentre() },
    { type: 'house', n: homesWanted, where: () => ({ near: hub, within: 24, dryBelow: SAFE, water: true }) },
    { type: 'woodcutter', n: () => (done('granary') > 0 ? 1 : 0), where: () => ({ near: centre, within: 24, dryBelow: FAIRLY_SAFE, far: true }) },
    { type: 'storehouse', n: () => (done('granary') > 0 ? 1 : 0) + (people() > 150 ? 1 : 0), where: () => nearHub() },
    { type: 'potter', n: () => (done('storehouse') > 0 ? 1 : 0), where: () => nearHub() },
    {
      type: 'garden',
      n: () => (done('granary') > 0 ? 1 : 0) + (people() > 60 ? 1 : 0) + (people() > 110 ? 1 : 0) + (people() > 160 ? 1 : 0),
      where: () => ({ near: centre, within: 14, dryBelow: FAIRLY_SAFE }),
    },
    { type: 'market', n: () => done('market') + (people() > 40 && homeWithout('market') ? 1 : 0), where: byHomeWithout('market') },
    { type: 'shrine', n: () => (people() > 55 ? Math.max(1, done('shrine') + (homeWithout('shrine') ? 1 : 0)) : 0), where: byHomeWithout('shrine') },
    { type: 'granary', n: () => 1 + (people() > 70 ? 1 : 0) + (people() > 130 ? 1 : 0) + (people() > 190 ? 1 : 0), where: () => ({ near: farFields(), within: 8, dryBelow: SAFE, far: true }) },
    { type: 'weaver', n: () => (done('shrine') > 0 ? 1 : 0), where: () => nearHub() },
    { type: 'bakery', n: () => (done('shrine') > 0 ? 1 : 0) + (count('mastaba') > 0 ? 1 : 0), where: () => nearHub() },
    { type: 'cemetery', n: () => (rankOf(s, ctx) >= 1 ? 1 : 0), where: inDesert },
    { type: 'court', n: () => (rankOf(s, ctx) >= 1 && done('bakery') > 0 ? 1 : 0), where: () => nearHub() },
    { type: 'dock', n: () => (done('bakery') > 0 ? 1 : 0), where: onBank },
    { type: 'papyrusMaker', n: () => (done('dock') > 0 ? 1 : 0), where: () => nearHub() },
    { type: 'scribes', n: () => (knows('recordKeeping') && s.stock.papyrus >= 2 ? 1 : 0), where: () => nearHub() },
    { type: 'mastaba', n: () => (done('court') > 0 && s.stock.rations > 30 ? 1 : 0), where: inDesert },
    { type: 'school', n: () => (knows('recordKeeping') && rankOf(s, ctx) >= 2 ? 1 : 0), where: () => nearHub() },
    { type: 'coppersmith', n: () => (knows('copperTools') && done('dock') > 0 ? 1 : 0), where: () => nearHub() },
    { type: 'quarry', n: () => (knows('stoneMasonry') ? 1 : 0), where: () => ({ near: hub, within: 24, far: true }) },
    { type: 'nilometer', n: () => (knows('nilometer') ? 1 : 0), where: onBank },
  ];

  /** Digs a well where the next homes should stand but water is out of reach. */
  function wellForHomes(): void {
    if (all('well').some((b) => b.built < 1) || !canPay('well')) return;
    // Rings of spots round the hub, nearest first: the first that has no water gets the well.
    for (let ring = 0; ring <= 12; ring += 3) {
      for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [1, 0], [1, -1], [1, 1], [-1, 0]] as const) {
        const near = { x: hub.x + dx * ring * inland, y: hub.y + dy * ring };
        const spot = findPlace(l, 'house', { near, within: 2, dryBelow: SAFE });
        if (!spot || tileView(s, ctx, spot.x, spot.y)?.waterInReach) continue;
        const well = findPlace(l, 'well', { near: { x: spot.x + 2.5, y: spot.y + 1 }, within: 3, dryBelow: SAFE });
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
        if (map.terrain[i] === Terrain.Soil && free && staysDry(l, tx, ty, 1, 1, FAIRLY_SAFE)) room += 1;
      }
    }
    return room;
  }

  /**
   * Gardens must stand close to water, and the bank is under water for a third of the year. So the
   * player digs a well at the dry edge of the black land and plants the gardens round it.
   */
  function wellForGardens(): void {
    if (all('well').some((b) => b.built < 1) || !canPay('well')) return;
    let best: Spot | null = null;
    let bestScore = 0;
    for (let y = Math.floor(centre.y) - 16; y <= Math.floor(centre.y) + 16; y++) {
      for (let x = Math.floor(centre.x) - 10; x <= Math.floor(centre.x) + 10; x++) {
        if (x < 0 || y < 0 || x >= map.w || y >= map.h || !staysDry(l, x, y, 1, 1, FAIRLY_SAFE)) continue;
        if (!checkPlacement(s, ctx, 'well', x, y).ok) continue;
        const score = gardenRoom(x, y) - (Math.abs(x - centre.x) + Math.abs(y - centre.y)) / 4;
        if (score > bestScore && gardenRoom(x, y) >= 12) {
          best = { x, y };
          bestScore = score;
        }
      }
    }
    if (best) send({ t: 'place', b: 'well', x: best.x, y: best.y });
  }

  function build(): void {
    let open = sites();
    for (const want of wants) {
      if (open >= SITES_AT_ONCE) return;
      if (count(want.type) >= want.n() || !canPay(want.type)) continue;
      // One site of a kind at a time, so that a shortage of builders shows in one place.
      if (all(want.type).some((b) => b.built < 1)) continue;
      const spot = findPlace(l, want.type, want.where());
      if (!spot) {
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

  function fieldsOf(crop: number): number {
    let n = 0;
    for (const c of map.crop) if (c === crop) n += 1;
    return n;
  }

  /** Marks out more fields as the town grows: grain for bread and beer as well as for the table. */
  function fields(): void {
    if (day() % 15 !== 2 || count('reedCutter') === 0) return;
    const grainWanted = Math.min(460, Math.round(60 + people() * 1.7));
    const more = grainWanted - fieldsOf(Crop.Grain);
    if (more >= 10) send({ t: 'paint', tool: 'grain', tiles: freeFieldTiles(more, 15) });
    const flaxWanted = count('weaver') > 0 ? 36 : 0;
    const moreFlax = flaxWanted - fieldsOf(Crop.Flax);
    if (moreFlax > 0) send({ t: 'paint', tool: 'flax', tiles: freeFieldTiles(moreFlax, 14) });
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

  /** The first land tile inland of the river in a row. */
  function bankAt(y: number): number {
    let x = Math.floor(centre.x);
    while (x > 0 && x < map.w - 1 && map.terrain[y * map.w + x] !== Terrain.Water) x -= inland;
    return x + inland;
  }

  /**
   * A canal that leaves the river at row `y0` and then runs along the valley, three tiles inland of
   * the bank, as far as row `y1`: in a lean year it carries water to the fields on either side of it.
   */
  function canalAlongFields(y0: number, y1: number): number[] {
    const tiles: number[] = [];
    const step = y1 >= y0 ? 1 : -1;
    let x = bankAt(y0);
    for (let y = y0; y !== y1 + step; y += step) {
      if (y < 1 || y >= map.h - 1) break;
      const target = bankAt(y) + inland * 3;
      // Each row is joined to the one before it, so that the water has an unbroken way.
      const run = line(Math.min(x, target), y, 1, 0, Math.abs(target - x) + 1);
      if (run.length < Math.abs(target - x) + 1) break;
      for (const i of run) if (!tiles.includes(i)) tiles.push(i);
      x = target;
    }
    return tiles;
  }

  /**
   * Once basin irrigation is known, in the last weeks of the flood when hands are free: a canal
   * through the fields south of the town, then one to the north the year after, and a dike on the
   * upper edge of the southern fields, between the flood and the dry ground.
   */
  function earthworks(): void {
    if (!knows('basinIrrigation') || seasonOf(s.day) !== 0 || dayOfYear(s.day) !== 100) return;
    const cy = Math.floor(centre.y);
    const south = deeds.canalTiles.length === 0;
    const canal = south ? canalAlongFields(cy + 6, cy + 30) : canalAlongFields(cy - 6, cy - 26);
    if (deeds.canalTiles.length > 60 || canal.length < 4) return;
    if (!send({ t: 'paint', tool: 'canal', tiles: canal })) return;
    deeds.canalTiles.push(...canal);
    if (!south) return;
    const dike = line(bankAt(cy + 9) + inland * 6, cy + 7, 0, 1, 9).filter((i) => !canal.includes(i));
    if (dike.length >= 4 && send({ t: 'paint', tool: 'dike', tiles: dike })) deeds.dikeTiles = dike;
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
      (o) => o.possible && !o.effects.some((e) => e.key === 'line.card.maatDown' || e.key === 'line.card.peopleLeave'),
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
      const well = findPlace(l, 'well', { near: { x: b.x + 1, y: b.y + 1 }, within: 4, dryBelow: SAFE });
      if (well && send({ t: 'place', b: 'well', x: well.x, y: well.y })) return;
    }
  }

  function play(): void {
    if (s.outcome === 'lost') return;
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
    if (!Number.isFinite(b.hp) || !Number.isFinite(b.staff) || !Number.isFinite(b.built) || !Number.isFinite(b.eff))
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
  const head = 'year  people  workers  food days (least)  maat  homes by rank 1-5   flood  harvest  hunger days';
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
