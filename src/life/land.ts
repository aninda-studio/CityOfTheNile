// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ground as the living see it: of every tile, what it is to walk, graze or lie on, how deep the water
// stands there now and in some days, and how far it is from buildings. Worked out from the map when that
// has changed. ways.ts makes its costs of it, places.ts finds places in it.
import { dayOfYear } from '../core/calendar';
import { K, QC } from '../core/constants';
import { floodSills, riverLevel } from '../core/flood';
import { plotsOf } from '../core/plots';
import { Crop, CropStage, Feature, type GameState, type MapState, Terrain } from '../core/types';
import { Corn } from '../render/land/corn';
import { crosses, onDam } from '../render/land/crossing';
import { WaterEdge } from '../render/land/edge';
import { layYards, toYard } from '../render/land/lines';
import { staysWet, waterLeft } from '../render/land/swamp';
import { shownLevel } from '../render/land/tide';

/** Where a tree stands in its tile. */
export const TRUNK = { x: 0.5, y: 0.88 } as const;

/** What a tile is to the living. */
export const G = {
  /** Outside the map, and what cannot be stood on. */
  Closed: 0,
  /** Water that has to be swum, and water to wade in: river, canal or flood. */
  Deep: 1,
  Shallow: 2,
  /** Reeds and sedge on wet mud, with pools between them. */
  Marsh: 3,
  /** Black land without a crop: green after the flood, bare and cracked when it has dried out. */
  Grass: 4,
  Bare: 5,
  /** Fields by their stage. */
  Sown: 6,
  Growing: 7,
  Ripe: 8,
  Stubble: 9,
  Sand: 10,
  Rock: 11,
  Road: 12,
  Dike: 13,
  /** A canal without water. */
  Canal: 14,
  Trees: 15,
  /** The bed of the river where the water has drawn back from it: damp sand. */
  Shelf: 16,
  /** The bed of a swamp, or of an arm of the river, that has fallen dry: cracked mud and yellow reeds. */
  Parched: 17,
} as const;
export type GroundId = (typeof G)[keyof typeof G];

/** A cubit in tiles. */
const CUBIT = 0.523 / 4.6;
/** Water up to here can be waded by a grown person: 0.9 m, the waist. */
export const WADE = 0.2;
/** Water from this depth on is too deep to set out through, in tiles. */
export const TOO_DEEP = 0.17;
/**
 * Days ahead at which the living look when they choose where to go: about forty seconds, in which one can
 * be home from anywhere. The river has risen every summer of their lives, so they do not wait to see it.
 */
const AHEAD = 45;
/** Soil with less moisture than this is bare. */
const GREEN = 18;
/** A swamp that has less of its water left than this has no pool any more. */
const PARCHED = 0.3;
const FAR = 60;
/** Whoever steps ashore looks at how the river will stand in so many days, which are seconds to him. */
const COMES = 6;
/** Seconds between two looks at water and crops, which change day by day; what is built is seen at once. */
const LOOK_EVERY = 0.45;
/** In so many looks at the map the tiles are worked out anew when only water and crops have changed. */
const PARTS = 10;

/** What is worked out for each tile, a second time over: the new is made while the old is still in use. */
interface Tiles {
  ground: Uint8Array;
  depth: Float32Array;
  soon: Float32Array;
  safe: Uint8Array;
  left: Float32Array;
  keeps: Float32Array;
}

const tilesOf = (n: number): Tiles => ({
  ground: new Uint8Array(n),
  depth: new Float32Array(n),
  soon: new Float32Array(n),
  safe: new Uint8Array(n),
  left: new Float32Array(n),
  keeps: new Float32Array(n),
});

