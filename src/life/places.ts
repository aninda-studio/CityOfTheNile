// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where things can happen: doors, the places that a building's picture has for people and beasts, and
// places in the open found by what they are like (a bank to drink from, shade that is really there, high
// ground in the flood). It only finds: whether somebody else is there already is asked through `taken`.
import {
  type Building,
  type BuildingId,
  type GameState,
  type MapState,
  type MissionDef,
  Terrain,
} from '../core/types';
import { type Landing, theLandings, type WayPoint } from '../render/land/landings';
import {
  type FolkPlace,
  type LookFiles,
  lookName,
  lookOf,
  PICTURES,
  pictureName,
  stateOf,
} from '../render/pictures';
import type { Piece } from './fabric';
import { floorOf, type Point, type Yard } from './floors';
import { foldOf } from './folds';
import { G, type Land } from './land';
import { type Dice, scatter } from './scatter';
import type { WayOf, Ways } from './ways';

/** The name of the look that a piece of the town's fabric has. */
const lookOfPiece = (p: Piece): string => {
  const drawing = PICTURES[p.name];
  return drawing ? lookName(drawing, { level: 1, variant: p.look, side: 's', step: 0 }) : '';
};

/** A point to be at, and the way to face there. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly face: number;
}

/** A way in and out: the middle of the sill, the ground before it, and the way one faces going in. */
export interface Door extends Spot {
  readonly outX: number;
  readonly outY: number;
  /** Clear width in tiles where it is more than one goes through at a time. */
  readonly wide?: number;
  /** Before a gate, seen from inside: whoever goes in or out of a pen comes by here, and not through its fence. */
  readonly inner?: { readonly x: number; readonly y: number };
  /** The yard behind it, where that is known better: the way through it goes round whatever stands there. */
  readonly yard?: Yard | null;
}

/** The gate of a pasture between its two wings of reed is a metre and a half wide. */
export const GATE = 0.32;

/**
 * The side on which somebody goes through a gate so wide: 1 or -1 for the small ones, for whom there is room side
 * by side, and 0, its middle, for all the others.
 */
export function sideIn(
  wide: number,
  { n, breadth }: { readonly n: number; readonly breadth: number },
): number {
  if (wide < breadth * 2 + 0.13) return 0;
  return n % 2 === 0 ? 1 : -1;
}

/** A place in a building's picture, on the map: where one stands or works, the act, who it is for, what is held. */
export interface WorkPlace extends Spot {
  readonly z: number;
  readonly act: string;
  readonly who: string;
  readonly thing: string;
}

/** A way down to the river: its top, the place at its foot where one draws water today, and the bends between them. */
export interface WayDown {
  readonly top: Spot;
  /** Its `way` leads there from the top. */
  readonly foot: Spot & { readonly way: readonly Point[] };
  /** The bends on the way back, the top last. */
  readonly back: readonly Point[];
}

/** Where a boat lands: the way down to her, as far as right before her stem, and the point of the water's edge on which that is drawn up. */
export interface LandingPlace extends WayDown {
  readonly bow: Point;
  /** Beside her stem, on that side from which the river comes: where one stands who holds her. */
  readonly beside: Spot;
}

/** What can be looked for in the open. */
export type What =
  /** Dry ground at the water's edge, facing the water; and the water's edge itself, to drink standing in it. */
  | 'bank'
  /** The river's own bed, whether there is water in it or not. */
  | 'bed'
  | 'shallows'
  | 'deep'
  /** Land of the valley over which the flood stands now, and a canal that carries water. */
  | 'basin'
  /** Reeds and sedge on wet mud, with pools between them. */
  | 'marsh'
  | 'grass'
  /** Anything a herd can graze: grass, stubble, marsh, dry black land. */
  | 'grazing'
  | 'stubble'
  | 'sown'
  | 'growing'
  | 'ripe'
  /** Ground that this year's flood does not reach. */
  | 'high'
  /** Shade on the side of a wall or a tree on which it falls, for the light is that of the afternoon. */
  | 'shade'
  | 'road'
  /** Open ground where nobody is in the way. */
  | 'open'
  /** The sand; where it begins; the foot of the rocks; a tree to perch in. */
  | 'desert'
  | 'desertEdge'
  | 'cliff'
  | 'tree'
  /** A heap of ash and rubbish that one sees; and any corner behind the houses where something may have been thrown away. */
  | 'heap'
  | 'rubbish';

