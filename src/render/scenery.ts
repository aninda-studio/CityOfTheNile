// SPDX-License-Identifier: GPL-3.0-or-later
//
// What grows and stands on the land beside the player's buildings, and which photograph shows it: the trees
// of the map, each of a kind that grows on such ground; standing plants, few of them on dry land and closed beds of them
// in the swamps (reedbeds.ts); and the town's fabric (src/life/fabric.ts). Which kind grows where, and since when:
// docs/research/visual/land-plants.md, "The plants".
//
// A tree's kind follows from the land as it was made and from a fixed scatter of the tiles alone. So it is the
// same tree every time the town is opened, and nothing that is built beside it makes another of it.
// How all this comes onto the screen: scene/growth.ts, and for the fabric scene/buildings.ts.
import {
  type Building,
  Crop,
  Feature,
  type GameState,
  type MapState,
  type MissionDef,
  type SimContext,
  Terrain,
} from '../core/types';
import { ageOf } from '../life/ages';
import { growFabric, type Piece } from '../life/fabric';
import { floorOf } from '../life/floors';
import { TRUNK } from '../life/land';
import { scatter } from '../life/scatter';
import { theLandings, type WayPoint } from './land/landings';
import {
  type LookFiles,
  lookFiles,
  lookName,
  lookOf,
  PICTURES,
  type PictureList,
  pictureName,
} from './pictures';
import { LOTUS, LOTUS_LEAVES, type Reed, reedbedsOf, theCut } from './reedbeds';

/** Where the foot of a tree or plant stands in its photograph: in the middle of the tile, a little above its south edge. */
export const FOOT_X = TRUNK.x;
export const FOOT_Y = TRUNK.y;

export interface Scenery {
  /** Trees and plants grow and sway; a piece was made by people. */
  kind: 'tree' | 'plant' | 'piece';
  /** Its drawing in the list of pictures. */
  name: string;
  files: LookFiles;
  /** What it looks like in the time of the year when it has no flowers, if that differs. */
  bare?: LookFiles;
  /** Footprint in tiles. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** How far it stands from where the photograph has it, in tiles. */
  dx: number;
  dy: number;
  /** Its size beside the photograph's. */
  size: number;
  /** How far its picture rises above its footprint, in tiles on the screen. */
  rise: number;
  /** A number of its own from 0 to 1, for whatever sets it apart from its like. */
  own: number;
  /** How far from the north side of its footprint it stands, if not at the south side: what is further south is drawn over it. */
  foot?: number;
  /** Only for the plants of the swamps: how long the water stays there (`staysWet` in land/swamp.ts). */
  stays?: number;
  /** A tree that is no part of a grove: it makes room for a field. */
  wild?: boolean;
}

// ---------------------------------------------------------------- the land that plants tell apart

/** The nature of a tile for a tree: on the river's bank, by a swamp, on the plain, where the sand begins, out on the sand. */
export type Site = 'bank' | 'swamp' | 'plain' | 'seam' | 'sand';

/** Tiles from the water, the swamp and the seam of the desert in which their trees are found. */
const BANK = 3;
const SWAMP = 2;
const SEAM = 3;

/** Whether some ground lies within so many tiles. */
function within(map: MapState, x: number, y: number, far: number, terrain: number): boolean {
  for (let ty = Math.max(0, y - far); ty <= Math.min(map.h - 1, y + far); ty++) {
    for (let tx = Math.max(0, x - far); tx <= Math.min(map.w - 1, x + far); tx++) {
      if (map.terrain[ty * map.w + tx] === terrain) return true;
    }
  }
  return false;
}

export function siteAt(map: MapState, x: number, y: number): Site {
  const here = map.terrain[y * map.w + x];
  if (here === Terrain.Sand || here === Terrain.Rock)
    return within(map, x, y, SEAM, Terrain.Soil) || within(map, x, y, SEAM, Terrain.Marsh) ? 'seam' : 'sand';
  if (here === Terrain.Marsh || within(map, x, y, SWAMP, Terrain.Marsh)) return 'swamp';
  if (within(map, x, y, BANK, Terrain.Water)) return 'bank';
  return within(map, x, y, SEAM - 1, Terrain.Sand) ? 'seam' : 'plain';
}

