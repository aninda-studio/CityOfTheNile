// SPDX-License-Identifier: GPL-3.0-or-later
//
// The test scene for the map renderer: a short stretch of valley that holds one of everything the
// renderer has to draw, so that a single screenshot shows whether layering, sorting and the lenses
// are right. It is development scaffolding: the shipped game never loads it.
//
// The land is the game's own: it comes from the map generator (`generateLand`), with the river bank as
// the highest ground of the plain, the basin behind it, flood channels, back marsh and rises. What
// stands on it is laid out by hand for one seed, directly from the state's building blocks rather than
// by playing the simulation, so it does not depend on which rules are finished, and it is the same
// every time. It is not a reachable game position: every crop stage and every great work stand side by
// side on one day. The river quarter of the town stands on the settlement's mound and the bank; the
// older quarter stands at the desert's foot round its well; the fields lie in the basin.
//
// The same valley can also be shown as it would look in each season, with the great works at a chosen
// point: that is the showcase the pictures in docs/media are taken from (see `Scene`). And `land` can
// ask for a bare generated valley instead (the development mission's, or a wide one), with nothing on
// it but the first town centre and fields: that is what the ground art is judged on.
import { CONTENT, missionById } from '../content';
import { K, QC } from '../core/constants';
import { daysToRipe } from '../core/farming';
import { floodReachAt } from '../core/flood';
import { Band, findStartSite, generateLand, type Land } from '../core/mapgen';
import { emptyState, makeBuilding, makeContext } from '../core/state';
import {
  type Building,
  type BuildingId,
  Crop,
  type CropId,
  CropStage,
  type CropStageId,
  Feature,
  type FeatureId,
  type GameState,
  type MapGenParams,
  type MapState,
  REACH_IDS,
  type ReachId,
  type SimContext,
  Terrain,
} from '../core/types';

export const FIXTURE_W = 54;
export const FIXTURE_H = 64;

/**
 * The generator's parameters for the test scene, and its seed. Everything below is laid out for the
 * land this seed gives: west to east rock, sand to column 13 or 14, the basin, the bank (its crest on
 * columns 24 and 25), the river on columns 26 to 30, the east bank, the east basin, sand and rock. The
 * settlement's mound stands on the west bank on rows 30 to 38. If the generator changes, `add` throws
 * at the first building that no longer fits.
 */
const FIXTURE_LAND: MapGenParams = {
  w: FIXTURE_W,
  h: FIXTURE_H,
  riverAt: 0.528,
  riverWidth: 5,
  meander: 0.15,
  plainWest: 12,
  plainEast: 10,
  desertWest: 8,
  desertEast: 8,
  marsh: 0.4,
  mounds: 3,
  trees: 5,
  limestone: 2,
  granite: 2,
  shape: 'valley',
};
const FIXTURE_SEED = 91;

/**
 * Which part of the year the valley is shown in. `test` is the renderer's own scene: a middling flood
 * with every crop stage side by side behind the dike. The others are the valley as a player would see
 * it: under the flood (Akhet), green (Peret), at harvest (Shemu), and dried out before the next flood.
 */
export type SceneSeason = 'test' | 'flood' | 'growing' | 'harvest' | 'dry';

/**
 * Which land is shown: `town` is the test scene; `dev` is the development mission's valley and `wide`
 * a valley with plains 22 and 16 tiles wide, both bare but for the first town centre and fields.
 */
export type SceneLand = 'town' | 'dev' | 'wide';

export interface Scene {
  season: SceneSeason;
  /** Share of every great work that is done, 0 to 1; null leaves each at its own point. */
  works: number | null;
  land: SceneLand;
}

const TEST_SCENE: Scene = { season: 'test', works: null, land: 'town' };

/** The flood stands at this height (cubits) on the bare valleys: an ordinary flood. */
const VALLEY_FLOOD = 15;

/** What a season sets: the river's height in cubits (0 keeps it in its bed), the day, the soil's moisture. */
interface SeasonLook {
  flood: number;
  day: number;
  /** Moisture of soil the water does not cover, lowest and highest. */
  wet: readonly [number, number];
  farmHands: number;
}