export interface Wish {
  /** Tiles to look in, from the point asked about. */
  reach: number;
  /** Who is to get there: only places that they can walk to. Not given: anywhere, as for a bird. */
  by?: WayOf;
  /** Clear space round the spot, tiles: nobody else may be there or on the way there. */
  room?: number;
  /** At least so far from buildings, and at most so far. */
  quiet?: number;
  close?: number;
  /** 0: always the nearest. 1: any of those in reach, with those near by a little likelier. Default 0.4. */
  roam?: number;
  /** At least so far from the point asked about. */
  least?: number;
  /** All these distances as they are on foot, for `by`, round walls and water; else as the kite flies. */
  afoot?: boolean;
  /** Only where the water is not deeper than one can stand in, nor will be in the next days, tiles. */
  soon?: number;
  /** How far it would rather go than have one person more about the place, in tiles: for the shy. */
  calm?: number;
  /** Only where the water is at least so deep and will be for some weeks, in tiles. */
  deep?: number;
  /** At most so far from the river's own bed: not where the flood stands and will be gone in some weeks. */
  river?: number;
  /** Of a bank, so many tiles before the water: 0 to drink or to bask there; not given: where one stays dry. */
  brink?: number;
}

const TURN = Math.PI / 2;
const EAST = 0;
const SOUTH = TURN;
const WEST = Math.PI;
const NORTH = -TURN;
/** How a height throws its shade: the light stands in the west-south-west, 46 degrees high. */
export const SHADE_X = 0.81;
export const SHADE_Y = -0.53;
/** Pictures count heights upwards by this share: docs/design/notes/pictures.md. */
const RISE = 0.78;
/** How far one looks past the straight line away from a wall, to both sides together: some 25 degrees to either. */
const ASKEW = 0.9;
/** How far from the brink one lies down who does not want to get wet, in tiles. */
export const OFF_THE_BRINK = 0.2;
/** Where those who draw water at the foot of a way down stand beside one another, in tiles to its right or left. */
const ABREAST = [0, 0.18, -0.18, 0.36, -0.36, 0.54, -0.54];
/** The same where a ferry lands, on that side of its boat from which the river comes: her stern lies on the other. */
const BESIDE_A_BOAT = [0.42, 0.6];
/** So far beside her stem stands the man who holds her, on that side too. */
const AT_THE_BOW = 0.26;
/** On a way down to the river each keeps so far to the right of its middle, that those with full jars get past. */
const TO_THE_RIGHT = 0.09;
/** So many tiles farther one goes to a way down at whose top nobody waits. */
const QUEUE = 4;
/** So many bends before the brink they part, each to a place of its own. */
const FANS_OUT = 4;
/** So far before the brink one squats who dips a jar into the water, in tiles. */
export const BEFORE_THE_BRINK = 0.12;
/** How far beyond its own tile the water of a bank may begin, seen from the middle of the tile. */
const WATER_WITHIN = 1.3;
/** What is lower than this throws no shade to lie in, in tiles. */
const SHADE_LEAST = 0.35;
/** Whoever looks for one of these wants to be in the water, or at its very edge. */
const WATERS: ReadonlySet<What> = new Set(['bank', 'bed', 'shallows', 'deep', 'basin']);

/** What a tile offers of shade. */
const Shade = { None: 0, Tree: 1, EastOfWall: 2, NorthOfWall: 3 } as const;

/** A stake for the ropes of boats: where the rope goes round it, `z` tiles over the ground. */
export interface Post {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Mats on the ground on which goods are put down: their corner, and how far they reach from there. */
export interface Pile {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface Known {
  key: string;
  doors: readonly Door[];
  works: readonly WorkPlace[];
  fires: readonly Point[];
  posts: readonly Post[];
  piles: readonly Pile[];
  yard: Yard | null;
  height: number;
}

export class Places {
  private map: MapState | null = null;
  private mission: MissionDef | null = null;
  private readonly known = new Map<number, Known>();
  private shade = new Uint8Array(0);
  private landings: readonly Landing[] = [];
  /** 1 where the town's fabric has a heap of ash. */
  private heaps = new Uint8Array(0);

  constructor(
    private readonly land: Land,
    private readonly ways: Ways,
    /** Whether somebody stands or is about to stand within `room` of a point. */
    private readonly taken: (x: number, y: number, room: number) => boolean,
    /** About how many people go about round a point. */
    private readonly unrest: (x: number, y: number) => number = () => 0,
  ) {}

  /** Call when buildings, trees or roads have changed. */
  look(s: GameState, mission: MissionDef | null): void {
    this.map = s.map;
    this.mission = mission;
    this.known.clear();
    this.landings = theLandings(s.map, s.buildings);
    this.findShade(s);
  }

