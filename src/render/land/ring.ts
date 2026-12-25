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

export class Ring {
  /** The size of the picture, in painted pixels. */
  width = 0;
  height = 0;
  /** The part of the map that the picture holds; empty at first. */
  private readonly held: Rect = { x0: 0, y0: 0, x1: 0, y1: 0 };
  /** Rows of the picture still to be renewed: from this row of the window on. */
  private readonly stale: Rect[] = [];

  /** Forgets everything; the next `need` asks for the whole window. */
  forget(): void {
    this.held.x1 = this.held.x0;
    this.held.y1 = this.held.y0;
    this.stale.length = 0;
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
    return this.stale.length > 0;
  }

  /**
   * Notes that a block of the map looks different now. `atOnce`: it is painted with the next picture;
   * otherwise it may be renewed in bands over the next few pictures.
   */
  mark(block: Rect, bands: number): void {
    const { held } = this;
    const x0 = Math.max(block.x0, held.x0);
    const x1 = Math.min(block.x1, held.x1);
    const y0 = Math.max(block.y0, held.y0);
    const y1 = Math.min(block.y1, held.y1);
    if (x1 <= x0 || y1 <= y0) return;
    const tall = Math.ceil((y1 - y0) / Math.max(1, bands));
    // What waits already and lies inside the new block is painted with it.
    for (let k = this.stale.length - 1; k >= 0; k--) {
      const old = this.stale[k] as Rect;
      if (old.x0 >= x0 && old.x1 <= x1 && old.y0 >= y0 && old.y1 <= y1) this.stale.splice(k, 1);
    }
    for (let y = y0; y < y1; y += tall) this.stale.push({ x0, y0: y, x1, y1: Math.min(y1, y + tall) });
  }

  /**
   * Moves the ring to a window of the map and says which blocks have to be painted now: all that has come
   * into view, and up to `renew` painted pixels of what is out of date. The blocks go into `out`.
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
      this.stale.length = 0;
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
    this.takeStale(renew, out);
    return out;
  }

  private takeStale(renew: number, out: Rect[]): void {
    const { held, stale } = this;
    let left = renew;
    while (stale.length > 0 && left > 0) {
      const r = stale.shift() as Rect;
      const x0 = Math.max(r.x0, held.x0);
      const x1 = Math.min(r.x1, held.x1);
      const y0 = Math.max(r.y0, held.y0);
      const y1 = Math.min(r.y1, held.y1);
      if (x1 <= x0 || y1 <= y0) continue;
      out.push({ x0, y0, x1, y1 });
      left -= (x1 - x0) * (y1 - y0);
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
