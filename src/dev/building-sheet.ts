// SPDX-License-Identifier: GPL-3.0-or-later
//
// Development only: a sheet of every building drawing, for judging the art by eye. It is opened through
// dev-buildings.html and photographed by scripts/dev/shot-buildings.mjs; it is not part of the game.
//
// To show more buildings, add their types to GROUPS (one picture per group) and, if they should be
// judged beside their neighbours, to a scene in SCENES. Nothing else needs to change. The great works
// have their own pictures: each one rising (`work-<type>`), finished at tile 64, at the far zoom, after
// a flood, and beside ordinary buildings for scale (SCALE_SCENES).
import {
  type BuildingSprite,
  buildingHeight,
  drawBuilding,
  drawIcon,
  drawnBuildings,
  greatWorks,
  type IconId,
  workStageAt,
} from '../art';
import { PAL } from '../art/palette';
import { BUILD_ORDER, BUILDINGS } from '../content/buildings';
import { MONUMENTS } from '../content/monuments';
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
  /** Shown once only, not enlarged as well: for scenes too wide to fit three times. */
  plain?: boolean;
  /** Tiles of open ground kept above the scene for what rises over its north edge (1 if not given). */
  sky?: number;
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

/** The great works beside ordinary buildings, to judge their scale. Every work is shown finished. */
const SCALE_SCENES: Scene[] = [
  {
    id: 'works-scale-desert',
    title: 'Great works on the desert edge beside ordinary buildings, tile 32',
    w: 43,
    h: 15,
    riverEnd: 0,
    soilEnd: 0,
    road: [14, 0, 43],
    plain: true,
    lots: [
      ['pyramid', 1, 2],
      ['stepPyramid', 14, 6],
      ['house', 14, 3, 2, 0],
      ['house', 16, 3, 3, 1],
      ['house', 18, 3, 5, 2],
      ['granary', 20, 2],
      ['sunTemple', 23, 6],
      ['temple', 30, 1],
      ['cemetery', 35, 3],
      ['mastaba', 30, 11],
      ['shrine', 35, 8],
      ['house', 38, 8, 1, 3],
      ['rockTomb', 39, 11],
      ['well', 34, 12],
      ['quarry', 39, 3],
    ],
  },
  {
    id: 'works-scale-town',
    title: 'Great works in the town beside ordinary buildings, tile 32',
    w: 36,
    h: 14,
    riverEnd: 0,
    soilEnd: 0,
    road: [13, 0, 36],
    plain: true,
    sky: 2,
    lots: [
      ['greatTemple', 1, 3],
      ['obelisks', 10, 11],
      ['house', 10, 4, 2, 0],
      ['house', 12, 4, 4, 1],
      ['whiteWalls', 15, 7],
      ['townCentre', 16, 2],
      ['scribes', 20, 3],
      ['temple', 23, 8],
      ['house', 24, 4, 3, 2],
      ['house', 26, 4, 5, 3],
      ['market', 28, 8],
      ['shrine', 28, 11],
      ['storehouse', 31, 10],
      ['house', 31, 6, 1, 0],
      ['guardPost', 34, 9],
    ],
  },
];

/** The points of a great work's progress shown on the sheet. */
const WORK_STEPS = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1] as const;
/** The finished works at tile 64, shared between pictures so that none grows too large to read. */
const WORKS_NEAR: readonly (readonly BuildingId[])[] = [
  ['pyramid', 'greatTemple'],
  ['stepPyramid', 'sunTemple', 'whiteWalls'],
  ['mastaba', 'rockTomb', 'obelisks'],
];

