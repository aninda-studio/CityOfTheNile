// SPDX-License-Identifier: GPL-3.0-or-later
//
// The town's fabric: yards, ovens, pens, low walls, ash and old ruins that fill the free ground between the
// player's buildings (docs/design/notes/living-town.md, Contract 5). It is scenery that grows by itself: it
// costs nothing, gives nothing, is never saved, never stands in the way of a building, and is worked out
// from the state whenever the map has changed.
//
// How it grows. Every building wishes for a few things round it, by what it is, how long it has stood and
// what its people are; the oldest building asks first. A wish is granted where the ground is free and dry,
// where no door is blocked, and where nobody's way is cut: a tile may be filled only if its open
// neighbours still reach one another round it, so that whatever could be walked to before can still be
// walked to after. The same state gives the same fabric every time.
//
// What is left of the river's bank has the trees that stood there before the town did.
import { QC } from '../core/constants';
import { floodSills } from '../core/flood';
import {
  type Building,
  type BuildingDef,
  type BuildingId,
  Crop,
  Feature,
  type GameState,
  type MapState,
  type SimContext,
  Terrain,
} from '../core/types';
import { ageOf } from './ages';
import { isOfBrick } from './handwork';
import { drawn, scatter } from './scatter';

/** One thing that stands on the free ground. */
export interface Piece {
  /** Its model in the list of pictures: `fab-yard`, `fab-wallDownEarly`, `tree-persea`. */
  name: string;
  /** Which of the model's looks. */
  look: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Id of the building it belongs to; 0 for a tree that nobody planted. */
  of: number;
  /** Nobody walks through it. */
  closed: boolean;
}

/** What the fabric has to know besides the state. */
export interface FabricSources {
  /** How many looks a model has; 0 if there is no picture of it, and then it is not put anywhere. */
  looks(name: string): number;
  /** The sills of a building's doors, in tiles from the corner of its footprint; none if not known. */
  doors(b: Building): readonly (readonly [x: number, y: number])[];
  /**
   * How far inside its plot a building's wall stands, or whatever else it has there, in tiles: looking at it in the
   * middle of one of its tiles from the side on which (dx, dy) lies. More than a tile where nothing stands.
   */
  gap(b: Building, x: number, y: number, dx: number, dy: number): number;
  /** The kind of tree that grows wild on a tile, by the name of its drawing; without this there are none. */
  tree?(x: number, y: number): string;
  /** Whether people go down to the water there, or just behind it: a tree would stand in their way or hide them. */
  trodden?(x: number, y: number): boolean;
}

/** Before this the houses are of posts, reeds and clay, and so is what stands round them (missions 1 and 2). */
const EARLY_UNTIL_BC = 3300;
/** What stood there when the story began is taken to be this old, in days. */
const OLD = 4000;
/** Half the free ground beside a home is filled when it has stood for two years; the rest is where people walk. */
const FULL = 0.55;
const FULL_AFTER = 700;
/** Ground that goes under in a flood this much above the usual one is still called dry, in cubits. */
const MARGIN = 0.4;
/** A yard wall reaches a building's wall that stands at most so far inside its plot, in tiles (models/fabric.py). */
const TOUCHES = 0.14;

/**
 * The trees on top of the river's bank: "a dark band" seen from afar, with fields or bare mud up to the lip between
 * (land-plants.md). So many rows of the map on one bank are alike, and of such stretches these shares have a tree in
 * so many of their rows; before the villages cleared it the band was closer. The numbers are [guess].
 */
const STRETCH = 9;
const BANDS: readonly { share: number; trees: number; before: number }[] = [
  { share: 0.28, trees: 0.06, before: 0.38 },
  { share: 0.28, trees: 0.32, before: 0.64 },
  { share: 0.44, trees: 0.6, before: 0.88 },
];
/** The share of them that stand on the first tile from the water; the others stand on the second. */
const ON_THE_LIP = 0.62;
/** "Grass and thorn scrub with single trees on the flats", before it was all fields: a tree on one tile in so many. [guess] */
const ON_THE_PLAIN = 1 / 150;