const SEASONS: Record<SceneSeason, SeasonLook> = {
  // A middling flood, part of the way up the plain.
  test: { flood: 14.5, day: 60, wet: [10, 45], farmHands: 24 },
  flood: { flood: 15.5, day: 70, wet: [10, 45], farmHands: 0 },
  growing: { flood: 0, day: 185, wet: [62, 92], farmHands: 18 },
  harvest: { flood: 0, day: 262, wet: [12, 40], farmHands: 40 },
  dry: { flood: 0, day: 340, wet: [0, 14], farmHands: 4 },
};

/** Ground the flood has not covered this year keeps little moisture: the bank, the rises, the mound. */
const HIGH_WET: readonly [number, number] = [2, 16];
/** Soil at or above this height (quarter cubits) is the bank's slope or higher: an ordinary flood misses it. */
const HIGH_QC = 61;

const UNREACHED = 65535;

/** Stateless scatter in [0, 1) for a tile. */
function noise(x: number, y: number, salt = 0): number {
  let h = Math.imul(x + 11, 0x27d4eb2d) ^ Math.imul(y + 7, 0x165667b1) ^ Math.imul(salt + 3, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/**
 * Scatter that changes slowly from tile to tile, in [0, 1): the values at the corners of squares
 * `cell` tiles wide, blended between. Soil is richer and damper in broad patches, not tile by tile.
 */
function patchy(x: number, y: number, salt: number, cell = 5): number {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const u = ease(x / cell - gx);
  const v = ease(y / cell - gy);
  const top = noise(gx, gy, salt) * (1 - u) + noise(gx + 1, gy, salt) * u;
  const bottom = noise(gx, gy + 1, salt) * (1 - u) + noise(gx + 1, gy + 1, salt) * u;
  return top * (1 - v) + bottom * v;
}

const cubits = (c: number): number => Math.max(0, Math.min(255, Math.round(c * QC)));

// ---------------------------------------------------------------- the land

/** Sets a feature on about `share` of the bare tiles of a block that carry one of the given terrains. */
function scatter(
  map: MapState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  feature: FeatureId,
  terrains: readonly number[],
  share: number,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * map.w + x;
      if (!terrains.includes(map.terrain[i] ?? -1) || map.feature[i]) continue;
      if (noise(x, y, feature) < share) map.feature[i] = feature;
    }
  }
}

/** Turns a block into bare rock, as where the desert floor has worn down to the stone. */
function outcrop(map: MapState, x0: number, y0: number, x1: number, y1: number): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * map.w + x;
      map.terrain[i] = Terrain.Rock;
      map.elev[i] = cubits(30 + noise(x, y));
    }
  }
}

/** The generated valley of the test scene, with the stone and the trees the scene needs added by hand. */
function shapeLand(): Land {
  const land = generateLand(FIXTURE_LAND, FIXTURE_SEED);
  const map = land.map;
  // Stone for the western quarry, and granite and limestone wherever the generator put none.
  outcrop(map, 7, 23, 11, 27);
  scatter(map, 7, 24, 11, 27, Feature.Limestone, [Terrain.Rock], 0.8);
  scatter(map, 0, 35, 3, 38, Feature.Granite, [Terrain.Rock], 0.7);
  scatter(map, 51, 19, 53, 24, Feature.Limestone, [Terrain.Rock], 0.6);
  // A grove for the woodcutter on the desert margin.
  scatter(map, 6, 60, 8, 63, Feature.Trees, [Terrain.Sand], 0.8);
  return land;
}

/** A straight run of road, canal or dike; `plan` leaves it as work still to be done. */
function line(
  map: MapState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  feature: FeatureId,
  plan = false,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * map.w + x;
      if (map.terrain[i] === Terrain.Water || map.bld[i]) continue;
      if (plan) {
        const work = feature === Feature.Dike ? K.dikeWork : K.canalWork;
        map.plan[i] = feature;
        map.planWork[i] = Math.round(work * 10 * (0.3 + 0.7 * noise(x, y, 5)));
        continue;
      }
      map.feature[i] = feature;
      map.crop[i] = Crop.None;
      if (feature === Feature.Dike) map.dikeHp[i] = 100;
    }
  }
}