// ---------------------------------------------------------------- trees

interface Sort {
  name: string;
  /** How common it is on each site, beside the others. */
  on: Readonly<Partial<Record<Site, number>>>;
  /** How much of that holds in each of the eight ages; all of it in every age when not told. */
  ages?: readonly number[];
}

/**
 * The wild and half wild trees of the valley. The sites and the ages are the sheet's: the acacia is the commonest
 * tree of all; date palms are missing in the first village, stand singly or in small clumps up to the sixth
 * mission, and make groves in the last two; doum palms are found in the south, and at the lake. How common each
 * is beside the others is [guess], after the words of the sheet and the count of charcoal it names. The persea is
 * not here: it was planted in gardens (src/life/fabric.ts).
 */
export const TREES: readonly Sort[] = [
  {
    name: 'tree-palm',
    on: { bank: 28, swamp: 6, plain: 34, seam: 4 },
    ages: [0, 0.2, 0.2, 0.2, 0.2, 0.25, 0.8, 1],
  },
  { name: 'tree-acacia', on: { bank: 30, swamp: 36, plain: 36, seam: 36, sand: 40 } },
  { name: 'tree-sycamore', on: { bank: 16, plain: 22, seam: 5 } },
  { name: 'tree-tamarisk', on: { bank: 8, swamp: 14, seam: 38, sand: 44 } },
  { name: 'tree-thorn', on: { bank: 12, swamp: 14, plain: 7, seam: 9, sand: 9 } },
  { name: 'tree-willow', on: { bank: 18, swamp: 14 } },
  {
    name: 'tree-dom',
    on: { bank: 5, plain: 4, seam: 6 },
    ages: [0, 1, 0, 0, 0, 1, 1, 1],
  },
  { name: 'tree-dead', on: { seam: 3, sand: 8 } },
];

const commonness = (t: Sort, site: Site, age: number): number => (t.on[site] ?? 0) * (t.ages?.[age - 1] ?? 1);

/** The first age in which palms stand in groves. */
const GROVES = 7;

/** Of the tamarisks on bare sand so many stand on the hillock of blown sand that they have caught; how many is a [guess]. */
const HILLOCKS = 0.7;

/** Trees of one grove are mostly of one kind: so many tiles across share a throw of the dice, and so many of its trees go by it. */
const GROVE = 6;
const ALIKE = 0.66;

/** Numbers that keep one throw apart from another at the same tile. */
const Throw = {
  lead: 31,
  alike: 32,
  kind: 33,
  look: 34,
  x: 35,
  y: 36,
  size: 37,
  own: 38,
  plant: 39,
  group: 40,
  hillock: 41,
} as const;

/** The kind of the tree on a tile, in one of the eight ages; the name of its drawing. */
export function treeAt(map: MapState, x: number, y: number, age: number): string {
  const site = siteAt(map, x, y);
  const roll =
    scatter(x, y, Throw.alike) < ALIKE
      ? scatter(Math.floor(x / GROVE), Math.floor(y / GROVE), Throw.lead)
      : scatter(x, y, Throw.kind);
  let sum = 0;
  for (const t of TREES) sum += commonness(t, site, age);
  let left = roll * sum;
  for (const t of TREES) {
    left -= commonness(t, site, age);
    if (left >= 0) continue;
    const drifts = t.name === 'tree-tamarisk' && map.terrain[y * map.w + x] === Terrain.Sand;
    return drifts && scatter(x, y, Throw.hillock) < HILLOCKS ? 'tree-hillock' : t.name;
  }
  return 'tree-acacia';
}

