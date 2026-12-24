// SPDX-License-Identifier: GPL-3.0-or-later
//
// A hand-made test scene for the map renderer: a short stretch of valley that holds one of everything
// the renderer has to draw, so that a single screenshot shows whether layering, sorting and the lenses
// are right. It is development scaffolding: the shipped game never loads it.
//
// The scene is built directly from the state's building blocks rather than by playing the simulation,
// so it does not depend on which rules are finished, and it is the same every time. It is not a
// reachable game position: every crop stage and every great work stand side by side on one day.
//
// The same valley can also be shown as it would look in each season, with the great works at a chosen
// point: that is the showcase the pictures in docs/media are taken from (see `Scene`).
import { CONTENT, missionById } from '../content';
import { K, QC } from '../core/constants';
import { floodReachAt } from '../core/flood';
import { createMap } from '../core/map';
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
  type MapState,
  REACH_IDS,
  type ReachId,
  type SimContext,
  Terrain,
} from '../core/types';

export const FIXTURE_W = 48;
export const FIXTURE_H = 64;

/**
 * Which part of the year the valley is shown in. `test` is the renderer's own scene: a middling flood
 * with every crop stage side by side behind the dike. The other three are the valley as a player would
 * see it: under the flood (Akhet), green (Peret) and at harvest (Shemu).
 */
export type SceneSeason = 'test' | 'flood' | 'growing' | 'harvest';

export interface Scene {
  season: SceneSeason;
  /** Share of every great work that is done, 0 to 1; null leaves each at its own point. */
  works: number | null;
}

const TEST_SCENE: Scene = { season: 'test', works: null };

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
};

const UNREACHED = 65535;

/** West to east the land is rock, sand, black land, river, black land, sand, rock. */
const WEST_ROCK = 6; // rock on columns below this
const WEST_PLAIN = 14; // first column of the west plain
const EAST_PLAIN = 38; // last column of the east plain
const EAST_ROCK = 44; // rock from this column on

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

/** Column of the middle of the river on row `y`; the river is five tiles wide and wanders a little. */
export function riverCentre(y: number): number {
  return 28 + Math.round(1.6 * Math.sin(y * 0.13) + 0.8 * Math.sin(y * 0.31 + 1));
}

const cubits = (c: number): number => Math.max(0, Math.min(255, Math.round(c * QC)));

function inRange(v: number, lo: number, hi: number): boolean {
  return v >= lo && v <= hi;
}

// ---------------------------------------------------------------- the land

/** Reeds along the bank: how many tiles deep the marsh is on this row, on each side. */
function marshDepth(y: number, west: boolean): number {
  if (west) return inRange(y, 6, 10) ? 3 : inRange(y, 2, 14) ? 2 : 0;
  return inRange(y, 24, 30) ? 3 : inRange(y, 14, 34) || inRange(y, 52, 60) ? 2 : 0;
}

function shapeRow(map: MapState, y: number): void {
  const cx = riverCentre(y);
  const westBank = cx - 3;
  const eastBank = cx + 3;
  for (let x = 0; x < map.w; x++) {
    const i = y * map.w + x;
    const jitter = noise(x, y) - 0.5;
    if (Math.abs(x - cx) <= 2) {
      map.terrain[i] = Terrain.Water;
      map.elev[i] = 0;
    } else if (x < WEST_ROCK || x >= EAST_ROCK) {
      map.terrain[i] = Terrain.Rock;
      map.elev[i] = cubits(30 + (x < WEST_ROCK ? WEST_ROCK - 1 - x : x - EAST_ROCK) * 1.5 + jitter * 2);
    } else if (x < WEST_PLAIN || x > EAST_PLAIN) {
      const out = x < WEST_PLAIN ? (WEST_PLAIN - 1 - x) / 7 : (x - EAST_PLAIN - 1) / 4;
      map.terrain[i] = Terrain.Sand;
      map.elev[i] = cubits(18 + 8 * out + jitter);
    } else {
      // The black land rises from 11 cubits at the bank to 17 at the desert's edge.
      const west = x < cx;
      const fromBank = west ? westBank - x : x - eastBank;
      const span = west ? westBank - WEST_PLAIN : EAST_PLAIN - eastBank;
      const marsh = fromBank < marshDepth(y, west);
      map.terrain[i] = marsh ? Terrain.Marsh : Terrain.Soil;
      map.elev[i] = marsh ? cubits(7 + fromBank) : cubits(11 + (6 * fromBank) / span + jitter * 0.6);
      map.fert[i] = 45 + Math.floor(patchy(x, y, 1) * 35);
      map.wet[i] = marsh ? 100 : 10 + Math.floor(patchy(x, y, 2) * 35);
    }
  }
}