export class Land {
  w = 0;
  h = 0;
  map: MapState | null = null;
  /** What each tile is (`G`). */
  ground = new Uint8Array(0);
  /** Water above the ground in tiles, now and `AHEAD` days on. */
  depth = new Float32Array(0);
  soon = new Float32Array(0);
  /** 1 where no flood comes: not this year's, nor the next one as soon as that is foretold. A dike's crown is such ground. */
  safe = new Uint8Array(0);
  /** How much of its water a swamp still has, 0 to 1, now and at the least in the next weeks; 0 where there is none. */
  left = new Float32Array(0);
  keeps = new Float32Array(0);
  /** Tiles to the nearest building, at most 60: how quiet it is. */
  quiet = new Uint8Array(0);
  /** Tiles from the nearest river tile, at most 60; and for river tiles 0. */
  shore = new Uint8Array(0);
  /** The ground of the buildings, as lines.ts lays it. */
  private yards = new Uint8Array(0);
  /** Rises when any of this has changed. */
  rev = 0;
  /**
   * The tiles on which it has become something else to walk since the `rev` before: other ground, or water that is too
   * deep on its way. Null when that has to be looked at everywhere, because something has been built.
   */
  turned: readonly number[] | null = null;

  /** Tiles that something stands on which the map does not know: the yards and walls of the town's fabric. */
  private shut: Uint8Array | null = null;
  private seen = { rev: -1, water: -1, crop: -1, day: -1, river: -1, shut: this.shut };
  private since = 0;
  private fresh: Tiles = tilesOf(0);
  /** The tile up to which the fresh ones are done, or -1 when nothing is to be done. */
  private done = -1;
  private turning: number[] = [];
  private level = 0;
  private later = 0;
  private peak = 0;
  /** The river itself, which falls until May, long after the land is dry: today, and the most of the next days. */
  private river = 0;
  private laterRiver = 0;
  /** By how much the river will have fallen in some weeks, in tiles. */
  private falls = 0;
  /** How long each tile of a swamp keeps its water, and what that number means today and in some weeks. */
  private stays: Uint8Array = new Uint8Array(0);
  private readonly leftOf = new Float32Array(256);
  private readonly keepsOf = new Float32Array(256);
  /** Where the painted water ends, and the level that the picture shows at this moment: it follows that of the day. */
  private edge: WaterEdge | null = null;
  private corn: Corn | null = null;
  private shown = 0;
  /** By how much it rises within the next few seconds, in cubits. */
  private rises = 0;

  /** How high the river stands in the picture at this moment, in cubits. */
  get cubits(): number {
    return this.shown;
  }

  /**
   * What stands on tiles besides that of which the map knows: 1 for shut, 2 for a tree. Give a new list whenever it
   * changes; the next look sees it.
   */
  close(tiles: Uint8Array | null): void {
    this.shut = tiles;
  }

  /**
   * Looks at the state again if it has changed: at once if something was built, a part of the map at each look
   * if it is only the water and the corn. Returns whether the tiles are new.
   */
  look(s: GameState, seconds: number): boolean {
    const { map } = s;
    this.since += seconds;
    const { seen } = this;
    const other = this.map !== map;
    const river = shownLevel(s.flood.level, dayOfYear(s.day));
    this.shown = other ? river : this.shown + (river - this.shown) * Math.min(1, seconds * 3);
    this.rises = Math.max(0, levelOn(s, dayOfYear(s.day) + COMES) - this.shown);
    const built = other || seen.rev !== map.rev;
    const atOnce = built || seen.shut !== this.shut;
    const days = Math.abs(s.day - seen.day);
    // The river itself rises before any land goes under, and falls when all of it is dry.
    const moves = Math.abs(river - seen.river) > 0.3;
    const changed = moves || seen.water !== map.waterRev || seen.crop !== map.cropRev || days >= 12;
    if (this.done < 0 || atOnce) {
      if (!atOnce && !(changed && this.since >= LOOK_EVERY)) return false;
      if (other) this.allot(map, s.missionId);
      if (built) {
        spread(this.quiet, map, (i) => map.bld[i] !== 0);
        layYards(map, s.buildings, this.yards);
      }
      this.done = 0;
      this.turning = [];
      this.weigh(s);
    }
    const n = this.ground.length;
    const to = atOnce ? n : Math.min(n, this.done + Math.ceil(n / PARTS));
    this.sort(map, this.done, to);
    this.done = to;
    if (to < n) return false;
    this.done = -1;
    this.turned = atOnce ? null : this.turning;
    const { ground, depth, soon, safe, left, keeps } = this;
    Object.assign(this, this.fresh);
    this.fresh = { ground, depth, soon, safe, left, keeps };
    this.seen = {
      rev: map.rev,
      water: map.waterRev,
      crop: map.cropRev,
      day: s.day,
      river,
      shut: this.shut,
    };
    this.since = 0;
    this.rev++;
    return true;
  }