type Side = 'n' | 's' | 'w' | 'e' | 'c' | 'o';
/** Footprints by the ending of a model's name: `fab-wallDown`, `fab-wallSmall`; the plain name is the largest. */
type Shape = 'wide' | 'down' | 'small' | 'short' | 'big';

const SHAPES: Readonly<Record<Shape, { end: string; w: number; h: number; down?: boolean }>> = {
  wide: { end: '', w: 2, h: 1 },
  down: { end: 'Down', w: 1, h: 2, down: true },
  small: { end: 'Small', w: 1, h: 1 },
  short: { end: 'Short', w: 1, h: 1, down: true },
  big: { end: '', w: 2, h: 2 },
};
/** Kinds that come in one tile only bear the plain name. */
const ONE_TILE = new Set(['oven', 'bins', 'shade', 'wood', 'bricks', 'loom', 'post', 'heap']);

interface Wish {
  /** `fab-<kind>`, or the whole name of a tree. */
  kind: string;
  /** Days that the building must have stood. Each building waits a little more or less. */
  after: number;
  /** Share of such buildings that ever have it. */
  share: number;
  /** Where, the best place first: north, south, west, east of it, at its corners, or further out. */
  sides: readonly Side[];
  shapes: readonly Shape[];
  /** What the ground must be like. `down`: the thing runs from north to south. */
  where?(g: Grower, x: number, y: number, w: number, h: number, down: boolean): boolean;
  /** Which looks fit on which side; all if not told. */
  looks?(side: Side): readonly number[];
  /** Can be walked over. */
  open?: boolean;
}

/** The yard is open towards the home: looks 0 and 1 to the north, look 2 to the south. */
const yardLooks = (side: Side): readonly number[] => (side === 'n' ? [2] : [0, 1]);

/** Of the homes. `rank` 1 to 5. */
function homeWishes(rank: number): Wish[] {
  const list: Wish[] = [
    { kind: 'yard', after: 40, share: 0.72, sides: ['n', 's'], shapes: ['wide', 'small'], looks: yardLooks },
    { kind: 'oven', after: 70, share: 0.5, sides: ['s', 'e', 'c'], shapes: ['small'] },
    { kind: 'wood', after: 100, share: 0.45, sides: ['e', 'w', 'n', 'c'], shapes: ['small'] },
    {
      kind: 'wall',
      after: 160,
      share: 0.8,
      sides: ['w', 'e', 'n', 's', 'c'],
      shapes: ['wide', 'down', 'small', 'short'],
      where: joins,
    },
    {
      kind: 'pen',
      after: 220,
      share: 0.34,
      sides: ['w', 'e', 'n', 'c'],
      shapes: ['wide', 'small'],
      where: atTheEdge,
    },
    {
      kind: 'plot',
      after: 120,
      share: 0.4,
      sides: ['n', 'w', 'e'],
      shapes: ['wide', 'small'],
      where: nearWater,
    },
    {
      kind: 'fence',
      after: 90,
      share: 0.4,
      sides: ['w', 'e', 'n', 's'],
      shapes: ['down', 'wide'],
      where: byFields,
    },
    { kind: 'loom', after: 150, share: 0.13, sides: ['s', 'e', 'w'], shapes: ['small'] },
    { kind: 'shade', after: 120, share: 0.16, sides: ['s', 'c', 'e'], shapes: ['small'], where: byTheWay },
    {
      kind: 'ash',
      after: 520,
      share: 0.2,
      sides: ['o'],
      shapes: ['big', 'small'],
      where: outside,
      open: true,
    },
    {
      kind: 'ruin',
      after: 1500,
      share: 0.07,
      sides: ['o', 'c'],
      shapes: ['big', 'wide'],
      where: roomy,
      open: true,
    },
  ];
  if (rank >= 3) {
    list.push({ kind: 'bins', after: 130, share: 0.5, sides: ['s', 'e', 'w', 'n'], shapes: ['small'] });
    list.push({
      kind: 'tree-persea',
      after: 300,
      share: 0.14,
      sides: ['n', 'w', 'e', 'c'],
      shapes: ['small'],
    });
  }
  return list;
}

