// SPDX-License-Identifier: GPL-3.0-or-later
//
// Development only: a sheet of every building drawing, for judging the art by eye. It is opened through
// dev-buildings.html and photographed by scripts/dev/shot-buildings.mjs; it is not part of the game.
//
// To show more buildings, add their types to GROUPS (one picture per group) and, if they should be
// judged beside their neighbours, to STREET. Nothing else needs to change.
import { type BuildingSprite, buildingHeight, drawBuilding, drawnBuildings } from '../art';
import { PAL } from '../art/palette';
import { BUILDINGS } from '../content/buildings';
import type { BuildingId } from '../core/types';

interface Group {
  id: string;
  title: string;
  types: BuildingId[];
}

/** One picture per group: each type at tile 64 and tile 32, working on sand and idle on black soil. */
const GROUPS: Group[] = [
  {
    id: 'food',
    title: 'Food',
    types: ['granary', 'bakery', 'pasture', 'dateGrove', 'fishery', 'garden', 'huntersCamp'],
  },
  {
    id: 'water-materials',
    title: 'Water and materials',
    types: ['quarry', 'brickyard', 'reedCutter', 'woodcutter', 'nilometer', 'ferry', 'well', 'shaduf'],
  },
  {
    id: 'crafts-storage',
    title: 'Crafts, storage and movement',
    types: ['storehouse', 'dock', 'market', 'potter', 'weaver', 'papyrusMaker', 'coppersmith', 'goldsmith'],
  },
];

/** A building standing in the street: type, west and north tile, then home rank and variant. */
type Lot = readonly [type: BuildingId, x: number, y: number, level?: number, variant?: number];

const STREET_W = 14;
const STREET_H = 10;
/** Tiles of river on the street's west side; black soil runs from there to SOIL_END, then sand. */
const RIVER_END = 2;
const SOIL_END = 7;
const ROAD_ROW = 4;
const STREET: Lot[] = [
  ['fishery', 2, 0],
  ['shaduf', 4, 1],
  ['garden', 5, 0],
  ['dock', 2, 3],
  ['ferry', 2, 6],
  ['pasture', 4, 5],
  ['reedCutter', 2, 8],
  ['brickyard', 4, 8],
  ['house', 8, 0, 1, 0],
  ['house', 10, 0, 2, 1],
  ['house', 12, 0, 3, 2],
  ['well', 7, 3],
  ['bakery', 8, 2],
  ['market', 12, 2],
  ['house', 7, 5, 4, 3],
  ['potter', 9, 5],
  ['house', 11, 5, 5, 0],
  ['well', 13, 6],
  ['granary', 7, 7],
  ['storehouse', 10, 7],
];

const MARGIN = 10;
const LABEL = 16;
const TILES = [64, 32] as const;
const SHEET_WIDTH = 1380;
/** Types shown at the closest zoom. */
const NEAR: BuildingId[] = ['house', 'goldsmith', 'potter', 'shaduf'];
/** Far-zoom tile sizes and how much each is enlarged on the sheet. */
const FAR_TILES = [
  [14, 3],
  [20, 2],
] as const;

function spriteOf(type: BuildingId, over: Partial<BuildingSprite> = {}): BuildingSprite {
  const def = BUILDINGS[type];
  return {
    type,
    w: def.w,
    h: def.h,
    level: type === 'house' ? 2 : 0,
    built: 1,
    stage: 0,
    progress: 1,
    hp: 100,
    variant: 0,
    active: true,
    season: 1,
    ...over,
  };
}

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  const c = canvas.getContext('2d');
  if (!c) throw new Error('no 2D canvas');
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

/** Flat ground with a faint tile grid, so that footprints can be read off the picture. */
function ground(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  soil: boolean,
  tile: number,
): void {
  c.fillStyle = soil ? PAL.silt : PAL.sand;
  c.fillRect(x, y, w, h);
  c.fillStyle = soil ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  for (let gx = x; gx < x + w; gx += tile) c.fillRect(gx, y, 1, h);
  for (let gy = y; gy < y + h; gy += tile) c.fillRect(x, gy, w, 1);
}

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  c.font = '12px sans-serif';
  c.textBaseline = 'top';
  c.fillStyle = '#efe6cf';
  c.fillText(text, x, y);
}

