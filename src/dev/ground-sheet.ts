// SPDX-License-Identifier: GPL-3.0-or-later
//
// Development only: a sheet of the ground art (terrain, ground cover and water) on small maps, and of
// the living things that stand on it (trees, people, boats) and the icons of goods and paint tools, for
// judging the drawings by eye. The patches are hand-made; the valley is a short stretch from the game's
// own map generator, so that the sheet shows the land a player gets: the river bank as the highest
// ground of the plain, the basin behind it, a flood channel, back marsh and a settlement's mound. It
// is opened through dev-ground.html and photographed by scripts/dev/shot-ground.mjs; it is not part of
// the game.
//
// Each section is one canvas. The larger scenes are painted in small blocks of tiles, as the renderer
// paints its cached chunks, so that a seam between blocks would show here first; `audit` checks the same
// thing, and the rest of the drawing contract, by comparing pixels.
import type { BoatKind, PersonKind } from '../art';
import { drawBoat } from '../art/boats';
import { drawGroundCover } from '../art/cover';
import { drawGround } from '../art/ground';
import { drawGoodIcon, drawToolIcon, type ToolIconId } from '../art/icons-goods';
import { PAL } from '../art/palette';
import { drawPerson } from '../art/people';
import { drawTree, treeHeight } from '../art/trees';
import { drawWater } from '../art/water';
import { floodReachAt } from '../core/flood';
import { createMap } from '../core/map';
import { generateMap } from '../core/mapgen';
import { Crop, CropStage, Feature, GOOD_IDS, type GoodId, type MapState, Terrain } from '../core/types';

const GAP = 12;
const LABEL = 16;
const TILES = [64, 32, 16] as const;

/** How to paint a map onto the sheet. */
interface Shot {
  tile: number;
  /** Block size in tiles; the renderer uses 16. */
  chunk?: number;
  cover?: boolean;
  /** Paint the water layer as it is at this time in milliseconds. */
  waterAt?: number;
  still?: boolean;
  /** Part of the map to show: west and north tile, width and height. Default: all of it. */
  part?: readonly [number, number, number, number];
}

// ---------------------------------------------------------------- page

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  const c = canvas.getContext('2d');
  if (!c) throw new Error('no 2D canvas');
  c.fillStyle = '#3a342e';
  c.fillRect(0, 0, canvas.width, canvas.height);
  return [canvas, c];
}

function section(id: string, title: string, canvas: HTMLCanvasElement): void {
  const host = document.getElementById('sheet');
  if (!host) return;
  const heading = document.createElement('h2');
  heading.textContent = title;
  const box = document.createElement('section');
  box.id = id;
  box.append(canvas);
  host.append(heading, box, document.createElement('br'));
}

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  c.font = '12px sans-serif';
  c.textBaseline = 'top';
  c.fillStyle = PAL.plaster;
  c.fillText(text, x, y + 1);
}

function partOf(map: MapState, shot: Shot): readonly [number, number, number, number] {
  return shot.part ?? [0, 0, map.w, map.h];
}

/** Paints a map (or part of one) with its top-left corner at (px, py), block by block. */
function paint(c: CanvasRenderingContext2D, map: MapState, px: number, py: number, shot: Shot): void {
  const [rx, ry, rw, rh] = partOf(map, shot);
  const step = shot.chunk ?? 16;
  const t = shot.tile;
  for (let cy = ry; cy < ry + rh; cy += step) {
    for (let cx = rx; cx < rx + rw; cx += step) {
      const cw = Math.min(step, rx + rw - cx);
      const ch = Math.min(step, ry + rh - cy);
      c.save();
      c.translate(px + (cx - rx) * t, py + (cy - ry) * t);
      drawGround(c, map, cx, cy, cw, ch, t);
      if (shot.cover) drawGroundCover(c, map, cx, cy, cw, ch, t, 150);
      c.restore();
    }
  }
  if (shot.waterAt === undefined) return;
  c.save();
  c.translate(px, py);
  drawWater(c, map, rx, ry, rw, rh, t, shot.waterAt, shot.still ?? false);
  c.restore();
}

// ---------------------------------------------------------------- map making

/** Sets a tile's terrain and its height in cubits (the map stores quarter cubits). */
function land(map: MapState, x: number, y: number, terrain: number, cubits: number, wet = 0): void {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return;
  const i = y * map.w + x;
  map.terrain[i] = terrain;
  map.elev[i] = Math.round(cubits * 4);
  map.wet[i] = wet;
  map.water[i] = terrain === Terrain.Water ? 1 : 0;
}

function each(map: MapState, fn: (x: number, y: number, i: number) => void): void {
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) fn(x, y, y * map.w + x);
  }
}

