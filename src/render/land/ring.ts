// SPDX-License-Identifier: GPL-3.0-or-later
//
// The picture of the land is kept from frame to frame, so that a moving map costs little: only the strips
// that come into view are painted. The picture is used like a ring: the point (x, y) of the whole map (in
// painted pixels) always lies at (x mod width, y mod height) of the picture, whatever part of the map is
// on the screen. This module keeps count of what the picture holds and says what has to be painted; it
// knows nothing of the graphics chip.

/** A block of painted pixels of the whole map: x0..x1-1 by y0..y1-1. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const area = (r: Rect): number => Math.max(0, r.x1 - r.x0) * Math.max(0, r.y1 - r.y0);

/** The most blocks that wait to be painted whole; with more than these they are painted as one. */
const MOST_BLOCKS = 24;

export class Ring {
  /** The size of the picture, in painted pixels. */
  width = 0;
  height = 0;
  /** The part of the map that the picture holds; empty at first. */
  private readonly held: Rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Blocks that changed at one stroke: each is painted whole, and before all else. */
  private readonly blocks: Rect[] = [];
  /** Bands of what changes little by little, still to be renewed. */
  private readonly bands: Rect[] = [];

  /** Forgets everything; the next `need` asks for the whole window. */
  forget(): void {
    this.held.x1 = this.held.x0;
    this.held.y1 = this.held.y0;
    this.nothingWaits();
  }

  private nothingWaits(): void {
    this.blocks.length = this.bands.length = 0;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.forget();
  }

  get isEmpty(): boolean {
    return area(this.held) === 0;
  }

  /** Whether some of what is held is out of date. */
  get pending(): boolean {
    return this.blocks.length > 0 || this.bands.length > 0;
  }

  /** The part of a block that the picture holds, or null. */
  private inHeld(r: Rect): Rect | null {
    const { held } = this;
    const x0 = Math.max(r.x0, held.x0);
    const x1 = Math.min(r.x1, held.x1);
    const y0 = Math.max(r.y0, held.y0);
    const y1 = Math.min(r.y1, held.y1);
    return x1 <= x0 || y1 <= y0 ? null : { x0, y0, x1, y1 };
  }

  /**
   * Notes that a block of the map changed at one stroke: a field was reaped, a road was laid. It is painted
   * whole, so that never one half of it shows the new look and the other the old one.
   */
  strike(block: Rect): void {
    const now = this.inHeld(block);
    if (!now) return;
    const { blocks } = this;
    // What waits already and lies inside the new block is painted with it.
    for (let k = blocks.length - 1; k >= 0; k--) {
      const old = blocks[k] as Rect;
      if (old.x0 >= now.x0 && old.x1 <= now.x1 && old.y0 >= now.y0 && old.y1 <= now.y1) blocks.splice(k, 1);
    }
    blocks.push(now);
    if (blocks.length <= MOST_BLOCKS) return;
    const all = { ...now };
    for (const { x0, y0, x1, y1 } of blocks) {
      all.x0 = Math.min(all.x0, x0);
      all.y0 = Math.min(all.y0, y0);
      all.x1 = Math.max(all.x1, x1);
      all.y1 = Math.max(all.y1, y1);
    }
    blocks.length = 0;
    blocks.push(all);
  }

  /**
   * Notes that a part of the map looks a little different now, as it does every day. It is renewed in bands,
   * one after the other. Days can pass faster than all bands of one are painted: then the round goes on from
   * where it had come to. If every day began again at the top, the lower rows would never have their turn.
   */
  renew(block: Rect, count: number): void {
    const now = this.inHeld(block);
    if (!now) return;
    const { bands } = this;
    const { x0, y0, x1, y1 } = now;
    const tall = Math.ceil((y1 - y0) / Math.max(1, count));
    const reached = Math.min(y1 - 1, Math.max(y0, bands[0]?.y0 ?? y0));
    bands.length = 0;
    for (let y = reached; y < y1; y += tall) bands.push({ x0, y0: y, x1, y1: Math.min(y1, y + tall) });
    for (let y = y0; y < reached; y += tall) bands.push({ x0, y0: y, x1, y1: Math.min(reached, y + tall) });
  }

  /**
   * Moves the ring to a window of the map and says which blocks have to be painted now: all that has come
   * into view, and up to `renew` painted pixels each of the blocks and of the bands that are out of date, but
   * of either at least one. They go into `out`.
   */
  need(window: Rect, renew: number, out: Rect[]): Rect[] {
    out.length = 0;
    const { held } = this;
    const x0 = Math.max(window.x0, held.x0);
    const x1 = Math.min(window.x1, held.x1);
    const y0 = Math.max(window.y0, held.y0);
    const y1 = Math.min(window.y1, held.y1);
    if (x1 <= x0 || y1 <= y0) {
      out.push({ ...window });
      this.nothingWaits();
    } else {
      if (window.y0 < y0) out.push({ x0: window.x0, y0: window.y0, x1: window.x1, y1: y0 });
      if (window.y1 > y1) out.push({ x0: window.x0, y0: y1, x1: window.x1, y1: window.y1 });
      if (window.x0 < x0) out.push({ x0: window.x0, y0, x1: x0, y1 });
      if (window.x1 > x1) out.push({ x0: x1, y0, x1: window.x1, y1 });
    }
    held.x0 = window.x0;
    held.y0 = window.y0;
    held.x1 = window.x1;
    held.y1 = window.y1;
    this.take(this.blocks, renew, out);
    this.take(this.bands, renew, out);
    return out;
  }

  private take(waiting: Rect[], most: number, out: Rect[]): void {
    let left = most;
    while (waiting.length > 0 && left > 0) {
      const r = this.inHeld(waiting.shift() as Rect);
      if (!r) continue;
      out.push(r);
      left -= area(r);
    }
  }

  /**
   * Cuts a block where it runs over the picture's edges and gives each piece with its place in the picture.
   * `put(place x, place y, map x, map y, width, height)`.
   */
  split(r: Rect, put: (px: number, py: number, x: number, y: number, w: number, h: number) => void): void {
    const { width, height } = this;
    for (let y = r.y0; y < r.y1; ) {
      const py = ((y % height) + height) % height;
      const h = Math.min(r.y1 - y, height - py);
      for (let x = r.x0; x < r.x1; ) {
        const px = ((x % width) + width) % width;
        const w = Math.min(r.x1 - x, width - px);
        put(px, py, x, y, w, h);
        x += w;
      }
      y += h;
    }
  }
}