/** Tiles of sky a drawing is given on the sheet, so that every row lines up whatever the rise. */
function headroom(s: BuildingSprite): number {
  return Math.ceil(buildingHeight(s.type, s.level) * 4 + 1) / 4;
}

/** A strip of ground with the given sprites standing on it side by side; returns the strip's size. */
function strip(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  sprites: readonly BuildingSprite[],
  tiles: readonly number[],
  soil: boolean,
  paint: boolean,
): { w: number; h: number } {
  let w = MARGIN;
  let h = 0;
  for (const s of sprites) {
    for (const tile of tiles) {
      w += s.w * tile + MARGIN;
      h = Math.max(h, (s.h + headroom(s)) * tile + MARGIN);
    }
  }
  if (!paint) return { w, h };
  ground(c, x, y, w, h, soil, 32);
  let px = x + MARGIN;
  for (const s of sprites) {
    for (const tile of tiles) {
      c.save();
      c.translate(px, y + h - MARGIN - s.h * tile);
      drawBuilding(c, s, tile, 0);
      c.restore();
      px += s.w * tile + MARGIN;
    }
  }
  return { w, h };
}

interface Card {
  title: string;
  /** Sprites shown working on sand and (as given by `idle`) on black soil. */
  sand: BuildingSprite[];
  soil: BuildingSprite[];
  tiles: readonly number[];
}

function cardSize(c: CanvasRenderingContext2D, card: Card): { w: number; h: number } {
  const a = strip(c, 0, 0, card.sand, card.tiles, false, false);
  const b = strip(c, 0, 0, card.soil, card.tiles, true, false);
  return { w: a.w + b.w, h: Math.max(a.h, b.h) + LABEL };
}

function paintCard(c: CanvasRenderingContext2D, card: Card, x: number, y: number): void {
  label(c, card.title, x + 2, y);
  const a = strip(c, x, y + LABEL, card.sand, card.tiles, false, true);
  strip(c, x + a.w, y + LABEL, card.soil, card.tiles, true, true);
}

