// SPDX-License-Identifier: GPL-3.0-or-later
//
// The shape of `src/art/live.json`: the list of the living bodies (people, beasts, boats, and the things
// they bear), which `art/blender/figures.py` writes beside the files in `public/art/live/`. This file is
// the contract between that workshop and the game; docs/design/notes/living-town.md, Contract 2, explains
// it. Nothing here is drawn or loaded.

/** What belongs together in one file. */
export type SetName = 'people' | 'beasts' | 'boats' | 'things';

/**
 * One act of a skeleton: where its first moment lies among the poses (counted in texels of four half
 * floats), how many moments it has, the ground covered by one whole cycle in tiles (0 for acts done on the
 * spot), the length of a cycle in milliseconds (0 for acts that move), and 1 when it is done once and then
 * held (a jump, a dive, lying down) instead of going round.
 */
export type ActEntry = readonly [at: number, moments: number, stride: number, ms: number, once: 0 | 1];

export interface RigEntry {
  /** Names of the bones, in the order of the pose rows: two texels for each bone in every moment. */
  readonly bones: readonly string[];
  readonly acts: Readonly<Record<string, ActEntry>>;
}

/** A part of the file's points and of its triangles: [first point, points, first index, indices]. */
export type Span = readonly [firstPoint: number, points: number, firstIndex: number, indices: number];

export interface ModelEntry {
  /** The skeleton it hangs on. A load or a tool hangs on the skeleton of its bearer. */
  readonly rig: string;
  readonly kind: 'body' | 'load' | 'tool';
  readonly near: Span;
  /** The plainer body for small sizes; missing where the near one is plain enough. */
  readonly far?: Span;
  /** Length, breadth and height of the resting body in tiles. */
  readonly box: readonly [length: number, breadth: number, height: number];
  /**
   * How far (tiles, at size 1) the middle of the standing body, from tail to nose, lies before the point from which
   * its points are measured, which is the middle between its feet. The game puts it on its place by the middle of the
   * body, and with it whatever it bears. Missing where the two are one, and for birds, whose feet are on their place.
   */
  readonly ahead?: number;
  /** Boats: where the crew has its places. */
  readonly seats?: readonly SeatEntry[];
}

/**
 * A place on a deck: what its man does there, tiles before the middle and to the right of it, the height of the deck
 * above the water, and how far he is turned against the bow, in degrees: those who row look back over the stern. For
 * whoever lies there also by how many degrees the deck rises to the bow, if it does.
 */
export type SeatEntry = readonly [
  role: string,
  ahead: number,
  side: number,
  height: number,
  turn: number,
  rise?: number,
];

export interface SetEntry {
  /** Below `public/`; asked for with `?v=<mark>`, so that a new file is never taken for an old one. */
  readonly file: string;
  readonly mark: string;
  /** Places of points are signed 16-bit shares of this many tiles. */
  readonly reach: number;
  /** Where the points (16 bytes each), the triangles (unsigned 16 bits) and the poses (texels of 8 bytes) lie. */
  readonly points: readonly [byte: number, count: number];
  readonly indices: readonly [byte: number, count: number];
  readonly poses: readonly [byte: number, texels: number];
  /** Colours of the parts from the fourth on, `#rrggbb`: the first four parts take the figure's own colours. */
  readonly colours: readonly string[];
  readonly rigs: Readonly<Record<string, RigEntry>>;
  readonly models: Readonly<Record<string, ModelEntry>>;
}

export interface LiveList {
  readonly v: 2;
  readonly sets: Readonly<Partial<Record<SetName, SetEntry>>>;
}