  /** Call when the town's fabric has changed: its heaps of ash are where dogs, pigs, crows and jackals look for something. */
  heaped(pieces: readonly Piece[], w: number, h: number): void {
    this.heaps = new Uint8Array(w * h);
    for (const p of pieces) {
      if (!p.name.startsWith('fab-ash')) continue;
      for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) this.heaps[y * w + x] = 1;
    }
  }

  /** Whether a point lies on such a heap. */
  heapAt(x: number, y: number): boolean {
    const i = this.land.tile(x, y);
    return i >= 0 && this.heaps[i] === 1;
  }

  // ---------------------------------------------------------------- buildings

  /** The ways into a building, the main one first. Never empty; `openDoor` says whether one can get out. */
  doors(b: Building): readonly Door[] {
    return this.about(b).doors;
  }

  door(b: Building): Door {
    return this.about(b).doors[0] as Door;
  }

  /** The places its picture has at this stage of its life: at work when finished, on the site while it is built. */
  works(b: Building): readonly WorkPlace[] {
    return this.about(b).works;
  }

  /** The open hearths and ovens in its yard. */
  fires(b: Building): readonly Point[] {
    return this.about(b).fires;
  }

  /** The stakes in its picture to which boats are tied, once it is finished. */
  posts(b: Building): readonly Post[] {
    return this.about(b).posts;
  }

  /** The mats for goods in its picture, once it is finished: the first for what comes ashore, the second for what goes on board. */
  piles(b: Building): readonly Pile[] {
    return this.about(b).piles;
  }

  /** The floor of its yard, once it is finished; null where the workshop knows of none. */
  yard(b: Building): Yard | null {
    return this.about(b).yard;
  }

  /** The places that the picture of a pen, a post or a heap between the houses has. */
  inPiece(p: Piece): readonly WorkPlace[] {
    const drawing = PICTURES[p.name];
    const look = drawing?.looks[lookOfPiece(p)];
    return look ? onTheMap(look.folk ?? [], p) : [];
  }

  /** The gap in the wall of a pen; null for a post, which has none. */
  gateOf(p: Piece): Point | null {
    const [gap] = PICTURES[p.name]?.looks[lookOfPiece(p)]?.doors ?? [];
    return gap ? { x: p.x + gap[0], y: p.y + gap[1] } : null;
  }

  /** The floor of a pen, a post or a yard between the houses. */
  yardIn(p: Piece): Yard | null {
    const tag = lookOfPiece(p);
    const floor = floorOf(tag ? `${p.name}-${tag}` : p.name, p.w, p.h);
    return floor && { floor, x: p.x, y: p.y };
  }

  /** Height of its walls in tiles. */
  height(b: Building): number {
    return this.about(b).height;
  }

  /** Points inside a footprint, for a yard or pen whose picture names none; the k-th is always the same. */
  within(b: Building, k: number): Spot {
    const cols = Math.max(1, Math.round((b.w - 0.6) / 0.6));
    const rows = Math.max(1, Math.round((b.h - 0.6) / 0.42));
    const n = ((k % (cols * rows)) * 7 + b.id) % (cols * rows);
    const x = b.x + 0.3 + (((n % cols) + 0.5 + (scatter(b.id, k, 3) - 0.5) * 0.3) * (b.w - 0.6)) / cols;
    const y =
      b.y + 0.4 + ((Math.floor(n / cols) + 0.5 + (scatter(b.id, k, 4) - 0.5) * 0.3) * (b.h - 0.6)) / rows;
    return { x, y, face: scatter(b.id, k, 5) < 0.5 ? EAST + 0.3 : WEST - 0.3 };
  }

  /** The name of the drawing that stands for a building in this mission: many had another form in an early age. */
  drawingOf(b: Building): string {
    return pictureName(PICTURES, b.type, this.mission);
  }

  private about(b: Building): Known {
    const key = `${b.level ?? 0}/${b.built < 1 ? Math.floor(b.built * 4) : 4}/${b.stage ?? 0}`;
    const known = this.known.get(b.id);
    if (known?.key === key) return known;
    const map = this.map as MapState;
    const files = lookOf(PICTURES, this.drawingOf(b), b, map);
    const floor = files && b.built >= 1 ? floorOf(files.name, files.drawing.w, files.drawing.h) : null;
    const yard = floor && { floor, x: b.x, y: b.y };
    const fresh: Known = {
      key,
      doors: this.findDoors(b, files).map((door) => ({ ...door, yard })),
      works: placesOf(b, files),
      fires: b.built < 1 ? [] : firesOf(b, files),
      posts: b.built < 1 ? [] : (files?.look.posts ?? []).map(([x, y, z]) => ({ x: b.x + x, y: b.y + y, z })),
      piles:
        b.built < 1
          ? []
          : (files?.look.piles ?? []).map(([x, y, w, h]) => ({ x: b.x + x, y: b.y + y, w, h })),
      yard,
      height: heightOf(b, files),
    };
    this.known.set(b.id, fresh);
    return fresh;
  }

