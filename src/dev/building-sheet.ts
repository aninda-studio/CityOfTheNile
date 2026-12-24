// SPDX-License-Identifier: GPL-3.0-or-later
//
// Development only: a sheet of every building drawing, for judging the art by eye. It is opened through
// dev-buildings.html and photographed by scripts/dev/shot-buildings.mjs; it is not part of the game.
//
// To show more buildings, add their types to GROUPS (one picture per group) and, if they should be
// judged beside their neighbours, to a scene in SCENES. Nothing else needs to change.
import {
  type BuildingSprite,
  buildingHeight,
  drawBuilding,
  drawIcon,
  drawnBuildings,
  type IconId,
} from '../art';
import { PAL } from '../art/palette';
import { BUILD_ORDER, BUILDINGS } from '../content/buildings';
import { type BuildingId, GOOD_IDS } from '../core/types';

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
  {
    id: 'civic',
    title: 'Civic',
    types: ['townCentre', 'expeditionOffice', 'school', 'scribes', 'court', 'physician', 'guardPost'],
  },
  {
    id: 'religion',
    title: 'Religion and burial',
    types: ['temple', 'cemetery', 'shrine'],
  },
];

/** A building standing in the street: type, west and north tile, then home rank and variant. */
type Lot = readonly [type: BuildingId, x: number, y: number, level?: number, variant?: number];

/** A patch of town for judging buildings beside their neighbours. */
interface Scene {
  id: string;
  title: string;
  w: number;
  h: number;
  /** Tiles of river on the west side; black soil runs from there to `soilEnd`, then sand. */
  riverEnd: number;
  soilEnd: number;
  /** The road: its row and the columns it runs between. */
  road: readonly [row: number, from: number, to: number];
  lots: Lot[];
}

const SCENES: Scene[] = [
  {
    id: 'street',
    title: 'A street at tile 32, and the same enlarged twice',
    w: 14,
    h: 10,
    riverEnd: 2,
    soilEnd: 7,
    road: [4, 7, 14],
    lots: [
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
    ],
  },
  {
    id: 'town',
    title: 'The middle of a town at tile 32, and the same enlarged twice',
    w: 14,
    h: 11,
    riverEnd: 0,
    soilEnd: 0,
    road: [4, 0, 10],
    lots: [
      ['townCentre', 0, 1],
      ['scribes', 4, 2],
      ['court', 7, 2],
      ['temple', 10, 0],
      ['school', 0, 5],
      ['physician', 4, 5],
      ['guardPost', 7, 5],
      ['house', 8, 5, 3, 1],
      ['shrine', 11, 6],
      ['market', 4, 7],
      ['expeditionOffice', 0, 8],
      ['house', 4, 9, 2, 0],
      ['well', 6, 8],
      ['cemetery', 7, 8],
      ['house', 11, 9, 4, 2],
      ['guardPost', 13, 8],
    ],
  },
];

/** Pictures the building sites are spread over, so that none grows too tall to read. */
const STATE_PARTS = 4;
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
  for (const [type, level] of [
    ['house', 3],
    ['bakery', 0],
    ['scribes', 0],
    ['shrine', 0],
    ['guardPost', 0],
    ['temple', 0],
  ] as const) {
    if (!drawn.includes(type)) continue;
    cards.push({ title: `${type} at tile 64`, sand: states(type, level), soil: [], tiles: [64] });
  }
  return cards;
}

/** The date grove growing up, which is the one drawing that follows `progress`. */
function growthCard(): Card {
  const stages = [0, 0.25, 0.5, 0.75, 1].map((progress) => spriteOf('dateGrove', { progress }));
  return { title: 'dateGrove: progress 0, 25, 50, 75, 100%', sand: stages, soil: [], tiles: [32] };
}

function sceneGround(c: CanvasRenderingContext2D, scene: Scene, tile: number): void {
  ground(c, 0, 0, scene.w * tile, scene.h * tile, false, tile);
  ground(c, 0, 0, scene.soilEnd * tile, scene.h * tile, true, tile);
  c.fillStyle = PAL.river;
  c.fillRect(0, 0, scene.riverEnd * tile, scene.h * tile);
  const [row, from, to] = scene.road;
  c.fillStyle = PAL.road;
  c.fillRect(from * tile, row * tile + tile * 0.2, (to - from) * tile, tile * 0.6);
}

