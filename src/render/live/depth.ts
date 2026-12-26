// SPDX-License-Identifier: GPL-3.0-or-later
//
// What stands on the map, as far as it can hide the living: a list of the pictures that were put down in
// this frame, each with what is known of how far south its surface stands. Of two surfaces that meet in
// one point of the screen the one farther south is the nearer one (docs/design/notes/living-town.md,
// Contract 4), so a depth is simply a place south, in tiles. How the list is drawn: chip.ts.
import type { Texture } from 'pixi.js';
import { LIFT } from '../scene/light';

/** Numbers for one picture. */
export const QUAD = 20;

/** Where no front sheet tells it, a building's wall is taken to be no higher than this, in tiles. */
export const WALL = 1;
/** A figure is hidden only by what is farther south than it by more than this, in tiles. */
export const SLACK = 0.03;

/** How far south of the footprint's north edge the surface stands that a front sheet has written as `v` (1 to 255). */
export function southOnSheet(v: number, h: number): number {
  return (v * (h + 2)) / 255 - 1;
}

/**
 * The same where there is no sheet: the south edge of the footprint, `h` tiles from its north edge, but
 * never nearer than a wall one tile high could be that is seen at this point, `down` tiles below the north
 * edge on the screen. So a bird that flies over a low roof is seen, and a man behind it is not.
 */
export function southWithoutSheet(down: number, h: number): number {
  return Math.min(h, down + LIFT * WALL);
}

/** What kind of surface a picture shows. */
export const Surface = { building: 0, sheet: 1, upright: 2 } as const;

/** A building in front of which, or behind which, somebody may stand. All places on the screen are in device pixels. */
export interface StandingAt {
  /** Top of the footprint on the screen, and on the map in tiles; and how many tiles deep it is. */
  top: number;
  north: number;
  h: number;
}

/** The front sheet of a picture: the part of it that belongs to the present state. */
export interface FrontAt {
  texture: Texture;
  /** Where that part's top left corner lies on the screen, and the size of its points there. */
  x: number;
  y: number;
  scale: number;
}

/** Pictures that share their files, so that the chip draws them in one call. */
export interface Batch {
  picture: Texture;
  front: Texture | null;
  numbers: Float32Array;
  count: number;
}

export class StandingDepth {
  readonly batches: Batch[] = [];
  /** Batches of this frame. */
  used = 0;
  quads = 0;
  private readonly byFiles = new Map<number, Batch>();

  begin(): void {
    for (let i = 0; i < this.used; i++) (this.batches[i] as Batch).count = 0;
    this.used = 0;
    this.quads = 0;
    this.byFiles.clear();
  }

  /** A building's picture with its top left corner at (x, y). */
  building(
    picture: Texture,
    x: number,
    y: number,
    scale: number,
    at: StandingAt,
    front: FrontAt | null,
  ): void {
    const o = this.put(picture, front?.texture ?? null, x, y, scale);
    const n = this.last.numbers;
    n[o + 8] = at.top;
    n[o + 9] = at.north;
    n[o + 10] = at.h;
    n[o + 11] = front ? Surface.sheet : Surface.building;
    if (!front) return;
    const { frame, source } = front.texture;
    const across = 1 / (front.scale * source.width);
    const down = 1 / (front.scale * source.height);
    n[o + 12] = frame.x / source.width + (x - front.x) * across;
    n[o + 13] = frame.y / source.height + (y - front.y) * down;
    n[o + 14] = across;
    n[o + 15] = down;
    n[o + 16] = frame.x / source.width;
    n[o + 17] = frame.y / source.height;
    n[o + 18] = (frame.x + frame.width) / source.width;
    n[o + 19] = (frame.y + frame.height) / source.height;
  }

  /** A thing that stands upright on one line, such as a tree: `foot` is the place of its foot, south, in tiles. */
  upright(picture: Texture, x: number, y: number, scale: number, foot: number): void {
    const o = this.put(picture, null, x, y, scale);
    const n = this.last.numbers;
    n[o + 9] = foot;
    n[o + 11] = Surface.upright;
  }

  private last: Batch = { picture: undefined as unknown as Texture, front: null, numbers: NOTHING, count: 0 };

  /** Notes the picture's place on the screen and on its sheet. Returns where the rest of its numbers go. */
  private put(picture: Texture, front: Texture | null, x: number, y: number, scale: number): number {
    const batch = this.batchOf(picture, front);
    const o = batch.count * QUAD;
    if (o + QUAD > batch.numbers.length) {
      const more = new Float32Array(batch.numbers.length * 2);
      more.set(batch.numbers);
      batch.numbers = more;
    }
    batch.count++;
    this.quads++;
    this.last = batch;
    const { frame, source } = picture;
    const n = batch.numbers;
    n.fill(0, o, o + QUAD);
    n[o] = x;
    n[o + 1] = y;
    n[o + 2] = frame.width * scale;
    n[o + 3] = frame.height * scale;
    n[o + 4] = frame.x / source.width;
    n[o + 5] = frame.y / source.height;
    n[o + 6] = (frame.x + frame.width) / source.width;
    n[o + 7] = (frame.y + frame.height) / source.height;
    return o;
  }

  private batchOf(picture: Texture, front: Texture | null): Batch {
    const key = picture.source.uid * 0x100000 + (front ? front.source.uid + 1 : 0);
    const known = this.byFiles.get(key);
    if (known) return known;
    let batch = this.batches[this.used];
    if (!batch) {
      batch = { picture, front, numbers: new Float32Array(QUAD * 4), count: 0 };
      this.batches.push(batch);
    }
    batch.picture = picture;
    batch.front = front;
    this.used++;
    this.byFiles.set(key, batch);
    return batch;
  }
}

const NOTHING = new Float32Array(0);