/** A cheap wobble in [0, 1) for hand-made variety; the art itself never uses this. */
function wob(x: number, y: number, k: number): number {
  const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

/** A field with a crop standing in it. */
function plant(map: MapState, x: number, y: number, crop: number, stage: number, age: number): void {
  const i = y * map.w + x;
  if (map.terrain[i] !== Terrain.Soil || map.feature[i] || map.plan[i]) return;
  map.crop[i] = crop;
  map.cropStage[i] = stage;
  map.cropAge[i] = age;
}

/**
 * Reads a small plan drawn in letters: `~` river, `.` black land, `:` sand, `r` road, `d` dike,
 * `x` breached dike, `X` breached dike under repair, `D` planned dike, `c` canal, `w` canal holding
 * water, `C` planned canal.
 */
function fromPlan(rows: readonly string[]): MapState {
  const map = createMap(rows[0]?.length ?? 1, rows.length);
  each(map, (x, y, i) => {
    const ch = rows[y]?.[x] ?? '.';
    if (ch === '~') land(map, x, y, Terrain.Water, 0);
    else if (ch === ':') land(map, x, y, Terrain.Sand, 19 + x * 0.3);
    else land(map, x, y, Terrain.Soil, 13, 20 + Math.round(wob(x >> 1, y >> 1, 1) * 30));
    if (ch === 'r') map.feature[i] = Feature.Road;
    if (ch === 'd' || ch === 'x' || ch === 'X') map.feature[i] = Feature.Dike;
    if (ch === 'd') map.dikeHp[i] = 100;
    if (ch === 'D' || ch === 'X') map.plan[i] = Feature.Dike;
    if (ch === 'c' || ch === 'w') map.feature[i] = Feature.Canal;
    if (ch === 'w') map.water[i] = 1;
    if (ch === 'C') map.plan[i] = Feature.Canal;
  });
  return map;
}

// ---------------------------------------------------------------- terrain patches

interface Patch {
  name: string;
  make: () => MapState;
}

function patch(fn: (map: MapState, x: number, y: number) => void): MapState {
  const map = createMap(6, 6);
  each(map, (x, y) => fn(map, x, y));
  return map;
}

function inBlock(x: number, y: number): boolean {
  return x >= 1 && x <= 4 && y >= 1 && y <= 4;
}

function outcrop(feature: number): MapState {
  const map = patch((m, x, y) => land(m, x, y, Terrain.Rock, 31 + x * 1.5));
  each(map, (x, y, i) => {
    if (inBlock(x, y) && wob(x, y, 7) < 0.7) map.feature[i] = feature;
  });
  return map;
}

/** Whether a tile of a patch lies on an old flood channel that winds across it from west to east. */
function onChannel(x: number, y: number): boolean {
  return (y === 2 && x <= 3) || (y === 3 && x >= 3);
}

/** A river bank from west to east: two tiles of crest, two of its fall, then the basin. */
function bankHeight(x: number): number {
  return x < 2 ? 18 : x === 2 ? 16.5 : x === 3 ? 15.5 : 14 - (x - 4);
}

const PATCHES: readonly Patch[] = [
  { name: 'river', make: () => patch((m, x, y) => land(m, x, y, Terrain.Water, 0)) },
  { name: 'back marsh', make: () => patch((m, x, y) => land(m, x, y, Terrain.Marsh, 8.5 + wob(x, y, 2))) },
  {
    name: 'old flood channel in the basin',
    make: () =>
      patch((m, x, y) =>
        onChannel(x, y) ? land(m, x, y, Terrain.Marsh, 8.5) : land(m, x, y, Terrain.Soil, 12, 30),
      ),
  },
  {
    name: 'basin (black land), soaked at the top to dry at the bottom',
    make: () => patch((m, x, y) => land(m, x, y, Terrain.Soil, 13, 100 - y * 20)),
  },
  {
    name: 'river bank: crest, fall, basin (dry above, damp below)',
    make: () => patch((m, x, y) => land(m, x, y, Terrain.Soil, bankHeight(x), x < 4 ? 8 : y < 3 ? 8 : 80)),
  },
  {
    name: 'rise in the basin',
    make: () =>
      patch((m, x, y) => {
        const rise = x >= 2 && x <= 4 && y >= 1 && y <= 3;
        land(m, x, y, Terrain.Soil, rise ? 20 : 12, rise ? 10 : 70);
      }),
  },
  { name: 'low desert', make: () => patch((m, x, y) => land(m, x, y, Terrain.Sand, 18 + x * 1.4)) },
  { name: 'high desert', make: () => patch((m, x, y) => land(m, x, y, Terrain.Rock, 29 + x * 2.4)) },
  { name: 'limestone outcrop', make: () => outcrop(Feature.Limestone) },
  { name: 'granite outcrop', make: () => outcrop(Feature.Granite) },
];

function terrainSheet(id: string, title: string, patches: readonly Patch[]): void {
  const rowW = TILES.reduce((sum, t) => sum + t * 6 + GAP, 0);
  const rowH = 64 * 6 + LABEL + GAP;
  const [canvas, c] = canvasOf(GAP + rowW * 2, GAP + rowH * Math.ceil(patches.length / 2));
  patches.forEach((p, n) => {
    const map = p.make();
    let x = GAP + (n % 2) * rowW;
    const y = GAP + Math.floor(n / 2) * rowH;
    label(c, `${p.name}: tile 64, 32, 16`, x, y);
    for (const tile of TILES) {
      paint(c, map, x, y + LABEL, { tile });
      x += tile * 6 + GAP;
    }
  });
  section(id, title, canvas);
}

// ---------------------------------------------------------------- soil

const MOISTURE = [0, 25, 50, 75, 100] as const;

/** The heights (cubits) at which soil is shown: the basin, the bank's fall, its crest, a rise. */
const SOIL_HEIGHTS: readonly (readonly [string, number])[] = [
  ['basin', 13],
  ['fall of the bank', 16],
  ['crest', 18],
  ['rise', 20],
];

/** One row of soil patches at one height, from dry to soaked. Returns the width it took. */
function soilRow(
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  tile: number,
  size: number,
  name: string,
  cubits: number,
): number {
  const side = tile * size;
  MOISTURE.forEach((wet, col) => {
    const map = createMap(size, size);
    each(map, (x, y) => land(map, x, y, Terrain.Soil, cubits, wet));
    const x = x0 + col * (side + GAP);
    label(c, `${name}, moisture ${wet}`, x, y0);
    paint(c, map, x, y0 + LABEL, { tile });
  });
  return MOISTURE.length * (side + GAP);
}

function soilSheet(): void {
  const width = GAP + MOISTURE.length * (192 + GAP) + MOISTURE.length * (160 + GAP);
  const rowH = 192 + LABEL + GAP;
  const [canvas, c] = canvasOf(width, GAP + rowH * SOIL_HEIGHTS.length);
  SOIL_HEIGHTS.forEach(([name, cubits], row) => {
    const y = GAP + row * rowH;
    const used = soilRow(c, GAP, y, 64, 3, name, cubits);
    soilRow(c, GAP + used, y, 32, 5, name, cubits);
  });
  section('soil', 'Soil by height and moisture (tile 64 and 32)', canvas);
}

// ---------------------------------------------------------------- the valley

const VALLEY_W = 30;
const VALLEY_H = 20;

/**
 * The generator's seed for the sheet's valley. With it the river runs on columns 5 to 8; east of it lie
 * the bank (crest on 9 and 10, fall on 11 and 12), the basin to column 20, sand and rock; the
 * settlement's mound stands on the bank on rows 6 to 14, and flood channels cross on rows 1, 2, 17 and
 * 18. What `farmedValley` lays on the land is placed for this seed.
 */
const VALLEY_SEED = 12;

/** Soil below this height (quarter cubits) is basin: where fields go. */
const BASIN_BELOW = 61;

/** Column of the middle of the river on row `y` of a map. */
function riverCentre(map: MapState, y: number): number {
  const row = Math.max(0, Math.min(map.h - 1, Math.floor(y))) * map.w;
  let lo = 0;
  while (lo < map.w - 1 && map.terrain[row + lo] !== Terrain.Water) lo++;
  let hi = lo;
  while (hi + 1 < map.w && map.terrain[row + hi + 1] === Terrain.Water) hi++;
  return (lo + hi + 1) / 2;
}

function addOutcrops(map: MapState): void {
  each(map, (x, y, i) => {
    if (map.terrain[i] !== Terrain.Rock) return;
    map.feature[i] = Feature.None;
    if (Math.hypot(x - 27.5, y - 4.5) < 1.9) map.feature[i] = Feature.Limestone;
    if (Math.hypot(x - 27.5, y - 13.5) < 1.9) map.feature[i] = Feature.Granite;
  });
}

/**
 * A short stretch of generated valley: the river, its bank with the settlement's mound, the basin with
 * its channels and back marsh, the desert edge, cliffs and both kinds of stone. The generator finds no
 * room for a rise in so short a basin, so one is raised by hand, at a rise's height.
 */
function valley(): MapState {
  const map = generateMap(
    {
      w: VALLEY_W,
      h: VALLEY_H,
      riverAt: 0.24,
      riverWidth: 4,
      meander: 0.5,
      plainWest: 2,
      plainEast: 12,
      desertWest: 2,
      desertEast: 5,
      marsh: 0.5,
      mounds: 2,
      trees: 0,
      limestone: 1,
      granite: 1,
      shape: 'valley',
    },
    VALLEY_SEED,
  );
  each(map, (x, y, i) => {
    if (map.terrain[i] === Terrain.Water) map.water[i] = 1;
    if (x >= 18 && x <= 20 && y >= 4 && y <= 6 && map.terrain[i] === Terrain.Soil) map.elev[i] = 78;
    // Damp near the river and in the low basin, dry on the high ground.
    if (map.terrain[i] === Terrain.Soil) {
      map.wet[i] = (map.elev[i] ?? 0) >= BASIN_BELOW ? 8 : Math.round(30 + 50 * wob(x >> 2, y >> 2, 3));
    }
  });
  addOutcrops(map);
  return map;
}

function line(map: MapState, x0: number, y0: number, x1: number, y1: number, fn: (i: number) => void): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let n = 0; n <= steps; n++) {
    const x = x0 + Math.round(((x1 - x0) * n) / Math.max(1, steps));
    const y = y0 + Math.round(((y1 - y0) * n) / Math.max(1, steps));
    fn(y * map.w + x);
  }
}