/** Of four palms that stand in a square, so many squares are shown as one group with its young shoots. */
const GROUPED = 0.6;

/** How far a tree may stand off the middle of its tile, and how its size varies beside the photograph's. */
const OFF_X = 0.2;
const OFF_NORTH = 0.3;
const SMALLEST = 0.84;
const LARGEST = 1.1;

function growTrees(list: PictureList, map: MapState, age: number, out: Scenery[]): void {
  const { w, h } = map;
  const kinds: (string | undefined)[] = [];
  const isTree = (i: number): boolean => map.feature[i] === Feature.Trees && map.bld[i] === 0;
  for (let i = 0; i < w * h; i++) if (isTree(i)) kinds[i] = treeAt(map, i % w, Math.floor(i / w), age);
  for (let i = 0; i < w * h; i++) {
    const name = kinds[i];
    if (!name) continue;
    const x = i % w;
    const y = (i - x) / w;
    const square = [i, i + 1, i + w, i + w + 1];
    const palms = name === 'tree-palm' && x + 1 < w && square.every((j) => kinds[j] === name);
    if (age >= GROVES && palms && scatter(x, y, Throw.group) < GROUPED) {
      const group = grown(list, 'tree', 'tree-palmgroup', x, y);
      if (group) {
        out.push(group);
        for (const j of square) kinds[j] = undefined;
        continue;
      }
    }
    const tree = grown(list, 'tree', name, x, y);
    if (tree) out.push(tree);
  }
}

/** One tree or plant with its look, its place and its size, or null when it has not been photographed. */
function grown(
  list: PictureList,
  kind: 'tree' | 'plant',
  name: string,
  x: number,
  y: number,
): Scenery | null {
  const files = lookNumbered(list, name, scatter(x, y, Throw.look));
  if (!files) return null;
  const { w, h } = files.drawing;
  const loose = w === 1 ? 1 : 0.4;
  return {
    kind,
    name,
    files,
    x,
    y,
    w,
    h,
    dx: (scatter(x, y, Throw.x) * 2 - 1) * OFF_X * loose,
    dy: -scatter(x, y, Throw.y) * OFF_NORTH * loose,
    size: SMALLEST + (LARGEST - SMALLEST) * scatter(x, y, Throw.size),
    rise: riseOf(files),
    own: scatter(x, y, Throw.own),
  };
}

const riseOf = ({ look, drawing }: LookFiles): number => Math.max(0, -(look.b.idle?.[1] ?? 0) / drawing.ppt);

/** One of a drawing's looks, by a throw from 0 to 1; null when none has been photographed. */
function lookNumbered(list: PictureList, name: string, roll: number): LookFiles | null {
  const n = looksOf(list, name);
  return n > 0 ? lookAt(list, name, Math.min(n - 1, Math.floor(roll * n))) : null;
}

function lookAt(list: PictureList, name: string, variant: number): LookFiles | null {
  const drawing = list[name];
  return drawing ? lookFiles(list, name, lookName(drawing, { level: 0, variant, side: 'e', step: 0 })) : null;
}

const COUNTS = new WeakMap<object, number>();

/** How many looks a drawing without ranks, sides and steps has, as far as they have been photographed without a gap. */
export function looksOf(list: PictureList, name: string): number {
  const drawing = list[name];
  if (!drawing) return 0;
  const known = COUNTS.get(drawing);
  if (known !== undefined) return known;
  let n = 0;
  while (n < Math.max(1, drawing.variants) && lookAt(list, name, n)) n++;
  COUNTS.set(drawing, n);
  return n;
}

// ---------------------------------------------------------------- standing plants

/** The nature of a tile for a plant that stands on dry land. */
type Bed = 'bank' | 'ditch' | 'fallow' | 'seam' | 'sand' | 'rock';

