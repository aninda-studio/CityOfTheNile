// SPDX-License-Identifier: GPL-3.0-or-later
//
// Walking figures and boats. They are decoration: the simulation moves no one about (households and
// workplaces only need to be within reach of each other), so the figures are worked out here from what
// the state says is going on and from the clock, and they never change the state.
//
// Once a day at most the state is read into a list of sources: a porter's path from an active workplace
// to its store, the ring round a building site, a field being sown or harvested, a stretch of river.
// Each frame every source in view is asked where its figure is at this moment. A figure's position
// depends only on its source and the time, so nothing is remembered from frame to frame and panning
// away and back finds everyone where they should be.
import { type BoatKind, drawnAs, type PersonKind, WOMAN_LOOK } from '../art';
import {
  type Building,
  type BuildingDef,
  type BuildingId,
  CropStage,
  Feature,
  type GameState,
  type MapState,
  type SimContext,
  Terrain,
} from '../core/types';
import type { TileRect } from './camera';

/** Most figures and boats drawn in one frame. */
export const ACTOR_CAP = 120;

/** Longest path a figure walks, in tiles. */
const PATH_MAX = 40;
const WANDER_MAX = 12;
const UNREACHED = 65535;
/** Most field hands shown on the whole map. */
const FARMERS_MAX = 48;
/** A crop this many days old or younger still has its sowers on it. */
const SOWN_DAYS = 3;

const WALK_SPEED = 0.8; // tiles per second
const HAUL_SPEED = 0.35;
const BOAT_SPEED = 0.45;
const FERRY_SPEED = 0.5;

/** How a source moves its figure; see `place`. */
const Mode = { Path: 0, Ring: 1, Field: 2, River: 3, Bob: 4 } as const;
type ModeId = (typeof Mode)[keyof typeof Mode];

/** A figure or boat to draw this frame. Positions are in tiles; `y` is the feet or the waterline. */
export interface Actor {
  x: number;
  y: number;
  person: PersonKind | null;
  boat: BoatKind | null;
  facing: -1 | 1;
  /** Walk or bob cycle, 0..1. */
  phase: number;
  /**
   * People only: which of the LOOKS looks this figure has (skin tone, hoe or sickle, basket or
   * yoke, and for farmers and porters a man from 0 and a woman from WOMAN_LOOK). It belongs to the figure's source, so it stays the same from frame to frame.
   */
  look?: number;
}

/** Different looks a figure of one kind can have. */
export const LOOKS = 8;

interface Source {
  mode: ModeId;
  person: PersonKind | null;
  boat: BoatKind | null;
  /** Tiles the figure can ever be on, for skipping sources that are out of view. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Meaning depends on the mode: see `place`. */
  a: number;
  b: number;
  c: number;
  d: number;
  speed: number;
  /** 0..1: where in its cycle this figure starts. */
  seed: number;
  /** People only: which of the LOOKS looks the figure has. */
  look: number;
  /** 0..1: figures with a higher rank are the first to go when the map is shown small. */
  rank: number;
}