/** The same valley farmed: fields in every state, a road to the desert, a dike, a canal and a plan. */
function farmedValley(floodCubits: number): MapState {
  const map = valley();
  const road = (i: number): void => {
    if (map.terrain[i] !== Terrain.Water) map.feature[i] = Feature.Road;
  };
  line(map, 14, 6, 14, 9, road);
  line(map, 14, 9, 22, 9, road);
  line(map, 17, 9, 17, 13, road);
  line(map, 11, 0, 11, 3, (i) => {
    map.feature[i] = Feature.Dike;
    map.dikeHp[i] = 100;
  });
  line(map, 11, 3, 16, 3, (i) => {
    map.feature[i] = Feature.Dike;
    map.dikeHp[i] = i % 5 === 0 ? 0 : 100;
  });
  // A canal cut through the bank from the river into the basin, with a short arm and a planned one.
  line(map, 9, 15, 17, 15, (i) => {
    if (map.terrain[i] !== Terrain.Water) map.feature[i] = Feature.Canal;
  });
  line(map, 17, 16, 17, 16, (i) => {
    map.feature[i] = Feature.Canal;
  });
  line(map, 18, 16, 20, 16, (i) => {
    map.plan[i] = Feature.Canal;
  });
  const stages = [CropStage.Empty, CropStage.Sown, CropStage.Growing, CropStage.Ripe, CropStage.Stubble];
  each(map, (x, y, i) => {
    // Fields lie in the basin only: not on the bank, the mound or the rise.
    if (x < 13 || x > 20 || y < 4 || y > 14 || (map.elev[i] ?? 0) >= BASIN_BELOW) return;
    const block = Math.floor((x - 13) / 3) + Math.floor((y - 4) / 3) * 3;
    plant(map, x, y, block % 4 === 3 ? Crop.Flax : Crop.Grain, stages[block % 5] ?? 0, 20 + block * 9);
  });
  // The scratch space of the flood is keyed on the map's revision: the dike and canal are new.
  map.rev++;
  if (floodCubits > 0) map.water.set(floodReachAt(map, floodCubits));
  map.waterRev++;
  return map;
}

function valleySheet(id: string, title: string, map: MapState, shot: Omit<Shot, 'tile'>): void {
  const [canvas, c] = canvasOf(GAP * 3 + VALLEY_W * 48, GAP * 2 + LABEL + VALLEY_H * 32);
  label(c, 'tile 32, painted in blocks of 8 tiles', GAP, GAP);
  paint(c, map, GAP, GAP + LABEL, { ...shot, tile: 32, chunk: 8 });
  label(c, 'tile 16', GAP * 2 + VALLEY_W * 32, GAP);
  paint(c, map, GAP * 2 + VALLEY_W * 32, GAP + LABEL, { ...shot, tile: 16 });
  label(c, 'tile 14 (smallest)', GAP * 2 + VALLEY_W * 32, GAP + LABEL * 2 + VALLEY_H * 16);
  paint(c, map, GAP * 2 + VALLEY_W * 32, GAP + LABEL * 3 + VALLEY_H * 16, { ...shot, tile: 14 });
  section(id, title, canvas);
}

function closeUp(id: string, title: string, map: MapState, shot: Omit<Shot, 'tile' | 'part'>): void {
  const [canvas, c] = canvasOf(GAP * 3 + 11 * 64 + 7 * 96, GAP * 2 + LABEL + 9 * 64);
  label(c, 'tile 64', GAP, GAP);
  paint(c, map, GAP, GAP + LABEL, { ...shot, tile: 64, part: [9, 1, 11, 9] });
  label(c, 'tile 96 (largest)', GAP * 2 + 11 * 64, GAP);
  paint(c, map, GAP * 2 + 11 * 64, GAP + LABEL, { ...shot, tile: 96, part: [20, 10, 7, 6] });
  section(id, title, canvas);
}

// ---------------------------------------------------------------- crops

interface CropState {
  name: string;
  stage: number;
  age: number;
  wet: number;
}

const CROP_STATES: readonly CropState[] = [
  { name: 'empty, too dry', stage: CropStage.Empty, age: 0, wet: 20 },
  { name: 'empty, moist: sow', stage: CropStage.Empty, age: 0, wet: 80 },
  { name: 'sown', stage: CropStage.Sown, age: 4, wet: 70 },
  { name: 'growing, day 12', stage: CropStage.Growing, age: 12, wet: 60 },
  { name: 'growing, day 40', stage: CropStage.Growing, age: 40, wet: 60 },
  { name: 'growing, day 65', stage: CropStage.Growing, age: 65, wet: 50 },
  { name: 'growing, day 95', stage: CropStage.Growing, age: 95, wet: 40 },
  { name: 'ripe', stage: CropStage.Ripe, age: 110, wet: 30 },
  { name: 'stubble', stage: CropStage.Stubble, age: 0, wet: 20 },
];

function fieldMap(size: number, crop: number, state: CropState): MapState {
  const map = createMap(size, size);
  each(map, (x, y) => {
    land(map, x, y, Terrain.Soil, 13, state.wet);
    plant(map, x, y, crop, state.stage, state.age);
  });
  return map;
}

function cropSheet(): void {
  const colW = 128 + GAP;
  const sizes = [2, 3, 4] as const;
  const rowsH = TILES.reduce((sum, t, n) => sum + 2 * (t * (sizes[n] ?? 2) + GAP), 0);
  const [canvas, c] = canvasOf(GAP + 60 + colW * CROP_STATES.length, GAP + LABEL + rowsH);
  CROP_STATES.forEach((state, col) => {
    label(c, state.name, GAP + 60 + col * colW, GAP);
  });
  let y = GAP + LABEL;
  TILES.forEach((tile, n) => {
    const size = sizes[n] ?? 2;
    for (const crop of [Crop.Grain, Crop.Flax]) {
      label(c, `${crop === Crop.Grain ? 'grain' : 'flax'} ${tile}`, GAP, y + 4);
      CROP_STATES.forEach((state, col) => {
        paint(c, fieldMap(size, crop, state), GAP + 60 + col * colW, y, { tile, cover: true });
      });
      y += tile * size + GAP;
    }
  });
  section('crops', 'Fields: every crop stage, grain and flax', canvas);
}

// ---------------------------------------------------------------- roads, dikes, canals

interface Works {
  name: string;
  rows: readonly string[];
}