const HEAP: Wish = { kind: 'heap', after: 80, share: 0.85, sides: ['w', 'e', 'c', 'n'], shapes: ['small'] };
const FUEL: Wish = { kind: 'wood', after: 20, share: 0.9, sides: ['w', 'e', 'n', 'c'], shapes: ['small'] };
const POST: Wish = { kind: 'post', after: 30, share: 0.75, sides: ['e', 's', 'w', 'c'], shapes: ['small'] };
const SHADE: Wish = { kind: 'shade', after: 40, share: 0.4, sides: ['s', 'e', 'w', 'c'], shapes: ['small'] };
const WALL: Wish = {
  kind: 'wall',
  after: 200,
  share: 0.8,
  sides: ['w', 'e', 'n', 's'],
  shapes: ['wide', 'down', 'small', 'short'],
  where: joins,
};
const FENCE: Wish = {
  kind: 'fence',
  after: 40,
  share: 0.8,
  sides: ['w', 'e', 'n', 's'],
  shapes: ['down', 'wide'],
};
const FIG: Wish = {
  kind: 'tree-sycamore',
  after: 200,
  share: 0.4,
  sides: ['c', 'n', 'w', 'e'],
  shapes: ['small'],
};
const LOOM: Wish = { kind: 'loom', after: 30, share: 0.8, sides: ['s', 'e', 'w', 'n'], shapes: ['small'] };
const BRICKS: Wish = {
  kind: 'bricks',
  after: 0,
  share: 0.8,
  sides: ['w', 'e', 'c', 's', 'n'],
  shapes: ['small'],
};

/** Of everything else. What is not named here keeps its ground clear. */
const WISHES: Readonly<Partial<Record<BuildingId, readonly Wish[]>>> = {
  bakery: [FUEL, HEAP, WALL],
  brewery: [FUEL, HEAP, WALL],
  potter: [HEAP, FUEL, WALL],
  coppersmith: [HEAP, FUEL, WALL],
  goldsmith: [FUEL, WALL],
  stonemason: [HEAP, SHADE],
  carpenter: [HEAP, SHADE],
  weaver: [LOOM, WALL],
  brickyard: [BRICKS, SHADE],
  storehouse: [POST, SHADE, WALL],
  granary: [POST, WALL],
  market: [POST, SHADE],
  dock: [POST, SHADE],
  pasture: [FENCE, POST],
  garden: [FENCE, FENCE, SHADE],
  dateGrove: [FENCE],
  well: [FIG, POST],
  townCentre: [SHADE, FIG, WALL],
  scribes: [WALL, SHADE],
  school: [WALL],
  court: [SHADE, WALL],
  physician: [WALL],
} as Partial<Record<BuildingId, readonly Wish[]>>;

/** Days for which bricks and their pit stay beside what has just been built. */
const BRICKS_STAY = 60;

/** How far out the rubbish and the ruins lie, in tiles from the building. */
const OUT_FROM = 2;
const OUT_TO = 5;

// ------------------------------------------------------------ what the ground must be like

/** A wall runs from the wall of one building to that of another. Alone in the open it would be a sample of a wall. */
function joins(g: Grower, x: number, y: number, w: number, h: number, down: boolean): boolean {
  if (down) return g.walled(x, y - 1, 0, 1) && g.walled(x, y + h, 0, -1);
  return g.walled(x - 1, y, 1, 0) && g.walled(x + w, y, -1, 0);
}

/** At the edge of the quarter, where beasts trouble nobody. */
function atTheEdge(g: Grower, x: number, y: number): boolean {
  return g.buildingsNear(x, y, 3) <= 4;
}

function nearWater(g: Grower, x: number, y: number): boolean {
  return g.waterNear(x, y, 6);
}

/** Beside a field or a garden, never in the middle of the houses. */
function byFields(g: Grower, x: number, y: number, w: number, h: number): boolean {
  if (w > h) return g.grows(x, y - 1) || g.grows(x, y + 1);
  return g.grows(x - 1, y) || g.grows(x + 1, y);
}