function layEarthworks(map: MapState): void {
  // Roads: the spine of the desert quarter and its two cross streets. The first runs on as a causeway
  // across the basin to the quay on the mound; a path follows the bank's slope south to the ferry.
  line(map, 13, 13, 13, 62, Feature.Road);
  line(map, 6, 39, 25, 39, Feature.Road);
  line(map, 6, 49, 14, 49, Feature.Road);
  line(map, 25, 30, 25, 38, Feature.Road);
  line(map, 23, 40, 23, 45, Feature.Road);
  // The east bank: a causeway from the ferry across the basin, and a road along the desert's foot.
  line(map, 32, 45, 41, 45, Feature.Road);
  line(map, 41, 27, 41, 44, Feature.Road);
  // A finished canal cut through the bank into the basin, and its planned northward arm.
  line(map, 15, 19, 25, 19, Feature.Canal);
  line(map, 18, 14, 18, 18, Feature.Canal, true);
  // A finished dike round the southern basin, one stretch of it in poor repair, and a planned one.
  // It keeps to the basin's own soil: over the reeds north of it, which lie a cubit lower, the same
  // bank would be overtopped by the test scene's flood.
  line(map, 14, 51, 22, 51, Feature.Dike);
  line(map, 22, 52, 22, 63, Feature.Dike);
  for (let y = 57; y <= 58; y++) map.dikeHp[y * map.w + 22] = 40;
  line(map, 16, 24, 20, 24, Feature.Dike, true);
}

/** Marks the basin's soil inside a block as fields of one crop at one stage. */
function sow(
  { map, band }: Land,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  crop: CropId,
  stage: CropStageId,
  age: number,
): void {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * map.w + x;
      if (band[i] !== Band.Basin || map.terrain[i] !== Terrain.Soil) continue;
      if (map.feature[i] || map.plan[i] || map.bld[i]) continue;
      map.crop[i] = crop;
      map.cropStage[i] = stage;
      map.cropAge[i] = age;
      map.cropYield[i] = stage === CropStage.Empty || stage === CropStage.Stubble ? 0 : 40;
    }
  }
}

function layFields(land: Land): void {
  const { Grain, Flax } = Crop;
  // The open basins: last year's stubble, and bare where the water stands.
  sow(land, 16, 0, 21, 11, Grain, CropStage.Stubble, 0);
  sow(land, 35, 0, 41, 11, Flax, CropStage.Stubble, 0);
  sow(land, 35, 52, 40, 59, Grain, CropStage.Stubble, 0);
  // Behind the dike every stage stands side by side: grain to the west, flax to the east.
  const rows: readonly [number, number, CropStageId, number][] = [
    [52, 52, CropStage.Empty, 0],
    [53, 55, CropStage.Sown, 2],
    [56, 58, CropStage.Growing, 45],
    [59, 61, CropStage.Ripe, 110],
    [62, 63, CropStage.Stubble, 0],
  ];
  for (const [y0, y1, stage, age] of rows) {
    sow(land, 14, y0, 17, y1, Grain, stage, age);
    sow(land, 18, y0, 21, y1, Flax, stage, age);
  }
}

/**
 * The fields of the showcase: the same blocks of grain and flax in every season, at the stage the
 * season brings. `late` blocks were sown last, so they are the last to green and the last to be cut.
 * All of them lie in the basin; a block that reaches onto the bank or a rise is cut short there.
 */
const FIELD_BLOCKS: readonly (readonly [
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  crop: CropId,
  late: boolean,
])[] = [
  [16, 0, 21, 5, Crop.Grain, false],
  [17, 6, 21, 11, Crop.Flax, true],
  [15, 14, 21, 18, Crop.Grain, false],
  [17, 44, 21, 47, Crop.Grain, true],
  [14, 52, 17, 63, Crop.Grain, false],
  [18, 52, 21, 57, Crop.Flax, false],
  [18, 58, 21, 63, Crop.Grain, true],
  [35, 0, 38, 5, Crop.Flax, false],
  [35, 6, 40, 11, Crop.Grain, true],
  [35, 14, 40, 18, Crop.Grain, false],
  [36, 24, 40, 31, Crop.Flax, false],
  [35, 34, 40, 37, Crop.Grain, true],
  [35, 41, 40, 44, Crop.Grain, false],
  [35, 53, 39, 63, Crop.Grain, false],
];