const WORKS: readonly Works[] = [
  {
    name: 'roads: joined, with a crossing, a square, a dead end and a stretch on sand',
    rows: [
      '..................',
      '.rrrrrrr...rr..:::',
      '.r..r..r.r.rr..r::',
      '.r..rrrrrrrrrrrr::',
      '.rrrr....r...r.:::',
      '.........r...rr:::',
    ],
  },
  {
    name: 'dikes: sound, breached, breached and under repair, planned (stakes and cord)',
    rows: [
      '~~................',
      '~~.dddddxddd..DDDD',
      '~~.d.......d..D...',
      '~~.d.......dDDD...',
      '~~.ddXdd..........',
      '~~................',
    ],
  },
  {
    name: 'canals: dry, planned (stakes and cord), and holding water',
    rows: [
      '~~cccccccc...CCCC.',
      '~~...c...c...C....',
      '~~.......cccCC....',
      '~~................',
      '~~wwwww...........',
      '~~....wwww........',
    ],
  },
];

function worksSheet(): void {
  const rowH = 6 * 64 + LABEL + GAP;
  const [canvas, c] = canvasOf(GAP * 3 + 9 * 64 + 18 * 32, GAP + rowH * WORKS.length);
  WORKS.forEach((works, n) => {
    const map = fromPlan(works.rows);
    const y = GAP + n * rowH;
    const shot = { cover: true, waterAt: 0 };
    label(c, `${works.name}: tile 64, 32, 16`, GAP, y);
    paint(c, map, GAP, y + LABEL, { ...shot, tile: 64, part: [0, 0, 9, 6] });
    paint(c, map, GAP * 2 + 9 * 64, y + LABEL, { ...shot, tile: 32, chunk: 4 });
    paint(c, map, GAP * 2 + 9 * 64, y + LABEL + 6 * 32 + GAP, { ...shot, tile: 16 });
  });
  section('works', 'Roads, dikes and canals', canvas);
}

// ---------------------------------------------------------------- flood

const FLOOD_W = 14;
const FLOOD_H = 9;
const COVERAGES = [12, 14.5, 17] as const;

/** Fields rising gently away from the river, with a diked corner, a canal and a mound. */
function floodMap(cubits: number): MapState {
  const map = createMap(FLOOD_W, FLOOD_H);
  each(map, (x, y, i) => {
    if (x < 3) land(map, x, y, Terrain.Water, 0);
    else if (Math.hypot(x - 10.5, y - 2) < 1.3) land(map, x, y, Terrain.Soil, 20, 20);
    else land(map, x, y, Terrain.Soil, 9.6 + (x - 3) * 0.7 + wob(x, y, 5) * 0.9, 60);
    if (x >= 4 && y >= 5 && map.terrain[i] === Terrain.Soil) {
      plant(map, x, y, x < 9 ? Crop.Grain : Crop.Flax, x % 5 === 0 ? CropStage.Stubble : CropStage.Empty, 0);
    }
  });
  line(map, 3, 4, 13, 4, (i) => {
    map.feature[i] = Feature.Canal;
  });
  line(map, 4, 0, 4, 2, (i) => {
    map.feature[i] = Feature.Dike;
    map.dikeHp[i] = 100;
  });
  line(map, 4, 2, 7, 2, (i) => {
    map.feature[i] = Feature.Dike;
    map.dikeHp[i] = 100;
  });
  map.water.set(floodReachAt(map, cubits));
  return map;
}

function floodSheet(): void {
  const colW = FLOOD_W * 32 + GAP;
  const rowH = FLOOD_H * 32 + LABEL + GAP;
  const [canvas, c] = canvasOf(GAP + colW * COVERAGES.length, GAP + rowH * 2);
  COVERAGES.forEach((cubits, col) => {
    const map = floodMap(cubits);
    [0, 500].forEach((time, row) => {
      const x = GAP + col * colW;
      const y = GAP + row * rowH;
      label(c, `flood of ${cubits} cubits at ${time} ms`, x, y);
      paint(c, map, x, y + LABEL, { tile: 32, chunk: 8, cover: true, waterAt: time });
    });
  });
  section('flood', 'Flood water over fields: three coverages, two frames 500 ms apart', canvas);
}

function floodSizes(): void {
  const map = floodMap(14.5);
  const [canvas, c] = canvasOf(GAP * 3 + 12 * 64 + FLOOD_W * 16 * 2, GAP * 2 + LABEL + FLOOD_H * 64);
  const shot = { cover: true, waterAt: 0 };
  label(c, 'tile 64', GAP, GAP);
  paint(c, map, GAP, GAP + LABEL, { ...shot, tile: 64, part: [0, 0, 12, FLOOD_H] });
  const x = GAP * 2 + 12 * 64;
  label(c, 'tile 16', x, GAP);
  paint(c, map, x, GAP + LABEL, { ...shot, tile: 16 });
  label(c, 'tile 32, reduced motion at 9000 ms (still)', x, GAP + LABEL * 2 + FLOOD_H * 16);
  paint(c, map, x, GAP + LABEL * 3 + FLOOD_H * 16, { cover: true, waterAt: 9000, still: true, tile: 32 });
  section('flood-sizes', 'Flood water at other sizes', canvas);
}

// ---------------------------------------------------------------- living things: shared

/** The renderer's shadow colour and shapes, copied here so that the sheet shows what the game shows. */
const SHADE = 'rgba(43,29,20,0.28)';

function treeShadow(c: CanvasRenderingContext2D, x: number, y: number, tile: number): void {
  c.fillStyle = SHADE;
  c.beginPath();
  c.ellipse(x + tile * 0.64, y + tile * 0.9, tile * 0.38, tile * 0.13, 0, 0, Math.PI * 2);
  c.fill();
}

function actorShadow(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  boat: BoatKind | null,
): void {
  const half = boat === 'barge' ? 0.75 : boat ? 0.5 : 0.12;
  c.fillStyle = SHADE;
  c.beginPath();
  c.ellipse(x + tile * 0.05, y, tile * half, tile * (boat ? 0.09 : 0.045), 0, 0, Math.PI * 2);
  c.fill();
}

/** A tree on the tile whose top-left corner is at (x, y) pixels, with its shadow. */
function tree(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  variant: number,
  timeMs = 0,
): void {
  treeShadow(c, x, y, tile);
  c.save();
  c.translate(x, y);
  drawTree(c, tile, variant, timeMs);
  c.restore();
}

interface Walker {
  kind: PersonKind;
  look: number;
  name: string;
}

const WALKERS: readonly Walker[] = [
  { kind: 'farmer', look: 0, name: 'farmer, hoe' },
  { kind: 'farmer', look: 1, name: 'farmer, sickle' },
  { kind: 'porter', look: 0, name: 'porter, basket' },
  { kind: 'porter', look: 1, name: 'porter, yoke' },
  { kind: 'builder', look: 0, name: 'builder' },
  { kind: 'fisher', look: 0, name: 'fisher' },
  { kind: 'scribe', look: 0, name: 'scribe' },
  { kind: 'priest', look: 0, name: 'priest' },
  { kind: 'hauler', look: 0, name: 'hauler' },
];

