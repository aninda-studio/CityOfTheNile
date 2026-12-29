// SPDX-License-Identifier: GPL-3.0-or-later
//
// Marks that the living leave for a moment: rings round a wading leg, the splash of a bird that settles on
// the water, dust behind hooves on dry ground, prints on wet ground, the wake of a boat. And the footfall:
// how much each quarter of a tile is trodden, which stays for a long time and makes the paths.
import type { Being } from './being';
import { G } from './land';
import type { Trace, TraceKind } from './types';
import type { Ground } from './walk';

const MOST = 160;
/** Seconds that a mark of each sort lasts; a ring as long as it takes to run out to its size. */
const LASTS: Readonly<Record<TraceKind, number>> = { ring: 1.2, wake: 5, splash: 0.9, dust: 2.4, print: 14 };
/** Tiles a second at which a ring runs over the water, as small waves do (0.6 m/s), and the longest that one is seen. */
const RUNS = 0.13;
const LONGEST = 6;
/** Ground covered between two marks, in tiles. */
const EVERY: Readonly<Record<TraceKind, number>> = {
  ring: 0.12,
  wake: 0.28,
  splash: 0.1,
  dust: 0.16,
  print: 0.14,
};

/** The arms of a wake run out behind a bow at 19.5 degrees to each side, however fast the boat goes. */
const ARMS = Math.tan((19.5 * Math.PI) / 180);

interface Kept extends Trace {
  lasts: number;
  /** What the water takes along with it, in tiles a second. */
  driftX: number;
  driftY: number;
}

export class Traces {
  readonly list: Kept[] = [];
  count = 0;

  /** `later`: seconds until it begins, for what happens again and again in one place. */
  add(
    kind: TraceKind,
    x: number,
    y: number,
    size: number,
    heading: number,
    strength: number,
    later = 0,
    driftX = 0,
    driftY = 0,
  ): void {
    // When there are too many the oldest gives way.
    let at = this.count;
    if (at >= MOST) {
      at = 0;
      for (let k = 1; k < MOST; k++) if (this.list[k].age > this.list[at].age) at = k;
    } else this.count++;
    let t = this.list[at];
    if (!t) {
      t = { kind, x, y, size, heading, age: 0, strength, lasts: 1, driftX, driftY };
      this.list.push(t);
    }
    t.kind = kind;
    t.x = x;
    t.y = y;
    t.size = size;
    t.heading = heading;
    t.strength = strength;
    t.driftX = driftX;
    t.driftY = driftY;
    t.lasts = kind === 'ring' ? Math.min(LONGEST, Math.max(LASTS.ring, size / RUNS)) : LASTS[kind];
    t.age = -later / t.lasts;
  }

  pass(seconds: number): void {
    for (let k = 0; k < this.count; k++) {
      const t = this.list[k];
      t.age += seconds / t.lasts;
      t.x += t.driftX * seconds;
      t.y += t.driftY * seconds;
      if (t.age < 1) continue;
      this.count--;
      this.list[k] = this.list[this.count];
      this.list[this.count] = t;
      k--;
    }
  }

  clear(): void {
    this.count = 0;
  }

  /** What somebody in sight leaves behind who has moved by `covered` tiles. */
  leave(me: Being, covered: number, g: Ground): void {
    if (me.air || covered <= 0) return;
    const kind = markOf(me, g);
    if (!kind) return;
    me.since += covered;
    if (me.since < EVERY[kind]) return;
    me.since = 0;
    const size =
      kind === 'wake'
        ? me.breadth / 2 + me.through * LASTS.wake * ARMS
        : kind === 'dust'
          ? 0.12 + me.length * 0.3
          : kind === 'print'
            ? 0.03
            : 0.1 + me.breadth;
    const strength =
      kind === 'dust'
        ? Math.min(1, me.speed)
        : kind === 'wake'
          ? Math.min(1, me.through * 4)
          : kind === 'ring'
            ? Math.min(0.6, 0.15 + me.speed * 3) * me.kind.stirs
            : 0.6;
    const back = kind === 'print' ? 0 : me.length * 0.45;
    const x = me.x - Math.cos(me.heading) * back;
    const y = me.y - Math.sin(me.heading) * back;
    // The stream that takes a boat along takes her wake along, too.
    this.add(kind, x, y, size, me.heading, strength, 0, me.driftX, me.driftY);
  }
}