  forget(): void {
    this.map = null;
    this.done = -1;
    this.shut = null;
  }

  private allot(map: MapState, missionId: string): void {
    const n = map.w * map.h;
    this.map = map;
    this.w = map.w;
    this.h = map.h;
    Object.assign(this, tilesOf(n));
    this.fresh = tilesOf(n);
    this.quiet = new Uint8Array(n);
    this.shore = new Uint8Array(n);
    this.yards = new Uint8Array(n);
    this.edge = new WaterEdge(map);
    this.corn = new Corn(map, plotsOf(map, missionId));
    this.stays = staysWet(map);
    this.findRiver(map);
  }

  /** Of the river's tiles, how deep the water stands in the middle at its lowest; below 0 where the bed then lies dry. */
  private bed = new Float32Array(0);

  /** The river runs in the same bed as long as the map lasts, whatever is built and dug. */
  private findRiver(map: MapState): void {
    const { edge } = this;
    spread(this.shore, map, (i) => map.terrain[i] === Terrain.Water);
    this.bed = Float32Array.from(this.shore, (far, i) =>
      far > 0 || !edge ? 0 : edge.depth((i % map.w) + 0.5, Math.floor(i / map.w) + 0.5, K.lowWater),
    );
  }

  /** The river now, in the days to come, and at its highest. */
  private weigh(s: GameState): void {
    const doy = dayOfYear(s.day);
    this.level = s.flood.level;
    this.later = Math.max(this.level, highestAhead(s, doy));
    const { peak, nextPeak } = s.flood;
    this.peak = Math.max(this.level, doy >= K.fallEnd && nextPeak > 0 ? nextPeak : peak);
    this.river = shownLevel(this.level, doy);
    this.laterRiver = Math.max(this.river, this.later);
    this.falls = Math.max(0, this.river - lowestAhead(s, doy)) * CUBIT;
    for (let v = 1; v < 256; v++) {
      this.leftOf[v] = waterLeft(v, doy);
      this.keepsOf[v] = Math.min(this.leftOf[v], waterLeft(v, (doy + AHEAD) % K.daysPerYear));
    }
  }

  /** What each tile is, and its water. */
  private sort(map: MapState, from: number, to: number): void {
    const { ground, depth, soon, safe, left, keeps } = this.fresh;
    const { level, later, peak, ground: was, soon: wasSoon, turning, stays, leftOf, keepsOf } = this;
    const sills = floodSills(map);
    const swell = (this.river - K.lowWater) * CUBIT;
    const laterSwell = (this.laterRiver - K.lowWater) * CUBIT;
    for (let i = from; i < to; i++) {
      const terrain = map.terrain[i];
      const sill = sills[i];
      const canal = map.feature[i] === Feature.Canal;
      // Where a road crosses a ditch it is filled, and only the flood comes over it.
      const dam = canal && crosses(map, i % map.w, Math.floor(i / map.w));
      const floor = canal && !dam ? map.elev[i] - K.canalBed * QC : map.elev[i];
      const under = map.water[i] === 1 && !(dam && level * QC <= floor);
      if (terrain === Terrain.Water) {
        depth[i] = Math.max(0, this.bed[i] + swell);
        soon[i] = Math.max(0, this.bed[i] + laterSwell);
      } else {
        depth[i] = under ? Math.max(0.01, (level * QC - floor) / QC) * CUBIT : 0;
        soon[i] = Math.max(depth[i], sill < later * QC ? Math.max(0, (later * QC - floor) / QC) * CUBIT : 0);
      }
      left[i] = leftOf[stays[i]];
      keeps[i] = keepsOf[stays[i]];
      ground[i] = this.kindOfTile(map, i, depth[i], dam);
      safe[i] = terrain !== Terrain.Water && (sill >= peak * QC || ground[i] === G.Dike) ? 1 : 0;
      if (ground[i] !== was[i] || soon[i] > TOO_DEEP !== wasSoon[i] > TOO_DEEP) turning.push(i);
    }
  }