/** The share of the tiles of each sort on which a plant stands. Where they grow is the sheet's; how thickly is [guess]. */
const PLANTS: Readonly<Record<Bed, readonly (readonly [name: string, share: number, wild?: boolean])[]>> = {
  // Never papyrus on the open bank of the running river, and no lotus in it.
  bank: [
    ['plant-grass', 0.13],
    ['plant-scrub', 0.02],
  ],
  // Halfa grass. Reeds stand in beds at the edge of still water (reedbeds.ts): one clump by itself on a dry bank is none.
  ditch: [['plant-grass', 0.2]],
  fallow: [
    ['plant-grass', 0.07],
    ['plant-scrub', 0.012],
  ],
  seam: [
    ['plant-grass', 0.08, true],
    ['plant-scrub', 0.12, true],
    ['plant-stones', 0.03],
  ],
  sand: [
    ['plant-scrub', 0.03, true],
    ['plant-grass', 0.01, true],
    ['plant-stones', 0.05],
  ],
  rock: [
    ['plant-stones', 0.06],
    ['plant-scrub', 0.008, true],
  ],
};

/** The desert's edge was green in the first ages and thinned out as the rains failed: the share that is left of its plants, by age. */
const LIVING_EDGE: readonly number[] = [1, 1, 1, 0.7, 0.7, 0.45, 0.45, 0.45];

/** Beside houses and roads feet and goats leave this much. */
const TRODDEN = 0.35;

function bedAt(map: MapState, x: number, y: number): Bed {
  const here = map.terrain[y * map.w + x];
  if (here === Terrain.Rock) return 'rock';
  if (here === Terrain.Sand)
    return within(map, x, y, SEAM, Terrain.Soil) || within(map, x, y, SEAM, Terrain.Marsh) ? 'seam' : 'sand';
  if (beside(map, x, y, (i) => map.feature[i] === Feature.Canal)) return 'ditch';
  if (within(map, x, y, 1, Terrain.Water)) return 'bank';
  return within(map, x, y, 1, Terrain.Sand) ? 'seam' : 'fallow';
}

/** Whether one of the eight tiles round a tile is of some sort. */
function beside(map: MapState, x: number, y: number, is: (i: number) => boolean): boolean {
  for (let ty = Math.max(0, y - 1); ty <= Math.min(map.h - 1, y + 1); ty++) {
    for (let tx = Math.max(0, x - 1); tx <= Math.min(map.w - 1, x + 1); tx++) {
      if ((tx !== x || ty !== y) && is(ty * map.w + tx)) return true;
    }
  }
  return false;
}

/** Whether nothing that people made or planted lies on a tile. Fields come and go without the list being made anew: ask again when drawing. */
export function isWild(map: MapState, i: number): boolean {
  return (
    map.bld[i] === 0 && map.feature[i] === Feature.None && map.plan[i] === 0 && map.crop[i] === Crop.None
  );
}

function growPlants(list: PictureList, map: MapState, age: number, taken: Uint8Array, out: Scenery[]): void {
  const green = LIVING_EDGE[age - 1] ?? 1;
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const i = y * map.w + x;
      if (map.terrain[i] === Terrain.Water || map.terrain[i] === Terrain.Marsh || !isFree(map, taken, i))
        continue;
      const roll = scatter(x, y, Throw.plant);
      // Most tiles are bare: no need to look round them.
      if (roll >= 0.3) continue;
      const name = plantOn(bedAt(map, x, y), roll, green, () =>
        beside(map, x, y, (j) => map.bld[j] !== 0 || map.feature[j] === Feature.Road || taken[j] === 1),
      );
      const plant = name ? grown(list, 'plant', name, x, y) : null;
      if (!plant) continue;
      plant.dx *= 1.5;
      out.push(plant);
    }
  }
}

/** Whether nobody has built, dug or planned anything on a tile. */
const isFree = (map: MapState, taken: Uint8Array, i: number): boolean =>
  taken[i] === 0 && map.bld[i] === 0 && map.feature[i] === Feature.None && map.plan[i] === 0;