/** Beside a road. */
function byTheWay(g: Grower, x: number, y: number): boolean {
  return g.road(x, y - 1) || g.road(x, y + 1) || g.road(x - 1, y) || g.road(x + 1, y);
}

/** Outside the houses, and not towards the river. */
function outside(g: Grower, x: number, y: number, w: number, h: number): boolean {
  if (g.buildingsNear(x, y, 1) > 0 || g.buildingsNear(x + w - 1, y + h - 1, 1) > 0) return false;
  return g.buildingsNear(x, y, 4) <= 5 && !g.waterNear(x, y, 5);
}

function roomy(g: Grower, x: number, y: number): boolean {
  return g.buildingsNear(x, y, 3) <= 6;
}

// ------------------------------------------------------------ growing

/** Marks of a tile. */
const FREE = 1;
/** Kept clear: before a door. */
const KEPT = 2;
/** Can be walked on, free or not. */
const WALK = 4;
/** Something of the fabric stands or lies on it. */
const TAKEN = 8;
/** Bare black land, wet or dry, by the river or not: a tree has room there. */
const OPEN = 16;

class Grower {
  readonly pieces: Piece[] = [];
  private readonly byId: ReadonlyMap<number, Building>;
  private readonly marks: Uint8Array;
  private readonly map: MapState;
  private readonly early: boolean;
  private readonly age: number;

  constructor(
    private readonly s: GameState,
    private readonly ctx: SimContext,
    private readonly from: FabricSources,
  ) {
    this.map = s.map;
    this.byId = new Map(s.buildings.map((b) => [b.id, b]));
    this.early = ctx.mission.yearBC >= EARLY_UNTIL_BC;
    this.age = ageOf(ctx.mission.yearBC);
    this.marks = new Uint8Array(this.map.w * this.map.h);
    this.survey();
    for (const b of s.buildings) this.keepDoorsClear(b);
  }