/** Lay cards out left to right, wrapping at the sheet's width, and paint them on one canvas. */
function flow(id: string, title: string, cards: readonly Card[]): void {
  const [, probe] = canvasOf(1, 1);
  const places: { card: Card; x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  let width = 0;
  for (const card of cards) {
    const size = cardSize(probe, card);
    if (x > 0 && x + size.w > SHEET_WIDTH) {
      x = 0;
      y += rowH + MARGIN;
      rowH = 0;
    }
    places.push({ card, x, y });
    x += size.w + MARGIN;
    width = Math.max(width, x);
    rowH = Math.max(rowH, size.h);
  }
  const [canvas, c] = canvasOf(width, y + rowH);
  for (const place of places) paintCard(c, place.card, place.x, place.y);
  section(id, title, canvas);
}

function groupCards(group: Group, drawn: ReadonlySet<BuildingId>): Card[] {
  return group.types
    .filter((type) => drawn.has(type))
    .map((type) => ({
      title: `${type}: working on sand, idle on black soil`,
      sand: [spriteOf(type)],
      soil: [spriteOf(type, { active: false, variant: 1 })],
      tiles: TILES,
    }));
}

function homeCards(): Card[] {
  const cards: Card[] = [];
  for (let level = 1; level <= 5; level++) {
    const of = (active: boolean): BuildingSprite[] =>
      [0, 1, 2].map((variant) => spriteOf('house', { level, variant, active }));
    cards.push({
      title: `house rank ${level}, variants 0 to 2, tile 64`,
      sand: of(true),
      soil: [],
      tiles: [64],
    });
    cards.push({
      title: 'tile 32: working on sand, idle on soil',
      sand: of(true),
      soil: of(false),
      tiles: [32],
    });
  }
  return cards;
}

/** Building sites at each quarter and the damaged look, at tile 32 with one at tile 64 for detail. */
function stateCards(drawn: readonly BuildingId[]): Card[] {
  const cards: Card[] = [];
  const states = (type: BuildingId, level: number): BuildingSprite[] => [
    ...[0, 0.25, 0.5, 0.75].map((built) => spriteOf(type, { built, level, active: false })),
    spriteOf(type, { hp: 40, level }),
  ];
  for (const type of drawn) {
    if (type === 'house') {
      for (const level of [1, 3, 5]) {
        cards.push({
          title: `house ${level}: 0, 25, 50, 75%, damaged`,
          sand: states(type, level),
          soil: [],
          tiles: [32],
        });
      }
    } else {
      cards.push({ title: `${type}: 0, 25, 50, 75%, damaged`, sand: states(type, 0), soil: [], tiles: [32] });
    }
  }
  cards.push({ title: 'house 3 at tile 64', sand: states('house', 3), soil: [], tiles: [64] });
  cards.push({ title: 'bakery at tile 64', sand: states('bakery', 0), soil: [], tiles: [64] });
  return cards;
}

/** The date grove growing up, which is the one drawing that follows `progress`. */
function growthCard(): Card {
  const stages = [0, 0.25, 0.5, 0.75, 1].map((progress) => spriteOf('dateGrove', { progress }));
  return { title: 'dateGrove: progress 0, 25, 50, 75, 100%', sand: stages, soil: [], tiles: [32] };
}

function streetGround(c: CanvasRenderingContext2D, tile: number): void {
  ground(c, 0, 0, STREET_W * tile, STREET_H * tile, false, tile);
  ground(c, 0, 0, SOIL_END * tile, STREET_H * tile, true, tile);
  c.fillStyle = PAL.river;
  c.fillRect(0, 0, RIVER_END * tile, STREET_H * tile);
  c.fillStyle = PAL.road;
  c.fillRect(SOIL_END * tile, ROAD_ROW * tile + tile * 0.2, (STREET_W - SOIL_END) * tile, tile * 0.6);
}

/** A patch of town at tile 32, once as the phone shows it and once enlarged pixel for pixel. */
function street(drawn: ReadonlySet<BuildingId>): void {
  const tile = 32;
  const top = tile;
  const [small, sc] = canvasOf(STREET_W * tile, STREET_H * tile + top);
  sc.fillStyle = PAL.sandDark;
  sc.fillRect(0, 0, small.width, top);
  sc.translate(0, top);
  streetGround(sc, tile);
  const lots = STREET.filter((lot) => drawn.has(lot[0])).sort((a, b) => {
    return a[2] + BUILDINGS[a[0]].h - (b[2] + BUILDINGS[b[0]].h);
  });
  lots.forEach(([type, x, y, level, variant], i) => {
    sc.save();
    sc.translate(x * tile, y * tile);
    drawBuilding(
      sc,
      spriteOf(type, { level: level ?? 0, variant: variant ?? i % 4, active: i % 5 !== 4 }),
      tile,
      0,
    );
    sc.restore();
  });
  const [canvas, c] = canvasOf(small.width * 3 + MARGIN, small.height * 2);
  c.drawImage(small, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(small, small.width + MARGIN, 0, small.width * 2, small.height * 2);
  section('street', 'A street at tile 32, and the same enlarged twice', canvas);
}

/** Every type at the smallest tile sizes, enlarged pixel for pixel, to check that the far zoom stays crisp. */
function far(drawn: readonly BuildingId[]): void {
  const rows = FAR_TILES.map(([tile, scale]) => {
    const sprites = drawn.map((type) => spriteOf(type, { level: type === 'house' ? 3 : 0 }));
    const [, probe] = canvasOf(1, 1);
    const size = strip(probe, 0, 0, sprites, [tile], false, false);
    const [small, sc] = canvasOf(size.w, size.h);
    strip(sc, 0, 0, sprites, [tile], false, true);
    return { small, scale, wrap: Math.floor(SHEET_WIDTH / scale) };
  });
  let height = 0;
  for (const row of rows)
    height += Math.ceil(row.small.width / row.wrap) * (row.small.height * row.scale + MARGIN);
  const [canvas, c] = canvasOf(SHEET_WIDTH, height);
  c.imageSmoothingEnabled = false;
  let y = 0;
  for (const { small, scale, wrap } of rows) {
    for (let x = 0; x < small.width; x += wrap) {
      const w = Math.min(wrap, small.width - x);
      c.drawImage(small, x, 0, w, small.height, 0, y, w * scale, small.height * scale);
      y += small.height * scale + MARGIN;
    }
  }
  section('far', 'Tile 14 enlarged three times, tile 20 enlarged twice', canvas);
}

/** Painted bounds of one drawing, in tiles from the footprint's top-left corner. */
function bounds(
  s: BuildingSprite,
  tile: number,
): { l: number; t: number; r: number; b: number; data: Uint8ClampedArray } {
  const pad = tile * 2;
  const [canvas, c] = canvasOf(s.w * tile + pad * 2, s.h * tile + pad * 2);
  c.translate(pad, pad);
  drawBuilding(c, s, tile, 0);
  const { data, width, height } = c.getImageData(0, 0, canvas.width, canvas.height);
  let l = width;
  let t = height;
  let r = 0;
  let b = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) < 24) continue;
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
  }
  return { l: (l - pad) / tile, t: (t - pad) / tile, r: (r + 1 - pad) / tile, b: (b + 1 - pad) / tile, data };
}