/** Works shown part-built at tile 64, to judge the detail of their building sites. */
const MID_NEAR: readonly (readonly [BuildingId, number])[] = [
  ['mastaba', 0.9],
  ['rockTomb', 0.6],
  ['obelisks', 0.3],
  ['whiteWalls', 0.6],
  ['sunTemple', 0.75],
  ['stepPyramid', 0.6],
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
      if (s.type === 'rockTomb') {
        // a rock tomb is only ever built on rock
        c.fillStyle = PAL.rock;
        c.fillRect(px - MARGIN / 2, y, s.w * tile + MARGIN, h);
      }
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
  const top = tile * (scene.sky ?? 1);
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
    if (type === 'rockTomb') {
      sc.fillStyle = PAL.rock;
      sc.fillRect(
        (x - 1) * tile,
        (y - 2) * tile,
        (BUILDINGS[type].w + 2) * tile,
        (BUILDINGS[type].h + 2) * tile,
      );
    }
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
  if (scene.plain) {
    section(scene.id, scene.title, small);
    return;
  }
  const [canvas, c] = canvasOf(small.width * 3 + MARGIN, small.height * 2);
  c.drawImage(small, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(small, small.width + MARGIN, 0, small.width * 2, small.height * 2);
  section(scene.id, scene.title, canvas);
}

/** A great work at a chosen point of its progress, in the stage that progress falls in. */
function workSprite(type: BuildingId, progress: number, over: Partial<BuildingSprite> = {}): BuildingSprite {
  const last = (MONUMENTS[type]?.stages.length ?? 1) - 1;
  const stage = progress >= 1 ? last : workStageAt(type, progress);
  return spriteOf(type, { progress, built: progress, stage, active: progress >= 1, ...over });
}

/** One great work rising: a card for each point of its progress, named by the stage it is in. */
function workCards(type: BuildingId): Card[] {
  return WORK_STEPS.map((progress) => {
    const sprite = workSprite(type, progress);
    const key = progress >= 1 ? 'finished' : (MONUMENTS[type]?.stages[sprite.stage]?.key ?? '');
    return { title: `${Math.round(progress * 100)}% ${key}`, sand: [sprite], soil: [], tiles: [32] };
  });
}

/** Every great work rising at tile 32, finished at tile 64, small at the far zoom and after a flood. */
function works(types: readonly BuildingId[]): void {
  for (const type of types) flow(`work-${type}`, `Great work: ${type}, rising, tile 32`, workCards(type));
  WORKS_NEAR.forEach((group, i) => {
    const cards = group
      .filter((type) => types.includes(type))
      .map((type) => ({ title: `${type}, finished`, sand: [workSprite(type, 1)], soil: [], tiles: [64] }));
    if (cards.length > 0) flow(`works-64-${i + 1}`, `Great works finished, tile 64 (${i + 1})`, cards);
  });
  flow(
    'works-mid-64',
    'Great works under way, tile 64',
    MID_NEAR.filter(([type]) => types.includes(type)).map(([type, progress]) => ({
      title: `${type} at ${Math.round(progress * 100)}%`,
      sand: [workSprite(type, progress)],
      soil: [],
      tiles: [64],
    })),
  );
  flow('works-near', 'Great works at tile 96, the closest zoom', [
    {
      title: 'rockTomb, obelisks (finished and rising), mastaba',
      sand: [
        workSprite('rockTomb', 1),
        workSprite('obelisks', 1),
        workSprite('obelisks', 0.6),
        workSprite('mastaba', 1),
      ],
      soil: [],
      tiles: [96],
    },
  ]);
  flow(
    'works-far',
    'Great works finished and half built, tile 14 and tile 20 (not enlarged)',
    types.map((type) => ({
      title: type,
      sand: [workSprite(type, 1), workSprite(type, 0.5)],
      soil: [],
      tiles: [14, 20],
    })),
  );
  flow(
    'works-looks',
    'Great works: idle, damaged while building, ruinous',
    types
      .filter((type) => BUILDINGS[type].w <= 8)
      .map((type) => ({
        title: type,
        sand: [
          workSprite(type, 1, { active: false }),
          workSprite(type, 0.6, { hp: 45 }),
          workSprite(type, 1, { hp: 15 }),
        ],
        soil: [],
        tiles: [32],
      })),
  );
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
  // room all round for what strays outside; more above for a work that rises high
  const pad = tile * Math.max(2, Math.ceil(buildingHeight(s.type, s.level)) + 1);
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

/** Every look of one great work that the renderer may ask for: each step of progress, idle, flooded. */
function workStatesOf(type: BuildingId): BuildingSprite[] {
  const out: BuildingSprite[] = [];
  for (let step = 0; step <= 16; step++) out.push(workSprite(type, step / 16, { variant: step % 4 }));
  out.push(workSprite(type, 1, { active: false, variant: 1 }));
  out.push(workSprite(type, 1, { hp: 15, variant: 2 }));
  out.push(workSprite(type, 0.5, { hp: 45 }));
  // a stage that has only just begun, while the progress shown still lags behind it
  const stages = MONUMENTS[type]?.stages.length ?? 1;
  for (let stage = 1; stage < stages; stage++) out.push(workSprite(type, 0, { stage }));
  return out;
}

/** How far a drawing may overhang its footprint at the sides and the south, in tiles. */
const OVERHANG = 0.15;

/** Check the drawing contract: stay inside the footprint and the declared rise; same input, same picture. */
function audit(drawn: readonly BuildingId[], worksDrawn: readonly BuildingId[]): string[] {
  const problems: string[] = [];
  const rises: string[] = [];
  for (const type of [...drawn, ...worksDrawn]) {
    const work = worksDrawn.includes(type);
    const highest = new Map<number, number>();
    for (const s of work ? workStatesOf(type) : statesOf(type)) {
      const name = `${type} L${s.level} v${s.variant} built ${s.built} hp ${s.hp} stage ${s.stage} progress ${s.progress}`;
      // the largest works are checked at two sizes only, to keep the sheet quick to load
      for (const tile of work && s.w > 8 ? [32, 14] : [32, 64, 14]) {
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
  const greats = greatWorks();
  works(greats);
  for (const scene of SCALE_SCENES) street(scene, new Set([...drawn, ...greats]));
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
  const problems = audit(drawn, greats);
  const out = document.getElementById('problems');
  if (out) out.textContent = problems.join('\n');
  const sections = [...document.querySelectorAll('section')].map((el) => el.id);
  window.__sheet = { ready: true, sections, problems };
}

main();
