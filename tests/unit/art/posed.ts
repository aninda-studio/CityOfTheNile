// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living bodies as the game draws them: the points of a body of the finished file (public/art/live) at every
// moment of an act, worked out as the vertex shader does it (src/render/live/live-glsl.ts, `place`).
import { readFileSync } from 'node:fs';
import listFile from '../../../src/art/live.json';
import type { LiveList, ModelEntry, RigEntry, SetEntry, SetName } from '../../../src/art/live-types';

const LIST = listFile as unknown as LiveList;
const POINT = 16;
const TEXEL = 8;

/** A point of a body: x ahead of the middle of its place on the ground, y to its right, z up, in tiles at size 1. */
export interface Posed {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** The bone it hangs on most, by name. */
  readonly bone: string;
}

const files = new Map<string, Buffer>();

function fileOf(set: SetEntry): Buffer {
  let bytes = files.get(set.file);
  if (!bytes) {
    bytes = readFileSync(new URL(`../../../public/${set.file}`, import.meta.url));
    files.set(set.file, bytes);
  }
  return bytes;
}

export function setOf(name: SetName): SetEntry {
  const set = LIST.sets[name];
  if (!set) throw new Error(`there is no set ${name}`);
  return set;
}

/** A 16-bit float, as the poses are kept. */
export function half(v: number): number {
  const sign = v & 0x8000 ? -1 : 1;
  const power = (v >> 10) & 31;
  const rest = v & 1023;
  if (power === 31) return rest ? Number.NaN : sign * Number.POSITIVE_INFINITY;
  return sign * (power ? 2 ** (power - 15) * (1 + rest / 1024) : 2 ** -14 * (rest / 1024));
}

type Vector = readonly [number, number, number];

/** A bone's shift and turning at one moment, put to a point. */
function moved(bytes: Buffer, texel: number, [x, y, z]: Vector): Vector {
  const read = (n: number): number => half(bytes.readUInt16LE(texel + n * 2));
  const [a, b, c, w] = [read(4), read(5), read(6), read(7)];
  const [px, py, pz] = [b * z - c * y + w * x, c * x - a * z + w * y, a * y - b * x + w * z];
  return [
    x + 2 * (b * pz - c * py) + read(0),
    y + 2 * (c * px - a * pz) + read(1),
    z + 2 * (a * py - b * px) + read(2),
  ];
}

export const hasAct = (set: SetEntry, body: string, act: string): boolean =>
  set.rigs[set.models[body]?.rig ?? '']?.acts[act] !== undefined;

/** All points of the near body at each moment of an act, put back by its `ahead` as `pack.ts` does it. */
export function posed(set: SetEntry, body: string, act: string): Posed[][] {
  const model = set.models[body] as ModelEntry | undefined;
  const rig = model && (set.rigs[model.rig] as RigEntry | undefined);
  const entry = rig?.acts[act];
  if (!model || !rig || !entry) throw new Error(`${body} has no ${act}`);
  const bytes = fileOf(set);
  const [first, count] = model.near;
  const [row, moments] = entry;
  const wide = rig.bones.length * 2;
  const out: Posed[][] = [];
  for (let m = 0; m < moments; m++) {
    const texel = (bone: number): number => set.poses[0] + (row + m * wide + bone * 2) * TEXEL;
    const points: Posed[] = [];
    for (let i = first; i < first + count; i++) {
      const at = set.points[0] + i * POINT;
      const place = [0, 2, 4].map((o) => (bytes.readInt16LE(at + o) / 32767) * set.reach);
      const rest = place as unknown as Vector;
      const [one, two, weight] = [
        bytes.readUInt8(at + 12),
        bytes.readUInt8(at + 13),
        bytes.readUInt8(at + 14),
      ];
      const share = weight / 255;
      const [ax, ay, az] = moved(bytes, texel(one), rest);
      const [bx, by, bz] = share < 0.998 ? moved(bytes, texel(two), rest) : [ax, ay, az];
      points.push({
        x: bx + (ax - bx) * share - (model.ahead ?? 0),
        y: by + (ay - by) * share,
        z: bz + (az - bz) * share,
        bone: rig.bones[share >= 0.5 ? one : two] ?? '',
      });
    }
    out.push(points);
  }
  return out;
}