  private findDoors(b: Building, files: LookFiles | null): Door[] {
    const out: Door[] = [];
    if (b.built >= 1) {
      for (const [dx, dy] of files?.look.doors ?? []) {
        const door = this.doorAt(b, b.x + dx, b.y + dy);
        if (door) out.push(door);
      }
    }
    if (out.length === 0) out.push(this.sideDoor(b));
    return out;
  }

  /** The door whose sill lies there: it opens towards the edge of the footprint that is nearest. Null when that is built up. */
  private doorAt(b: Building, x: number, y: number): Door | null {
    const gaps: [number, number][] = [
      [b.y + b.h - y, NORTH],
      [b.x + b.w - x, WEST],
      [x - b.x, EAST],
      [y - b.y, SOUTH],
    ];
    gaps.sort((p, q) => p[0] - q[0]);
    const [gap, face] = gaps[0] as [number, number];
    const outX = x - Math.cos(face) * (Math.max(0, gap) + 0.4);
    const outY = y - Math.sin(face) * (Math.max(0, gap) + 0.4);
    if (!this.ways.open('person', outX, outY)) return null;
    if (b.type !== 'pasture') return { x, y, face, outX, outY };
    const [ix, iy] = foldOf(b).inner;
    return { x, y, face, outX, outY, wide: GATE, inner: { x: b.x + ix, y: b.y + iy } };
  }

  /** For a place without a door: the side of the nearest road, else the south, else whatever side is open. */
  private sideDoor(b: Building): Door {
    let best: Door | null = null;
    let most = -1;
    const offer = (x: number, y: number, face: number, liking: number): void => {
      const outX = x - Math.cos(face) * 0.5;
      const outY = y - Math.sin(face) * 0.5;
      if (!this.ways.open('person', outX, outY)) return;
      const road = this.land.groundAt(outX, outY) === G.Road ? 10 : 0;
      const value = road + liking;
      if (value <= most) return;
      most = value;
      best = { x: x + Math.cos(face) * 0.25, y: y + Math.sin(face) * 0.25, face, outX, outY };
    };
    const middle = (n: number, k: number): number => 1 - Math.abs(k + 0.5 - n / 2) / n;
    for (let k = 0; k < b.w; k++) {
      offer(b.x + k + 0.5, b.y + b.h, NORTH, 4 + middle(b.w, k));
      offer(b.x + k + 0.5, b.y, SOUTH, middle(b.w, k));
    }
    for (let k = 0; k < b.h; k++) {
      offer(b.x + b.w, b.y + k + 0.5, WEST, 2.5 + middle(b.h, k));
      offer(b.x, b.y + k + 0.5, EAST, 2 + middle(b.h, k));
    }
    const south = {
      x: b.x + b.w / 2,
      y: b.y + b.h - 0.25,
      face: NORTH,
      outX: b.x + b.w / 2,
      outY: b.y + b.h + 0.5,
    };
    return best ?? south;
  }

  // ---------------------------------------------------------------- places in the open

