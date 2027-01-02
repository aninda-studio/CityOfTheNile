// SPDX-License-Identifier: GPL-3.0-or-later
//
// Straight lines on the map: how near a point lies to one, and whether two of them cross. The rope of a ship, her plank
// and the ways of her crew over the bank keep clear of each other by these.
interface At {
  readonly x: number;
  readonly y: number;
}

/** Tiles between a point and the nearest point of a line from one point to another. */
export function besideLine(a: At, b: At, p: At): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const all = dx * dx + dy * dy;
  const share = all > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / all)) : 0;
  return Math.hypot(p.x - a.x - dx * share, p.y - a.y - dy * share);
}

/** Whether two lines cross, each from one point to another. */
export function doCross(a: At, b: At, c: At, d: At): boolean {
  const side = (p: At, q: At, r: At): number =>
    Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
}