/** A figure with its feet at (x, y) pixels, with its shadow. */
function person(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  w: Walker,
  facing: -1 | 1,
  phase: number,
): void {
  actorShadow(c, x, y, tile, null);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  drawPerson(c, w.kind, facing, phase, tile, w.look);
  c.restore();
}

/** A boat with the middle of its waterline at (x, y) pixels, with its shadow. */
function boat(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  kind: BoatKind,
  facing: -1 | 1,
  phase: number,
): void {
  actorShadow(c, x, y, tile, kind);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  drawBoat(c, kind, facing, phase, tile);
  c.restore();
}

/** A plain stretch of one terrain, or of sand on the left and black land on the right. */
function plain(w: number, h: number, terrain: number | 'both'): MapState {
  const map = createMap(w, h);
  each(map, (x, y) => {
    const t = terrain === 'both' ? (x < w / 2 ? Terrain.Sand : Terrain.Soil) : terrain;
    if (t === Terrain.Water) land(map, x, y, t, 0);
    else if (t === Terrain.Sand) land(map, x, y, t, 20);
    else land(map, x, y, t, 13, 45);
  });
  return map;
}

// ---------------------------------------------------------------- trees

const TREE_VARIANTS = [0, 1, 2, 3] as const;

/** A row of the four tree variants, each at both ends of its sway. Returns the strip's width. */
function treeStrip(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  tile: number,
  terrain: number,
  times: readonly number[],
): number {
  const w = times.length * 8 + 1;
  paint(c, plain(w, 3, terrain), x, y, { tile });
  times.forEach((time, n) => {
    TREE_VARIANTS.forEach((variant, i) => {
      tree(c, x + (n * 8 + i * 2 + 1) * tile, y + tile * 1.7, tile, variant, time);
    });
  });
  return w * tile;
}

function treeSheet(): void {
  const [canvas, c] = canvasOf(
    GAP * 2 + 17 * 64,
    GAP + 2 * (192 + LABEL + GAP) + 96 + 48 + 2 * (LABEL + GAP),
  );
  let y = GAP;
  for (const terrain of [Terrain.Sand, Terrain.Soil]) {
    label(
      c,
      'tile 64: date palm, acacia, tall palm, wide acacia; at 0 ms and at 800 ms (the other end of the sway)',
      GAP,
      y,
    );
    treeStrip(c, GAP, y + LABEL, 64, terrain, [0, 800]);
    y += 192 + LABEL + GAP;
  }
  label(c, 'tile 32', GAP, y);
  let x = GAP;
  for (const terrain of [Terrain.Sand, Terrain.Soil])
    x += treeStrip(c, x, y + LABEL, 32, terrain, [0, 800]) + GAP;
  y += 96 + LABEL + GAP;
  label(c, 'tile 16 and tile 14', GAP, y);
  x = GAP;
  for (const terrain of [Terrain.Sand, Terrain.Soil]) x += treeStrip(c, x, y + LABEL, 16, terrain, [0]) + GAP;
  for (const terrain of [Terrain.Sand, Terrain.Soil]) x += treeStrip(c, x, y + LABEL, 14, terrain, [0]) + GAP;
  section('trees', 'Trees: date palm and acacia on sand and on black land', canvas);
}

/** The largest size, and a grove of trees on neighbouring tiles drawn from the back to the front. */
function treeSizes(): void {
  const [canvas, c] = canvasOf(GAP * 3 + 9 * 96 + 10 * 32, GAP * 2 + LABEL + 3 * 96);
  label(c, 'tile 96 (largest)', GAP, GAP);
  paint(c, plain(9, 3, Terrain.Sand), GAP, GAP + LABEL, { tile: 96 });
  TREE_VARIANTS.forEach((variant, i) => {
    tree(c, GAP + (i * 2 + 1) * 96, GAP + LABEL + 96 * 1.7, 96, variant);
  });
  const x0 = GAP * 2 + 9 * 96;
  label(c, 'a grove, tile 32', x0, GAP);
  paint(c, plain(10, 9, 'both'), x0, GAP + LABEL, { tile: 32 });
  for (let ty = 1; ty < 9; ty++) {
    for (let tx = 0; tx < 10; tx++) {
      if (wob(tx, ty, 9) > 0.55) continue;
      tree(c, x0 + tx * 32, GAP + LABEL + ty * 32, 32, Math.floor(wob(tx, ty, 4) * 4));
    }
  }
  section('trees-sizes', 'Trees at the largest size, and standing together', canvas);
}

// ---------------------------------------------------------------- people

/** Columns of the people sheet: facing and step, on sand and again on black land. */
const POSES: readonly (readonly [facing: -1 | 1, phase: number])[] = [
  [1, 0.25],
  [1, 0.75],
  [-1, 0.25],
  [-1, 0.75],
];
const CELL = 1.5;

function peopleGrid(c: CanvasRenderingContext2D, x: number, y: number, tile: number): void {
  paint(c, plain(POSES.length * 2 * CELL, WALKERS.length, 'both'), x, y, { tile });
  WALKERS.forEach((w, row) => {
    for (let col = 0; col < POSES.length * 2; col++) {
      const [facing, phase] = POSES[col % POSES.length] ?? [1, 0];
      person(c, x + (col + 0.5) * CELL * tile, y + (row + 0.82) * tile, tile, w, facing, phase);
    }
  });
}

function peopleSheet(): void {
  const names = 96;
  const wide = POSES.length * 2 * CELL;
  const [canvas, c] = canvasOf(
    GAP * 4 + names + wide * (64 + 32 + 16),
    GAP * 2 + LABEL + WALKERS.length * 64,
  );
  label(
    c,
    'tile 64: right step 1, step 2, left step 1, step 2; on sand, then on black land',
    GAP + names,
    GAP,
  );
  WALKERS.forEach((w, row) => {
    label(c, w.name, GAP, GAP + LABEL + row * 64 + 24);
  });
  peopleGrid(c, GAP + names, GAP + LABEL, 64);
  const x32 = GAP * 2 + names + wide * 64;
  label(c, 'tile 32', x32, GAP);
  peopleGrid(c, x32, GAP + LABEL, 32);
  const x16 = x32 + wide * 32 + GAP;
  label(c, 'tile 16', x16, GAP);
  peopleGrid(c, x16, GAP + LABEL, 16);
  label(c, 'tile 14', x16, GAP + LABEL * 2 + WALKERS.length * 16);
  peopleGrid(c, x16, GAP + LABEL * 3 + WALKERS.length * 16, 14);
  label(c, 'tile 96', x32, GAP + LABEL * 2 + WALKERS.length * 32);
  const y96 = GAP + LABEL * 3 + WALKERS.length * 32;
  paint(c, plain(6, 2, 'both'), x32, y96, { tile: 96, part: [1, 0, 4, 2] });
  [0, 3, 5, 6, 7, 8, 2, 4].forEach((n, i) => {
    const w = WALKERS[n] ?? (WALKERS[0] as Walker);
    person(c, x32 + ((i % 4) + 0.5) * 96, y96 + (Math.floor(i / 4) + 0.86) * 96, 96, w, i % 2 ? -1 : 1, 0.25);
  });
  section('people', 'People: every kind, both facings, both steps', canvas);
}

// ---------------------------------------------------------------- boats