  /**
   * A place of the wanted sort near a point, or null when there is none in reach. The dice are those of the
   * one who looks for it, so that not everybody goes to the same spot.
   */
  near(what: What, x: number, y: number, dice: Dice, wish: Wish): Spot | null {
    const { land } = this;
    const { reach, by, room = 0, quiet = 0, close = 99, roam = 0.4, least = 0, soon = 99, calm = 0 } = wish;
    const { deep = 0, river = 99, brink = OFF_THE_BRINK, afoot = false } = wish;
    const home = by ? this.ways.near(by, x, y) : null;
    const walked = afoot && by !== undefined;
    // The flood ends somewhere within a tile, and between the reeds there are pools: on foot one stands beside them.
    const onFoot = by !== undefined && by !== 'swimmer' && by !== 'boat' && !WATERS.has(what);
    const stands = soon < 99 || !onFoot ? soon : 0;
    if (walked) this.ways.around(by, x, y, reach);
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let best: Spot | null = null;
    let lowest = Number.POSITIVE_INFINITY;
    for (let r = 0; r <= reach; r++) {
      // What lies farther out can only be better by the throw of the dice.
      if (best && r * (1 - roam) - 1 > lowest) break;
      for (let ty = Math.max(0, cy - r); ty <= Math.min(land.h - 1, cy + r); ty++) {
        const edge = ty === cy - r || ty === cy + r;
        for (let tx = cx - r; tx <= cx + r; tx += edge || r === 0 ? 1 : 2 * r) {
          if (tx < 0 || tx >= land.w) continue;
          const i = ty * land.w + tx;
          if (land.quiet[i] < quiet || land.quiet[i] > close || land.soon[i] > soon) continue;
          if (land.shore[i] > river) continue;
          if (!this.fits(what, i)) continue;
          const far = walked ? this.ways.afoot(i) : Math.hypot(tx + 0.5 - x, ty + 0.5 - y);
          if (far > reach || far < least) continue;
          let value = far * (1 - roam) + roam * reach * dice.roll();
          if (value >= lowest) continue;
          if (calm > 0) value += calm * this.unrest(tx + 0.5, ty + 0.5);
          if (value >= lowest) continue;
          const spot = what === 'bank' ? this.bankIn(i, dice, brink) : this.spotIn(what, i, dice);
          if (!spot || (home && !this.ways.sameLand(home, spot.x, spot.y))) continue;
          if (deep > 0 && land.lasting(spot.x, spot.y) < deep) continue;
          if (stands < 99 && land.depthAt(spot.x, spot.y) > stands) continue;
          if (room > 0 && this.taken(spot.x, spot.y, room)) continue;
          lowest = value;
          best = spot;
        }
      }
    }
    return best;
  }

  /** The top of the nearest way down to the river from a point, for whoever fetches water; null when there is none. */
  landingNear(x: number, y: number, by: WayOf, reach: number): Spot | null {
    const landing = this.troddenNear(x, y, by, reach);
    if (!landing) return null;
    const [top, next] = seenOf(landing);
    return { x: top.x, y: top.y, face: Math.atan2(next.y - top.y, next.x - top.x) };
  }

  /** The common way down (src/render/land/landings.ts) that begins nearest to a point and is not under the flood. */
  private troddenNear(x: number, y: number, by: WayOf, reach: number): Landing | null {
    const { land, ways } = this;
    const home = ways.near(by, x, y);
    let landing: Landing | null = null;
    let least = reach;
    for (const l of this.landings) {
      if (!l.common) continue;
      const [top] = seenOf(l);
      let far = Math.hypot(top.x - x, top.y - y);
      if (far >= least || !ways.sameLand(home, top.x, top.y) || land.depthAt(top.x, top.y) > 0) continue;
      // Rather a little farther than to one where somebody is waiting, or about to come.
      if (far > 1 && this.taken(top.x, top.y, 0.1)) far = Math.min(far + QUEUE, reach - 0.01);
      if (far >= least) continue;
      least = far;
      landing = l;
    }
    return landing;
  }

  /**
   * The way down that begins within reach of a point, as far as it is dry today, to a free place at its foot. Null when
   * there is no way, or its foot is crowded.
   */
  wayDown(x: number, y: number, by: WayOf, reach: number): WayDown | null {
    const { land } = this;
    const landing = this.troddenNear(x, y, by, reach);
    if (!landing) return null;
    const way = seenOf(landing);
    const [top] = way;
    // To the right of whoever goes to the east is the south, from where the river comes.
    const up = way[way.length - 1].x > top.x ? 1 : -1;
    for (const beside of landing.over ? BESIDE_A_BOAT.map((d) => d * up) : ABREAST) {
      const down = this.dryPart(way, TO_THE_RIGHT, beside);
      const foot = down[down.length - 1];
      if (down.length < 2 || this.taken(foot.x, foot.y, 0.1)) continue;
      const from = down[down.length - 2];
      const ahead = Math.atan2(foot.y - from.y, foot.x - from.x);
      return {
        top: { x: top.x, y: top.y, face: ahead },
        foot: { ...foot, face: land.waterward(foot.x, foot.y) ?? ahead, way: down.slice(1) },
        back: this.dryPart(way, -TO_THE_RIGHT, beside).slice(0, -1).reverse(),
      };
    }
    return null;
  }