/** Stateless scatter in [0, 1): the same number for the same input, every time. */
export function hash01(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Share of the figures shown at a zoom: all of them from zoom 1 up, about a third when the whole
 * valley is on the screen, where a crowd of specks would only be noise.
 */
export function densityFor(zoom: number): number {
  if (zoom >= 1) return 1;
  if (zoom <= 0.5) return 0.35;
  return 0.35 + (zoom - 0.5) * 1.3;
}

/**
 * Follows a distance field downhill from `start` to the nearest source, writing the tiles passed into
 * `out` from `offset`. Returns how many were written (at least 1: the start itself).
 */
export function tracePath(
  map: MapState,
  field: Uint16Array,
  start: number,
  out: Int32Array,
  offset: number,
  max: number,
): number {
  let cur = start;
  let n = 0;
  out[offset + n++] = cur;
  while (n < max) {
    const x = cur % map.w;
    let best = cur;
    let low = field[cur] ?? UNREACHED;
    const tryStep = (j: number): void => {
      const v = field[j] ?? UNREACHED;
      if (v < low) {
        low = v;
        best = j;
      }
    };
    if (x > 0) tryStep(cur - 1);
    if (x < map.w - 1) tryStep(cur + 1);
    if (cur >= map.w) tryStep(cur - map.w);
    if (cur < map.w * (map.h - 1)) tryStep(cur + map.w);
    if (best === cur) break;
    cur = best;
    out[offset + n++] = cur;
  }
  return n;
}

/** Position on the edge of a rectangle `u` tiles clockwise from its north-west corner. */
export function ringPoint(x: number, y: number, w: number, h: number, u: number, out: Actor): void {
  if (u < w) {
    out.x = x + u;
    out.y = y;
    out.facing = 1;
  } else if (u < w + h) {
    out.x = x + w;
    out.y = y + (u - w);
    out.facing = 1;
  } else if (u < 2 * w + h) {
    out.x = x + w - (u - w - h);
    out.y = y + h;
    out.facing = -1;
  } else {
    out.x = x;
    out.y = y + h - (u - 2 * w - h);
    out.facing = -1;
  }
}

function walkable(map: MapState, i: number): boolean {
  return map.terrain[i] !== Terrain.Water && !map.bld[i];
}

/**
 * Whose work it is to carry for a building, where the research says (docs/research/egypt/06): women
 * baked, brewed and wove, ran the market and carried water. The quarry, the timber and the hunt go far
 * from home, as the expeditions do, and keep men. Of the other carriers two in three are women, which
 * with the scribes and priests, all men, makes about half of the people walking through a town women.
 */
const WOMENS_WORK: ReadonlySet<BuildingId> = new Set(['bakery', 'weaver', 'market', 'well']);
const MENS_WORK: ReadonlySet<BuildingId> = new Set(['quarry', 'woodcutter', 'huntersCamp']);

/** The same look (skin tone and load) as a woman or as a man. */
function lookAs(woman: boolean, look: number): number {
  return (look % WOMAN_LOOK) + (woman ? WOMAN_LOOK : 0);
}

function personFor(def: BuildingDef): PersonKind {
  if (def.category === 'religion') return 'priest';
  if (def.category === 'civic') return 'scribe';
  return 'porter';
}

/**
 * Do the people of a mission have boats? They do where the mission offers a dock, a ferry, or a
 * fishing wharf that is drawn as a wharf. A mission of an age without boats offers none of the three
 * (its fishing place is drawn on the bank: `MissionDef.drawAs`), and its river is left empty.
 */
export function hasBoats(offered: readonly BuildingId[]): boolean {
  return offered.some((b) => b === 'dock' || b === 'ferry' || (b === 'fishery' && drawnAs(b) === b));
}

export class Actors {
  /** This frame's figures, back to front; only the first `count` are meaningful. */
  readonly out: Actor[] = [];
  count = 0;

  private readonly sources: Source[] = [];
  private used = 0;
  private paths = new Int32Array(2048);
  private pathEnd = 0;
  /** For each row, the middle of the river and its width in tiles; 0 width where there is none. */
  private riverMid = new Float32Array(0);
  private riverWide = new Float32Array(0);

  private terrain: Uint8Array | null = null;
  private rev = -1;
  private cropRev = -1;
  private day = -1;
  private buildings = -1;

  constructor() {
    for (let i = 0; i < ACTOR_CAP; i++) {
      this.out.push({ x: 0, y: 0, person: null, boat: null, facing: 1, phase: 0 });
    }
  }

  reset(): void {
    this.terrain = null;
    this.used = 0;
    this.count = 0;
  }

  /**
   * Fills `out` with the figures inside `tiles` at `timeMs`, sorted back to front, and returns how many.
   * `density` (0..1) thins them out when the map is shown small.
   */
  collect(s: GameState, ctx: SimContext, tiles: TileRect, timeMs: number, density: number): number {
    this.plan(s, ctx);
    const t = timeMs / 1000;
    const map = s.map;
    let n = 0;
    for (let i = 0; i < this.used && n < ACTOR_CAP; i++) {
      const src = this.sources[i];
      const a = this.out[n];
      if (!src || !a || src.rank > density) continue;
      if (src.x1 < tiles.x0 || src.x0 > tiles.x1 || src.y1 < tiles.y0 || src.y0 > tiles.y1) continue;
      if (!this.place(src, map, t, a)) continue;
      if (a.x < tiles.x0 - 1 || a.x > tiles.x1 + 1 || a.y < tiles.y0 - 1 || a.y > tiles.y1 + 2) continue;
      a.person = src.person;
      a.boat = src.boat;
      a.look = src.look;
      n++;
    }
    this.count = n;
    this.sortByDepth(n);
    return n;
  }

  /** Insertion sort by `y`: the list is short and nearly sorted from the frame before. */
  private sortByDepth(n: number): void {
    const list = this.out;
    for (let i = 1; i < n; i++) {
      const item = list[i] as Actor;
      let j = i - 1;
      while (j >= 0 && (list[j] as Actor).y > item.y) {
        list[j + 1] = list[j] as Actor;
        j--;
      }
      list[j + 1] = item;
    }
  }

  // ------------------------------------------------------------------ where a figure is now

  /** Works out where a source's figure is at time `t` seconds. False if it has nowhere to be. */
  private place(src: Source, map: MapState, t: number, a: Actor): boolean {
    switch (src.mode) {
      case Mode.Path:
        return this.placeOnPath(src, map, t, a);
      case Mode.Ring:
        return this.placeOnRing(src, t, a);
      case Mode.Field:
        return this.placeInField(src, t, a);
      case Mode.River:
        return this.placeOnRiver(src, map, t, a);
      default:
        // Bob: a boat lying off the bank at (a, b), drifting a little.
        a.x = src.a + 0.3 * Math.sin(t * 0.25 + src.seed * 6.283);
        a.y = src.b + 0.1 * Math.sin(t * 0.4 + src.seed * 4);
        a.facing = src.seed < 0.5 ? -1 : 1;
        a.phase = (t * 0.2 + src.seed) % 1;
        return true;
    }
  }

  /** Path: there and back along the tiles paths[a .. a + b - 1]. */
  private placeOnPath(src: Source, map: MapState, t: number, a: Actor): boolean {
    const length = src.b - 1;
    if (length < 1) return false;
    const u = (t * src.speed + src.seed * 2 * length) % (2 * length);
    const forward = u < length;
    const d = forward ? u : 2 * length - u;
    const seg = Math.min(length - 1, Math.floor(d));
    const f = d - seg;
    const i0 = this.paths[src.a + seg] ?? 0;
    const i1 = this.paths[src.a + seg + 1] ?? 0;
    const x0 = i0 % map.w;
    const x1 = i1 % map.w;
    const y0 = (i0 - x0) / map.w;
    const y1 = (i1 - x1) / map.w;
    // People keep to one side each way, so that those going out do not walk through those coming back.
    const side = src.boat ? 0 : forward ? 0.15 : -0.15;
    a.x = x0 + (x1 - x0) * f + 0.5 + side;
    a.y = y0 + (y1 - y0) * f + (src.boat ? 0.5 : 0.62) + side * 0.7;
    const dx = (x1 - x0) * (forward ? 1 : -1);
    a.facing = dx > 0 ? 1 : dx < 0 ? -1 : forward ? 1 : -1;
    a.phase = (d * 2.5) % 1;
    return true;
  }

  /** Ring: round the rectangle (a, b, c, d) in short walks with pauses to work between them. */
  private placeOnRing(src: Source, t: number, a: Actor): boolean {
    const round = 2 * (src.c + src.d);
    const q = t / 4.5 + src.seed * 16;
    const turn = Math.floor(q);
    const f = q - turn;
    const moved = f < 0.45 ? smooth(f / 0.45) : 1;
    const u = ((turn + moved) * 1.6 * src.speed + src.seed * round) % round;
    ringPoint(src.a, src.b, src.c, src.d, u, a);
    a.phase = moved < 1 ? (moved * 4) % 1 : 0;
    return true;
  }

  /** Field: working to and fro along the row of tile (a, b). */
  private placeInField(src: Source, t: number, a: Actor): boolean {
    const swing = t * 0.5 + src.seed * 6.283;
    a.x = src.a + 0.5 + 0.38 * Math.sin(swing);
    a.y = src.b + 0.72;
    a.facing = Math.cos(swing) >= 0 ? 1 : -1;
    a.phase = (t * 0.9 + src.seed) % 1;
    return true;
  }

  /** River: along the stream, `a` tiles to one side of its middle, heading south (b = 1) or north (-1). */
  private placeOnRiver(src: Source, map: MapState, t: number, a: Actor): boolean {
    const h = map.h;
    const y = (((src.seed * h + src.b * t * src.speed) % h) + h) % h;
    const row = Math.min(h - 1, Math.floor(y));
    const next = Math.min(h - 1, row + 1);
    const wide = this.riverWide[row] ?? 0;
    if (wide < 2 || (this.riverWide[next] ?? 0) < 2) return false;
    const f = y - row;
    const mid = (this.riverMid[row] ?? 0) * (1 - f) + (this.riverMid[next] ?? 0) * f;
    a.x = mid + src.a * Math.max(0, wide - 2);
    a.y = y;
    a.facing = src.b > 0 ? 1 : -1;
    a.phase = (t * 0.3 + src.seed) % 1;
    return true;
  }

  // ------------------------------------------------------------------ reading the state

  /** Rebuilds the sources when the map, the crops, the buildings or the day have changed. */
  private plan(s: GameState, ctx: SimContext): void {
    const map = s.map;
    const mapChanged = this.terrain !== map.terrain || this.rev !== map.rev;
    const same =
      !mapChanged &&
      this.cropRev === map.cropRev &&
      this.day === s.day &&
      this.buildings === s.buildings.length;
    if (same) return;
    if (mapChanged) this.findRiver(map);
    this.terrain = map.terrain;
    this.rev = map.rev;
    this.cropRev = map.cropRev;
    this.day = s.day;
    this.buildings = s.buildings.length;
    this.used = 0;
    this.pathEnd = 0;
    this.planRiver(s, ctx);
    for (const b of s.buildings) this.planBuilding(s, ctx, b);
    this.planFields(s);
  }

  private add(mode: ModeId, person: PersonKind | null, boat: BoatKind | null, id: number): Source {
    let src = this.sources[this.used];
    if (!src) {
      src = {
        mode,
        person,
        boat,
        x0: 0,
        y0: 0,
        x1: 0,
        y1: 0,
        a: 0,
        b: 0,
        c: 0,
        d: 0,
        speed: WALK_SPEED,
        seed: 0,
        look: 0,
        rank: 0,
      };
      this.sources.push(src);
    }
    this.used++;
    src.mode = mode;
    src.person = person;
    src.boat = boat;
    src.speed = WALK_SPEED;
    src.seed = hash01(id);
    src.look = Math.floor(src.seed * LOOKS) % LOOKS;
    src.rank = hash01(id * 31 + 17);
    return src;
  }

  /** The river's middle on each row, following one channel where it splits. */
  private findRiver(map: MapState): void {
    if (this.riverMid.length !== map.h) {
      this.riverMid = new Float32Array(map.h);
      this.riverWide = new Float32Array(map.h);
    }
    let last = -1;
    for (let y = 0; y < map.h; y++) {
      let bestStart = 0;
      let bestLen = 0;
      let bestHolds = false;
      let x = 0;
      while (x < map.w) {
        if (map.terrain[y * map.w + x] !== Terrain.Water) {
          x++;
          continue;
        }
        const start = x;
        while (x < map.w && map.terrain[y * map.w + x] === Terrain.Water) x++;
        const holds = last >= start && last < x;
        // Stay in the channel the row above was in; failing that take the widest.
        if ((holds && !bestHolds) || (holds === bestHolds && x - start > bestLen)) {
          bestStart = start;
          bestLen = x - start;
          bestHolds = holds;
        }
      }
      this.riverWide[y] = bestLen;
      this.riverMid[y] = bestStart + bestLen / 2;
      if (bestLen > 0) last = Math.floor(bestStart + bestLen / 2);
    }
  }

  /**
   * A few boats going up and down the river; a barge for each working dock, up to two. None at all
   * in a mission whose people have no boats.
   */
  private planRiver(s: GameState, ctx: SimContext): void {
    if (!hasBoats(ctx.mission.allowed.buildings)) return;
    const map = s.map;
    let rows = 0;
    for (let y = 0; y < map.h; y++) if ((this.riverWide[y] ?? 0) >= 2) rows++;
    if (rows < 8) return;
    const skiffs = Math.min(4, Math.max(1, Math.floor(rows / 20)));
    let barges = 0;
    for (const b of s.buildings) if (b.type === 'dock' && b.active) barges++;
    barges = Math.min(2, barges);
    for (let k = 0; k < skiffs + barges; k++) {
      const barge = k >= skiffs;
      const src = this.add(Mode.River, null, barge ? 'barge' : 'skiff', 9001 + k * 7);
      src.a = (src.rank - 0.5) * 0.8;
      src.b = k % 2 === 0 ? -1 : 1;
      src.speed = barge ? BOAT_SPEED * 0.7 : BOAT_SPEED;
      // River traffic is sparse already: never thin it out.
      src.rank = 0;
      src.x0 = 0;
      src.y0 = 0;
      src.x1 = map.w;
      src.y1 = map.h;
    }
  }

  private planBuilding(s: GameState, ctx: SimContext, b: Building): void {
    const def = ctx.content.buildings[b.type];
    if (!def || b.paused) return;
    if (def.monument) {
      if (b.built < 1 && s.labour.worksHands > 0) this.planGreatWork(s, ctx, b);
      return;
    }
    if (b.built < 1) {
      if (s.labour.buildHands > 0) this.planRing(b, 'builder', b.w * b.h >= 9 ? 3 : 2);
      return;
    }
    if (b.hp < 60 && s.labour.buildHands > 0) this.planRing(b, 'builder', 1);
    if (!b.active) return;
    // A boat lies off a wharf only where the wharf is drawn as one: a mission of an age without boats
    // shows a fishing place on the bank instead (`MissionDef.drawAs`), and its fishers wade.
    const wharf = b.type === 'fishery' && drawnAs(b.type) === b.type;
    if (wharf || b.type === 'dock') this.planMooring(s.map, b);
    else if (b.type === 'ferry') this.planFerry(s.map, b);
    if (def.production || def.storage || def.reach) this.planPorter(s, ctx, b, personFor(def), 0);
  }

  /** Builders round the site and haulers on the way from the stores. */
  private planGreatWork(s: GameState, ctx: SimContext, b: Building): void {
    const round = 2 * (b.w + b.h);
    this.planRing(b, 'builder', Math.min(6, Math.max(2, Math.round(round / 8))));
    const haulers = Math.min(4, Math.max(2, Math.round(round / 12)));
    for (let k = 0; k < haulers; k++) this.planPorter(s, ctx, b, 'hauler', k + 1);
  }

  /** `n` figures working their way round just outside a building's footprint. */
  private planRing(b: Building, person: PersonKind, n: number): void {
    const out = 0.35;
    for (let k = 0; k < n; k++) {
      const src = this.add(Mode.Ring, person, null, b.id * 64 + 40 + k);
      src.a = b.x - out;
      src.b = b.y - out;
      src.c = b.w + out * 2;
      src.d = b.h + out * 2;
      src.x0 = b.x - 1;
      src.y0 = b.y - 1;
      src.x1 = b.x + b.w + 1;
      src.y1 = b.y + b.h + 1;
    }
  }

  /** Someone walking between a building and the nearest store, by the way the reach field shows. */
  private planPorter(s: GameState, ctx: SimContext, b: Building, person: PersonKind, nth: number): void {
    const map = s.map;
    const field = ctx.cache.reach.store;
    const door = this.findDoor(map, field, b);
    if (door < 0) return;
    this.reserve(PATH_MAX);
    const start = this.pathEnd;
    const reached = (field[door] ?? UNREACHED) < UNREACHED;
    const n = reached
      ? tracePath(map, field, door, this.paths, start, PATH_MAX)
      : this.wander(map, door, start, b.id);
    // A building that stands beside its store has nobody on the road.
    if (n < 3) return;
    this.pathEnd += n;
    const src = this.add(Mode.Path, person, null, b.id * 64 + nth);
    src.a = start;
    src.b = n;
    if (person === 'hauler') src.speed = HAUL_SPEED;
    if (person === 'porter') {
      const woman = WOMENS_WORK.has(b.type) || (!MENS_WORK.has(b.type) && b.id % 3 !== 0);
      src.look = lookAs(woman, src.look);
      // An odd look carries water: the jar on the head, not the basket.
      if (b.type === 'well') src.look |= 1;
    }
    this.boundPath(src, map);
  }

  /** The tile beside a footprint from which the store is nearest; failing that a road tile; else -1. */
  private findDoor(map: MapState, field: Uint16Array, b: Building): number {
    let best = -1;
    let low = UNREACHED;
    let road = -1;
    for (let y = b.y - 1; y <= b.y + b.h; y++) {
      if (y < 0 || y >= map.h) continue;
      const edgeRow = y < b.y || y >= b.y + b.h;
      for (let x = b.x - 1; x <= b.x + b.w; x++) {
        if (x < 0 || x >= map.w) continue;
        const edgeCol = x < b.x || x >= b.x + b.w;
        // Tiles beside the footprint, not inside it and not the corners.
        if (edgeRow === edgeCol) continue;
        const i = y * map.w + x;
        if (!walkable(map, i)) continue;
        const v = field[i] ?? UNREACHED;
        if (v < low) {
          low = v;
          best = i;
        }
        if (road < 0 && map.feature[i] === Feature.Road) road = i;
      }
    }
    return best >= 0 ? best : road;
  }

  /** With no reach field to follow, a figure keeps to the road: a short walk along it from `start`. */
  private wander(map: MapState, start: number, offset: number, id: number): number {
    const out = this.paths;
    let cur = start;
    let prev = -1;
    let n = 0;
    out[offset + n++] = cur;
    while (n < WANDER_MAX) {
      const x = cur % map.w;
      // Up to three ways on; take one by a fixed scatter so the walk is the same every time.
      const pick = Math.floor(hash01(id * 131 + n) * 3);
      let next = -1;
      let seen = 0;
      for (let k = 0; k < 4; k++) {
        const j = k === 0 ? cur - 1 : k === 1 ? cur + 1 : k === 2 ? cur - map.w : cur + map.w;
        if ((k === 0 && x === 0) || (k === 1 && x === map.w - 1) || j < 0 || j >= map.terrain.length)
          continue;
        if (j === prev || map.feature[j] !== Feature.Road || map.bld[j]) continue;
        if (next < 0 || seen <= pick) next = j;
        seen++;
      }
      if (next < 0) break;
      prev = cur;
      cur = next;
      out[offset + n++] = cur;
    }
    return n;
  }

  /** A boat lying off a wharf or a dock, on the first water tile found beside it. */
  private planMooring(map: MapState, b: Building): void {
    const water = this.findWater(map, b);
    if (water < 0) return;
    const wx = water % map.w;
    const wy = (water - wx) / map.w;
    const src = this.add(Mode.Bob, null, b.type === 'dock' ? 'barge' : 'skiff', b.id * 64 + 50);
    // Push the boat a little further out from the bank than the middle of the tile.
    src.a = wx + 0.5 + Math.sign(wx - (b.x + b.w / 2)) * 0.3;
    src.b = wy + 0.6;
    src.rank *= 0.6;
    src.x0 = wx - 1;
    src.y0 = wy - 1;
    src.x1 = wx + 2;
    src.y1 = wy + 2;
  }

  /** The ferry boat crossing from its landing straight over the river and back. */
  private planFerry(map: MapState, b: Building): void {
    const water = this.findWater(map, b);
    if (water < 0) return;
    const wx = water % map.w;
    const row = water - wx;
    const step = wx > b.x ? 1 : -1;
    this.reserve(PATH_MAX);
    const start = this.pathEnd;
    let n = 0;
    for (let x = wx; x >= 0 && x < map.w && n < PATH_MAX; x += step) {
      if (map.terrain[row + x] !== Terrain.Water) break;
      this.paths[start + n++] = row + x;
    }
    if (n < 3) return;
    this.pathEnd += n;
    const src = this.add(Mode.Path, null, 'skiff', b.id * 64 + 51);
    src.a = start;
    src.b = n;
    src.speed = FERRY_SPEED;
    src.rank *= 0.5;
    this.boundPath(src, map);
  }

  /** A river tile beside the east or west side of a footprint (boats lie alongside), else any side; -1 if none. */
  private findWater(map: MapState, b: Building): number {
    for (let pass = 0; pass < 2; pass++) {
      for (let y = b.y - pass; y < b.y + b.h + pass; y++) {
        if (y < 0 || y >= map.h) continue;
        for (let x = b.x - 1; x <= b.x + b.w; x++) {
          if (x < 0 || x >= map.w) continue;
          const inside = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
          if (inside) continue;
          const i = y * map.w + x;
          if (map.terrain[i] === Terrain.Water) return i;
        }
      }
    }
    return -1;
  }

  /** Field hands on tiles that are ripe (the harvest) or only just sown. */
  private planFields(s: GameState): void {
    const map = s.map;
    if (s.labour.farmHands <= 0) return;
    let busy = 0;
    for (let i = 0; i < map.crop.length; i++) if (this.fieldBusy(map, i)) busy++;
    if (busy === 0) return;
    const wanted = Math.min(FARMERS_MAX, Math.ceil(s.labour.farmHands), busy);
    const share = wanted / busy;
    for (let i = 0; i < map.crop.length; i++) {
      if (!this.fieldBusy(map, i) || hash01(i * 3 + 1) >= share) continue;
      const x = i % map.w;
      const y = (i - x) / map.w;
      const src = this.add(Mode.Field, 'farmer', null, i * 5 + 3);
      src.a = x;
      src.b = y;
      src.x0 = x - 1;
      src.y0 = y - 1;
      src.x1 = x + 2;
      src.y1 = y + 2;
    }
  }

  private fieldBusy(map: MapState, i: number): boolean {
    if (!map.crop[i] || map.water[i]) return false;
    const stage = map.cropStage[i];
    return stage === CropStage.Ripe || (stage === CropStage.Sown && (map.cropAge[i] ?? 0) <= SOWN_DAYS);
  }

  private boundPath(src: Source, map: MapState): void {
    let x0 = map.w;
    let y0 = map.h;
    let x1 = 0;
    let y1 = 0;
    for (let k = 0; k < src.b; k++) {
      const i = this.paths[src.a + k] ?? 0;
      const x = i % map.w;
      const y = (i - x) / map.w;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
    src.x0 = x0 - 1;
    src.y0 = y0 - 1;
    src.x1 = x1 + 2;
    src.y1 = y1 + 2;
  }

  /** Makes room for `n` more path tiles. */
  private reserve(n: number): void {
    if (this.pathEnd + n <= this.paths.length) return;
    const grown = new Int32Array(this.paths.length * 2 + n);
    grown.set(this.paths);
    this.paths = grown;
  }
}