const BOAT_ROWS: readonly (readonly [BoatKind, -1 | 1, string])[] = [
  ['skiff', 1, 'skiff'],
  ['skiff', -1, 'skiff'],
  ['barge', 1, 'barge, stone'],
  ['barge', -1, 'barge, jars'],
];
const BOAT_PHASES = [0, 0.25, 0.5, 0.75] as const;

function boatGrid(c: CanvasRenderingContext2D, x: number, y: number, tile: number): void {
  paint(c, plain(9, 6, Terrain.Water), x, y, { tile, waterAt: 0 });
  BOAT_ROWS.forEach(([kind, facing], row) => {
    BOAT_PHASES.forEach((phase, col) => {
      boat(c, x + (col * 2.2 + 1.2) * tile, y + (row * 1.4 + 1.1) * tile, tile, kind, facing, phase);
    });
  });
}

function boatSheet(): void {
  const [canvas, c] = canvasOf(GAP * 4 + 9 * (64 + 32 + 16), GAP * 2 + LABEL + 6 * 64);
  label(
    c,
    'tile 64: skiff right and left, barge right (stone) and left (jars); phase 0, 0.25, 0.5, 0.75',
    GAP,
    GAP,
  );
  boatGrid(c, GAP, GAP + LABEL, 64);
  const x32 = GAP * 2 + 9 * 64;
  label(c, 'tile 32', x32, GAP);
  boatGrid(c, x32, GAP + LABEL, 32);
  const x16 = x32 + 9 * 32 + GAP;
  label(c, 'tile 16', x16, GAP);
  boatGrid(c, x16, GAP + LABEL, 16);
  label(c, 'tile 14', x16, GAP + LABEL * 2 + 6 * 16);
  boatGrid(c, x16, GAP + LABEL * 3 + 6 * 16, 14);
  label(c, 'tile 96', x32, GAP + LABEL * 2 + 6 * 32);
  const y96 = GAP + LABEL * 3 + 6 * 32;
  paint(c, plain(4, 2, Terrain.Water), x32, y96, { tile: 96, waterAt: 0 });
  boat(c, x32 + 0.75 * 96, y96 + 1.3 * 96, 96, 'skiff', 1, 0.3);
  boat(c, x32 + 2.75 * 96, y96 + 1.3 * 96, 96, 'barge', 1, 0.3);
  section('boats', 'Boats on the river', canvas);
}

// ---------------------------------------------------------------- icons

const TOOL_IDS: readonly ToolIconId[] = ['road', 'grain-field', 'flax-field', 'dike', 'canal', 'erase'];
const ICON_SIZES = [48, 32, 24] as const;
const ICON_CELL = 132;
const ICON_ROW = 48 + LABEL + GAP;
const ICON_COLS = 7;
const PANEL_PALE = PAL.plaster;
const PANEL_DARK = '#2a2622';

function iconAt(
  c: CanvasRenderingContext2D,
  id: GoodId | ToolIconId,
  x: number,
  y: number,
  px: number,
): void {
  c.save();
  c.translate(x, y);
  if ((TOOL_IDS as readonly string[]).includes(id)) drawToolIcon(c, id as ToolIconId, px);
  else drawGoodIcon(c, id as GoodId, px);
  c.restore();
}

function iconPanel(c: CanvasRenderingContext2D, x0: number, y0: number, panel: string, text: string): number {
  const ids: readonly (GoodId | ToolIconId)[] = [...GOOD_IDS, ...TOOL_IDS];
  const rows = Math.ceil(ids.length / ICON_COLS);
  c.fillStyle = panel;
  c.fillRect(x0, y0, ICON_COLS * ICON_CELL + GAP, rows * ICON_ROW + GAP);
  ids.forEach((id, n) => {
    let x = x0 + GAP + (n % ICON_COLS) * ICON_CELL;
    const y = y0 + GAP + Math.floor(n / ICON_COLS) * ICON_ROW;
    for (const px of ICON_SIZES) {
      iconAt(c, id, x, y + 48 - px, px);
      x += px + 6;
    }
    c.font = '11px sans-serif';
    c.textBaseline = 'top';
    c.fillStyle = text;
    c.fillText(id, x0 + GAP + (n % ICON_COLS) * ICON_CELL, y + 50);
  });
  return rows * ICON_ROW + GAP;
}

function iconSheet(): void {
  const rows = Math.ceil((GOOD_IDS.length + TOOL_IDS.length) / ICON_COLS);
  const [canvas, c] = canvasOf(GAP * 3 + ICON_COLS * ICON_CELL, GAP * 3 + 2 * (rows * ICON_ROW + GAP));
  const used = iconPanel(c, GAP, GAP, PANEL_PALE, PAL.ink);
  iconPanel(c, GAP, GAP * 2 + used, PANEL_DARK, PAL.plaster);
  section('icons-goods', 'Icons of goods and paint tools at 48, 32 and 24 pixels', canvas);
}

/** The 24-pixel icons enlarged four times without smoothing, to judge them pixel by pixel. */
function iconPixels(): void {
  const ids: readonly (GoodId | ToolIconId)[] = [...GOOD_IDS, ...TOOL_IDS];
  const cols = 14;
  const cell = 24 * 4 + 8;
  const rows = Math.ceil(ids.length / cols);
  const [canvas, c] = canvasOf(GAP * 2 + cols * cell, GAP * 2 + rows * cell * 2);
  const [small, sc] = canvasOf(24, 24);
  c.imageSmoothingEnabled = false;
  [PANEL_PALE, PANEL_DARK].forEach((panel, half) => {
    ids.forEach((id, n) => {
      sc.fillStyle = panel;
      sc.fillRect(0, 0, 24, 24);
      iconAt(sc, id, 0, 0, 24);
      const x = GAP + (n % cols) * cell;
      const y = GAP + (half * rows + Math.floor(n / cols)) * cell;
      c.drawImage(small, x, y, 96, 96);
    });
  });
  section('icons-24', 'The 24-pixel icons, four times enlarged', canvas);
}

// ---------------------------------------------------------------- everything alive, in the valley

interface Placed {
  /** South edge in tiles: things further south are drawn later, over those behind them. */
  south: number;
  draw: (c: CanvasRenderingContext2D, x0: number, y0: number, tile: number) => void;
}

function placeTree(list: Placed[], tx: number, ty: number): void {
  const variant = Math.floor(wob(tx, ty, 4) * 4);
  list.push({ south: ty + 1, draw: (c, x0, y0, t) => tree(c, x0 + tx * t, y0 + ty * t, t, variant) });
}

function placePerson(list: Placed[], n: number, x: number, y: number, facing: -1 | 1, phase: number): void {
  const w = WALKERS[n] ?? (WALKERS[0] as Walker);
  list.push({ south: y, draw: (c, x0, y0, t) => person(c, x0 + x * t, y0 + y * t, t, w, facing, phase) });
}

function placeBoat(list: Placed[], kind: BoatKind, x: number, y: number, facing: -1 | 1): void {
  list.push({ south: y, draw: (c, x0, y0, t) => boat(c, x0 + x * t, y0 + y * t, t, kind, facing, 0.3) });
}

