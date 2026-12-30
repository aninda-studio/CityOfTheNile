// SPDX-License-Identifier: GPL-3.0-or-later
//
// The figures of a frame, packed for the graphics chip: one row of numbers for each body, load and tool,
// sorted so that all of one model lie together and are drawn in one call. Nothing here draws, and nothing
// is made anew from frame to frame.
import type { SetName } from '../../art/live-types';
import { sharesThings } from '../../life/ids';
import type { ActRef, BodyRef, Figure } from '../../life/types';
import type { Model, Models, Part } from './list';

/** Numbers in the row of one figure: sixteen floats and four colours. */
export const ROW = 20;
export const ROW_BYTES = ROW * 4;

/** Below so many device pixels to the tile the plainer bodies are drawn ... */
export const FAR_PX = 40;
/**
 * ... but not for whoever is still so many pixels long there. On a desktop screen a tile is 32 of them at the
 * distance at which the game opens: a cow is 15 long, and in its plain body it was a wedge without legs. Donkeys and
 * everybody smaller stay plain.
 */
export const LARGE_PX = 14;
/** Shadows take the finer ones only from here on. */
export const SHADOW_NEAR_PX = 110;
/** What is smaller than this on the screen is not drawn at all, in device pixels. */
export const LEAST_PX = 1.6;

/** One call to the chip: `count` figures of one model, from the row `at`. */
export interface Run {
  set: SetName;
  part: Part;
  shadow: Part;
  at: number;
  count: number;
}

/** What `rowsOf` finds: the rows of the poses before and after a moment, and how far it is from the one to the other. */
export interface Moment {
  a: number;
  b: number;
  share: number;
}

/** Where a point of an act's cycle lies among the poses. After the last moment comes the first, unless the act is done once. */
export function momentOf(out: Moment, act: ActRef, phase: number, bones: number): Moment {
  const row = bones * 2;
  const n = act.moments;
  let t: number;
  let next: number;
  if (act.once) {
    t = Math.min(1, Math.max(0, phase)) * (n - 1);
    next = Math.min(n - 1, Math.floor(t) + 1);
  } else {
    t = (phase - Math.floor(phase)) * n;
    // A phase just below 1 may be rounded up to the end of the cycle.
    if (t >= n) t = 0;
    next = (Math.floor(t) + 1) % n;
  }
  const first = Math.floor(t);
  out.a = act.at + first * row;
  out.b = act.at + next * row;
  out.share = t - first;
  return out;
}

/** Any number as a fixed fraction from 0 to 1, so that neighbouring seeds have nothing in common. */
export function scatter(seed: number): number {
  let h = Math.imul(Math.floor(seed) | 0, 0x9e3779b1) ^ Math.round((seed - Math.floor(seed)) * 0x7fffff);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 8) / 0x1000000;
}

/** A colour with one more byte beside it, red in the lowest. */
const packed = (rgb: number, more: number): number =>
  ((rgb >> 16) & 255) | (rgb & 0xff00) | ((rgb & 255) << 16) | (more << 24);

const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);

/** Something to be drawn in this frame: a figure, or what it bears. */
interface Item {
  figure: Figure;
  body: BodyRef;
  model: Model;
  far: boolean;
}

export class Packing {
  readonly runs: Run[] = [];
  /** Calls in this frame, and rows of `floats` that are filled. */
  calls = 0;
  rows = 0;
  /** Figures drawn in this frame, without what they bear. */
  figures = 0;
  floats = new Float32Array(64 * ROW);
  private words = new Uint32Array(this.floats.buffer);

  private readonly items: Item[] = [];
  private used = 0;
  /** How many of each model, near and far, and where their rows begin. */
  private readonly starts: Uint32Array;
  private readonly now: Moment = { a: 0, b: 0, share: 0 };
  private readonly was: Moment = { a: 0, b: 0, share: 0 };

  /** `ready` says whether the file of a set is on the chip: nobody else can be drawn. */
  constructor(
    private readonly models: Models,
    private readonly ready: (set: SetName) => boolean,
  ) {
    this.starts = new Uint32Array(models.all.length * 2 + 1);
  }

  /** Packs the first `count` figures for tiles of so many device pixels. */
  fill(figures: readonly Figure[], count: number, tilePx: number): void {
    this.used = 0;
    this.figures = 0;
    for (let i = 0; i < count; i++) this.take(figures[i] as Figure, tilePx);
    this.room(this.used);
    this.sort();
    this.rows = this.used;
  }

  // ------------------------------------------------------------------ who is drawn

  private take(f: Figure, tilePx: number): void {
    const model = this.models.of(f.body);
    if (!model || !this.ready(model.set) || !Number.isFinite(f.x + f.y + f.z)) return;
    const px = tilePx * f.size;
    if (model.longest * px < LEAST_PX) return;
    this.figures++;
    const far = px < FAR_PX && model.longest * px < LARGE_PX;
    this.put(f, f.body, model, far);
    this.bear(f, f.load, px, far);
    this.bear(f, f.tool, px, far);
  }