/** A low rise of soil inside the plain, safe from all but the highest floods. */
function raiseMound(map: MapState, cx: number, cy: number, r: number): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, y - cy);
      const i = y * map.w + x;
      if (d > r || map.terrain[i] !== Terrain.Soil) continue;
      map.elev[i] = cubits(21 - d * 0.8);
    }
  }
}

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

function shapeLand(map: MapState): void {
  for (let y = 0; y < map.h; y++) shapeRow(map, y);
  raiseMound(map, 19, 13, 2.4);
  raiseMound(map, 35, 56, 2);
  // Stone: limestone by the western quarry and on the eastern cliffs, granite at both ends.
  outcrop(map, 7, 23, 11, 27);
  scatter(map, 7, 24, 11, 27, Feature.Limestone, [Terrain.Rock], 0.8);
  scatter(map, 44, 19, 47, 24, Feature.Limestone, [Terrain.Rock], 0.6);
  scatter(map, 0, 35, 3, 38, Feature.Granite, [Terrain.Rock], 0.7);
  scatter(map, 45, 40, 47, 44, Feature.Granite, [Terrain.Rock], 0.7);
  // Groves on the plain's outer edge and the desert margin.
  scatter(map, 14, 14, 16, 20, Feature.Trees, [Terrain.Soil], 0.7);
  scatter(map, 6, 60, 8, 63, Feature.Trees, [Terrain.Sand], 0.8);
  scatter(map, 38, 50, 41, 56, Feature.Trees, [Terrain.Soil, Terrain.Sand], 0.65);
  scatter(map, 38, 2, 40, 7, Feature.Trees, [Terrain.Soil, Terrain.Sand], 0.7);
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
  // Roads: the town's spine, its two cross streets, the quay road, and the east bank's.
  line(map, 13, 13, 13, 62, Feature.Road);
  line(map, 6, 39, 24, 39, Feature.Road);
  line(map, 6, 49, 21, 49, Feature.Road);
  line(map, 24, 40, 24, 45, Feature.Road);
  line(map, 35, 28, 35, 47, Feature.Road);
  line(map, 36, 41, 43, 41, Feature.Road);
  line(map, 32, 45, 34, 45, Feature.Road);
  // A finished canal from the river into the plain, and its planned northward arm.
  line(map, 15, 30, 23, 30, Feature.Canal);
  line(map, 19, 22, 19, 29, Feature.Canal, true);
  // A finished dike round the southern basin, one stretch of it in poor repair, and a planned one.
  line(map, 14, 50, 22, 50, Feature.Dike);
  line(map, 22, 51, 22, 63, Feature.Dike);
  for (let y = 57; y <= 58; y++) map.dikeHp[y * map.w + 22] = 40;
  line(map, 17, 31, 22, 31, Feature.Dike, true);
}

/** Marks a block of soil as fields of one crop at one stage. */
function sow(
  map: MapState,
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
      if (map.terrain[i] !== Terrain.Soil || map.feature[i] || map.plan[i] || map.bld[i]) continue;
      map.crop[i] = crop;
      map.cropStage[i] = stage;
      map.cropAge[i] = age;
      map.cropYield[i] = stage === CropStage.Empty || stage === CropStage.Stubble ? 0 : 40;
    }
  }
}

function layFields(map: MapState): void {
  const { Grain, Flax } = Crop;
  // The northern plain lies open to the river: last year's stubble, and bare where the water stands.
  sow(map, 14, 0, 25, 11, Grain, CropStage.Stubble, 0);
  sow(map, 14, 21, 18, 23, Grain, CropStage.Growing, 40);
  sow(map, 31, 0, 37, 12, Flax, CropStage.Stubble, 0);
  sow(map, 31, 48, 36, 53, Grain, CropStage.Stubble, 0);
  // Behind the dike every stage stands side by side: grain to the west, flax to the east.
  const rows: readonly [number, number, CropStageId, number][] = [
    [51, 52, CropStage.Empty, 0],
    [53, 55, CropStage.Sown, 2],
    [56, 58, CropStage.Growing, 45],
    [59, 61, CropStage.Ripe, 110],
    [62, 63, CropStage.Stubble, 0],
  ];
  for (const [y0, y1, stage, age] of rows) {
    sow(map, 14, y0, 17, y1, Grain, stage, age);
    sow(map, 18, y0, 21, y1, Flax, stage, age);
  }
}