  /**
   * The place at which the boat of a building lands, on the building's own side of the river or `over` on the other; null
   * when there is none. When the river stands over the whole of the way, she lies at its top.
   */
  landing(of: number, over: boolean): LandingPlace | null {
    const { land } = this;
    const landing = this.landings.find(
      (l) => l.of === of && l.over === over && !l.stair && (over || !l.common),
    );
    if (!landing) return null;
    const way = seenOf(landing);
    const [top, next] = way;
    const up = way[way.length - 1].x > top.x ? 1 : -1;
    const line = this.toTheBrink(way, 0, 0);
    const bow = line[line.length - 1];
    // Where one gets on and off there must be dry ground for as long as that takes.
    const dry = this.toTheBrink(way, 0, 0, (x, y) => land.soonAt(x, y));
    const down = shortened(dry, BEFORE_THE_BRINK);
    const foot = down[down.length - 1];
    const from = down.length > 1 ? down[down.length - 2] : top;
    const to = down.length > 1 ? bow : next;
    const face = Math.atan2(to.y - from.y, to.x - from.x);
    const holds = this.dryPart(way, 0, AT_THE_BOW * up);
    const { x, y } = holds[holds.length - 1];
    return {
      top: { x: top.x, y: top.y, face },
      foot: { ...foot, face, way: down.slice(1) },
      back: down.slice(0, -1).reverse(),
      bow,
      beside: { x, y, face: Math.atan2(bow.y - y, bow.x - x) },
    };
  }

  /**
   * Whether people come down to the water on a stretch of the west bank (-1) or the east bank (1), between two rows,
   * or boats land there or within `apart` tiles of it.
   */
  landsBetween(side: -1 | 1, from: number, to: number, apart: number): boolean {
    return this.landings.some(({ way, common, over }) => {
      const foot = way[way.length - 1];
      if (foot.x > way[0].x !== side < 0) return false;
      const room = common && !over ? 0 : apart;
      return foot.y > from - room && foot.y < to + room;
    });
  }

  /** The rows at which boats land on the west bank (-1) or the east bank (1). */
  boatsLand(side: -1 | 1): number[] {
    const rows: number[] = [];
    for (const { way, common, over, stair } of this.landings) {
      const foot = way[way.length - 1];
      if (!stair && (over || !common) && foot.x > way[0].x === side < 0) rows.push(foot.y);
    }
    return rows;
  }

  /** A way down as far as it is dry, up to where one squats who dips a jar into the water. */
  private dryPart(way: readonly WayPoint[], right: number, beside: number): Point[] {
    return shortened(this.toTheBrink(way, right, beside), BEFORE_THE_BRINK);
  }

  /** A way down as far as the brink of the water, so far to the right of its middle, and at its foot so far beside it. */
  private toTheBrink(
    way: readonly WayPoint[],
    right: number,
    beside: number,
    deep = (x: number, y: number): number => this.land.depthAt(x, y),
  ): Point[] {
    const wet = way.findIndex((p) => deep(p.x, p.y) > 0);
    const brink = wet < 0 ? way.length : wet;
    const out: Point[] = [];
    for (let k = 0; k < way.length; k++) {
      const { x, y } = way[k];
      const before = way[Math.max(0, k - 1)];
      const after = way[Math.min(way.length - 1, k + 1)];
      const long = Math.hypot(after.x - before.x, after.y - before.y) || 1;
      const fan = Math.min(1, Math.max(0, 1 - (brink - k) / FANS_OUT));
      const off = right + (beside - right) * fan;
      let next = { x: x - ((after.y - before.y) / long) * off, y: y + ((after.x - before.x) / long) * off };
      const last = out[k - 1];
      if (last && deep(next.x, next.y) > 0) {
        // The brink lies between the two. Whoever fills a jar there squats right before it, and not in the water.
        let dry = last;
        for (let n = 0; n < 5; n++) {
          const mid = { x: (dry.x + next.x) / 2, y: (dry.y + next.y) / 2 };
          if (deep(mid.x, mid.y) > 0) next = mid;
          else dry = mid;
        }
        out.push(dry);
        break;
      }
      out.push(next);
    }
    return out;
  }