  private bear(f: Figure, body: BodyRef | null, px: number, far: boolean): void {
    if (!body) return;
    const model = this.models.of(body);
    if (model && this.ready(model.set) && model.longest * px >= LEAST_PX) this.put(f, body, model, far);
  }

  private put(figure: Figure, body: BodyRef, model: Model, far: boolean): void {
    const item = this.items[this.used++];
    if (!item) {
      this.items.push({ figure, body, model, far });
      return;
    }
    item.figure = figure;
    item.body = body;
    item.model = model;
    item.far = far;
  }

  // ------------------------------------------------------------------ one model after another

  private sort(): void {
    const { starts, items, used } = this;
    starts.fill(0);
    const key = (item: Item): number => item.model.number * 2 + (item.far ? 1 : 0);
    for (let i = 0; i < used; i++) {
      const k = key(items[i] as Item) + 1;
      starts[k] = (starts[k] as number) + 1;
    }
    this.calls = 0;
    for (let k = 1; k < starts.length; k++) {
      const count = starts[k] as number;
      starts[k] = (starts[k - 1] as number) + count;
      if (count > 0) this.call(k - 1, starts[k - 1] as number, count);
    }
    for (let i = 0; i < used; i++) {
      const item = items[i] as Item;
      const k = key(item);
      const row = starts[k] as number;
      starts[k] = row + 1;
      this.write(row * ROW, item);
    }
  }

  private call(key: number, at: number, count: number): void {
    const model = this.models.all[key >> 1] as Model;
    const run = this.runs[this.calls++] ?? this.moreRuns();
    run.set = model.set;
    run.part = key & 1 ? model.far : model.near;
    run.shadow = model.far;
    run.at = at;
    run.count = count;
  }

  private moreRuns(): Run {
    const none: Part = { first: 0, count: 0 };
    const run: Run = { set: 'people', part: none, shadow: none, at: 0, count: 0 };
    this.runs.push(run);
    return run;
  }

  private room(rows: number): void {
    if (rows * ROW <= this.floats.length) return;
    this.floats = new Float32Array(Math.ceil(rows * 1.5) * ROW);
    this.words = new Uint32Array(this.floats.buffer);
  }

  // ------------------------------------------------------------------ the numbers of one row

  private write(o: number, { figure: f, body, model }: Item): void {
    const { floats, words } = this;
    // A boat has its water line at height 0; everybody else is let down by the depth they stand in.
    const afloat = model.set === 'boats' && f.z <= 0.01;
    const inWater = f.sunk > 0 || afloat;
    // The body stands on its place by its middle; what it bears goes where the bearer goes.
    const back = (body === f.body ? model : this.models.of(f.body))?.ahead ?? 0;
    const level = back * f.size * Math.cos(f.pitch);
    floats[o] = f.x - Math.cos(f.heading) * level;
    floats[o + 1] = f.y - Math.sin(f.heading) * level;
    floats[o + 2] = f.z - f.sunk - back * f.size * Math.sin(f.pitch);
    floats[o + 3] = f.size;
    floats[o + 4] = f.heading;
    floats[o + 5] = f.pitch;
    floats[o + 6] = f.roll;
    // Below 0 it says that the body stands in the corn, and up to which height the stalks before it reach. A stake
    // that is being driven into the ground stands in it whatever its height.
    const hides = f.corn > 0 && (f.z <= 0.01 || model.set === 'things');
    floats[o + 7] = inWater ? 1 : hides ? -f.corn : 0;
    const now = momentOf(this.now, actFor(body, f, f.act), f.phase, body.bones);
    floats[o + 8] = now.a;
    floats[o + 9] = now.b;
    floats[o + 10] = now.share;
    floats[o + 11] = Math.min(1, Math.max(0, f.mix));
    const was = momentOf(this.was, actFor(body, f, f.from), f.fromPhase, body.bones);
    floats[o + 12] = was.a;
    floats[o + 13] = was.b;
    floats[o + 14] = was.share;
    floats[o + 15] = scatter(f.seed);
    const [first, second, third, fourth] = f.colours;
    words[o + 16] = packed(first, byte(f.pied));
    // Patches are as large as the beast asks: the chip has to know its length, in shares of two tiles.
    words[o + 17] = packed(second, Math.max(1, byte(model.length / 2)));
    words[o + 18] = packed(third, byte(1 - (f.z - 0.05) / 0.25));
    words[o + 19] = packed(fourth, f.mirrored ? 255 : 0);
  }
}

/** The same act in the file of what is borne, which may be another file than the bearer's with its own poses. */
function actFor(body: BodyRef, f: Figure, act: ActRef): ActRef {
  if (body === f.body || (body.set === f.body.set && sharesThings(body.rig, f.body.rig))) return act;
  return body.acts[act.name] ?? body.acts.stand ?? Object.values(body.acts)[0] ?? act;
}