function markOf(me: Being, g: Ground): TraceKind | null {
  if (me.kind.set === 'boats') return me.through > 0.05 ? 'wake' : null;
  if (me.sunk > 0.01) return 'ring';
  const ground = g.land.groundAt(me.x, me.y);
  const bare = ground === G.Sand || ground === G.Bare || ground === G.Road || ground === G.Parched;
  // A walk on dry ground raises a little dust under heavy hooves only; a run raises it under all.
  if (bare && (me.speed > 0.4 || me.length > 0.3)) return 'dust';
  return ground === G.Marsh || ground === G.Shelf ? 'print' : null;
}

/** Quarters of a tile, four by four. */
const PARTS = 4;
/** A cell is painted as trodden from 0 to 255; it is kept finer than that so that it can fade slowly. */
const FINE = 64;
const FULL = 255 * FINE;
/** What one who walks by adds, and the seconds in which half of a path is gone again when nobody uses it. */
const TREAD = 90;
const HALF_LIFE = 420;
/** The land is painted anew when so many cells have changed clearly. */
const ENOUGH = 220;

export class Footfall {
  cells = new Uint8Array(0);
  rev = 0;
  private fine = new Uint16Array(0);
  private w = 0;
  private changed = 0;
  private row = 0;
  private due = 0;
  private since = 0;

  allot(w: number, h: number): void {
    this.w = w * PARTS;
    this.cells = new Uint8Array(w * h * PARTS * PARTS);
    this.fine = new Uint16Array(this.cells.length);
    this.changed = 0;
    this.row = 0;
    this.rev++;
  }

  /** Somebody of that weight has gone over a point. Each quarter tile is counted once for each time it is entered. */
  tread(me: Being): void {
    const cell = Math.floor(me.y * PARTS) * this.w + Math.floor(me.x * PARTS);
    if (cell === me.trodden) return;
    me.trodden = cell;
    this.press(cell, TREAD * (me.length > 0.3 ? 2 : 1));
  }

  /** Treads a straight stretch as if people had walked there for years: for a town that is just being opened. */
  wear(x0: number, y0: number, x1: number, y1: number, much: number): void {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * PARTS);
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / Math.max(1, n);
      const y = y0 + ((y1 - y0) * k) / Math.max(1, n);
      this.press(Math.floor(y * PARTS) * this.w + Math.floor(x * PARTS), much * FINE);
    }
  }

  private press(cell: number, much: number): void {
    if (cell < 0 || cell >= this.fine.length) return;
    // The more it is trodden, the less one more foot adds.
    const now = this.fine[cell];
    this.fine[cell] = Math.min(FULL, now + much * (1 - now / FULL));
    this.show(cell);
  }

  private show(cell: number): void {
    const v = this.fine[cell] >> 6;
    if (Math.abs(v - this.cells[cell]) < 3 && v !== 0) return;
    if (v === this.cells[cell]) return;
    this.cells[cell] = v;
    this.changed++;
  }

  /** Lets what is no longer used grow over, a few rows at each look. */
  pass(seconds: number): void {
    const rows = this.w > 0 ? this.fine.length / this.w : 0;
    if (rows === 0) return;
    // Once round the map in ten seconds.
    this.due += (seconds * rows) / 10;
    const fades = Math.log(2) * (10 / HALF_LIFE);
    for (; this.due >= 1; this.due--) {
      const from = this.row * this.w;
      for (let k = from; k < from + this.w; k++) {
        const v = this.fine[k];
        if (v === 0) continue;
        this.fine[k] = v - Math.ceil(v * fades);
        this.show(k);
      }
      this.row = (this.row + 1) % rows;
    }
    this.since += seconds;
    if (this.changed < ENOUGH && !(this.changed > 0 && this.since > 20)) return;
    if (this.since < 3) return;
    this.changed = 0;
    this.since = 0;
    this.rev++;
  }
}