/**
 * The fields of the showcase: the same blocks of grain and flax in every season, at the stage the
 * season brings. `late` blocks were sown last, so they are the last to green and the last to be cut.
 */
const FIELD_BLOCKS: readonly (readonly [
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  crop: CropId,
  late: boolean,
])[] = [
  [14, 0, 20, 5, Crop.Grain, false],
  [21, 0, 25, 5, Crop.Flax, true],
  [14, 6, 25, 11, Crop.Grain, false],
  [31, 0, 37, 6, Crop.Flax, false],
  [31, 7, 37, 12, Crop.Grain, true],
  [18, 33, 23, 36, Crop.Grain, true],
  [18, 40, 22, 43, Crop.Flax, false],
  [18, 44, 22, 48, Crop.Grain, false],
  [31, 48, 36, 53, Crop.Grain, false],
  [14, 51, 17, 63, Crop.Grain, false],
  [18, 51, 21, 57, Crop.Flax, false],
  [18, 58, 21, 63, Crop.Grain, true],
];

function laySeasonFields(map: MapState, season: SceneSeason): void {
  for (const [x0, y0, x1, y1, crop, late] of FIELD_BLOCKS) {
    if (season === 'flood') sow(map, x0, y0, x1, y1, crop, CropStage.Empty, 0);
    else if (season === 'growing') {
      // The late blocks are being sown from the north; the rest stand green.
      if (!late) sow(map, x0, y0, x1, y1, crop, CropStage.Growing, 70);
      else {
        const mid = Math.floor((y0 + y1) / 2);
        sow(map, x0, y0, x1, mid, crop, CropStage.Growing, 18);
        sow(map, x0, mid + 1, x1, y1, crop, CropStage.Sown, 2);
      }
    } else {
      // The early blocks are being cut from the north; the late ones still stand ripe.
      sow(map, x0, y0, x1, y1, crop, CropStage.Ripe, K.growDays + 4);
      if (!late) sow(map, x0, y0, x1, y0 + Math.floor((y1 - y0) / 3), crop, CropStage.Stubble, 0);
    }
  }
}

/** Soil the water does not stand on: as damp as the season leaves it, and silted by the last flood. */
function seasonSoil(map: MapState, look: SeasonLook): void {
  const [lo, hi] = look.wet;
  for (let i = 0; i < map.terrain.length; i++) {
    if (map.terrain[i] !== Terrain.Soil) continue;
    const x = i % map.w;
    const y = (i - x) / map.w;
    map.wet[i] = lo + Math.floor(patchy(x, y, 2) * (hi - lo));
    // The mounds stand above the flood and get no silt.
    if (look.flood === 0 && (map.elev[i] ?? 0) < cubits(17.5))
      map.fert[i] = Math.min(100, (map.fert[i] ?? 0) + 28);
  }
}

/** Lets the river out over the plain, and leaves the ground as a flood leaves it. */
function flood(map: MapState, look: SeasonLook): void {
  seasonSoil(map, look);
  const covered = look.flood > 0 ? floodReachAt(map, look.flood) : null;
  for (let i = 0; i < map.water.length; i++) {
    const wet = map.terrain[i] === Terrain.Water || covered?.[i] === 1;
    map.water[i] = wet ? 1 : 0;
    if (!wet || map.terrain[i] === Terrain.Water) continue;
    map.floodDays[i] = 20;
    map.wet[i] = 100;
    map.fert[i] = Math.min(100, (map.fert[i] ?? 0) + 30);
    // A standing crop that goes under is lost (technical design 5.1).
    if (map.crop[i]) map.cropStage[i] = CropStage.Empty;
  }
  seepFromCanals(map);
  // One corner of the northern plain is worn out, to show the poorest band of the fertility lens.
  for (let y = 0; y <= 4; y++) for (let x = 14; x <= 16; x++) map.fert[y * map.w + x] = 8 + ((x + y) % 5) * 3;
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
  const step = west ? -1 : 1;
  let x = west ? riverCentre(y) - 2 - def.w : riverCentre(y) + 3;
  while (!fits(x)) x += step;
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
  addGreatWork(s, 'rockTomb', 44, 6, at(0.9));
  addGreatWork(s, 'greatTemple', 36, 28, at(0.55));
  addGreatWork(s, 'obelisks', 38, 39, at(0.05));
  addGreatWork(s, 'whiteWalls', 37, 42, at(0.3));
}