  private kindOfTile(map: MapState, i: number, deep: number, dam: boolean): GroundId {
    const feature = map.feature[i];
    if (map.bld[i] !== 0 || this.shut?.[i] === 1) return G.Closed;
    if (feature === Feature.Dike && map.dikeHp[i] > 0) return G.Dike;
    if (deep > WADE) return G.Deep;
    if (deep > 0) return G.Shallow;
    if (feature === Feature.Road || dam) return G.Road;
    if (feature === Feature.Canal) return G.Canal;
    if (feature === Feature.Trees) return G.Trees;
    if (map.crop[i] !== Crop.None) {
      const stage = map.cropStage[i];
      if (stage === CropStage.Sown) return G.Sown;
      if (stage === CropStage.Growing) return G.Growing;
      if (stage === CropStage.Ripe) return G.Ripe;
      if (stage === CropStage.Stubble) return G.Stubble;
    }
    if (this.shut?.[i] === 2) return G.Trees;
    if (map.terrain[i] === Terrain.Water) return G.Shelf;
    if (map.terrain[i] === Terrain.Marsh) return this.leftOf[this.stays[i]] < PARCHED ? G.Parched : G.Marsh;
    if (map.terrain[i] === Terrain.Rock) return G.Rock;
    if (map.terrain[i] === Terrain.Sand) return G.Sand;
    return map.wet[i] >= GREEN ? G.Grass : G.Bare;
  }

  tile(x: number, y: number): number {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    return tx < 0 || ty < 0 || tx >= this.w || ty >= this.h ? -1 : ty * this.w + tx;
  }

  /** Whether a point lies on the map. */
  holds(x: number, y: number): boolean {
    return this.tile(x, y) >= 0;
  }

  groundAt(x: number, y: number): GroundId {
    const i = this.tile(x, y);
    return i < 0 ? G.Closed : (this.ground[i] as GroundId);
  }

  /** Depth of the water at a point as the picture shows it, with its scalloped edge; 0 on dry ground. */
  depthAt(x: number, y: number): number {
    const here = this.tile(x, y);
    // A dike stands out of the water with its crown, and that is where one walks on it.
    if (here < 0 || this.ground[here] === G.Dike) return 0;
    return this.riverAt(x, y, here) + this.poolAt(x, y, here, this.left);
  }

  /** The same in a few seconds: in the first weeks of the flood the river comes up as fast as somebody gets off a boat. */
  soonAt(x: number, y: number): number {
    const now = this.depthAt(x, y);
    const here = this.tile(x, y);
    if (this.rises === 0 || !this.edge || here < 0 || this.ground[here] === G.Dike) return now;
    return Math.max(now, this.edge.depth(x, y, this.shown + this.rises));
  }

  /** How high the grain, flax or stubble stands round a point, and before it as one looks, in tiles; 0 beside the fields. */
  cornAt(x: number, y: number): number {
    return this.corn?.hides(x, y) ?? 0;
  }

  /** The tile whose field is painted at a point, for its edges are bent; -1 on the banks between the plots and beside the fields. */
  fieldAt(x: number, y: number): number {
    return this.corn?.tileAt(x, y) ?? -1;
  }