/** Brings one block of fields to the stage the season brings. */
function sowForSeason(
  land: Land,
  season: SceneSeason,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  crop: CropId,
  late: boolean,
): void {
  if (season === 'flood' || season === 'test') sow(land, x0, y0, x1, y1, crop, CropStage.Empty, 0);
  else if (season === 'dry') sow(land, x0, y0, x1, y1, crop, CropStage.Stubble, 0);
  else if (season === 'growing') {
    // The late blocks are being sown from the north; the rest stand green.
    if (!late) sow(land, x0, y0, x1, y1, crop, CropStage.Growing, Math.round(daysToRipe(crop) * 0.65));
    else {
      const mid = Math.floor((y0 + y1) / 2);
      sow(land, x0, y0, x1, mid, crop, CropStage.Growing, 18);
      sow(land, x0, mid + 1, x1, y1, crop, CropStage.Sown, 2);
    }
  } else {
    // The early blocks are being cut from the north; the late ones still stand ripe.
    sow(land, x0, y0, x1, y1, crop, CropStage.Ripe, daysToRipe(crop) + 4);
    if (!late) sow(land, x0, y0, x1, y0 + Math.floor((y1 - y0) / 3), crop, CropStage.Stubble, 0);
  }
}

function laySeasonFields(land: Land, season: SceneSeason): void {
  for (const [x0, y0, x1, y1, crop, late] of FIELD_BLOCKS) {
    sowForSeason(land, season, x0, y0, x1, y1, crop, late);
  }
}

/** Side of a block of fields on a bare valley, in tiles, with one tile of untilled ground between blocks. */
const BLOCK_W = 7;
const BLOCK_H = 6;

/**
 * Fields for a bare generated valley: blocks of grain and flax over about two thirds of the basin,
 * the rest left fallow, so that the pictures show both tilled and open black land.
 */
function layValleyFields(land: Land, season: SceneSeason): void {
  const map = land.map;
  for (let by = 0; by * BLOCK_H < map.h; by++) {
    for (let bx = 0; bx * BLOCK_W < map.w; bx++) {
      const pick = noise(bx, by, 31);
      if (pick < 0.34) continue;
      const x0 = bx * BLOCK_W + 1;
      const y0 = by * BLOCK_H + 1;
      const crop = pick < 0.78 ? Crop.Grain : Crop.Flax;
      sowForSeason(land, season, x0, y0, x0 + BLOCK_W - 2, y0 + BLOCK_H - 2, crop, noise(bx, by, 32) < 0.3);
    }
  }
}

/**
 * Soil the water does not stand on: the basin as damp as the season leaves it, and the ground an
 * ordinary flood never covers (the bank, the rises, the mound) no damper than rain and dew leave it.
 */
function seasonSoil(map: MapState, look: SeasonLook): void {
  for (let i = 0; i < map.terrain.length; i++) {
    if (map.terrain[i] !== Terrain.Soil) continue;
    const x = i % map.w;
    const y = (i - x) / map.w;
    const high = (map.elev[i] ?? 0) >= HIGH_QC;
    const lo = high ? Math.min(look.wet[0], HIGH_WET[0]) : look.wet[0];
    const hi = high ? Math.min(look.wet[1], HIGH_WET[1]) : look.wet[1];
    map.wet[i] = lo + Math.floor(patchy(x, y, 2) * (hi - lo));
  }
}

/** Lets the river out over the plain to `level` cubits, and leaves the ground as a flood leaves it. */
function flood(map: MapState, look: SeasonLook, level: number): void {
  seasonSoil(map, look);
  // The roads, canals and dikes were laid after the generator last looked at the land.
  map.rev++;
  const covered = level > 0 ? floodReachAt(map, level) : null;
  for (let i = 0; i < map.water.length; i++) {
    const wet = map.terrain[i] === Terrain.Water || covered?.[i] === 1;
    map.water[i] = wet ? 1 : 0;
    if (!wet || map.terrain[i] === Terrain.Water) continue;
    map.floodDays[i] = 20;
    map.wet[i] = 100;
    // A standing crop that goes under is lost (technical design 5.1).
    if (map.crop[i]) map.cropStage[i] = CropStage.Empty;
  }
  seepFromCanals(map);
}

