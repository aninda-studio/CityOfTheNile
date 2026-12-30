// SPDX-License-Identifier: GPL-3.0-or-later
//
// Marks that the living leave for a moment: rings round a wading leg, the splash of a bird that settles on
// the water, dust behind hooves on dry ground, prints on wet ground, the wake of a boat. And the footfall:
// how much each quarter of a tile is trodden, which stays for a long time and makes the paths.
import type { Being } from './being';
import { G, type Land } from './land';
import type { Helm } from './steps';
import type { Trace, TraceKind, Wake } from './types';
import type { Ground } from './walk';

const MOST = 240;
/** Seconds that a mark of each sort lasts; a ring as long as it takes to run out to its size. */
const LASTS: Readonly<Record<TraceKind, number>> = { ring: 1.2, wake: 14, splash: 0.9, dust: 2.4, print: 14 };
/** Tiles a second at which a ring runs over the water, as small waves do (0.6 m/s), and the longest that one is seen. */
const RUNS = 0.13;
const LONGEST = 6;
/** Tiles between two pieces of a wake; and how fast its arms run out to each side, at 19.5 degrees behind every boat. */
export const WAKE_EVERY = 0.4;
export const WAKE_ARMS = Math.SQRT1_2 / 2;
/** Ground covered between two marks, in tiles. */
const EVERY: Readonly<Record<Exclude<TraceKind, 'wake'>, number>> = {
  ring: 0.12,
  splash: 0.1,
  dust: 0.16,
  print: 0.14,
};

/** The bow of a boat meets the water so much of her length before her middle. */
const STEM = 0.47;
/** Water that goes past a hull more slowly than that closes behind it without a trace, in tiles a second. */
const PARTED = 0.05;
/** A boat that goes over the ground more slowly than that lies still, or nearly so. */
const LIES_STILL = 0.06;
/**
 * Where the blade of an oar or a paddle leaves the water: at that moment of the stroke, so many tiles astern of his
 * seat who holds it, and so many out from it (`fists` and `_paddle` in art/blender/live/shore.py).
 */