  /** What stands there of the river, its flood and the canals. */
  private riverAt(x: number, y: number, here: number): number {
    if (!this.nearWater(x, y, here)) return 0;
    const { map, edge } = this;
    if (map && edge && map.feature[here] !== Feature.Canal) return Math.max(0, edge.depth(x, y, this.shown));
    // In a canal the water stands between its banks, and on both sides of a dam.
    if (this.depth[here] === 0 && (!map || onDam(map, x, y) || !crosses(map, Math.floor(x), Math.floor(y))))
      return 0;
    const fx = Math.max(0, Math.min(this.w - 1.001, x - 0.5));
    const fy = Math.max(0, Math.min(this.h - 1.001, y - 0.5));
    const i = Math.floor(fy) * this.w + Math.floor(fx);
    const { depth, w } = this;
    const a = depth[i];
    const b = depth[i + 1];
    const c = depth[i + w];
    const d = depth[i + w + 1];
    const u = fx - Math.floor(fx);
    const v = fy - Math.floor(fy);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  /** The still water between the reeds of a swamp, of which so much is `left` on every tile. A road or a house lies above it. */
  private poolAt(x: number, y: number, here: number, left: Float32Array): number {
    const { map, edge } = this;
    if (left[here] === 0 || !map || !edge) return 0;
    if (map.feature[here] !== Feature.None || map.bld[here] !== 0) return 0;
    const yard = this.quiet[here] < 2 ? toYard(this.yards, this.w, this.h, x, y) : 1;
    return edge.pool(x, y, left, yard);
  }

  /** How deep the water will still be at a point in some weeks; below 0 where it will have run off. A pool on the fields is soon gone. */
  lasting(x: number, y: number): number {
    const here = this.tile(x, y);
    if (here < 0 || this.ground[here] === G.Dike) return -this.falls;
    const pool = this.poolAt(x, y, here, this.keeps);
    const river = this.riverAt(x, y, here) - this.falls;
    return pool > 0 ? Math.max(0, river) + pool : river;
  }

  /** Where the painted water lies as seen from a point at its edge, as a direction; null when there is none within a tile. */
  waterward(x: number, y: number): number | null {
    let ax = 0;
    let ay = 0;
    for (const r of [0.35, 0.7, 1.05]) {
      for (let k = 0; k < 12; k++) {
        const cx = Math.cos((k * Math.PI) / 6);
        const cy = Math.sin((k * Math.PI) / 6);
        if (this.depthAt(x + cx * r, y + cy * r) <= 0) continue;
        ax += cx / r;
        ay += cy / r;
      }
    }
    return Math.hypot(ax, ay) < 0.2 ? null : Math.atan2(ay, ax);
  }

  /** Whether there is water on the tile, or on one of the three beside the corner in which the point lies. */
  private nearWater(x: number, y: number, here: number): boolean {
    const { depth, w, h } = this;
    if (depth[here] > 0) return true;
    const tx = here % w;
    const ty = (here - tx) / w;
    const dx = x - tx < 0.5 ? (tx > 0 ? -1 : 0) : tx < w - 1 ? 1 : 0;
    const dy = (y - ty < 0.5 ? (ty > 0 ? -1 : 0) : ty < h - 1 ? 1 : 0) * w;
    return depth[here + dx] > 0 || depth[here + dy] > 0 || depth[here + dx + dy] > 0;
  }
}

/** How the river will stand on a day of this year, or of the next, as the picture shows it. */
function levelOn(s: GameState, day: number): number {
  const { peak, nextPeak } = s.flood;
  const next = day >= K.daysPerYear;
  const doy = next ? day - K.daysPerYear : day;
  return shownLevel(riverLevel(next ? nextPeak || peak : peak, doy), doy);
}

/** The highest that it will stand within the next days. */
function highestAhead(s: GameState, doy: number): number {
  let most: number = K.lowWater;
  for (let k = 1; k <= 3; k++) most = Math.max(most, levelOn(s, doy + (AHEAD * k) / 3));
  return most;
}

/** The lowest that it will stand within the next weeks. */
function lowestAhead(s: GameState, doy: number): number {
  let least = Number.POSITIVE_INFINITY;
  for (let k = 1; k <= 4; k++) least = Math.min(least, levelOn(s, doy + (AHEAD * k) / 4));
  return least;
}

/** Writes into `out` for each tile the steps to the nearest one that is a source (diagonals count 1.5). */
function spread(out: Uint8Array, map: MapState, source: (i: number) => boolean): void {
  const { w, h } = map;
  const half = new Uint8Array(w * h);
  for (let i = 0; i < half.length; i++) half[i] = source(i) ? 0 : FAR * 2;
  const better = (i: number, j: number, step: number): void => {
    const v = half[j] + step;
    if (v < half[i]) half[i] = v;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x > 0) better(i, i - 1, 2);
      if (y === 0) continue;
      better(i, i - w, 2);
      if (x > 0) better(i, i - w - 1, 3);
      if (x < w - 1) better(i, i - w + 1, 3);
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (x < w - 1) better(i, i + 1, 2);
      if (y === h - 1) continue;
      better(i, i + w, 2);
      if (x < w - 1) better(i, i + w + 1, 3);
      if (x > 0) better(i, i + w - 1, 3);
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = half[i] >> 1;
}