/** Every state of one type that the renderer may ask for. */
function statesOf(type: BuildingId): BuildingSprite[] {
  const levels = type === 'house' ? [1, 2, 3, 4, 5] : [0];
  const out: BuildingSprite[] = [];
  for (const level of levels) {
    for (const variant of [0, 1, 2, 3]) {
      for (const active of [true, false]) out.push(spriteOf(type, { level, variant, active }));
      out.push(spriteOf(type, { level, variant, hp: 30 }));
    }
    for (const built of [0, 0.25, 0.5, 0.875]) out.push(spriteOf(type, { level, built, active: false }));
    for (const progress of [0, 0.5]) out.push(spriteOf(type, { level, progress }));
  }
  return out;
}

/** How far a drawing may overhang its footprint at the sides and the south, in tiles. */
const OVERHANG = 0.15;

/** Check the drawing contract: stay inside the footprint and the declared rise; same input, same picture. */
function audit(drawn: readonly BuildingId[]): string[] {
  const problems: string[] = [];
  const rises: string[] = [];
  for (const type of drawn) {
    const highest = new Map<number, number>();
    for (const s of statesOf(type)) {
      const name = `${type} L${s.level} v${s.variant} built ${s.built} hp ${s.hp} progress ${s.progress}`;
      for (const tile of [32, 64, 14]) {
        const box = bounds(s, tile);
        const rise = buildingHeight(type, s.level);
        if (-box.t > rise + 1 / tile)
          problems.push(`${name} @${tile}: rises ${(-box.t).toFixed(2)}, declared ${rise}`);
        if (box.l < -OVERHANG || box.r > s.w + OVERHANG) {
          problems.push(`${name} @${tile}: sides ${box.l.toFixed(2)} to ${box.r.toFixed(2)} of ${s.w}`);
        }
        if (box.b > s.h + OVERHANG) problems.push(`${name} @${tile}: south ${box.b.toFixed(2)} of ${s.h}`);
        highest.set(s.level, Math.max(highest.get(s.level) ?? 0, -box.t));
        if (tile === 32 && bounds(s, tile).data.some((v, i) => v !== box.data[i])) {
          problems.push(`${name}: two drawings differ`);
        }
      }
    }
    for (const [level, rise] of highest) {
      rises.push(`${type}${level ? level : ''} ${rise.toFixed(2)}/${buildingHeight(type, level)}`);
    }
  }
  problems.push(`measured rise / declared: ${rises.join(', ')}`);
  return problems;
}

declare global {
  interface Window {
    __sheet?: { ready: boolean; sections: string[]; problems: string[] };
  }
}

function main(): void {
  const drawn = drawnBuildings();
  const has = new Set(drawn);
  flow('homes', 'Homes: five ranks, three variants', homeCards());
  for (const group of GROUPS) {
    const cards = groupCards(group, has);
    if (cards.length > 0) flow(`group-${group.id}`, group.title, cards);
  }
  street(has);
  const states = [...(has.has('dateGrove') ? [growthCard()] : []), ...stateCards(drawn)];
  const half = Math.ceil(states.length / 2);
  flow('states-1', 'Building sites and damage (1)', states.slice(0, half));
  flow('states-2', 'Building sites and damage (2)', states.slice(half));
  far(drawn);
  flow('near', 'Tile 96, the closest zoom', [
    {
      title: 'house 5, goldsmith, potter, shaduf',
      sand: NEAR.filter((type) => has.has(type)).map((type) =>
        spriteOf(type, { level: type === 'house' ? 5 : 0 }),
      ),
      soil: [],
      tiles: [96],
    },
  ]);
  const problems = audit(drawn);
  const out = document.getElementById('problems');
  if (out) out.textContent = problems.join('\n');
  const sections = [...document.querySelectorAll('section')].map((el) => el.id);
  window.__sheet = { ready: true, sections, problems };
}

main();