/** The foot of a clump of reeds lies so far south of its middle in the photograph, in tiles. */
const CLUMP = 0.22;
/** So far from the middle of a clump, in tiles, there has to be room for it. */
const ROOM = 0.35;

/** The plants of the swamps, less those that have been cut and those in whose place somebody has built or dug. */
function growReeds(
  list: PictureList,
  map: MapState,
  taken: Uint8Array,
  cut: ReadonlySet<Reed>,
  out: Scenery[],
): void {
  const free = (x: number, y: number): boolean =>
    x < 0 || y < 0 || x >= map.w || y >= map.h || isFree(map, taken, Math.floor(y) * map.w + Math.floor(x));
  for (const r of reedbedsOf(map)) {
    if (cut.has(r)) continue;
    if (!free(r.x - ROOM, r.y - ROOM) || !free(r.x + ROOM, r.y - ROOM)) continue;
    if (!free(r.x - ROOM, r.y + ROOM) || !free(r.x + ROOM, r.y + ROOM)) continue;
    const files = lookNumbered(list, r.name, r.look);
    if (!files) continue;
    const bare = r.name === LOTUS ? lookNumbered(list, LOTUS_LEAVES, r.look) : null;
    const [x, y] = [Math.floor(r.x), Math.floor(r.y)];
    out.push({
      kind: 'plant',
      name: r.name,
      files,
      x,
      y,
      w: 1,
      h: 1,
      dx: r.x - x - FOOT_X,
      dy: r.y + CLUMP * r.size - y - FOOT_Y,
      size: r.size,
      rise: riseOf(files),
      own: r.own,
      stays: r.stays,
      ...(bare ? { bare } : {}),
    });
  }
}

function plantOn(bed: Bed, roll: number, green: number, trodden: () => boolean): string | null {
  let sum = 0;
  for (const [name, share, wild] of PLANTS[bed]) {
    const from = sum;
    sum += share;
    if (roll >= sum) continue;
    // The one that is thinned out leaves its place empty, so that no other takes it.
    const part = (roll - from) / share;
    const left = wild ? green : 1;
    if (part >= left) return null;
    return part >= left * TRODDEN && trodden() ? null : name;
  }
  return null;
}

// ---------------------------------------------------------------- the town's fabric

/** Days after which it is looked again whether something has been added to the yards. */
const LOOK_AGAIN = 20;

/** What the fabric was grown from, and what came of it. */
interface Grown {
  map: MapState;
  rev: number;
  count: number;
  turn: number;
  pieces: readonly Piece[];
}

let last: Grown | null = null;

const samePiece = (a: Piece, b: Piece | undefined): boolean =>
  b !== undefined && a.name === b.name && a.look === b.look && a.x === b.x && a.y === b.y && a.of === b.of;

/** The sills of a building's doors, as its photograph has them. */
function doorsOf(b: Building, map: MapState, mission: MissionDef): readonly (readonly [number, number])[] {
  return lookOf(PICTURES, pictureName(PICTURES, b.type, mission), b, map)?.look.doors ?? [];
}

/** How far one gets from the side of a plot before something of its building stands in the way, up to a whole tile. */
function gapOf(b: Building, map: MapState, mission: MissionDef, at: readonly number[]): number {
  const files = lookOf(PICTURES, pictureName(PICTURES, b.type, mission), b, map);
  const floor = files && floorOf(files.name, files.drawing.w, files.drawing.h);
  const [x, y, dx, dy] = at as [number, number, number, number];
  const step = 1 / 16;
  let gap = step / 2;
  const isFree = (): boolean =>
    floor?.floored(x + 0.5 - b.x + dx * (0.5 - gap), y + 0.5 - b.y + dy * (0.5 - gap)) !== false;
  while (gap < 1 && isFree()) gap += step;
  return gap - step / 2;
}

