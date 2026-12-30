// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who stands near whom: a grid of the tiles with everybody who takes up room, made anew several times a second,
// and the measure of the clear space between two bodies, which are longer than they are broad.
import type { Being } from './being';

/** Whoever is longer than so many tiles, a boat, reaches over several of them, and is kept in a list of its own. */
const LARGE = 1.2;

/** Whether somebody is on the ground and to be seen. */
const isThere = (b: Being): boolean => !(b.hidden || b.air || b.gone || (b.bearer && !b.ashore) || b.holed);

export class CrowdGrid {
  private w = 0;
  private h = 0;
  private head = new Int32Array(0);
  private next = new Int32Array(256);
  private list: readonly Being[] = [];
  private readonly large: Being[] = [];

  /** Enters all who are on the ground and to be seen. The list has to stay as it is until the next time. */
  fill(list: readonly Being[], w: number, h: number): void {
    if (this.head.length !== w * h) this.head = new Int32Array(w * h);
    this.w = w;
    this.h = h;
    this.head.fill(-1);
    if (this.next.length < list.length) this.next = new Int32Array(list.length * 2);
    this.list = list;
    this.large.length = 0;
    for (let k = 0; k < list.length; k++) {
      const b = list[k];
      if (!isThere(b)) continue;
      if (b.kind.length > LARGE) {
        this.large.push(b);
        continue;
      }
      const x = Math.floor(b.x);
      const y = Math.floor(b.y);
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = y * w + x;
      this.next[k] = this.head[i];
      this.head[i] = k;
    }
  }

  /**
   * Writes those within about `reach` tiles of a point into `out` and returns how many, `most` of them at the most.
   * A boat is there with every part of her hull.
   * Somebody may have gone a hand's breadth since the grid was made; whoever has left the ground is not among them.
   * Whoever looks far for a certain sort has to say so with `wants`: between the houses of a large town a hundred
   * others are nearer.
   */
  around(
    x: number,
    y: number,
    reach: number,
    out: Being[],
    most: number,
    wants?: (b: Being) => boolean,
  ): number {
    const { w, h, head, next, list } = this;
    const x0 = Math.max(0, Math.floor(x - reach));
    const x1 = Math.min(w - 1, Math.floor(x + reach));
    const y0 = Math.max(0, Math.floor(y - reach));
    const y1 = Math.min(h - 1, Math.floor(y + reach));
    let n = 0;
    for (const b of this.large) {
      const far = reach + b.length / 2;
      if (n >= most || Math.abs(b.x - x) > far || Math.abs(b.y - y) > far) continue;
      if ((wants && !wants(b)) || !isThere(b)) continue;
      out[n++] = b;
    }
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        for (let k = head[ty * w + tx]; k >= 0; k = next[k]) {
          if (n >= most) return n;
          const b = list[k];
          if ((wants && !wants(b)) || !isThere(b)) continue;
          out[n++] = b;
        }
      }
    }
    return n;
  }
}

/** A body lying somewhere on the map: where its middle is, which way it points, and how long and broad it is. */
export type Lying = Pick<Being, 'x' | 'y' | 'heading' | 'length' | 'breadth'>;

/** That body without its neck and head, which whoever eats from a trough or a tray holds over it. */
export function behindTheHead({ x, y, heading, length, breadth }: Lying): Lying {
  const head = Math.max(0.1, length * 0.3);
  return {
    x: x - (Math.cos(heading) * head) / 2,
    y: y - (Math.sin(heading) * head) / 2,
    heading,
    length: length - head,
    breadth,
  };
}

/** The point of somebody that is nearest to another point: of a boat that of her middle line, of all others their middle. */
export function nearestOf(
  b: Lying & { readonly kind: Being['kind'] },
  x: number,
  y: number,
): { x: number; y: number } {
  if (b.kind.length <= LARGE) return b;
  const half = (b.length - b.breadth) / 2;
  const [c, s] = [Math.cos(b.heading), Math.sin(b.heading)];
  const t = Math.max(-half, Math.min(half, (x - b.x) * c + (y - b.y) * s));
  return { x: b.x + c * t, y: b.y + s * t };
}

/** Distance from a point to the line down the middle of a body. */
function fromSpine(px: number, py: number, b: Lying, half: number): number {
  const c = Math.cos(b.heading);
  const s = Math.sin(b.heading);
  const dx = px - b.x;
  const dy = py - b.y;
  let t = dx * c + dy * s;
  if (t > half) t = half;
  else if (t < -half) t = -half;
  return Math.hypot(dx - t * c, dy - t * s);
}

/** Clear space between two bodies in tiles; below 0 they stand in one another. */
export function gapBetween(a: Lying, b: Lying): number {
  const ha = Math.max(0, (a.length - a.breadth) / 2);
  const hb = Math.max(0, (b.length - b.breadth) / 2);
  let least = fromSpine(a.x, a.y, b, hb);
  if (ha > 0.02) {
    const c = Math.cos(a.heading) * ha;
    const s = Math.sin(a.heading) * ha;
    least = Math.min(least, fromSpine(a.x + c, a.y + s, b, hb), fromSpine(a.x - c, a.y - s, b, hb));
  }
  return least - (a.breadth + b.breadth) / 2;
}