function seepFromCanals(map: MapState): void {
  for (let i = 0; i < map.feature.length; i++) {
    if (map.feature[i] !== Feature.Canal || !map.water[i]) continue;
    const cx = i % map.w;
    const cy = (i - cx) / map.w;
    for (let y = cy - K.canalSeep; y <= cy + K.canalSeep; y++) {
      for (let x = cx - K.canalSeep; x <= cx + K.canalSeep; x++) {
        if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
        const j = y * map.w + x;
        if (map.terrain[j] === Terrain.Soil) map.wet[j] = Math.max(map.wet[j] ?? 0, 80);
      }
    }
  }
}

// ---------------------------------------------------------------- the buildings

/** Stands a building on the map. Throws if it does not fit, so that a slip in the layout is caught at once. */
function add(s: GameState, type: BuildingId, x: number, y: number, patch: Partial<Building> = {}): Building {
  const map = s.map;
  const def = CONTENT.buildings[type];
  const b = makeBuilding(CONTENT, s.nextId++, type, x, y);
  b.built = 1;
  b.paid = true;
  b.active = true;
  b.staff = def.jobs;
  b.eff = 1;
  Object.assign(b, patch);
  if (b.built < 1) {
    b.active = false;
    b.staff = 0;
    b.eff = 0;
  }
  if (b.level !== undefined) b.people = CONTENT.houseLevels[b.level - 1]?.capacity ?? 0;
  for (let ty = y; ty < y + def.h; ty++) {
    for (let tx = x; tx < x + def.w; tx++) {
      const i = ty * map.w + tx;
      const off = tx < 0 || ty < 0 || tx >= map.w || ty >= map.h;
      if (off || map.terrain[i] === Terrain.Water || map.bld[i] || map.plan[i]) {
        throw new Error(`Fixture: ${type} does not fit at ${x}, ${y} (tile ${tx}, ${ty}).`);
      }
      map.bld[i] = b.id;
      map.feature[i] = Feature.None;
      map.crop[i] = Crop.None;
    }
  }
  s.buildings.push(b);
  return b;
}

/**
 * Stands a building on the river bank at row `y`, as close to the water as its footprint allows.
 * `dry` keeps it off the marsh as well, for workplaces that stand beside the reeds rather than in them.
 */
function addOnBank(
  s: GameState,
  type: BuildingId,
  y: number,
  west: boolean,
  patch: Partial<Building> = {},
  dry = false,
): Building {
  const map = s.map;
  const def = CONTENT.buildings[type];
  const fits = (x: number): boolean => {
    for (let ty = y; ty < y + def.h; ty++) {
      for (let tx = x; tx < x + def.w; tx++) {
        const i = ty * map.w + tx;
        const t = map.terrain[i];
        if (t === Terrain.Water || (dry && t === Terrain.Marsh) || map.bld[i]) return false;
      }
    }
    return true;
  };
  // The river's own tiles on this row: the first run of water that is as low as the river bed.
  let lo = 0;
  while (lo < map.w && (map.terrain[y * map.w + lo] !== Terrain.Water || map.elev[y * map.w + lo])) lo++;
  let hi = lo;
  while (hi + 1 < map.w && map.terrain[y * map.w + hi + 1] === Terrain.Water) hi++;
  const step = west ? -1 : 1;
  let x = west ? lo - def.w : hi + 1;
  while (x >= 0 && x + def.w <= map.w && !fits(x)) x += step;
  return add(s, type, x, y, patch);
}

/** A great work part of the way through its stages: `share` of all its labour is done. */
function addGreatWork(s: GameState, type: BuildingId, x: number, y: number, share: number): Building {
  if (share >= 1) return add(s, type, x, y, { stage: (CONTENT.monuments[type]?.stages.length ?? 1) - 1 });
  const stages = CONTENT.monuments[type]?.stages ?? [];
  let total = 0;
  for (const st of stages) total += st.work;
  let done = share * total;
  let stage = 0;
  while (stage < stages.length - 1 && done >= (stages[stage]?.work ?? 0)) {
    done -= stages[stage]?.work ?? 0;
    stage++;
  }
  return add(s, type, x, y, {
    built: share,
    stage,
    stageWork: Math.round(done),
    active: false,
    staff: share < 1 ? Math.round((CONTENT.monuments[type]?.maxWorkers ?? 0) / 4) : 0,
  });
}