  /** Whether a tile is of the wanted sort. */
  fits(what: What, i: number): boolean {
    const { land } = this;
    const g = land.ground[i];
    const dry = land.soon[i] < 0.02;
    switch (what) {
      case 'bank':
        return g !== G.Closed && g !== G.Deep && g !== G.Shallow && g !== G.Rock && this.waterSide(i) >= 0;
      case 'bed':
        return land.shore[i] === 0;
      case 'shallows':
        return g === G.Shallow;
      case 'deep':
        return g === G.Deep;
      case 'basin':
        return (g === G.Shallow || g === G.Deep) && land.shore[i] > 0;
      case 'marsh':
        return g === G.Marsh;
      case 'grass':
        return g === G.Grass && dry;
      case 'grazing':
        return (
          dry && (g === G.Grass || g === G.Stubble || g === G.Marsh || (g === G.Bare && scatter(i, 5) < 0.3))
        );
      case 'stubble':
        return g === G.Stubble;
      case 'sown':
        return g === G.Sown;
      case 'growing':
        return g === G.Growing;
      case 'ripe':
        return g === G.Ripe;
      case 'high':
        return (
          land.safe[i] === 1 &&
          (g === G.Grass ||
            g === G.Bare ||
            g === G.Sand ||
            g === G.Stubble ||
            g === G.Marsh ||
            g === G.Parched)
        );
      case 'shade':
        return this.shade[i] !== Shade.None && dry && g !== G.Closed;
      case 'road':
        return g === G.Road;
      case 'open':
        return dry && (g === G.Grass || g === G.Bare || g === G.Sand || g === G.Stubble || g === G.Road);
      case 'desert':
        return g === G.Sand && dry;
      case 'desertEdge':
        return g === G.Sand && this.beside(i, G.Grass, G.Bare, G.Stubble);
      case 'cliff':
        return g === G.Rock && this.beside(i, G.Sand, G.Sand, G.Sand);
      case 'heap':
        return this.heaps[i] === 1 && dry && g !== G.Closed;
      case 'rubbish':
        return (
          dry &&
          land.quiet[i] === 2 &&
          (g === G.Sand || g === G.Bare || g === G.Grass) &&
          scatter(i, 9) < 0.08
        );
      case 'tree':
        return g === G.Trees;
    }
  }

  private spotIn(what: What, i: number, dice: Dice): Spot | null {
    const { w } = this.land;
    const tx = i % w;
    const ty = (i - tx) / w;
    if (what === 'shade') return this.shadeIn(i, tx, ty, dice);
    const x = tx + 0.5 + (dice.roll() - 0.5) * 0.7;
    const y = ty + 0.5 + (dice.roll() - 0.5) * 0.7;
    return { x, y, face: dice.roll() * Math.PI * 2 };
  }

  /** At the very edge of the water as it is painted, which is never as straight as the tiles, and looking at it. */
  private bankIn(i: number, dice: Dice, brink: number): Spot | null {
    const { land } = this;
    const side = this.waterSide(i);
    if (side < 0) return null;
    const tx = i % land.w;
    const ty = (i - tx) / land.w;
    const cx = Math.cos(side * TURN);
    const cy = Math.sin(side * TURN);
    const along = (dice.roll() - 0.5) * 0.7;
    const at = (out: number): Point => ({
      x: tx + 0.5 + cx * out - cy * along,
      y: ty + 0.5 + cy * out + cx * along,
    });
    // Where the river is shallow its sand is dry some way into the next tile; people and beasts go there.
    let brinkAt = -0.45;
    while (brinkAt < WATER_WITHIN && land.depthAt(at(brinkAt).x, at(brinkAt).y) <= 0) brinkAt += 0.07;
    // Dry by the count of the tiles, but painted as water; or water by their count, and painted as sand.
    if (brinkAt <= -0.45 || brinkAt >= WATER_WITHIN) return null;
    let { x, y } = at(brinkAt - 0.07);
    const face = land.waterward(x, y) ?? side * TURN;
    // Whoever only means to lie by the water does not lie with a flank in it.
    if (land.depthAt(x - Math.cos(face) * brink, y - Math.sin(face) * brink) <= 0) {
      x -= Math.cos(face) * brink;
      y -= Math.sin(face) * brink;
    }
    return { x, y, face };
  }

  /** In which direction water lies against a tile, in quarter turns from the east towards the south; -1 for none. */
  private waterSide(i: number): number {
    const { ground, w, h } = this.land;
    const x = i % w;
    const wet = (j: number): boolean => ground[j] === G.Shallow || ground[j] === G.Deep;
    const first = i % 4;
    for (let k = 0; k < 4; k++) {
      const side = (first + k) % 4;
      if (side === 0 && x < w - 1 && wet(i + 1)) return 0;
      if (side === 1 && i < w * (h - 1) && wet(i + w)) return 1;
      if (side === 2 && x > 0 && wet(i - 1)) return 2;
      if (side === 3 && i >= w && wet(i - w)) return 3;
    }
    return -1;
  }

  private beside(i: number, a: number, b: number, c: number): boolean {
    const { ground, w, h } = this.land;
    const x = i % w;
    const is = (j: number): boolean => ground[j] === a || ground[j] === b || ground[j] === c;
    return (
      (x > 0 && is(i - 1)) ||
      (x < w - 1 && is(i + 1)) ||
      (i >= w && is(i - w)) ||
      (i < w * (h - 1) && is(i + w))
    );
  }