/**
 * The town. In the test scene some of it is damaged or still being built, so that every look is on
 * show; `sound` leaves all of it finished and in good repair but for the two homes going up.
 */
function buildTown(s: GameState, sound: boolean): void {
  const worn = (patch: Partial<Building>): Partial<Building> => (sound ? {} : patch);
  // The desert edge north of the town: burial ground, quarry, hunters, a guard for the tombs.
  add(s, 'cemetery', 10, 19);
  add(s, 'quarry', 8, 24);
  add(s, 'huntersCamp', 8, 29);
  add(s, 'guardPost', 12, 29);
  // Homes of every rank in one row, poorest to the west.
  add(s, 'house', 6, 32, { level: 1 });
  add(s, 'house', 9, 32, { level: 2 });
  add(s, 'house', 11, 32, { level: 3 });
  add(s, 'house', 14, 32, { level: 4 });
  add(s, 'house', 16, 32, { level: 5 });
  // The centre, between the two cross streets.
  add(s, 'storehouse', 6, 35);
  add(s, 'townCentre', 10, 35);
  add(s, 'granary', 14, 35);
  add(s, 'market', 6, 40);
  add(s, 'bakery', 8, 40);
  add(s, 'well', 11, 40);
  add(s, 'coppersmith', 14, 40);
  add(s, 'goldsmith', 16, 40);
  add(s, 'potter', 6, 43, worn({ hp: 20 }));
  add(s, 'weaver', 8, 43, worn({ built: 0.3 }));
  add(s, 'papyrusMaker', 10, 43);
  add(s, 'scribes', 14, 43);
  add(s, 'court', 16, 43, worn({ hp: 45 }));
  add(s, 'school', 6, 46, worn({ built: 0.7 }));
  add(s, 'physician', 9, 46);
  add(s, 'shrine', 11, 46);
  add(s, 'expeditionOffice', 14, 46);
  // South of the second street: the temple, homes being built and one the flood has hurt.
  add(s, 'temple', 7, 51);
  add(s, 'house', 11, 51, { built: 0.3 });
  add(s, 'house', 11, 54, { built: 0.7 });
  add(s, 'house', 6, 57, { level: 2, ...worn({ hp: 45 }) });
  add(s, 'house', 8, 57, { level: 2 });
  add(s, 'house', 10, 57, { level: 3 });
  add(s, 'woodcutter', 10, 60);
}

function buildCountry(s: GameState, sound: boolean): void {
  // On the plain, by the canal.
  add(s, 'pasture', 14, 25);
  add(s, 'garden', 17, 27);
  add(s, 'dateGrove', 20, 26, { timer: 800 });
  add(s, 'shaduf', 18, 29);
  // Huts on the mounds.
  add(s, 'house', 18, 12, { level: 1 });
  add(s, 'house', 20, 13, { level: 1 });
  add(s, 'house', 34, 55, { level: 1 });
  // Along the river.
  addOnBank(s, 'reedCutter', 11, true, {}, true);
  addOnBank(s, 'brickyard', 16, true, sound ? {} : { hp: 55 });
  addOnBank(s, 'fishery', 20, true);
  addOnBank(s, 'dock', 37, true);
  addOnBank(s, 'ferry', 44, true);
  addOnBank(s, 'nilometer', 47, true);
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

/**
 * The renderer's test scene: a valley of 48 by 64 tiles with one of everything on it. With a `scene`
 * the same valley is shown in one season, and the great works at one point of their building.
 */
export function makeFixture(scene: Partial<Scene> = {}): { state: GameState; ctx: SimContext } {
  const { season, works } = { ...TEST_SCENE, ...scene };
  const look = SEASONS[season];
  const map = createMap(FIXTURE_W, FIXTURE_H);
  shapeLand(map);
  layEarthworks(map);
  if (season === 'test') layFields(map);
  else laySeasonFields(map, season);
  flood(map, look);
  const state = emptyState(missionById(CONTENT, 'dev'), map, 'standard', 7);
  buildGreatWorks(state, works);
  buildTown(state, season !== 'test');
  buildCountry(state, season !== 'test');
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