/** The eight great works, each at its own point in the test scene, or all at `works` when that is set. */
function buildGreatWorks(s: GameState, works: number | null): void {
  const at = (own: number): number => works ?? own;
  addGreatWork(s, 'pyramid', 1, 1, at(0.45));
  addGreatWork(s, 'stepPyramid', 1, 15, at(0.7));
  addGreatWork(s, 'mastaba', 9, 15, at(1));
  addGreatWork(s, 'sunTemple', 1, 24, at(0.15));
  addGreatWork(s, 'rockTomb', 49, 3, at(0.9));
  addGreatWork(s, 'greatTemple', 42, 28, at(0.55));
  addGreatWork(s, 'obelisks', 43, 39, at(0.05));
  addGreatWork(s, 'whiteWalls', 43, 42, at(0.3));
}

/**
 * The older quarter of the town, at the desert's foot round its well. In the test scene some of it is
 * damaged or still being built, so that every look is on show; `sound` leaves all of it finished and in
 * good repair but for the two homes going up.
 */
function buildDesertQuarter(s: GameState, sound: boolean): void {
  const worn = (patch: Partial<Building>): Partial<Building> => (sound ? {} : patch);
  // The desert edge north of the town: burial ground, quarry, hunters, a guard for the tombs.
  add(s, 'cemetery', 10, 19);
  add(s, 'quarry', 8, 24);
  add(s, 'huntersCamp', 8, 29);
  add(s, 'guardPost', 12, 29);
  // Homes of the lower ranks in one row, poorest to the west.
  add(s, 'house', 6, 32, { level: 1 });
  add(s, 'house', 9, 32, { level: 2 });
  add(s, 'house', 11, 32, { level: 3 });
  // Between the two cross streets.
  add(s, 'storehouse', 6, 35);
  add(s, 'market', 6, 40);
  add(s, 'bakery', 8, 40);
  add(s, 'well', 11, 40);
  add(s, 'potter', 6, 43, worn({ hp: 20 }));
  add(s, 'weaver', 8, 43, worn({ built: 0.3 }));
  add(s, 'papyrusMaker', 10, 43);
  add(s, 'school', 6, 46, worn({ built: 0.7 }));
  add(s, 'physician', 9, 46);
  add(s, 'shrine', 11, 46);
  // South of the second street: the temple, homes being built and one the flood has hurt.
  add(s, 'temple', 7, 51);
  add(s, 'house', 11, 51, { built: 0.3 });
  add(s, 'house', 11, 54, { built: 0.7 });
  add(s, 'house', 6, 57, { level: 2, ...worn({ hp: 45 }) });
  add(s, 'house', 8, 57, { level: 2 });
  add(s, 'house', 10, 57, { level: 3 });
  add(s, 'woodcutter', 10, 60);
}

/**
 * The river quarter: the town centre, the granary and the better homes on the settlement's mound, the
 * highest ground beside the river, and workshops on the crest of the bank south of it.
 */
function buildRiverQuarter(s: GameState, sound: boolean): void {
  add(s, 'house', 20, 30, { level: 5 });
  add(s, 'townCentre', 22, 31);
  add(s, 'house', 20, 32, { level: 4 });
  add(s, 'court', 19, 34, sound ? {} : { hp: 45 });
  add(s, 'granary', 22, 34);
  add(s, 'scribes', 20, 36);
  add(s, 'goldsmith', 22, 37);
  add(s, 'coppersmith', 24, 40);
  add(s, 'expeditionOffice', 23, 46);
}

