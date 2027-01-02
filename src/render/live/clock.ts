// SPDX-License-Identifier: GPL-3.0-or-later
//
// The town's own time: how many seconds the living live on with each look at the map. It is real time, faster at
// the higher speeds of the game and still while it is paused. With reduced motion nobody is seen to move:
// the time is put by, and spent at once when the player looks at another place.

/** A page that was hidden or stalled does not make up for more than this, in seconds. */
const LONGEST = 0.4;
/** The most that is put by under reduced motion: enough for everybody to have got on with their work. */
const PUT_BY_MOST = 90;

/** Where the player looks: the middle of the view and its size, in tiles, and the size of a tile. */
export interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
  tile: number;
}

export class LifeClock {
  private last: number | null = null;
  private owed = 0;
  private readonly seen: Place = { x: 0, y: 0, w: 0, h: 0, tile: 0 };

  /** Seconds to live on, now that the page's clock stands at `now` milliseconds. */
  advance(now: number, pace: number, still: boolean, place: Place): number {
    const passed = this.last === null ? 0 : Math.min(LONGEST, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const seconds = passed * pace;
    if (!still) {
      this.owed = 0;
      this.look(place);
      return seconds;
    }
    this.owed = Math.min(PUT_BY_MOST, this.owed + seconds);
    if (!this.elsewhere(place)) return 0;
    this.look(place);
    const all = this.owed;
    this.owed = 0;
    return all;
  }

  reset(): void {
    this.last = null;
    this.owed = 0;
    this.seen.tile = 0;
  }

  private look(place: Place): void {
    Object.assign(this.seen, place);
  }

  /** Whether nothing of what was seen is in view any more, or the zoom is quite another. */
  private elsewhere({ x, y, w, h, tile }: Place): boolean {
    const { seen } = this;
    if (seen.tile === 0) return true;
    const zoomed = tile > seen.tile * 1.5 || tile < seen.tile / 1.5;
    return zoomed || Math.abs(x - seen.x) >= (w + seen.w) / 2 || Math.abs(y - seen.y) >= (h + seen.h) / 2;
  }
}
