// SPDX-License-Identifier: GPL-3.0-or-later
//
// The files of the living bodies (public/art/live/*.bin): fetched once while the program runs, looked
// over, and kept, so that a scene that is opened again after the chip was lost has them at once. What the
// bytes mean is in docs/design/notes/living-town.md, Contract 2.
import type { LiveList, SetEntry, SetName } from '../../art/live-types';
import { SET_NAMES } from './list';

/** Bytes of one point: four 16-bit numbers for the place, four bytes for the normal, four for the bones. */
export const POINT_BYTES = 16;
/** Bytes of one texel of the poses: four half floats. */
const TEXEL_BYTES = 8;
/** Texels in one row of the texture of poses. Even, so that the two of a bone always lie side by side. */
export const POSE_WIDTH = 1024;
/** The first parts take the figure's own colours; the list's colours come after them. */
const OWN_COLOURS = 4;

/** One file, ready for the graphics chip. */
export interface SetFile {
  readonly entry: SetEntry;
  readonly points: Uint8Array;
  /** The triangles, counted from the first point of the file and not of the model, as one drawing call needs them. */
  readonly indices: Uint32Array;
  /** Half floats, filled up to whole rows of `POSE_WIDTH` texels. */
  readonly poses: Uint16Array;
  readonly poseRows: number;
  /** 256 colours, four bytes each, by the number of the part. */
  readonly palette: Uint8Array;
  /** Whether a triangle seen from outside turns the way that x turns to y. */
  readonly turnsRight: boolean;
}

/** The file is not what the list says it is. */
export class BrokenFile extends Error {}

function cut(bytes: ArrayBuffer, name: string, from: number, length: number): Uint8Array {
  if (from < 0 || from + length > bytes.byteLength) throw new BrokenFile(`${name} ends before it should`);
  return new Uint8Array(bytes, from, length);
}

/** 16-bit numbers out of bytes that may begin at an odd place. */
function shorts(bytes: Uint8Array): Uint16Array {
  return new Uint16Array(bytes.slice().buffer);
}

/** Reads a file by its part of the list. Throws `BrokenFile` when the two do not belong together. */
export function readFile(entry: SetEntry, bytes: ArrayBuffer): SetFile {
  const [pointsAt, pointCount] = entry.points;
  const [indicesAt, indexCount] = entry.indices;
  const [posesAt, texels] = entry.poses;
  const points = cut(bytes, entry.file, pointsAt, pointCount * POINT_BYTES);
  const own = shorts(cut(bytes, entry.file, indicesAt, indexCount * 2));
  const rows = Math.max(1, Math.ceil(texels / POSE_WIDTH));
  const poses = new Uint16Array(rows * POSE_WIDTH * 4);
  poses.set(shorts(cut(bytes, entry.file, posesAt, texels * TEXEL_BYTES)));
  checkPoses(entry, texels);
  const indices = fromFirstPoint(entry, own, pointCount);
  return {
    entry,
    points,
    indices,
    poses,
    poseRows: rows,
    palette: paletteOf(entry.colours),
    turnsRight: turnsRight(points, indices),
  };
}

/** Every act must lie among the poses, or bodies would be drawn from another one's bones. */
function checkPoses(entry: SetEntry, texels: number): void {
  for (const [name, rig] of Object.entries(entry.rigs)) {
    for (const [act, [at, moments]] of Object.entries(rig.acts)) {
      if (moments < 1 || at + moments * rig.bones.length * 2 > texels)
        throw new BrokenFile(`${entry.file}: ${name} has no whole ${act}`);
    }
  }
}

/** Adds each model's first point to its triangles, and checks that they stay within the file. */
function fromFirstPoint(entry: SetEntry, own: Uint16Array, points: number): Uint32Array {
  const out = new Uint32Array(own.length);
  for (const [name, model] of Object.entries(entry.models)) {
    for (const span of [model.near, model.far]) {
      if (!span) continue;
      const [firstPoint, count, firstIndex, indices] = span;
      const wrong = firstPoint + count > points || firstIndex + indices > own.length;
      if (wrong) throw new BrokenFile(`${entry.file}: ${name} reaches beyond the file`);
      for (let i = firstIndex; i < firstIndex + indices; i++) out[i] = (own[i] as number) + firstPoint;
    }
  }
  return out;
}