  // ---------------------------------------------------------------- shade

  /** The light stands in the west-south-west, so shade lies east of a wall and in a strip to its north, and north-east of a tree. */
  private findShade(s: GameState): void {
    const { map } = s;
    const n = map.w * map.h;
    if (this.shade.length !== n) this.shade = new Uint8Array(n);
    this.shade.fill(Shade.None);
    for (let i = 0; i < n; i++) if (this.land.ground[i] === G.Trees) this.shade[i] = Shade.Tree;
    for (const b of s.buildings) {
      if (b.built < 0.75 || this.height(b) < SHADE_LEAST) continue;
      for (let y = b.y; y < b.y + b.h; y++) this.cast(map, b.x + b.w, y, Shade.EastOfWall);
      for (let x = b.x; x < b.x + b.w; x++) this.cast(map, x, b.y - 1, Shade.NorthOfWall);
    }
  }

  private cast(map: MapState, x: number, y: number, kind: number): void {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return;
    const i = y * map.w + x;
    if (map.bld[i] === 0 && map.terrain[i] !== Terrain.Water) this.shade[i] = kind;
  }

  private shadeIn(i: number, tx: number, ty: number, dice: Dice): Spot {
    const kind = this.shade[i];
    // Nobody sits as if set out with a ruler.
    const askew = (dice.roll() - 0.5) * ASKEW;
    if (kind === Shade.EastOfWall) {
      // Against the wall, looking away from it.
      return { x: tx + 0.14 + 0.16 * dice.roll(), y: ty + 0.15 + 0.7 * dice.roll(), face: EAST + askew };
    }
    if (kind === Shade.NorthOfWall)
      return { x: tx + 0.15 + 0.7 * dice.roll(), y: ty + 0.86, face: NORTH + askew };
    const far = 0.25 + 0.3 * dice.roll();
    const side = (dice.roll() - 0.5) * 0.5;
    return {
      x: tx + 0.5 + SHADE_X * far + side * 0.5,
      y: ty + 0.5 + SHADE_Y * far + side,
      face: dice.roll() * 6.28,
    };
  }
}

/** A way down from the first step that is to be seen; on the open ground above it everybody comes from another side. */
const seenOf = ({ way }: Landing): readonly WayPoint[] => way.slice(way.findIndex((p) => p.wide > 0));

/** A line of points without its last bit, so many tiles of it. */
function shortened(line: readonly Point[], by: number): Point[] {
  const out = [...line];
  for (let left = by; out.length > 1; out.pop()) {
    const end = out[out.length - 1];
    const before = out[out.length - 2];
    const long = Math.hypot(end.x - before.x, end.y - before.y);
    if (long > left) {
      const t = left / long;
      out[out.length - 1] = { x: end.x + (before.x - end.x) * t, y: end.y + (before.y - end.y) * t };
      break;
    }
    left -= long;
  }
  return out;
}

/** Places of a look on the map: those for its work, or those of the present step of its building site. */
function placesOf(b: Building, files: LookFiles | null): WorkPlace[] {
  if (!files) return [];
  const { look } = files;
  return onTheMap(b.built >= 1 ? (look.folk ?? []) : (look.folkSite?.[stateOf(b, look)] ?? []), b);
}

/** Where the smoke of a picture rises from the ground, or from an oven that stands on it, and not from a roof. */
const firesOf = (b: Building, files: LookFiles | null): Point[] =>
  (files?.look.smoke ?? []).filter(([, , z]) => z < 0.4).map(([x, y]) => ({ x: b.x + x, y: b.y + y }));

/** Places of a picture whose footprint has its corner at a tile. */
const onTheMap = (list: readonly FolkPlace[], corner: { x: number; y: number }): WorkPlace[] =>
  list.map(([x, y, z, face, act, who, thing]) => ({
    x: corner.x + x,
    y: corner.y + y,
    z,
    face: (face * Math.PI) / 180,
    act,
    who,
    thing,
  }));

/** Places without a roof or walls to speak of. */
const LOW: ReadonlySet<BuildingId> = new Set([
  'garden',
  'brickyard',
  'quarry',
  'reedCutter',
  'pasture',
  'cemetery',
  'shaduf',
]);

/** How far the walls rise: read off the picture, whose top edge is that of the north wall, else a fair guess. */
function heightOf(b: Building, files: LookFiles | null): number {
  const box = files?.look.b.idle;
  if (files && box) return Math.max(0.1, Math.min(3, -box[1] / files.drawing.ppt / RISE));
  return LOW.has(b.type) ? 0.2 : 0.55 + 0.05 * (b.level ?? 1);
}