/** Whether a tree on a tile would stand in a way down to the river or, seen from the south, before it. */
const wayHidden = (way: readonly WayPoint[], x: number, y: number): boolean =>
  way.some((p) => Math.abs(p.x - x - 0.5) < 1.1 && p.y > y - 1.4 && p.y < y + 1.4);

/**
 * What stands between the buildings now. The scene and the living town ask for it at every look and get the same
 * list as long as nothing has been added or taken away.
 */
export function fabricOf(s: GameState, ctx: SimContext): readonly Piece[] {
  const { map } = s;
  const turn = Math.floor(s.day / LOOK_AGAIN);
  const same = last?.map === map && last.rev === map.rev && last.count === s.buildings.length;
  if (last && same && last.turn === turn) return last.pieces;
  const landings = theLandings(map, s.buildings);
  const pieces = growFabric(s, ctx, {
    looks: (name) => looksOf(PICTURES, name),
    doors: (b) => doorsOf(b, map, ctx.mission),
    gap: (b, ...at) => gapOf(b, map, ctx.mission, at),
    tree: (x, y) => treeAt(map, x, y, ageOf(ctx.mission.yearBC)),
    trodden: (x, y) => landings.some(({ way }) => wayHidden(way, x, y)),
  });
  const before = last?.map === map ? last.pieces : [];
  const news = pieces.length !== before.length || pieces.some((p, k) => !samePiece(p, before[k]));
  last = {
    map,
    rev: map.rev,
    count: s.buildings.length,
    turn,
    pieces: news || last?.map !== map ? pieces : before,
  };
  return last.pieces;
}

/** Walls from west to east. They stand in the middle of their tile and end under the pictures of the houses on both sides. */
const ACROSS = /^fab-wall(Small)?(Early)?$/;

function putPieces(list: PictureList, pieces: readonly Piece[], out: Scenery[]): void {
  for (const p of pieces) {
    if (p.of === 0) {
      const wild = grown(list, 'tree', p.name, p.x, p.y);
      if (wild) out.push({ ...wild, wild: true });
      continue;
    }
    const files = lookAt(list, p.name, p.look);
    if (!files) continue;
    const planted = p.name.startsWith('tree-');
    out.push({
      kind: planted ? 'tree' : 'piece',
      name: p.name,
      files,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      dx: 0,
      dy: 0,
      size: planted ? 0.9 : 1,
      rise: riseOf(files),
      own: scatter(p.x, p.y, Throw.own),
      foot: ACROSS.test(p.name) ? 0.5 : undefined,
    });
  }
}

// ---------------------------------------------------------------- all of it

/** The scenery of a town, made anew only when the map has changed or something has grown in its yards. */
export class SceneryList {
  private items: readonly Scenery[] = [];
  private map: MapState | null = null;
  private rev = -1;
  private pieces: readonly Piece[] | null = null;

  constructor(private readonly list: PictureList = PICTURES) {}

  /** The same list as before while nothing has changed. */
  of(s: GameState, ctx: SimContext): readonly Scenery[] {
    const { map } = s;
    const pieces = fabricOf(s, ctx);
    if (this.map === map && this.rev === map.rev && this.pieces === pieces) return this.items;
    this.map = map;
    this.rev = map.rev;
    this.pieces = pieces;
    this.items = growScenery(this.list, map, ageOf(ctx.mission.yearBC), pieces, s.buildings);
    return this.items;
  }

  reset(): void {
    this.map = null;
    this.items = [];
    this.pieces = null;
  }
}

export function growScenery(
  list: PictureList,
  map: MapState,
  age: number,
  pieces: readonly Piece[],
  buildings: readonly Building[],
): Scenery[] {
  const out: Scenery[] = [];
  const taken = new Uint8Array(map.w * map.h);
  for (const p of pieces)
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) taken[y * map.w + x] = 1;
  growTrees(list, map, age, out);
  putPieces(list, pieces, out);
  growReeds(list, map, taken, theCut(map, buildings), out);
  growPlants(list, map, age, taken, out);
  return out;
}