export function paletteOf(colours: readonly string[]): Uint8Array {
  const out = new Uint8Array(256 * 4).fill(255);
  colours.slice(0, 256 - OWN_COLOURS).forEach((colour, i) => {
    const rgb = Number.parseInt(colour.slice(1), 16);
    out.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255], (OWN_COLOURS + i) * 4);
  });
  return out;
}

/** Triangles looked at to find out their sense of turning. */
const SENSE_TRIANGLES = 600;

/** Compares the triangles with the normals of their points: the file has one sense throughout. */
function turnsRight(points: Uint8Array, indices: Uint32Array): boolean {
  const view = new DataView(points.buffer, points.byteOffset, points.byteLength);
  const place = (i: number, axis: number): number => view.getInt16(i * POINT_BYTES + axis * 2, true);
  let sense = 0;
  const last = Math.min(indices.length, SENSE_TRIANGLES * 3);
  for (let t = 0; t + 2 < last; t += 3) {
    const a = indices[t] as number;
    const b = indices[t + 1] as number;
    const c = indices[t + 2] as number;
    const side = (from: number, to: number) => [0, 1, 2].map((k) => place(to, k) - place(from, k));
    const [ux = 0, uy = 0, uz = 0] = side(a, b);
    const [vx = 0, vy = 0, vz = 0] = side(a, c);
    const normal = [0, 1, 2].map((k) => view.getInt8(a * POINT_BYTES + 8 + k));
    const [nx = 0, ny = 0, nz = 0] = normal;
    const agrees = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
    sense += Math.sign(agrees);
  }
  return sense >= 0;
}

/** Fetches one file. A missing one is told from one that did not come. */
export type Fetch = (address: string) => Promise<ArrayBuffer | null>;

const fetchBytes: Fetch = async (address) => {
  const answer = await fetch(`${import.meta.env.BASE_URL}${address}`);
  return answer.ok ? answer.arrayBuffer() : null;
};

/** A file that did not come is asked for again after so long, and at most so often. */
const RETRY_MS = 3000;
const TRIES_MAX = 3;

/** The files of a list, as they arrive. */
export class LiveFiles {
  /** Raised when a file has arrived. */
  arrived = 0;
  /** Files that are still on their way. */
  pending = 0;
  private readonly here = new Map<SetName, SetFile>();
  private readonly lost = new Set<SetName>();
  private whole: Promise<void> | null = null;

  constructor(
    readonly list: LiveList,
    private readonly fetchOne: Fetch = fetchBytes,
    private readonly retryMs = RETRY_MS,
  ) {}

  get(set: SetName): SetFile | null {
    return this.here.get(set) ?? null;
  }

  /** Whether there are bodies of a set, here or on their way: not when the list has none or the file cannot be had. */
  brings(set: SetName): boolean {
    const entry = this.list.sets[set];
    return !!entry && Object.keys(entry.models).length > 0 && !this.lost.has(set);
  }

  /** Fetches all files, once. Kept when each is here or has been given up; never breaks. */
  prepare(): Promise<void> {
    this.whole ??= Promise.all(SET_NAMES.map((set) => this.bring(set))).then(() => undefined);
    return this.whole;
  }

  private async bring(set: SetName): Promise<void> {
    const entry = this.list.sets[set];
    if (!entry) return;
    this.pending++;
    try {
      const bytes = await this.patiently(`${entry.file}?v=${entry.mark}`);
      if (!bytes) throw new BrokenFile(`${entry.file} is missing`);
      this.here.set(set, readFile(entry, bytes));
      this.arrived++;
    } catch (error) {
      this.lost.add(set);
      console.warn(`There are no living ${set} on this map.`, error);
    }
    this.pending--;
  }

  private async patiently(address: string): Promise<ArrayBuffer | null> {
    for (let tries = 1; ; tries++) {
      try {
        return await this.fetchOne(address);
      } catch (error) {
        if (tries >= TRIES_MAX) throw error;
        await new Promise((done) => setTimeout(done, this.retryMs));
      }
    }
  }
}
