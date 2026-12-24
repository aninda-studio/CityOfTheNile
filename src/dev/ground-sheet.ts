// SPDX-License-Identifier: GPL-3.0-or-later
//
// Development only: a sheet of the ground art (terrain, ground cover and water) on small hand-made maps,
// for judging the drawings by eye. It is opened through dev-ground.html and photographed by
// scripts/dev/shot-ground.mjs; it is not part of the game.
//
// Each section is one canvas. The larger scenes are painted in small blocks of tiles, as the renderer
// paints its cached chunks, so that a seam between blocks would show here first; `audit` checks the same
// thing, and the rest of the drawing contract, by comparing pixels.
import { drawGroundCover } from '../art/cover';
import { drawGround } from '../art/ground';
import { PAL } from '../art/palette';
import { drawWater } from '../art/water';
import { floodReachAt } from '../core/flood';
import { createMap } from '../core/map';
import { Crop, CropStage, Feature, type MapState, Terrain } from '../core/types';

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
function land(map: MapState, x: number, y: number, terrain: number, cubits: number, fert = 0, wet = 0): void {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return;
  const i = y * map.w + x;
  map.terrain[i] = terrain;
  map.elev[i] = Math.round(cubits * 4);
  map.fert[i] = fert;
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
    else land(map, x, y, Terrain.Soil, 13, 55 + Math.round(wob(x >> 1, y >> 1, 1) * 30), 35);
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

const PATCHES: readonly Patch[] = [
  { name: 'river', make: () => patch((m, x, y) => land(m, x, y, Terrain.Water, 0)) },
  { name: 'marsh', make: () => patch((m, x, y) => land(m, x, y, Terrain.Marsh, 6 + wob(x, y, 2) * 3)) },
  {
    name: 'black land',
    make: () => patch((m, x, y) => land(m, x, y, Terrain.Soil, 13, 85 - x * 5, 95 - y * 9)),
  },
  {
    name: 'mound in black land',
    make: () =>
      patch((m, x, y) => land(m, x, y, Terrain.Soil, inBlock(x, y) ? 20 : 14, 75, inBlock(x, y) ? 15 : 70)),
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

const FERTILITY = [20, 60, 100] as const;
const MOISTURE = [0, 50, 100] as const;

function soilGrid(c: CanvasRenderingContext2D, x0: number, y0: number, tile: number, size: number): number {
  const side = tile * size;
  FERTILITY.forEach((fert, row) => {
    MOISTURE.forEach((wet, col) => {
      const map = createMap(size, size);
      each(map, (x, y) => land(map, x, y, Terrain.Soil, 13, fert, wet));
      const x = x0 + col * (side + GAP);
      const y = y0 + row * (side + LABEL + GAP);
      label(c, `fertility ${fert}, moisture ${wet}`, x, y);
      paint(c, map, x, y + LABEL, { tile });
    });
  });
  return 3 * (side + GAP);
}

function soilSheet(): void {
  const [canvas, c] = canvasOf(GAP + 3 * (192 + GAP) + 3 * (160 + GAP), GAP + 3 * (192 + LABEL + GAP));
  const used = soilGrid(c, GAP, GAP, 64, 3);
  soilGrid(c, GAP + used, GAP, 32, 5);
  section('soil', 'Black land by fertility and moisture (tile 64 and 32)', canvas);
}

// ---------------------------------------------------------------- the valley

const VALLEY_W = 30;
const VALLEY_H = 20;

function riverCentre(y: number): number {
  return 8 + 3 * Math.sin((y / (VALLEY_H - 1)) * Math.PI * 1.2 + 0.4);
}

function isMound(x: number, y: number): boolean {
  return Math.hypot(x - 14, y - 5) < 1.7 || Math.hypot(x - 16.5, y - 14.5) < 1.5;
}

function valleyTile(map: MapState, x: number, y: number): void {
  const d = x + 0.5 - riverCentre(y);
  const far = Math.abs(d);
  const sandAt = 19 + Math.round(1.3 * Math.sin(y * 0.5 + 1));
  const rockAt = 24 + Math.round(1.6 * Math.sin(y * 0.7));
  if (far < 2) land(map, x, y, Terrain.Water, 0);
  else if (far < 3.2 && (d < 0 ? y >= 2 && y <= 9 : y >= 10 && y <= 17))
    land(map, x, y, Terrain.Marsh, 6 + far);
  else if (x <= 1 && d < 0) land(map, x, y, Terrain.Sand, 19 + (1 - x) * 3);
  else if (x >= rockAt) land(map, x, y, Terrain.Rock, 30 + (x - rockAt) * 4);
  else if (x >= sandAt) land(map, x, y, Terrain.Sand, 18 + (x - sandAt) * 1.8);
  else if (isMound(x, y)) land(map, x, y, Terrain.Soil, 20, 60, 10);
  else {
    const fert = 35 + Math.round(wob(x >> 1, y >> 1, 3) * 60);
    land(map, x, y, Terrain.Soil, 10.5 + far * 0.6, fert, Math.max(0, Math.round(100 - far * 8)));
  }
}

function addOutcrops(map: MapState): void {
  each(map, (x, y, i) => {
    if (map.terrain[i] !== Terrain.Rock) return;
    if (Math.hypot(x - 26.5, y - 4.5) < 1.9) map.feature[i] = Feature.Limestone;
    if (Math.hypot(x - 27.5, y - 13.5) < 1.9) map.feature[i] = Feature.Granite;
  });
}

/** A river bend with marsh, plain, two mounds, the desert edge, cliffs and both kinds of stone. */
function valley(): MapState {
  const map = createMap(VALLEY_W, VALLEY_H);
  each(map, (x, y) => valleyTile(map, x, y));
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
  line(map, 12, 16, 17, 16, (i) => {
    if (map.terrain[i] !== Terrain.Water) map.feature[i] = Feature.Canal;
  });
  line(map, 17, 17, 17, 18, (i) => {
    map.feature[i] = Feature.Canal;
  });
  line(map, 18, 18, 21, 18, (i) => {
    map.plan[i] = Feature.Canal;
  });
  const stages = [CropStage.Empty, CropStage.Sown, CropStage.Growing, CropStage.Ripe, CropStage.Stubble];
  each(map, (x, y) => {
    if (x < 11 || x > 18 || y < 4 || y > 15 || isMound(x, y)) return;
    const block = Math.floor((x - 11) / 3) + Math.floor((y - 4) / 3) * 3;
    plant(map, x, y, block % 4 === 3 ? Crop.Flax : Crop.Grain, stages[block % 5] ?? 0, 20 + block * 9);
  });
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
    land(map, x, y, Terrain.Soil, 13, 70, state.wet);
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
    else if (Math.hypot(x - 10.5, y - 2) < 1.3) land(map, x, y, Terrain.Soil, 20, 60, 20);
    else land(map, x, y, Terrain.Soil, 9.6 + (x - 3) * 0.7 + wob(x, y, 5) * 0.9, 70, 60);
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
  terrainSheet('terrain-low', 'Terrain: river, marsh, black land, mound', PATCHES.slice(0, 4));
  terrainSheet('terrain-high', 'Terrain: low desert, high desert, stone outcrops', PATCHES.slice(4));
  soilSheet();
  valleySheet('bend', 'A river bend: marsh, mounds, desert edge, cliffs, outcrops', valley(), {});
  closeUp('bend-close', 'The river bend, close', valley(), {});
  cropSheet();
  worksSheet();
  floodSheet();
  floodSizes();
  const farmed = farmedValley(14.5);
  valleySheet('valley', 'Everything together: a farmed valley in flood', farmed, { cover: true, waterAt: 0 });
  closeUp('valley-close', 'The farmed valley, close', farmed, { cover: true, waterAt: 0 });
  const problems = audit();
  const out = document.getElementById('problems');
  if (out)
    out.textContent = problems.length > 0 ? problems.join('\n') : 'Drawing contract: no problems found.';
  const sections = [...document.querySelectorAll('section')].map((el) => el.id);
  window.__groundSheet = { ready: true, sections, problems };
}

main();