/** Trees along the desert's edge, people at their work and boats on the river, for the farmed valley. */
function valleyLife(map: MapState): Placed[] {
  const list: Placed[] = [];
  each(map, (x, y, i) => {
    const free = !map.feature[i] && !map.crop[i] && !map.plan[i] && !map.water[i];
    // Groves grow on the desert's margin and on the high ground of the bank.
    const bank = map.terrain[i] === Terrain.Soil && (map.elev[i] ?? 0) >= BASIN_BELOW;
    const margin = map.terrain[i] === Terrain.Sand ? 0.34 : bank ? 0.12 : 0;
    if (free && x > 8 && y > 0 && wob(x, y, 9) < margin) placeTree(list, x, y);
  });
  // Field hands in the ripe and the newly sown blocks, porters and others on the road.
  placePerson(list, 0, 16.4, 5.7, 1, 0.25);
  placePerson(list, 0, 16.7, 6.6, -1, 0.75);
  placePerson(list, 1, 18.4, 11.6, 1, 0.25);
  placePerson(list, 1, 18.7, 12.6, -1, 0.75);
  placePerson(list, 2, 15.5, 9.55, 1, 0.25);
  placePerson(list, 3, 19.4, 9.5, -1, 0.75);
  placePerson(list, 4, 20.8, 9.6, 1, 0.75);
  placePerson(list, 6, 17.45, 10.9, 1, 0.25);
  placePerson(list, 7, 17.55, 12.3, -1, 0.25);
  placePerson(list, 5, 14.6, 9.3, 1, 0.25);
  placePerson(list, 8, 21.4, 11.4, 1, 0.25);
  placePerson(list, 8, 22.0, 11.6, 1, 0.75);
  placePerson(list, 4, 22.6, 7.5, -1, 0.25);
  placeBoat(list, 'skiff', riverCentre(map, 3) - 0.2, 3.4, 1);
  placeBoat(list, 'skiff', riverCentre(map, 15) + 0.5, 15.5, -1);
  placeBoat(list, 'barge', riverCentre(map, 9), 9.5, 1);
  placeBoat(list, 'barge', riverCentre(map, 18) - 0.3, 18.6, -1);
  return list.sort((a, b) => a.south - b.south);
}

function lifeSheet(): void {
  const map = farmedValley(13);
  const life = valleyLife(map);
  const shot = { cover: true, waterAt: 0 };
  const [canvas, c] = canvasOf(GAP * 3 + VALLEY_W * 48, GAP * 2 + LABEL + VALLEY_H * 32);
  const scene = (x: number, y: number, tile: number): void => {
    paint(c, map, x, y, { ...shot, tile });
    c.save();
    c.beginPath();
    c.rect(x, y, VALLEY_W * tile, VALLEY_H * tile);
    c.clip();
    for (const item of life) item.draw(c, x, y, tile);
    c.restore();
  };
  label(c, 'tile 32', GAP, GAP);
  scene(GAP, GAP + LABEL, 32);
  label(c, 'tile 16', GAP * 2 + VALLEY_W * 32, GAP);
  scene(GAP * 2 + VALLEY_W * 32, GAP + LABEL, 16);
  label(c, 'tile 14 (smallest)', GAP * 2 + VALLEY_W * 32, GAP + LABEL * 2 + VALLEY_H * 16);
  scene(GAP * 2 + VALLEY_W * 32, GAP + LABEL * 3 + VALLEY_H * 16, 14);
  section('life', 'Trees, people and boats in the farmed valley', canvas);
}

function lifeClose(): void {
  const map = farmedValley(13);
  const life = valleyLife(map);
  const [canvas, c] = canvasOf(GAP * 2 + 14 * 64, GAP * 2 + LABEL + 9 * 64);
  label(c, 'tile 64', GAP, GAP);
  paint(c, map, GAP, GAP + LABEL, { cover: true, waterAt: 0, tile: 64, part: [10, 4, 14, 9] });
  c.save();
  c.beginPath();
  c.rect(GAP, GAP + LABEL, 14 * 64, 9 * 64);
  c.clip();
  for (const item of life) item.draw(c, GAP - 10 * 64, GAP + LABEL - 4 * 64, 64);
  c.restore();
  section('life-close', 'The same, close', canvas);
}

// ---------------------------------------------------------------- checks of the living things

/** A clear canvas of w by h pixels with `draw` painted on it, as pixels. */
function inkOf(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('no 2D canvas');
  draw(c);
  return c.getImageData(0, 0, w, h).data;
}

/** Counts painted pixels outside the box x0..x1, y0..y1 on a canvas w pixels wide. */
function outside(data: Uint8ClampedArray, w: number, x0: number, y0: number, x1: number, y1: number): number {
  let count = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] === 0) continue;
    const x = ((i - 3) / 4) % w;
    const y = Math.floor((i - 3) / 4 / w);
    if (x < x0 || x >= x1 || y < y0 || y >= y1) count++;
  }
  return count;
}

function auditTrees(problems: string[]): void {
  // The renderer keeps 0.3 tile round a tree's tile and `treeHeight()` tiles above it.
  for (const tile of [14, 32, 96]) {
    const pad = Math.ceil(tile * 0.3);
    const rise = Math.ceil(treeHeight() * tile);
    const side = tile * 4;
    const ox = Math.round(tile * 1.5);
    const oy = Math.round(tile * 2.2);
    for (const variant of TREE_VARIANTS) {
      const at = (time: number): Uint8ClampedArray =>
        inkOf(side, side, (c) => {
          c.translate(ox, oy);
          drawTree(c, tile, variant, time);
        });
      const a = at(0);
      if (differing(a, at(0)) > 0) problems.push(`tree ${variant}: two paintings differ at tile ${tile}`);
      if (tile >= 32 && differing(a, at(800)) === 0)
        problems.push(`tree ${variant}: no sway at tile ${tile}`);
      for (const time of [0, 400, 800]) {
        const n = outside(at(time), side, ox - pad, oy - rise - pad, ox + tile + pad, oy + tile + pad);
        if (n > 0)
          problems.push(`tree ${variant}: ${n} pixels outside its picture at tile ${tile}, ${time} ms`);
      }
    }
  }
}

function auditPeople(problems: string[]): void {
  for (const tile of [14, 32, 96]) {
    const side = tile * 3;
    const ox = Math.round(tile * 1.5);
    const oy = tile * 2;
    for (const w of WALKERS) {
      const at = (facing: -1 | 1, phase: number): Uint8ClampedArray =>
        inkOf(side, side, (c) => {
          c.translate(ox, oy);
          drawPerson(c, w.kind, facing, phase, tile, w.look);
        });
      const a = at(1, 0.25);
      if (differing(a, at(1, 0.25)) > 0) problems.push(`${w.name}: two paintings differ at tile ${tile}`);
      if (differing(a, at(1, 0.3)) > 0) problems.push(`${w.name}: changes within one step at tile ${tile}`);
      if (tile >= 32 && differing(a, at(1, 0.75)) === 0) problems.push(`${w.name}: both steps are the same`);
      // No taller than 0.7 tile with its load, no wider than 0.62 tile to either side, nothing below the feet.
      const n = outside(
        a,
        side,
        ox - tile * 0.62,
        oy - tile * 0.7,
        ox + tile * 0.62,
        oy + Math.ceil(tile * 0.06),
      );
      if (n > 0) problems.push(`${w.name}: ${n} pixels outside its bounds at tile ${tile}`);
    }
  }
}

