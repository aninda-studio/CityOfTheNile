// SPDX-License-Identifier: GPL-3.0-or-later
//
// The list of the living bodies (src/art/live.json, written by art/blender/figures.py) as the scene reads
// it: which bodies there are, and which triangles of which file each of them is. The shape of the list is
// src/art/live-types.ts. The game must start without the list, so it is looked for and not imported.
import type { LiveList, ModelEntry, SetName, Span } from '../../art/live-types';
import type { BodyRef } from '../../life/types';

const FOUND = import.meta.glob<{ default: unknown }>('../../art/live.json', { eager: true });

/** Files are named in this order wherever they are gone through. */
export const SET_NAMES: readonly SetName[] = ['people', 'beasts', 'boats', 'things'];

const NONE: LiveList = { v: 2, sets: {} };

/** The list, or an empty one where there is none that this version of the game can read. */
export function readList(raw: unknown): LiveList {
  const list = raw as Partial<LiveList> | null | undefined;
  if (!list || typeof list !== 'object') return NONE;
  if (list.v !== 2 || !list.sets || typeof list.sets !== 'object') {
    console.warn('The list of living bodies is of another version; the old figures stay.');
    return NONE;
  }
  return list as LiveList;
}

export const LIVE_LIST: LiveList = readList(Object.values(FOUND)[0]?.default);

/** Some triangles of a file: the first index and how many. */
export interface Part {
  readonly first: number;
  readonly count: number;
}

/** One body, load or tool, as far as it has to be known in order to draw it. */
export interface Model {
  /** Its running number here: figures are sorted by it. */
  readonly number: number;
  readonly set: SetName;
  readonly name: string;
  readonly near: Part;
  /** The same as `near` where there is no plainer one. */
  readonly far: Part;
  /** Longest side of its box in tiles, at size 1. */
  readonly longest: number;
  readonly length: number;
  /** How far before its own origin the middle of the body lies, by which it stands on its place. */
  readonly ahead: number;
}

const partOf = (span: Span): Part => ({ first: span[2], count: span[3] });

/** All models of a list, by file and name. */
export class Models {
  readonly all: Model[] = [];
  private readonly named = new Map<string, Model>();
  /** By the reference a figure carries, so that no text is put together while a frame is drawn. */
  private readonly known = new WeakMap<BodyRef, Model>();

  constructor(list: LiveList) {
    for (const set of SET_NAMES) {
      for (const [name, entry] of Object.entries(list.sets[set]?.models ?? {})) this.add(set, name, entry);
    }
  }

  of(body: BodyRef): Model | null {
    const known = this.known.get(body);
    if (known) return known;
    const model = this.named.get(`${body.set}/${body.name}`) ?? null;
    if (model) this.known.set(body, model);
    return model;
  }

  private add(set: SetName, name: string, entry: ModelEntry): void {
    const model: Model = {
      number: this.all.length,
      set,
      name,
      near: partOf(entry.near),
      far: partOf(entry.far ?? entry.near),
      longest: Math.max(...entry.box),
      length: entry.box[0],
      ahead: entry.ahead ?? 0,
    };
    this.all.push(model);
    this.named.set(`${set}/${name}`, model);
  }
}