  /** Which tiles are free: dry in a usual flood, bare ground, away from the river and from the edge of the map. */
  private survey(): void {
    const { map, marks } = this;
    const sills = floodSills(map);
    const dry = (this.ctx.mission.flood.mean + MARGIN) * QC;
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const i = y * map.w + x;
        if (map.terrain[i] === Terrain.Water || map.bld[i] !== 0) continue;
        const feature = map.feature[i];
        if (feature === Feature.Canal || feature === Feature.Trees) continue;
        const field = map.crop[i] !== Crop.None;
        if (!field) marks[i] |= WALK;
        const bare = feature === Feature.None && map.plan[i] === Feature.None && !field;
        const ground = map.terrain[i] === Terrain.Soil || map.terrain[i] === Terrain.Sand;
        const inside = x > 0 && y > 0 && x < map.w - 1 && y < map.h - 1;
        if (!bare || !ground || !inside) continue;
        if (map.terrain[i] === Terrain.Soil) marks[i] |= OPEN;
        if (map.water[i] === 0 && sills[i] >= dry && !this.river(x, y)) marks[i] |= FREE;
      }
    }
  }

  /** The river itself lies beside the tile: the bank is everybody's. */
  private river(x: number, y: number): boolean {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (this.map.terrain[this.at(x + dx, y + dy)] === Terrain.Water) return true;
      }
    }
    return false;
  }

  /** The two tiles before every door stay free. */
  private keepDoorsClear(b: Building): void {
    const doors = this.from.doors(b);
    if (doors.length === 0) {
      this.keepClear(b.x + (b.w >> 1), b.y + b.h, 0, 1);
      return;
    }
    for (const [x, y] of doors) {
      const gaps = [y, b.h - y, x, b.w - x];
      const side = gaps.indexOf(Math.min(...gaps));
      const tx = b.x + clamp(Math.floor(x), 0, b.w - 1);
      const ty = b.y + clamp(Math.floor(y), 0, b.h - 1);
      if (side === 0) this.keepClear(tx, b.y - 1, 0, -1);
      else if (side === 1) this.keepClear(tx, b.y + b.h, 0, 1);
      else if (side === 2) this.keepClear(b.x - 1, ty, -1, 0);
      else this.keepClear(b.x + b.w, ty, 1, 0);
    }
  }

  private keepClear(x: number, y: number, dx: number, dy: number): void {
    for (let k = 0; k < 2; k++) {
      const i = this.at(x + dx * k, y + dy * k);
      if (i >= 0) this.marks[i] |= KEPT;
    }
  }

  /** All wishes of one building, as far as there is room. */
  grow(b: Building): void {
    const def = this.ctx.content.buildings[b.type];
    if (def.monument) return;
    const stood = b.built < 1 ? 0 : b.since === undefined ? OLD : Math.max(0, this.s.day - b.since);
    let left = this.roomBeside(b, stood);
    const wishes = this.wishesOf(b, def, stood);
    for (let k = 0; k < wishes.length && left > 0; k++) {
      const wish = wishes[k] as Wish;
      if (stood < wish.after * (0.7 + 0.8 * scatter(b.id, k, 11))) continue;
      if (scatter(b.id, k, 12) >= wish.share) continue;
      const piece = this.place(b, wish, k);
      if (piece && !wish.sides.includes('o')) left -= piece.w * piece.h;
    }
  }

  /** The trees that nobody planted: a loose row on both banks, and single ones on the open plain of the first ages. */
  growWild(): void {
    const { map, from } = this;
    if (!from.tree) return;
    for (let i = 0; i < map.terrain.length; i++) {
      if ((this.marks[i] & (OPEN | KEPT | TAKEN)) !== OPEN) continue;
      const x = i % map.w;
      const y = (i - x) / map.w;
      if (scatter(x, y, 91) >= this.wildAt(x, y)) continue;
      // Before a door or a wall it would hide the house, and in a way people.
      if (map.bld[i - map.w] !== 0 || from.trodden?.(x, y)) continue;
      const name = from.tree(x, y);
      if (from.looks(name) > 0) this.take({ name, look: 0, x, y, w: 1, h: 1, of: 0, closed: false });
    }
  }

  /** How likely a tree stands on a tile. */
  private wildAt(x: number, y: number): number {
    const { map } = this;
    const wet = (tx: number): boolean => map.terrain[this.at(tx, y)] === Terrain.Water;
    for (const far of [1, 2]) {
      const west = wet(x - far);
      if (!west && !wet(x + far)) continue;
      // The two banks are not alike in the same rows.
      const stretch = Math.floor((y + (west ? 0 : STRETCH >> 1)) / STRETCH);
      const band = drawn(BANDS, scatter(stretch, west ? 1 : 2, 92));
      const trees = (this.early ? band?.before : band?.trees) ?? 0;
      return trees * (far === 1 ? ON_THE_LIP : 1 - ON_THE_LIP);
    }
    return this.early ? ON_THE_PLAIN : 0;
  }

  private wishesOf(b: Building, def: BuildingDef, stood: number): readonly Wish[] {
    const ofBrick = (def.cost.mudbrick ?? 0) > 0 && isOfBrick(b.type, this.age);
    const fresh = ofBrick && b.since !== undefined && stood < BRICKS_STAY;
    if (b.built < 1) return ofBrick ? [BRICKS] : [];
    const list = b.type === 'house' ? homeWishes(b.level ?? 1) : (WISHES[b.type] ?? []);
    return fresh ? [BRICKS, ...list] : list;
  }

  /** How many tiles beside a building may be filled by now. */
  private roomBeside(b: Building, stood: number): number {
    let free = 0;
    for (let y = b.y - 1; y <= b.y + b.h; y++) {
      for (let x = b.x - 1; x <= b.x + b.w; x++) {
        const i = this.at(x, y);
        if (i >= 0 && (this.marks[i] & (FREE | TAKEN)) === FREE) free++;
      }
    }
    return Math.ceil(free * FULL * Math.min(1, 0.25 + stood / FULL_AFTER));
  }

  /** Puts one thing down in the best place there is for it. */
  private place(b: Building, wish: Wish, k: number): Piece | null {
    let best: { x: number; y: number; w: number; h: number; side: Side; name: string } | null = null;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let n = 0; n < wish.shapes.length; n++) {
      const shape = SHAPES[wish.shapes[n] as Shape];
      const name = this.nameOf(wish.kind, shape.end);
      if (name === null) continue;
      for (let m = 0; m < wish.sides.length; m++) {
        const side = wish.sides[m] as Side;
        for (const [x, y] of placesAt(b, side, shape.w, shape.h)) {
          const score = m + n * 1.4 + scatter(b.id + x * 911, y, k) * 1.8;
          if (score >= bestScore || !this.fits(x, y, shape.w, shape.h, wish, shape.down === true)) continue;
          best = { x, y, w: shape.w, h: shape.h, side, name };
          bestScore = score;
        }
      }
    }
    if (!best) return null;
    const { side, ...rest } = best;
    const piece: Piece = {
      ...rest,
      look: this.lookFor(best.name, side, best.x, best.y, wish),
      of: b.id,
      closed: !wish.open,
    };
    this.take(piece);
    return piece;
  }

  /** The model for a kind in a shape: the early form in the early missions where there is one. */
  private nameOf(kind: string, end: string): string | null {
    const plain = kind.startsWith('tree-') ? kind : `fab-${kind}${ONE_TILE.has(kind) ? '' : end}`;
    if (this.early && this.from.looks(`${plain}Early`) > 0) return `${plain}Early`;
    return this.from.looks(plain) > 0 ? plain : null;
  }

  /** A look that fits the side and that no neighbour of the same kind shows. */
  private lookFor(name: string, side: Side, x: number, y: number, wish: Wish): number {
    const count = this.from.looks(name);
    const fitting = (wish.looks?.(side) ?? []).filter((look) => look < count);
    const all = fitting.length > 0 ? fitting : Array.from({ length: count }, (_, look) => look);
    const first = Math.floor(scatter(x, y, 77) * all.length);
    for (let n = 0; n < all.length; n++) {
      const look = all[(first + n) % all.length] as number;
      const seen = this.pieces.some(
        (p) => p.name === name && p.look === look && Math.abs(p.x - x) + Math.abs(p.y - y) < 7,
      );
      if (!seen) return look;
    }
    return all[first] as number;
  }

  private fits(x: number, y: number, w: number, h: number, wish: Wish, down: boolean): boolean {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        const i = this.at(x + dx, y + dy);
        if (i < 0 || (this.marks[i] & (FREE | KEPT | TAKEN)) !== FREE) return false;
      }
    }
    if (wish.where && !wish.where(this, x, y, w, h, down)) return false;
    return wish.open === true || this.leavesWays(x, y, w, h);
  }

  /** Whether everybody can still get past: tile after tile is closed on trial, and opened again. */
  private leavesWays(x: number, y: number, w: number, h: number): boolean {
    const shut: number[] = [];
    let fine = true;
    for (let dy = 0; dy < h && fine; dy++) {
      for (let dx = 0; dx < w && fine; dx++) {
        fine = this.canBeClosed(x + dx, y + dy);
        const i = this.at(x + dx, y + dy);
        if (this.marks[i] & WALK) {
          this.marks[i] &= ~WALK;
          shut.push(i);
        }
      }
    }
    for (const i of shut) this.marks[i] |= WALK;
    return fine;
  }

  /**
   * The neighbours of a tile that can be walked on must hang together without it: on a walk round it they
   * form a single run that touches it on a side. Then closing the tile parts nothing from anything.
   */
  private canBeClosed(x: number, y: number): boolean {
    let open = 0;
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = ROUND[k] as readonly [number, number];
      const i = this.at(x + dx, y + dy);
      if (i >= 0 && (this.marks[i] & WALK) !== 0) open |= 1 << k;
    }
    if (open === 255) return true;
    // Begin at a closed neighbour, so that no run is cut in two by the beginning of the walk.
    let start = 0;
    while (open & (1 << start)) start++;
    let runs = 0;
    let touches = false;
    for (let n = 1; n <= 8; n++) {
      const k = (start + n) % 8;
      if (open & (1 << k)) {
        if (k % 2 === 0) touches = true;
        continue;
      }
      if (touches) runs++;
      touches = false;
    }
    return runs === 1;
  }

  private take(p: Piece): void {
    this.pieces.push(p);
    for (let dy = 0; dy < p.h; dy++) {
      for (let dx = 0; dx < p.w; dx++) {
        const i = this.at(p.x + dx, p.y + dy);
        this.marks[i] |= TAKEN;
        if (p.closed) this.marks[i] &= ~WALK;
      }
    }
  }

  // ---------------------------------------------------------- questions the wishes ask

  private at(x: number, y: number): number {
    return x < 0 || y < 0 || x >= this.map.w || y >= this.map.h ? -1 : y * this.map.w + x;
  }

  /** A finished building stands there, and its wall so near the side towards (dx, dy) that a yard wall reaches it. */
  walled(x: number, y: number, dx: number, dy: number): boolean {
    const i = this.at(x, y);
    const id = i < 0 ? 0 : this.map.bld[i];
    const b = id === 0 ? undefined : this.byId.get(id as number);
    return b !== undefined && b.built >= 1 && this.from.gap(b, x, y, dx, dy) <= TOUCHES;
  }

  road(x: number, y: number): boolean {
    return this.map.feature[this.at(x, y)] === Feature.Road;
  }

  /** A field, or a garden of the town's. */
  grows(x: number, y: number): boolean {
    const i = this.at(x, y);
    return i >= 0 && this.map.crop[i] !== Crop.None;
  }

  /** How many different buildings stand within so many tiles. */
  buildingsNear(x: number, y: number, far: number): number {
    const seen: number[] = [];
    for (let ty = y - far; ty <= y + far; ty++) {
      for (let tx = x - far; tx <= x + far; tx++) {
        const id = this.map.bld[this.at(tx, ty)] ?? 0;
        if (id !== 0 && !seen.includes(id)) seen.push(id);
      }
    }
    return seen.length;
  }

  waterNear(x: number, y: number, far: number): boolean {
    for (let ty = y - far; ty <= y + far; ty++) {
      for (let tx = x - far; tx <= x + far; tx++) {
        const i = this.at(tx, ty);
        if (i >= 0 && (this.map.terrain[i] === Terrain.Water || this.map.feature[i] === Feature.Canal))
          return true;
      }
    }
    return false;
  }
}