const BLADES: Readonly<Record<string, { moment: number; astern: number; out: number }>> = {
  row: { moment: 0.58, astern: 0.17, out: 0.5 },
  paddle: { moment: 0.58, astern: 0.07, out: 0.15 },
  'paddle-left': { moment: 0.58, astern: 0.07, out: -0.15 },
};
/** The small ring that it leaves there. */
const PUDDLE = { size: 0.15, strength: 0.5 };
/** Every so many seconds, and in steps of so many tiles, it is felt how far it is from a wake to the bank. */
const FEELS = { step: 0.1, every: 0.4 };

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
  ): void {
    this.mark(kind, x, y, size, heading, strength, later);
  }

  private mark(
    kind: TraceKind,
    x: number,
    y: number,
    size: number,
    heading: number,
    strength: number,
    later = 0,
  ): Kept {
    const t = this.oneMore();
    t.kind = kind;
    t.x = x;
    t.y = y;
    t.size = size;
    t.heading = heading;
    t.strength = strength;
    t.driftX = t.driftY = 0;
    t.wake = undefined;
    t.lasts = kind === 'ring' ? Math.min(LONGEST, Math.max(LASTS.ring, size / RUNS)) : LASTS[kind];
    t.age = -later / t.lasts;
    return t;
  }

  /** When there are too many the oldest gives way. */
  private oneMore(): Kept {
    let at = this.count;
    if (at >= MOST) {
      at = 0;
      for (let k = 1; k < MOST; k++) if (this.list[k].age > this.list[at].age) at = k;
    } else this.count++;
    let t = this.list[at];
    if (!t) {
      t = {
        kind: 'ring',
        x: 0,
        y: 0,
        size: 0,
        heading: 0,
        age: 0,
        strength: 0,
        lasts: 1,
        driftX: 0,
        driftY: 0,
      };
      this.list.push(t);
    }
    return t;
  }

  pass(seconds: number, land: Land): void {
    for (let k = 0; k < this.count; k++) {
      const t = this.list[k];
      t.age += seconds / t.lasts;
      t.x += t.driftX * seconds;
      t.y += t.driftY * seconds;
      const { wake } = t;
      if (wake) {
        const looks = Math.floor(wake.seconds / FEELS.every);
        wake.seconds += seconds;
        if (Math.floor(wake.seconds / FEELS.every) > looks) spreads(t, wake, land);
      }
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
    const size = kind === 'dust' ? 0.12 + me.length * 0.3 : kind === 'print' ? 0.03 : 0.1 + me.breadth;
    const strength =
      kind === 'dust'
        ? Math.min(1, me.speed)
        : kind === 'ring'
          ? Math.min(0.6, 0.15 + me.speed * 3) * me.kind.stirs
          : 0.6;
    const back = kind === 'print' ? 0 : me.length * 0.45;
    const x = me.x - Math.cos(me.heading) * back;
    const y = me.y - Math.sin(me.heading) * back;
    this.add(kind, x, y, size, me.heading, strength);
  }

  /** One of a crew in sight is at the oar, or has a paddle: `was` and now, by the stroke. The blade leaves a ring behind. */
  strokes(me: Being, boat: Being, was: number): void {
    const blade = BLADES[me.actName];
    if (!blade || was >= blade.moment || me.phase < blade.moment) return;
    const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
    const ahead = me.deckX - blade.astern;
    const side = me.deckY + (me.actName === 'row' && me.deckY < 0 ? -blade.out : blade.out);
    const { size, strength } = PUDDLE;
    const t = this.mark(
      'ring',
      boat.x + ahead * c - side * s,
      boat.y + ahead * s + side * c,
      size,
      0,
      strength,
    );
    // It stays with the water, and the boat goes on without it.
    t.driftX = boat.driftX;
    t.driftY = boat.driftY;
  }

  /**
   * A boat in sight parts the water. Her wake lies on the river and goes with the stream, and so it tells of her way
   * through the water alone. Whoever drifts has none. But she who is held by poles or ropes has one, too: the stream runs
   * past her as if she went up the river, and what it leaves behind lies below her.
   */
  wakes(me: Being, { berth, streamX, streamY }: Helm, seconds: number, land: Land): void {
    const held = berth !== null;
    const [c, s] = [Math.cos(me.heading), Math.sin(me.heading)];
    const wayX = held ? me.driftX - streamX : me.through * c;
    const wayY = held ? me.driftY - streamY : me.through * s;
    const through = Math.hypot(wayX, wayY);
    if (through <= PARTED || (held && land.depthAt(me.x, me.y) <= 0)) return;
    me.since += through * seconds;
    if (me.since < WAKE_EVERY) return;
    me.since = 0;
    // What of her the water meets on that way: held aslant she is shorter to it, and broader.
    const along = Math.abs(wayX * c + wayY * s) / through;
    const across = Math.abs(wayX * s - wayY * c) / through;
    const length = me.length * along;
    const breadth = me.breadth * along + me.length * across;
    // It begins at her bow. But the stream is slow: where she lies still, most of it would be gone before it came out below
    // her. There it begins under her stern, as old as if it had come all along her. Nor does what runs past her there ever
    // stop: slow as it is, it shows more clearly than what a boat under way leaves behind her at that pace.
    const still = held ? Math.max(0, 1 - Math.hypot(me.driftX, me.driftY) / LIES_STILL) : 0;
    const past = still * Math.max(0, length * STEM * 2 - WAKE_EVERY);
    const t = this.oneMore();
    t.kind = 'wake';
    t.x = me.x + (wayX / through) * (length * STEM - past);
    t.y = me.y + (wayY / through) * (length * STEM - past);
    t.lasts = LASTS.wake;
    t.heading = Math.atan2(wayY, wayX);
    t.age = 0;
    t.strength = Math.min(1, through * 2.5 * (1 + still));
    t.driftX = held ? streamX : me.driftX;
    t.driftY = held ? streamY : me.driftY;
    t.size = through * t.lasts * WAKE_ARMS + breadth / 2;
    t.wake = { seconds: past / through, through, length, breadth, left: 0, right: 0 };
    spreads(t, t.wake, land);
  }
}

/** How far a wake can spread to each side before it comes to the bank. */
function spreads(t: Kept, wake: Wake, land: Land): void {
  const [c, s] = [Math.cos(t.heading), Math.sin(t.heading)];
  const wet = (aside: number): boolean => land.depthAt(t.x - s * aside, t.y + c * aside) > 0;
  const most = t.size + 2 * FEELS.step;
  wake.left = toTheBank(wake.left, most, (d) => wet(-d));
  wake.right = toTheBank(wake.right, most, wet);
}

function toTheBank(from: number, most: number, wet: (aside: number) => boolean): number {
  let far = Math.min(from, most);
  if (wet(far)) while (far < most && wet(far + FEELS.step)) far += FEELS.step;
  else while (far > 0 && !wet(far)) far -= FEELS.step;
  return Math.max(0, far);
}

function markOf(me: Being, g: Ground): Exclude<TraceKind, 'wake'> | null {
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
    const column = Math.floor(me.x * PARTS);
    if (column < 0 || column >= this.w) return;
    const cell = Math.floor(me.y * PARTS) * this.w + column;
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