function auditBoats(problems: string[]): void {
  for (const tile of [14, 32, 96]) {
    const side = tile * 4;
    for (const kind of ['skiff', 'barge'] as const) {
      const at = (phase: number): Uint8ClampedArray =>
        inkOf(side, side, (c) => {
          c.translate(tile * 2, tile * 2);
          drawBoat(c, kind, 1, phase, tile);
        });
      const a = at(0);
      if (differing(a, at(0)) > 0) problems.push(`${kind}: two paintings differ at tile ${tile}`);
      if (tile >= 32 && differing(a, at(0.5)) === 0) problems.push(`${kind}: does not move with its phase`);
      const n = outside(a, side, tile * 0.9, tile * 1.1, tile * 3.1, tile * 2 + Math.ceil(tile * 0.14));
      if (n > 0) problems.push(`${kind}: ${n} pixels outside its bounds at tile ${tile}`);
    }
  }
}

function auditIcons(problems: string[]): void {
  const ids: readonly (GoodId | ToolIconId)[] = [...GOOD_IDS, ...TOOL_IDS];
  for (const px of [24, 32, 48, 96]) {
    for (const id of ids) {
      const data = inkOf(px * 2, px * 2, (c) => iconAt(c, id, px / 2, px / 2, px));
      const n = outside(data, px * 2, px / 2, px / 2, px * 1.5, px * 1.5);
      if (n > 0) problems.push(`icon ${id}: ${n} pixels outside its square at ${px} px`);
      if (outside(data, px * 2, 0, 0, 0, 0) < px * px * 0.2)
        problems.push(`icon ${id}: almost empty at ${px} px`);
    }
  }
}

/** Checks trees, people, boats and icons against the drawing contract; one line per problem. */
function auditLife(): string[] {
  const problems: string[] = [];
  auditTrees(problems);
  auditPeople(problems);
  auditBoats(problems);
  auditIcons(problems);
  return problems;
}

// ---------------------------------------------------------------- checks

function pixels(map: MapState, shot: Shot, margin = 0): Uint8ClampedArray {
  const [, , rw, rh] = partOf(map, shot);
  const [canvas, c] = canvasOf(rw * shot.tile + margin * 2, rh * shot.tile + margin * 2);
  paint(c, map, margin, margin, shot);
  return c.getImageData(0, 0, canvas.width, canvas.height).data;
}

/**
 * Two pixels count as the same up to this much difference, summed over red, green and blue. The browser
 * smooths the edge of a large path and of a small one slightly differently, which moves a few edge
 * pixels by a shade or two; a real seam or a moved shape differs by far more.
 */
const SAME = 48;

/** As many pixels as this may still differ, for the same reason, at the round end of a wide stroke. */
const STRAY = 24;

/** Where two paintings differ: the pixels are counted and the first one is remembered. */
let firstDiff = -1;

function differing(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let count = 0;
  firstDiff = -1;
  for (let i = 0; i < a.length; i += 4) {
    const d =
      Math.abs((a[i] ?? 0) - (b[i] ?? 0)) +
      Math.abs((a[i + 1] ?? 0) - (b[i + 1] ?? 0)) +
      Math.abs((a[i + 2] ?? 0) - (b[i + 2] ?? 0));
    if (d <= SAME) continue;
    if (count === 0) firstDiff = i / 4;
    count++;
  }
  return count;
}

/** Pixels painted outside the region when part of the map is drawn in the middle of a larger canvas. */
function spilled(map: MapState, tile: number): number {
  const margin = tile * 2;
  const shot: Shot = { tile, cover: true, waterAt: 0, part: [10, 2, 8, 8] };
  const data = pixels(map, shot, margin);
  const side = 8 * tile + margin * 2;
  let count = 0;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const inside = x >= margin && y >= margin && x < side - margin && y < side - margin;
      const i = (y * side + x) * 4;
      if (!inside && (data[i] !== 0x3a || data[i + 1] !== 0x34 || data[i + 2] !== 0x2e)) count++;
    }
  }
  return count;
}

/** Checks the drawing contract by comparing pixels; returns one line per problem found. */
function audit(): string[] {
  const problems: string[] = [];
  const map = farmedValley(14.5);
  const whole: Shot = { tile: 32, chunk: 64, cover: true };
  const base = pixels(map, whole);
  if (differing(base, pixels(map, whole)) > 0) problems.push('ground and cover: two paintings differ');
  for (const chunk of [16, 8, 5]) {
    const n = differing(base, pixels(map, { ...whole, chunk }));
    const at = `first at tile ${((firstDiff % (VALLEY_W * 32)) / 32).toFixed(2)}, ${(Math.floor(firstDiff / (VALLEY_W * 32)) / 32).toFixed(2)}`;
    if (n > STRAY)
      problems.push(`ground and cover: ${n} pixels differ when painted in blocks of ${chunk} (${at})`);
  }
  for (const tile of [14, 32, 96]) {
    const n = spilled(map, tile);
    if (n > 0) problems.push(`${n} pixels painted outside the region at tile ${tile}`);
  }
  const wet = (waterAt: number, still: boolean): Uint8ClampedArray =>
    pixels(map, { tile: 32, cover: true, waterAt, still });
  if (differing(wet(0, false), wet(0, false)) > 0) problems.push('water: two paintings of one moment differ');
  if (differing(wet(0, false), wet(500, false)) === 0) problems.push('water: nothing moves in 500 ms');
  if (differing(wet(0, true), wet(9000, true)) > 0) problems.push('water: moves although motion is reduced');
  return problems;
}

declare global {
  interface Window {
    __groundSheet?: { ready: boolean; sections: string[]; problems: string[] };
  }
}

function main(): void {
  terrainSheet('terrain-low', 'Terrain: river, marsh, channel, basin, river bank, rise', PATCHES.slice(0, 6));
  terrainSheet('terrain-high', 'Terrain: low desert, high desert, stone outcrops', PATCHES.slice(6));
  soilSheet();
  valleySheet(
    'bend',
    'A generated valley: bank, mound, basin, channels, back marsh, desert, cliffs',
    valley(),
    {},
  );
  closeUp('bend-close', 'The river bend, close', valley(), {});
  cropSheet();
  worksSheet();
  floodSheet();
  floodSizes();
  const farmed = farmedValley(14.5);
  valleySheet('valley', 'Everything together: a farmed valley in flood', farmed, { cover: true, waterAt: 0 });
  closeUp('valley-close', 'The farmed valley, close', farmed, { cover: true, waterAt: 0 });
  treeSheet();
  treeSizes();
  peopleSheet();
  boatSheet();
  iconSheet();
  iconPixels();
  lifeSheet();
  lifeClose();
  const problems = [...audit(), ...auditLife()];
  const out = document.getElementById('problems');
  if (out)
    out.textContent = problems.length > 0 ? problems.join('\n') : 'Drawing contract: no problems found.';
  const sections = [...document.querySelectorAll('section')].map((el) => el.id);
  window.__groundSheet = { ready: true, sections, problems };
}

main();