/** A patch of town at tile 32, once as the phone shows it and once enlarged pixel for pixel. */
function street(scene: Scene, drawn: ReadonlySet<BuildingId>): void {
  const tile = 32;
  const top = tile;
  const [small, sc] = canvasOf(scene.w * tile, scene.h * tile + top);
  sc.fillStyle = PAL.sandDark;
  sc.fillRect(0, 0, small.width, top);
  sc.translate(0, top);
  sceneGround(sc, scene, tile);
  const lots = scene.lots
    .filter((lot) => drawn.has(lot[0]))
    .sort((a, b) => {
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
  section(scene.id, scene.title, canvas);
}

/** The six buildings whose working, idle, damaged and ruinous looks are shown side by side. */
const LOOKS: readonly (readonly [BuildingId, number])[] = [
  ['house', 3],
  ['bakery', 0],
  ['potter', 0],
  ['scribes', 0],
  ['shrine', 0],
  ['townCentre', 0],
];

function lookCards(drawn: ReadonlySet<BuildingId>): Card[] {
  return LOOKS.filter(([type]) => drawn.has(type)).map(([type, level]) => ({
    title: `${type}: working, idle, damaged (40), ruinous (20)`,
    sand: [
      spriteOf(type, { level }),
      spriteOf(type, { level, active: false }),
      spriteOf(type, { level, hp: 40 }),
      spriteOf(type, { level, hp: 20, active: false }),
    ],
    soil: [],
    tiles: TILES,
  }));
}

const ICON_SIZES = [48, 32] as const;
const ICON_GAP = 6;
const ICONS_A_ROW = 14;
/** Paint tools, as the interface names their icons. */
const TOOL_ICONS: readonly IconId[] = ['road', 'grain-field', 'flax-field', 'dike', 'canal', 'erase'];

/** One row of icons on a button-coloured ground; returns the row's height. */
function iconRow(
  c: CanvasRenderingContext2D,
  ids: readonly IconId[],
  px: number,
  y: number,
  scale: number,
): number {
  const [small, sc] = canvasOf(ids.length * (px + ICON_GAP) + ICON_GAP, px + ICON_GAP * 2);
  sc.fillStyle = '#3a342e';
  sc.fillRect(0, 0, small.width, small.height);
  ids.forEach((id, i) => {
    const x = ICON_GAP + i * (px + ICON_GAP);
    sc.fillStyle = PAL.sandLight;
    sc.fillRect(x, ICON_GAP, px, px);
    sc.save();
    sc.translate(x, ICON_GAP);
    drawIcon(sc, id, px);
    sc.restore();
  });
  c.imageSmoothingEnabled = false;
  c.drawImage(small, 0, y, small.width * scale, small.height * scale);
  return small.height * scale + MARGIN;
}

/** Every icon at the sizes the interface uses, and the smaller size again enlarged twice. */
function icons(): void {
  // the town centre is not on the build bar, but its icon heads its panel
  const all: readonly IconId[] = ['townCentre', ...BUILD_ORDER, ...GOOD_IDS, ...TOOL_ICONS];
  const rows: (readonly IconId[])[] = [];
  for (let i = 0; i < all.length; i += ICONS_A_ROW) rows.push(all.slice(i, i + ICONS_A_ROW));
  const [canvas, c] = canvasOf(ICONS_A_ROW * (32 + ICON_GAP) * 2 + ICON_GAP * 2, 2400);
  let y = 0;
  for (const row of rows) {
    for (const px of ICON_SIZES) y += iconRow(c, row, px, y, 1);
  }
  for (const row of rows.slice(0, 3)) y += iconRow(c, row, 32, y, 2);
  const [cut, cc] = canvasOf(canvas.width, y);
  cc.drawImage(canvas, 0, 0);
  section(
    'icons',
    'Icons at 48 and 32 pixels (buildings in build order, then goods and tools); the buildings at 32 enlarged twice',
    cut,
  );
}

/**
 * Every type at the smallest tile sizes, enlarged pixel for pixel, to check that the far zoom stays
 * crisp: one picture for each tile size.
 */
function far(drawn: readonly BuildingId[]): void {
  for (const [tile, scale] of FAR_TILES) {
    const sprites = drawn.map((type) => spriteOf(type, { level: type === 'house' ? 3 : 0 }));
    const [, probe] = canvasOf(1, 1);
    const size = strip(probe, 0, 0, sprites, [tile], false, false);
    const [small, sc] = canvasOf(size.w, size.h);
    strip(sc, 0, 0, sprites, [tile], false, true);
    const wrap = Math.floor(SHEET_WIDTH / scale);
    const bands = Math.ceil(small.width / wrap);
    const [canvas, c] = canvasOf(SHEET_WIDTH, bands * (small.height * scale + MARGIN));
    c.imageSmoothingEnabled = false;
    for (let i = 0; i < bands; i++) {
      const w = Math.min(wrap, small.width - i * wrap);
      const y = i * (small.height * scale + MARGIN);
      c.drawImage(small, i * wrap, 0, w, small.height, 0, y, w * scale, small.height * scale);
    }
    section(`far-${tile}`, `Tile ${tile} enlarged ${scale} times`, canvas);
  }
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
    out.push(spriteOf(type, { level, hp: 10, variant: 1, active: false }));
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
  for (const scene of SCENES) street(scene, has);
  flow('looks', 'Working, idle, damaged and ruinous', lookCards(has));
  icons();
  const states = [...(has.has('dateGrove') ? [growthCard()] : []), ...stateCards(drawn)];
  const part = Math.ceil(states.length / STATE_PARTS);
  for (let i = 0; i < STATE_PARTS; i++) {
    flow(`states-${i + 1}`, `Building sites and damage (${i + 1})`, states.slice(i * part, (i + 1) * part));
  }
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