function buildCountry(s: GameState, sound: boolean): void {
  // In the basin, by the canal.
  add(s, 'dateGrove', 15, 20, { timer: 800 });
  add(s, 'garden', 18, 20);
  add(s, 'shaduf', 21, 20);
  add(s, 'pasture', 17, 27);
  // Huts on the rises.
  add(s, 'house', 19, 41, { level: 1 });
  add(s, 'house', 34, 20, { level: 1 });
  add(s, 'house', 35, 38, { level: 1 });
  // Beside the back marsh, and along the river.
  add(s, 'reedCutter', 17, 7);
  addOnBank(s, 'brickyard', 8, true, sound ? {} : { hp: 55 });
  addOnBank(s, 'fishery', 16, true);
  addOnBank(s, 'nilometer', 21, true);
  addOnBank(s, 'dock', 28, true);
  addOnBank(s, 'ferry', 44, true);
  addOnBank(s, 'ferry', 44, false);
}

// ---------------------------------------------------------------- reach

function stepCost(map: MapState, i: number): number {
  if (map.terrain[i] === Terrain.Water || map.bld[i]) return 0;
  const dike = map.feature[i] === Feature.Dike && (map.dikeHp[i] ?? 0) > 0;
  let cost: number = K.costGround;
  if (map.feature[i] === Feature.Road || dike) cost = K.costRoad;
  else if (map.terrain[i] === Terrain.Marsh) cost = K.costMarsh;
  return map.water[i] && !dike ? cost * K.costFloodedFactor : cost;
}

/** Calls `fn` for each tile beside a footprint (not the corners) that lies on the map. */
function eachBeside(map: MapState, b: Building, fn: (i: number) => void): void {
  for (let x = b.x; x < b.x + b.w; x++) {
    if (b.y > 0) fn((b.y - 1) * map.w + x);
    if (b.y + b.h < map.h) fn((b.y + b.h) * map.w + x);
  }
  for (let y = b.y; y < b.y + b.h; y++) {
    if (b.x > 0) fn(y * map.w + b.x - 1);
    if (b.x + b.w < map.w) fn(y * map.w + b.x + b.w);
  }
}

/** Whether a land tile touches open river or a finished canal: somewhere to draw water. */
function besideWater(map: MapState, i: number): boolean {
  const x = i % map.w;
  const wet = (j: number): boolean => map.terrain[j] === Terrain.Water || map.feature[j] === Feature.Canal;
  return (
    (x > 0 && wet(i - 1)) ||
    (x < map.w - 1 && wet(i + 1)) ||
    (i >= map.w && wet(i - map.w)) ||
    (i < map.w * (map.h - 1) && wet(i + map.w))
  );
}

/**
 * Fills one distance field by the rules of the technical design, section 5.3, in their plainest form:
 * a relaxing queue over 4-neighbours, with every dock and ferry landing linked to every other.
 */
function fillReach(s: GameState, ctx: SimContext, id: ReachId): void {
  const map = s.map;
  const field = ctx.cache.reach[id];
  field.fill(UNREACHED);
  const queue: number[] = [];
  const offer = (i: number, cost: number): void => {
    if (stepCost(map, i) === 0 || cost >= (field[i] ?? 0)) return;
    field[i] = cost;
    queue.push(i);
  };
  let widest = id === 'water' ? K.waterReach : 0;
  for (const b of s.buildings) {
    for (const r of CONTENT.buildings[b.type].reach ?? [])
      if (r.id === id) widest = Math.max(widest, r.radius);
  }
  const landings = new Set<number>();
  for (const b of s.buildings) {
    if (b.built < 1) continue;
    if (b.type === 'dock' || b.type === 'ferry') eachBeside(map, b, (i) => landings.add(i));
    const radius = CONTENT.buildings[b.type].reach?.find((r) => r.id === id)?.radius;
    if (radius === undefined || !b.active) continue;
    eachBeside(map, b, (i) => offer(i, id === 'store' ? 0 : (widest - radius) * 2));
  }
  if (id === 'water') {
    for (let i = 0; i < field.length; i++) if (besideWater(map, i)) offer(i, (widest - K.waterReach) * 2);
  }
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head] as number;
    const here = field[i] ?? UNREACHED;
    const x = i % map.w;
    const go = (j: number): void => offer(j, here + stepCost(map, j));
    if (x > 0) go(i - 1);
    if (x < map.w - 1) go(i + 1);
    if (i >= map.w) go(i - map.w);
    if (i < map.w * (map.h - 1)) go(i + map.w);
    if (landings.has(i)) for (const j of landings) offer(j, here + K.ferryCost);
  }
}

