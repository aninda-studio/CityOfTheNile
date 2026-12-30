// SPDX-License-Identifier: GPL-3.0-or-later
//
// The way from place to place over the tiles, for each sort of walker: which ground costs how much, what is
// closed, and the search for the cheapest way, straightened so that nobody walks in steps of a staircase.
//
// Each journey is searched for by itself (A*, over eight neighbours, without cutting corners), a bounded
// number of tiles at each look at the map: whoever set out a moment ago stands and looks about until their
// way is known. Distance fields per goal were tried on paper and left: hundreds of people have nearly as many
// goals, and in the weeks of the rising water every field would be thrown away every second.
import type { Point } from './floors';
import type { Walker } from './kinds';
import { G, type Land, TOO_DEEP } from './land';

/** Walkers of the table, and `ford`: a herd that is to swim. */
export type WayOf = Walker | 'ford';

/**
 * What a tile of each ground costs, 0 for closed, in the order of `G`: closed, deep, shallow, marsh, grass,
 * bare, sown, growing, ripe, stubble, sand, rock, road, dike, dry canal, trees, the river's bare bed, a swamp's dry bed.
 * A road is 10. People wade only where the dry way round is long. A herd is kept off the crops; the wild keep off whatever men have made.
 */
const COSTS: Readonly<Record<WayOf, readonly number[]>> = {
  person: [0, 0, 95, 30, 16, 15, 32, 30, 70, 17, 18, 30, 10, 11, 60, 22, 18, 22],
  herd: [0, 0, 24, 18, 12, 12, 110, 170, 220, 12, 14, 34, 11, 14, 40, 18, 14, 14],
  ford: [0, 45, 20, 18, 12, 12, 110, 170, 220, 12, 14, 34, 11, 14, 40, 18, 14, 14],
  dog: [0, 90, 30, 24, 13, 12, 14, 18, 30, 12, 13, 16, 11, 11, 20, 13, 13, 14],
  wild: [0, 0, 14, 10, 12, 12, 16, 14, 18, 14, 14, 16, 34, 20, 20, 14, 13, 11],
  swimmer: [0, 10, 12, 14, 22, 26, 26, 24, 26, 26, 40, 90, 50, 40, 26, 40, 18, 26],
  boat: [0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
};
/** What water that is on its way costs besides: nobody sets out over ground that will be deep when they get there. */
const RISING = 90;
/** Ground up to this cost is good to stand on. */
const STANDING = 80;

/** Clear space that a straight stretch keeps from anything closed, in tiles; see `Being.lane`. */
export const CLEARANCE = 0.3;
/** Tiles of a way that is found at once, if it is clear; and the room to both sides that so short a one needs. */
const STEPS = 1.6;
const HOP_ROOM = 0.06;
/** A straight stretch may cost so much more than the way over the tiles. */
const STRAIGHT_BONUS = 1.06;
/** Tiles that one straight stretch may pass. */
const STRETCH = 26;
const RING = 4096;
/** Lengths in the search: straight across a tile, and from corner to corner. */
const ACROSS = 5;
const ASKEW = 7;
/** More than the dearest step costs, for the ring of `around`. */
const NEAR_RING = 2048;
const FAR_AWAY = 0x3fffffff;

/** Somebody who is to be kept away from, and how far: always less than they are away now. */
export interface Danger extends Point {
  readonly keeps: number;
}

/** How near a straight stretch comes to a point. */
function passes(from: Point, to: Point, point: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const long = dx * dx + dy * dy;
  const part = long > 0 ? ((point.x - from.x) * dx + (point.y - from.y) * dy) / long : 0;
  const k = Math.max(0, Math.min(1, part));
  return Math.hypot(from.x + dx * k - point.x, from.y + dy * k - point.y);
}

/** A way as it is walked: the ends of its straight stretches. */
export class Route {
  state: 'none' | 'asked' | 'ready' = 'none';
  /** Whether it leads to the goal, or only as near as one can get. */
  whole = false;
  /** Whether it leads over ground that is under deep water now or will be soon. */
  wet = false;
  /** The state of the land for which it was found. */
  rev = 0;
  n = 0;
  at = 0;
  xs = new Float32Array(16);
  ys = new Float32Array(16);
  /** Its length in tiles. */
  length = 0;
  // What was asked.
  by: WayOf = 'person';
  x0 = 0;
  y0 = 0;
  x1 = 0;
  y1 = 0;

  clear(): void {
    this.state = 'none';
    this.n = 0;
    this.at = 0;
    this.length = 0;
    this.whole = false;
    this.wet = false;
  }

  add(x: number, y: number): void {
    if (this.n === this.xs.length) {
      const xs = new Float32Array(this.n * 2);
      const ys = new Float32Array(this.n * 2);
      xs.set(this.xs);
      ys.set(this.ys);
      this.xs = xs;
      this.ys = ys;
    }
    if (this.n > 0) this.length += Math.hypot(x - (this.xs[this.n - 1] ?? x), y - (this.ys[this.n - 1] ?? y));
    this.xs[this.n] = x;
    this.ys[this.n] = y;
    this.n++;
  }
}

interface Table {
  /** The `Land.rev` it was made for. */
  rev: number;
  cost: Uint8Array;
  /** Tiles that can be walked between carry the same number. */
  region: Uint16Array;
}

export class Ways {
  /** Ways asked for and found since the start, and tiles looked at: for measuring. */
  readonly tally = { asked: 0, found: 0, short: 0, tiles: 0 };
  private readonly tables = new Map<WayOf, Table>();
  private readonly waiting: Route[] = [];
  private now: Route | null = null;
  // The search. A tile's numbers count only while its stamp is that of the present search.
  private stamp = 0;
  private stamps = new Uint32Array(0);
  private spent = new Int32Array(0);
  private from = new Int32Array(0);
  private readonly head = new Int32Array(RING).fill(-1);
  private entryTile = new Int32Array(4096);
  private entryNext = new Int32Array(4096);
  private entryCost = new Int32Array(4096);
  private entries = 0;
  private live = 0;
  private bucket = 0;
  private goal = -1;
  private start = -1;
  private trail = new Int32Array(512);
  private searched: Table | null = null;
  private searchedRev = -1;
  // What the way to each tile round a point costs, and how long it is.
  private far = new Int32Array(0);
  private paces = new Int32Array(0);
  private readonly nearHead = new Int32Array(NEAR_RING);
  private readonly touched: number[] = [];
  private asked = { by: 'person' as WayOf, x: -1, y: -1, reach: -1, rev: -1 };

  constructor(private readonly land: Land) {}

  forget(): void {
    this.tables.clear();
    this.waiting.length = 0;
    this.now = null;
  }

  get pending(): number {
    return this.waiting.length + (this.now ? 1 : 0);
  }

  /** Whether a walker may stand at a point. */
  open(by: WayOf, x: number, y: number): boolean {
    const i = this.land.tile(x, y);
    return i >= 0 && this.table(by).cost[i] !== 0;
  }

  cost(by: WayOf, x: number, y: number): number {
    const i = this.land.tile(x, y);
    return i < 0 ? 0 : this.table(by).cost[i];
  }

  /** Whether one can walk from the one point to the other at all. */
  joined(by: WayOf, x0: number, y0: number, x1: number, y1: number): boolean {
    const { region } = this.table(by);
    const a = region[this.land.tile(x0, y0)];
    return a !== 0 && a === region[this.land.tile(x1, y1)];
  }

  /** The piece of land from which somebody at a point sets out; for `sameLand`. */
  near(by: WayOf, x: number, y: number): { by: WayOf; region: number } {
    const t = this.table(by);
    const i = this.nearest(t, x, y, 0);
    return { by, region: i < 0 ? 0 : t.region[i] };
  }

  /** Whether a point can be walked to from there. */
  sameLand(land: { by: WayOf; region: number }, x: number, y: number): boolean {
    const i = this.land.tile(x, y);
    return i >= 0 && land.region !== 0 && this.table(land.by).region[i] === land.region;
  }

  /**
   * Measures how long the way is on foot from a point to each of the tiles round it, up to so many tiles. What lies
   * near as the kite flies may be half round the village. `afoot` gives the answers, until somebody asks from
   * another point.
   */
  around(by: WayOf, x: number, y: number, reach: number): void {
    const t = this.table(by);
    const { asked } = this;
    if (asked.by === by && asked.x === x && asked.y === y && asked.reach >= reach && asked.rev === t.rev)
      return;
    this.asked = { by, x, y, reach, rev: t.rev };
    const { w, h } = this.land;
    const { cost } = t;
    if (this.far.length !== w * h) {
      this.far = new Int32Array(w * h).fill(FAR_AWAY);
      this.paces = new Int32Array(w * h);
      this.touched.length = 0;
    }
    const { far, paces, nearHead, touched } = this;
    for (const i of touched) far[i] = FAR_AWAY;
    touched.length = 0;
    nearHead.fill(-1);
    const tiles: number[] = [];
    const next: number[] = [];
    const spent: number[] = [];
    const most = reach * ACROSS;
    let live = 0;
    /** One can come to a tile for so much, by a way of such a length. */
    const offer = (i: number, sum: number, long: number): void => {
      if (long > most || (far[i] as number) <= sum) return;
      if (far[i] === FAR_AWAY) touched.push(i);
      far[i] = sum;
      paces[i] = long;
      const at = sum & (NEAR_RING - 1);
      next.push(nearHead[at] as number);
      nearHead[at] = tiles.push(i) - 1;
      spent.push(sum);
      live++;
    };
    const start = this.nearest(t, x, y, 0);
    if (start >= 0) offer(start, 0, 0);
    for (let sum = 0; live > 0; sum++) {
      const at = sum & (NEAR_RING - 1);
      for (let e = nearHead[at] as number; e !== -1; e = nearHead[at] as number) {
        nearHead[at] = next[e] as number;
        live--;
        const i = tiles[e] as number;
        if (spent[e] !== far[i]) continue;
        const across = (paces[i] as number) + ACROSS;
        const askew = (paces[i] as number) + ASKEW;
        const tx = i % w;
        const ty = (i - tx) / w;
        const west = tx > 0 ? cost[i - 1] : 0;
        const east = tx < w - 1 ? cost[i + 1] : 0;
        const north = ty > 0 ? cost[i - w] : 0;
        const south = ty < h - 1 ? cost[i + w] : 0;
        if (west) offer(i - 1, sum + west * ACROSS, across);
        if (east) offer(i + 1, sum + east * ACROSS, across);
        if (north) offer(i - w, sum + north * ACROSS, across);
        if (south) offer(i + w, sum + south * ACROSS, across);
        if (north && west && cost[i - w - 1]) offer(i - w - 1, sum + cost[i - w - 1] * ASKEW, askew);
        if (north && east && cost[i - w + 1]) offer(i - w + 1, sum + cost[i - w + 1] * ASKEW, askew);
        if (south && west && cost[i + w - 1]) offer(i + w - 1, sum + cost[i + w - 1] * ASKEW, askew);
        if (south && east && cost[i + w + 1]) offer(i + w + 1, sum + cost[i + w + 1] * ASKEW, askew);
      }
    }
  }

  /** How long the way to a tile is from where `around` was asked for last, in tiles; without end when it is out of reach. */
  afoot(i: number): number {
    const reached = (this.far[i] ?? FAR_AWAY) !== FAR_AWAY;
    return reached ? (this.paces[i] as number) / ACROSS : Number.POSITIVE_INFINITY;
  }

  /** The state of the land by which a walker's ways are reckoned now; `Route.rev` is compared with it. */
  revOf(by: WayOf): number {
    return this.table(by).rev;
  }

  /** Asks for a way. It is written into `route` during one of the next calls of `work`. */
  ask(route: Route, by: WayOf, x0: number, y0: number, x1: number, y1: number): void {
    if (route.state === 'asked') this.drop(route);
    route.clear();
    route.by = by;
    route.x0 = x0;
    route.y0 = y0;
    route.x1 = x1;
    route.y1 = y1;
    route.state = 'asked';
    this.tally.asked++;
    // A hop or a few steps over clear ground need not wait for the long ways of others.
    if (Math.hypot(x1 - x0, y1 - y0) < STEPS && this.simple(route)) return;
    this.waiting.push(route);
  }

  /** Writes down a way that somebody has seen already: the ends of its straight stretches. */
  lay(route: Route, by: WayOf, x0: number, y0: number, way: readonly Point[]): void {
    if (route.state === 'asked') this.drop(route);
    route.clear();
    route.by = by;
    route.x0 = x0;
    route.y0 = y0;
    for (const { x, y } of way) route.add(x, y);
    route.x1 = route.xs[route.n - 1] as number;
    route.y1 = route.ys[route.n - 1] as number;
    route.length += Math.hypot((route.xs[0] as number) - x0, (route.ys[0] as number) - y0);
    this.tally.asked++;
    this.finish(route, true);
  }

  /**
   * The way out for one to whom another has come too near: to the tile that lies farthest from them among those
   * within so many tiles on foot, by a way that keeps its distance from them and from every other danger. `good`
   * says where it can stay. Null when there is none: then it stands in a corner.
   */
  out(
    by: WayOf,
    me: Point,
    dangers: readonly Danger[],
    reach: number,
    good: (x: number, y: number) => boolean,
  ): Point[] | null {
    const t = this.table(by);
    const { cost } = t;
    const { w, h } = this.land;
    const start = this.nearest(t, me.x, me.y, 0);
    if (start < 0) return null;
    const middle = (i: number): Point => ({ x: (i % w) + 0.5, y: Math.floor(i / w) + 0.5 });
    const off = ({ x, y }: Point, from: Point): number => Math.hypot(x - from.x, y - from.y);
    const [whom] = dangers;
    const now = off(me, whom);
    const most = Math.ceil(reach * ACROSS);
    // Tiles by their distance on foot, the nearest first; and from which one comes to each.
    const rings: number[][] = Array.from({ length: most + 1 }, () => []);
    const paces = new Map<number, number>();
    const before = new Map<number, number>();
    const offer = (i: number, long: number, last: number): void => {
      if (long > most || (paces.get(i) ?? FAR_AWAY) <= long) return;
      if (last >= 0) {
        // Not only there, but nowhere on the step to it either; and the first step is from where it stands.
        const [from, at] = [last === start ? me : middle(last), middle(i)];
        if (dangers.some((d) => off(at, d) < d.keeps || passes(from, at, d) < d.keeps)) return;
      }
      paces.set(i, long);
      before.set(i, last);
      rings[long].push(i);
    };
    offer(start, 0, -1);
    const found: { i: number; worth: number }[] = [];
    for (let long = 0; long <= most; long++)
      for (const i of rings[long]) {
        if (paces.get(i) !== long) continue;
        const far = off(middle(i), whom);
        // A small one in the corner of its tile may have to go no farther than to the middle of it.
        const open = i !== start || this.past(by, me, middle(i), dangers);
        if (open && far > now + Math.min(1.5, reach * 0.3))
          found.push({ i, worth: far - (0.3 * long) / ACROSS });
        const x = i % w;
        const west = x > 0 && cost[i - 1] !== 0;
        const east = x < w - 1 && cost[i + 1] !== 0;
        const north = i >= w && cost[i - w] !== 0;
        const south = i < w * (h - 1) && cost[i + w] !== 0;
        if (west) offer(i - 1, long + ACROSS, i);
        if (east) offer(i + 1, long + ACROSS, i);
        if (north) offer(i - w, long + ACROSS, i);
        if (south) offer(i + w, long + ACROSS, i);
        if (north && west && cost[i - w - 1]) offer(i - w - 1, long + ASKEW, i);
        if (north && east && cost[i - w + 1]) offer(i - w + 1, long + ASKEW, i);
        if (south && west && cost[i + w - 1]) offer(i + w - 1, long + ASKEW, i);
        if (south && east && cost[i + w + 1]) offer(i + w + 1, long + ASKEW, i);
      }
    found.sort((a, b) => b.worth - a.worth);
    const best = found.find(({ i }) => good(middle(i).x, middle(i).y));
    if (!best) return null;
    if (best.i === start) return [middle(start)];
    const tiles: Point[] = [];
    for (let i = best.i; i >= 0 && i !== start; i = before.get(i) ?? -1) tiles.push(middle(i));
    // From here to the end, each stretch as long as it can be.
    const way: Point[] = [];
    let at = me;
    for (let k = tiles.length - 1; k >= 0; k--) {
      let j = 0;
      while (j < k && !this.past(by, at, tiles[j], dangers)) j++;
      k = j;
      at = tiles[k];
      way.push(at);
    }
    return way;
  }

  /** Whether one can go straight there and keeps off every danger. */
  past(by: WayOf, me: Point, to: Point, dangers: readonly Danger[]): boolean {
    return this.after(by, me.x, me.y, to.x, to.y) && dangers.every((d) => passes(me, to, d) >= d.keeps);
  }

  /**
   * Whether the rest of a way is still good for somebody at a point; asked when the land has changed since it
   * was found. A way that has come to lie before the rising water is not.
   */
  holds(route: Route, fromX: number, fromY: number): boolean {
    const { cost } = this.table(route.by);
    const { land } = this;
    let x = fromX;
    let y = fromY;
    for (let k = route.at; k < route.n; k++) {
      const tx = route.xs[k];
      const ty = route.ys[k];
      const parts = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y)));
      for (let j = k === route.at ? 1 : 0; j <= parts; j++) {
        const i = land.tile(x + ((tx - x) * j) / parts, y + ((ty - y) * j) / parts);
        if (i < 0 || cost[i] === 0) return false;
        if (!route.wet && land.soon[i] > TOO_DEEP && land.ground[i] !== G.Dike) return false;
      }
      x = tx;
      y = ty;
    }
    route.rev = this.table(route.by).rev;
    return true;
  }

  /** Nobody waits for this way any more. */
  drop(route: Route): void {
    if (this.now === route) this.now = null;
    const k = this.waiting.indexOf(route);
    if (k >= 0) this.waiting.splice(k, 1);
    route.clear();
  }

  /** Searches on, looking at no more than about so many tiles. */
  work(tiles: number): void {
    let left = tiles;
    while (left > 0) {
      if (!this.now) {
        const next = this.waiting.shift();
        if (!next) return;
        left -= 12;
        if (this.simple(next)) continue;
        this.now = next;
        this.begin(next);
      }
      // The land has changed under the search: once more from the start.
      if (
        this.now &&
        (this.searchedRev !== this.table(this.now.by).rev || this.searched !== this.table(this.now.by))
      ) {
        this.begin(this.now);
      }
      left = this.search(left);
    }
  }

  // ---------------------------------------------------------------- what the ground costs

  private table(by: WayOf): Table {
    const { land } = this;
    const t = this.tables.get(by);
    const n = land.w * land.h;
    if (t && t.cost.length === n) return t;
    const fresh: Table = { rev: -1, cost: new Uint8Array(n), region: new Uint16Array(n) };
    this.tables.set(by, fresh);
    this.renew(fresh, by);
    return fresh;
  }

  private renew(t: Table, by: WayOf): void {
    const { rev, turned } = this.land;
    const others = this.price(t.cost, by, t.rev === rev - 1 ? turned : null);
    // Most days change only what the ground costs, not where one can walk at all.
    if (others || t.rev < 0) this.divide(t);
    t.rev = rev;
  }

  /** Brings the tables up to the present state of the land: one at each look, or all when something was built. */
  refresh(all: boolean): void {
    for (const [by, t] of this.tables) {
      if (t.rev === this.land.rev) continue;
      this.renew(t, by);
      if (!all) return;
    }
  }

  /** Writes down what the given tiles cost now, or all of them. True when some have opened or closed. */
  private price(cost: Uint8Array, by: WayOf, only: readonly number[] | null): boolean {
    const { ground, soon, quiet } = this.land;
    const list = COSTS[by];
    const walks = by !== 'boat' && by !== 'swimmer' && by !== 'ford' && by !== 'dog';
    const wild = by === 'wild';
    const herd = by === 'herd';
    const n = only ? only.length : cost.length;
    let others = false;
    for (let k = 0; k < n; k++) {
      const i = only ? (only[k] as number) : k;
      const g = ground[i];
      let c = list[g];
      if (c !== 0 && walks && g !== G.Dike && soon[i] > TOO_DEEP) c += RISING;
      if (c !== 0 && wild) c += Math.max(0, 40 - 12 * quiet[i]);
      // Cattle are driven round the village, not through its lanes.
      if (c !== 0 && herd) c += Math.max(0, 24 - 8 * quiet[i]);
      if ((c === 0) !== (cost[i] === 0)) others = true;
      cost[i] = Math.min(c, 255);
    }
    return others;
  }

  private queue = new Int32Array(0);

  /** Gives every piece of land that hangs together its number. */
  private divide(t: Table): void {
    const { w, h } = this.land;
    const n = w * h;
    if (this.queue.length < n) this.queue = new Int32Array(n);
    const { cost, region } = t;
    const { queue } = this;
    region.fill(0);
    let number = 0;
    let end = 0;
    /** Counts a tile to the piece in hand, unless nobody can walk on it or it is counted already. */
    const take = (i: number): void => {
      if (cost[i] === 0 || region[i] !== 0) return;
      region[i] = number;
      queue[end++] = i;
    };
    for (let first = 0; first < n; first++) {
      if (cost[first] === 0 || region[first] !== 0) continue;
      number++;
      end = 0;
      take(first);
      for (let k = 0; k < end; k++) {
        const i = queue[k];
        const x = i % w;
        if (x > 0) take(i - 1);
        if (x < w - 1) take(i + 1);
        if (i >= w) take(i - w);
        if (i < n - w) take(i + w);
      }
    }
  }

  // ---------------------------------------------------------------- the search

  /** Short ways over clear ground need no search. */
  private simple(route: Route): boolean {
    const { by, x0, y0, x1, y1 } = route;
    const far = Math.hypot(x1 - x0, y1 - y0);
    const clear =
      far < STEPS ? this.hop(by, x0, y0, x1, y1) : far <= 4 && this.line(by, x0, y0, x1, y1, far * 24);
    if (!clear) return false;
    route.clear();
    route.add(route.x1, route.y1);
    route.length = far;
    this.finish(route, true);
    return true;
  }

  private finish(route: Route, whole: boolean): void {
    route.state = 'ready';
    route.whole = whole;
    route.rev = this.table(route.by).rev;
    route.at = 0;
    this.tally.found++;
    if (!whole) this.tally.short++;
  }

  private begin(route: Route): void {
    const t = this.table(route.by);
    const n = t.cost.length;
    if (this.stamps.length !== n) {
      this.stamps = new Uint32Array(n);
      this.spent = new Int32Array(n);
      this.from = new Int32Array(n);
      this.stamp = 0;
    }
    this.stamp++;
    this.searched = t;
    this.searchedRev = t.rev;
    this.head.fill(-1);
    this.entries = 0;
    this.live = 0;
    // From a tile that is closed (a doorstep, ground just gone under) one starts at the nearest open one.
    this.start = this.nearest(t, route.x0, route.y0, 0);
    this.goal = this.start < 0 ? -1 : this.nearest(t, route.x1, route.y1, t.region[this.start]);
    if (this.start < 0 || this.goal < 0) {
      this.finish(route, false);
      this.now = null;
      return;
    }
    this.bucket = this.guess(this.start);
    this.offer(this.start, 0, -1);
  }

  /** The nearest open tile to a point, of one region if that is not 0; -1 if there is none within 60 tiles. */
  private nearest(t: Table, x: number, y: number, region: number): number {
    const { w, h } = this.land;
    const cx = Math.max(0, Math.min(w - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(h - 1, Math.floor(y)));
    const fits = (i: number): boolean => t.cost[i] !== 0 && (region === 0 || t.region[i] === region);
    if (fits(cy * w + cx)) return cy * w + cx;
    // Whoever only gets as near as they can stops on dry ground.
    const dry = (i: number): boolean => fits(i) && (region === 0 || t.cost[i] <= STANDING);
    for (let r = 1; r <= 60; r++) {
      let best = -1;
      let least = Number.POSITIVE_INFINITY;
      for (let ty = Math.max(0, cy - r); ty <= Math.min(h - 1, cy + r); ty++) {
        const edge = ty === cy - r || ty === cy + r;
        for (let tx = cx - r; tx <= cx + r; tx += edge ? 1 : 2 * r) {
          if (tx < 0 || tx >= w) continue;
          const i = ty * w + tx;
          if (!dry(i)) continue;
          const d = (tx + 0.5 - x) ** 2 + (ty + 0.5 - y) ** 2;
          if (d < least) {
            least = d;
            best = i;
          }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** What the rest of the way costs at the least, or a little more: better a good way soon than the best one late. */
  private guess(i: number): number {
    const { w } = this.land;
    const dx = Math.abs((i % w) - (this.goal % w));
    const dy = Math.abs(Math.floor(i / w) - Math.floor(this.goal / w));
    return (Math.max(dx, dy) * 5 + Math.min(dx, dy) * 2) * 12;
  }

  private offer(i: number, spent: number, from: number): void {
    if (this.stamps[i] === this.stamp && this.spent[i] <= spent) return;
    this.stamps[i] = this.stamp;
    this.spent[i] = spent;
    this.from[i] = from;
    if (this.entries === this.entryTile.length) this.growEntries();
    const e = this.entries++;
    const at = Math.max(this.bucket, spent + this.guess(i)) & (RING - 1);
    this.entryTile[e] = i;
    this.entryCost[e] = spent;
    this.entryNext[e] = this.head[at] ?? -1;
    this.head[at] = e;
    this.live++;
  }

  private growEntries(): void {
    const more = (old: Int32Array): Int32Array<ArrayBuffer> => {
      const list = new Int32Array(old.length * 2);
      list.set(old);
      return list;
    };
    this.entryTile = more(this.entryTile);
    this.entryNext = more(this.entryNext);
    this.entryCost = more(this.entryCost);
  }

  private search(budget: number): number {
    const route = this.now;
    const t = this.searched;
    if (!route || !t) return budget;
    const { w, h } = this.land;
    const { cost } = t;
    let left = budget;
    while (left > 0) {
      if (this.live === 0) {
        this.finish(route, false);
        this.now = null;
        return left;
      }
      const e = this.head[this.bucket & (RING - 1)] ?? -1;
      if (e === -1) {
        this.bucket++;
        continue;
      }
      this.head[this.bucket & (RING - 1)] = this.entryNext[e] ?? -1;
      this.live--;
      const i = this.entryTile[e];
      const spent = this.entryCost[e] ?? FAR_AWAY;
      if (spent !== this.spent[i]) continue;
      left--;
      this.tally.tiles++;
      if (i === this.goal) {
        this.trace(route, t);
        this.now = null;
        return left - 20;
      }
      const x = i % w;
      const y = (i - x) / w;
      const west = x > 0 ? cost[i - 1] : 0;
      const east = x < w - 1 ? cost[i + 1] : 0;
      const north = y > 0 ? cost[i - w] : 0;
      const south = y < h - 1 ? cost[i + w] : 0;
      if (west) this.offer(i - 1, spent + west * ACROSS, i);
      if (east) this.offer(i + 1, spent + east * ACROSS, i);
      if (north) this.offer(i - w, spent + north * ACROSS, i);
      if (south) this.offer(i + w, spent + south * ACROSS, i);
      if (north && west && cost[i - w - 1]) this.offer(i - w - 1, spent + cost[i - w - 1] * ASKEW, i);
      if (north && east && cost[i - w + 1]) this.offer(i - w + 1, spent + cost[i - w + 1] * ASKEW, i);
      if (south && west && cost[i + w - 1]) this.offer(i + w - 1, spent + cost[i + w - 1] * ASKEW, i);
      if (south && east && cost[i + w + 1]) this.offer(i + w + 1, spent + cost[i + w + 1] * ASKEW, i);
    }
    return left;
  }

  /** Follows the found way back to its start, and writes it into the route in straight stretches. */
  private trace(route: Route, t: Table): void {
    const { w } = this.land;
    let n = 0;
    for (let i = this.goal; i >= 0; i = this.from[i] ?? -1) {
      if (n === this.trail.length) {
        const longer = new Int32Array(n * 2);
        longer.set(this.trail);
        this.trail = longer;
      }
      this.trail[n++] = i;
      if (i === this.start) break;
    }
    // From here on the way runs from trail[n - 1], the start, down to trail[0], the goal.
    const { trail } = this;
    const midX = (k: number): number => (trail[k] % w) + 0.5;
    const midY = (k: number): number => Math.floor(trail[k] / w) + 0.5;
    const whole = this.goal === this.land.tile(route.x1, route.y1);
    route.clear();
    const inside = this.start === this.land.tile(route.x0, route.y0);
    let x = inside ? route.x0 : midX(n - 1);
    let y = inside ? route.y0 : midY(n - 1);
    if (!inside) route.add(x, y);
    let k = n - 1;
    while (k > 0) {
      let far = k - 1;
      let sum = this.step(t, k, far);
      for (let j = k - 2; j >= 0 && k - j <= STRETCH; j--) {
        sum += this.step(t, j + 1, j);
        const ex = j === 0 && whole ? route.x1 : midX(j);
        const ey = j === 0 && whole ? route.y1 : midY(j);
        if (!this.line(route.by, x, y, ex, ey, (sum / 5) * STRAIGHT_BONUS + 4)) {
          // One more try beyond a single bad tile, else the stretch ends here.
          if (j < far - 2) break;
          continue;
        }
        far = j;
      }
      k = far;
      if (k === 0) break;
      x = midX(k);
      y = midY(k);
      route.add(x, y);
    }
    route.add(whole ? route.x1 : midX(0), whole ? route.y1 : midY(0));
    const { soon, ground } = this.land;
    for (let j = 0; j < n - 1 && !route.wet; j++)
      route.wet = soon[trail[j]] > TOO_DEEP && ground[trail[j]] !== G.Dike;
    route.length += Math.hypot(route.xs[0] - route.x0, route.ys[0] - route.y0);
    this.finish(route, whole);
  }

  private step(t: Table, from: number, to: number): number {
    const a = this.trail[from];
    const b = this.trail[to];
    const d = Math.abs(a - b);
    return t.cost[b] * (d === 1 || d === this.land.w ? ACROSS : ASKEW);
  }

  /** Whether a few steps lead there straight on, along a wall too. */
  hop(by: WayOf, x0: number, y0: number, x1: number, y1: number): boolean {
    return this.line(by, x0, y0, x1, y1, Math.hypot(x1 - x0, y1 - y0) * 24, HOP_ROOM);
  }

  /** Whether one who follows another can go straight on there, over whatever grows, and close along a wall if it is near. */
  after(by: WayOf, x0: number, y0: number, x1: number, y1: number): boolean {
    const room = Math.hypot(x1 - x0, y1 - y0) < STEPS ? HOP_ROOM : CLEARANCE;
    return this.line(by, x0, y0, x1, y1, Number.POSITIVE_INFINITY, room);
  }

  /** Whether the straight line is open with room on both sides, and costs no more than `most` (a road is 10 a tile). */
  line(by: WayOf, x0: number, y0: number, x1: number, y1: number, most: number, room = CLEARANCE): boolean {
    const { cost } = this.table(by);
    const { w, h } = this.land;
    const far = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(far / Math.max(0.12, room)));
    const dx = (x1 - x0) / steps;
    const dy = (y1 - y0) / steps;
    // The room is measured to the sides of the line.
    const sx = far > 0 ? (-(y1 - y0) / far) * room : 0;
    const sy = far > 0 ? ((x1 - x0) / far) * room : 0;
    const each = far / steps;
    let sum = 0;
    for (let k = 1; k <= steps; k++) {
      const x = x0 + dx * k;
      const y = y0 + dy * k;
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      const c = cost[Math.floor(y) * w + Math.floor(x)];
      if (c === 0) return false;
      // At the very ends one may stand close to a wall.
      if (k < steps) {
        const ax = Math.max(0, Math.min(w - 1, Math.floor(x + sx)));
        const ay = Math.max(0, Math.min(h - 1, Math.floor(y + sy)));
        const bx = Math.max(0, Math.min(w - 1, Math.floor(x - sx)));
        const by2 = Math.max(0, Math.min(h - 1, Math.floor(y - sy)));
        if (cost[ay * w + ax] === 0 || cost[by2 * w + bx] === 0) return false;
      }
      sum += c * each;
      if (sum > most) return false;
    }
    return true;
  }
}