/** The eight neighbours in the order in which one walks round a tile, beginning at a side. */
const ROUND: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));

/** Every place of a footprint on one side of a building. */
function* placesAt(b: Building, side: Side, w: number, h: number): Generator<readonly [number, number]> {
  if (side === 'n' || side === 's') {
    const y = side === 'n' ? b.y - h : b.y + b.h;
    for (let x = b.x; x + w <= Math.max(b.x + b.w, b.x + w); x++) yield [x, y];
  } else if (side === 'w' || side === 'e') {
    const x = side === 'w' ? b.x - w : b.x + b.w;
    for (let y = b.y; y + h <= Math.max(b.y + b.h, b.y + h); y++) yield [x, y];
  } else if (side === 'c') {
    yield [b.x - w, b.y - h];
    yield [b.x + b.w, b.y - h];
    yield [b.x - w, b.y + b.h];
    yield [b.x + b.w, b.y + b.h];
  } else {
    for (let y = b.y - OUT_TO; y < b.y + b.h + OUT_TO; y++) {
      for (let x = b.x - OUT_TO; x < b.x + b.w + OUT_TO; x++) {
        const beside =
          x + w > b.x - OUT_FROM &&
          x < b.x + b.w + OUT_FROM &&
          y + h > b.y - OUT_FROM &&
          y < b.y + b.h + OUT_FROM;
        if (!beside) yield [x, y];
      }
    }
  }
}

/** Everything that stands between the buildings now, in the order in which it was put there. */
export function growFabric(s: GameState, ctx: SimContext, from: FabricSources): Piece[] {
  const grower = new Grower(s, ctx, from);
  for (const b of s.buildings) grower.grow(b);
  grower.growWild();
  return grower.pieces;
}
