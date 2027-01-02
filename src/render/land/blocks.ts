// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the map changed at one stroke, gathered into a few blocks of tiles, each of which is painted whole
// (ring.ts). Made once and used again every day; nothing here touches PixiJS.

/** A block of tiles: x0..x1-1 by y0..y1-1. */
export interface Block {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Never more blocks than this: beyond it the nearest one grows. */
const MOST = 10;
/** Tiles as close as this share a block, because each is painted a good tile beyond itself anyway. */
const CLOSE = 3;

export class Blocks {
  private readonly all: Block[] = Array.from({ length: MOST }, () => ({ x0: 0, y0: 0, x1: 0, y1: 0 }));
  private count = 0;

  clear(): void {
    this.count = 0;
  }

  get length(): number {
    return this.count;
  }

  add(x: number, y: number): void {
    let nearest: Block | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (let k = 0; k < this.count; k++) {
      const b = this.all[k] as Block;
      const away = Math.max(0, b.x0 - x, x + 1 - b.x1, b.y0 - y, y + 1 - b.y1);
      if (away < least) {
        least = away;
        nearest = b;
      }
    }
    if (nearest && (least <= CLOSE || this.count === MOST)) {
      nearest.x0 = Math.min(nearest.x0, x);
      nearest.y0 = Math.min(nearest.y0, y);
      nearest.x1 = Math.max(nearest.x1, x + 1);
      nearest.y1 = Math.max(nearest.y1, y + 1);
      return;
    }
    const fresh = this.all[this.count++] as Block;
    fresh.x0 = x;
    fresh.y0 = y;
    fresh.x1 = x + 1;
    fresh.y1 = y + 1;
  }

  forEach(see: (block: Readonly<Block>) => void): void {
    for (let k = 0; k < this.count; k++) see(this.all[k] as Block);
  }
}