// ---------------------------------------------------------------- the whole scene

/** A workplace the flood stands in does no work (technical design 5.4), unless it is built for the water. */
function idleFlooded(s: GameState): void {
  const map = s.map;
  for (const b of s.buildings) {
    if (CONTENT.buildings[b.type].floodProof || b.level !== undefined) continue;
    let wet = 0;
    for (let y = b.y; y < b.y + b.h; y++)
      for (let x = b.x; x < b.x + b.w; x++) wet += map.water[y * map.w + x] ?? 0;
    if (wet * 2 <= b.w * b.h) continue;
    b.active = false;
    b.staff = 0;
    b.eff = 0;
  }
}

function settle(s: GameState, look: SeasonLook): void {
  idleFlooded(s);
  let people = 0;
  for (const b of s.buildings) people += b.built >= 1 ? (b.people ?? 0) : 0;
  s.people = people;
  s.day = look.day;
  s.flood.peak = look.flood || SEASONS.test.flood;
  s.flood.level = look.flood || K.lowWater;
  Object.assign(s.stock, {
    grain: 420,
    fish: 60,
    vegetables: 40,
    rations: 90,
    mudbrick: 300,
    limestone: 180,
  });
  const workers = Math.floor(people * K.workerShare);
  // Hands are set so that every kind of figure has a reason to be out: the scene is for looking at.
  Object.assign(s.labour, { workers, farmHands: look.farmHands, buildHands: 16, worksHands: 80, free: 0 });
}

/** The generator's parameters for a bare valley: the development mission's, or the same made wide. */
function valleyParams(land: SceneLand): MapGenParams {
  const dev = missionById(CONTENT, 'dev').map;
  return land === 'wide' ? { ...dev, w: 76, riverAt: 0.52, plainWest: 22, plainEast: 16 } : dev;
}

/** Ends a scene: the counters that tell the renderer and the caches that the map is new, and the reach fields. */
function finish(state: GameState, look: SeasonLook): { state: GameState; ctx: SimContext } {
  const map = state.map;
  settle(state, look);
  map.rev++;
  map.waterRev++;
  map.cropRev++;
  const ctx = makeContext(CONTENT, state);
  for (const id of REACH_IDS) fillReach(state, ctx, id);
  ctx.cache.rev = map.rev;
  ctx.cache.waterRev = map.waterRev;
  ctx.cache.day = state.day;
  return { state, ctx };
}

/** A generated valley as a new game finds it, with fields in its basin and the town centre on its mound. */
function makeValley(scene: Scene): { state: GameState; ctx: SimContext } {
  const mission = missionById(CONTENT, 'dev');
  const look = SEASONS[scene.season];
  const land = generateLand(valleyParams(scene.land), mission.seed);
  const map = land.map;
  layValleyFields(land, scene.season);
  flood(map, look, Math.min(look.flood, VALLEY_FLOOD));
  const state = emptyState(mission, map, 'standard', mission.seed);
  const site = findStartSite(map);
  if (site >= 0) add(state, 'townCentre', site % map.w, Math.floor(site / map.w));
  return finish(state, look);
}

/**
 * The renderer's test scene: a generated valley of 54 by 64 tiles with one of everything on it. With a
 * `scene` the same valley is shown in one season, and the great works at one point of their building;
 * or, with `land`, a bare generated valley is shown instead.
 */
export function makeFixture(scene: Partial<Scene> = {}): { state: GameState; ctx: SimContext } {
  const full: Scene = { ...TEST_SCENE, ...scene };
  if (full.land !== 'town') return makeValley(full);
  const { season, works } = full;
  const look = SEASONS[season];
  const land = shapeLand();
  const map = land.map;
  layEarthworks(map);
  if (season === 'test') layFields(land);
  else laySeasonFields(land, season);
  flood(map, look, look.flood);
  const state = emptyState(missionById(CONTENT, 'dev'), map, 'standard', 7);
  buildGreatWorks(state, works);
  buildDesertQuarter(state, season !== 'test');
  buildRiverQuarter(state, season !== 'test');
  buildCountry(state, season !== 'test');
  return finish(state, look);
}
