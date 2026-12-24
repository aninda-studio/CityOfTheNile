// SPDX-License-Identifier: GPL-3.0-or-later
//
// Lines that run from tile to tile: roads, dikes, canals and the cords of planned earthworks. Each tile
// contributes its piece of the centre line, from the middle of the tile to the middle of every side
// across which the line continues. Stroking all the pieces of a network in one go, with a wide brush,
// gives one joined shape with no seam at the tile edges, whatever block of tiles is being drawn.
import { Feature, type MapState, Terrain } from '../core/types';
import { vary } from './brush';

/** Tells whether the line continues onto tile (x, y). */
export type JoinTest = (x: number, y: number) => boolean;

// Sides are numbered clockwise from the north: 0 north, 1 east, 2 south, 3 west.
const DX: readonly number[] = [0, 1, 0, -1];
const DY: readonly number[] = [-1, 0, 1, 0];

/** Offset of the tile across side k. */
export function sideDx(k: number): number {
  return DX[k & 3] ?? 0;
}

export function sideDy(k: number): number {
  return DY[k & 3] ?? 0;
}

/** Bit k is set when the line continues across side k of tile (x, y). */
export function joinMask(joins: JoinTest, x: number, y: number): number {
  let mask = 0;
  for (let k = 0; k < 4; k++) {
    if (joins(x + sideDx(k), y + sideDy(k))) mask |= 1 << k;
  }
  return mask;
}

/** True for the four masks that join exactly two sides at a right angle. */
export function isBend(mask: number): boolean {
  return mask === 3 || mask === 6 || mask === 12 || mask === 9;
}

/**
 * How far the line crosses side k away from the side's middle, as a fraction of a tile. The crossing
 * point belongs to two tiles, so it is derived from the edge itself: both tiles get the same answer.
 */
function sideShift(x: number, y: number, k: number, wobble: number): number {
  if (wobble === 0) return 0;
  const q = k & 3;
  if (q === 1) return (vary(x, y, 201) - 0.5) * wobble;
  if (q === 3) return (vary(x - 1, y, 201) - 0.5) * wobble;
  if (q === 2) return (vary(x, y, 202) - 0.5) * wobble;
  return (vary(x, y - 1, 202) - 0.5) * wobble;
}

/** Where the line crosses side k of the tile whose top-left pixel is (x0, y0). */
export function sideX(x: number, y: number, k: number, x0: number, s: number, wobble: number): number {
  const q = k & 3;
  if (q === 1) return x0 + s;
  if (q === 3) return x0;
  return x0 + (0.5 + sideShift(x, y, k, wobble)) * s;
}

export function sideY(x: number, y: number, k: number, y0: number, s: number, wobble: number): number {
  const q = k & 3;
  if (q === 0) return y0;
  if (q === 2) return y0 + s;
  return y0 + (0.5 + sideShift(x, y, k, wobble)) * s;
}

/** The point inside the tile where its pieces meet: the middle, moved a little for a trodden look. */
export function middleX(x: number, y: number, x0: number, s: number, wobble: number): number {
  return x0 + (0.5 + (vary(x, y, 203) - 0.5) * wobble * 0.8) * s;
}

export function middleY(x: number, y: number, y0: number, s: number, wobble: number): number {
  return y0 + (0.5 + (vary(x, y, 204) - 0.5) * wobble * 0.8) * s;
}

/**
 * Adds tile (x, y)'s piece of a network's centre line to the current path. `wobble` (a fraction of a
 * tile) lets a line wander; `reach` below 1 draws only that share of each arm, starting from the tile's
 * edge, which leaves a gap in the middle (a breach).
 */
export function traceJoins(
  c: CanvasPath,
  mask: number,
  x: number,
  y: number,
  x0: number,
  y0: number,
  s: number,
  wobble: number,
  reach = 1,
): void {
  const mx = middleX(x, y, x0, s, wobble);
  const my = middleY(x, y, y0, s, wobble);
  if (mask === 0) {
    // A lone tile: a stroke of almost no length, which a round brush turns into a spot.
    if (reach >= 1) {
      c.moveTo(mx - s * 0.04, my);
      c.lineTo(mx + s * 0.04, my);
    }
    return;
  }
  if (reach >= 1 && isBend(mask)) {
    // A corner is one sweep from side to side, so that the line turns without an elbow.
    let first = -1;
    for (let k = 0; k < 4; k++) {
      if (!((mask >> k) & 1)) continue;
      const ex = sideX(x, y, k, x0, s, wobble);
      const ey = sideY(x, y, k, y0, s, wobble);
      if (first < 0) {
        c.moveTo(ex, ey);
        first = k;
      } else c.quadraticCurveTo(mx, my, ex, ey);
    }
    return;
  }
  for (let k = 0; k < 4; k++) {
    if (!((mask >> k) & 1)) continue;
    const ex = sideX(x, y, k, x0, s, wobble);
    const ey = sideY(x, y, k, y0, s, wobble);
    c.moveTo(ex, ey);
    c.lineTo(ex + (mx - ex) * reach, ey + (my - ey) * reach);
  }
}

/**
 * Adds tile (x, y)'s piece of a trodden track: like `traceJoins`, but in curves. The track crosses
 * every tile edge at a right angle, so the pieces of neighbouring tiles meet without a kink, and it
 * swings through the tile between them the way a path worn by feet does.
 */
export function traceTrack(
  c: CanvasPath,
  mask: number,
  x: number,
  y: number,
  x0: number,
  y0: number,
  s: number,
  wobble: number,
): void {
  const sides: number[] = [];
  for (let k = 0; k < 4; k++) {
    if ((mask >> k) & 1) sides.push(k);
  }
  if (sides.length === 0) {
    traceJoins(c, 0, x, y, x0, y0, s, wobble);
    return;
  }
  const ex = (k: number): number => sideX(x, y, k, x0, s, wobble);
  const ey = (k: number): number => sideY(x, y, k, y0, s, wobble);
  const [a, b] = sides;
  if (sides.length === 2 && a !== undefined && b !== undefined) {
    // One sweep from side to side, leaving each of them squarely.
    const pull = s * 0.36;
    c.moveTo(ex(a), ey(a));
    c.bezierCurveTo(
      ex(a) - sideDx(a) * pull,
      ey(a) - sideDy(a) * pull,
      ex(b) - sideDx(b) * pull,
      ey(b) - sideDy(b) * pull,
      ex(b),
      ey(b),
    );
    return;
  }
  const mx = middleX(x, y, x0, s, wobble);
  const my = middleY(x, y, y0, s, wobble);
  for (const k of sides) {
    c.moveTo(ex(k), ey(k));
    c.quadraticCurveTo(ex(k) - sideDx(k) * s * 0.3, ey(k) - sideDy(k) * s * 0.3, mx, my);
  }
}

/**
 * Adds the outline of a strip of half-width `hw` that follows the joins of one tile: two parallel lines
 * along every arm and a closing line on each side that has none. This is the cord stretched round the
 * ground of a planned dike or canal.
 */
export function traceStripOutline(
  c: CanvasPath,
  mask: number,
  x0: number,
  y0: number,
  s: number,
  hw: number,
): void {
  const mx = x0 + s / 2;
  const my = y0 + s / 2;
  for (let k = 0; k < 4; k++) {
    // (ax, ay) points out through side k; (bx, by) runs along it.
    const ax = sideDx(k);
    const ay = sideDy(k);
    const bx = -ay;
    const by = ax;
    if ((mask >> k) & 1) {
      for (const side of [-1, 1]) {
        c.moveTo(mx + ax * hw + bx * hw * side, my + ay * hw + by * hw * side);
        c.lineTo(mx + (ax * s) / 2 + bx * hw * side, my + (ay * s) / 2 + by * hw * side);
      }
    } else {
      c.moveTo(mx + ax * hw - bx * hw, my + ay * hw - by * hw);
      c.lineTo(mx + ax * hw + bx * hw, my + ay * hw + by * hw);
    }
  }
}

/** A canal continues into other canal tiles and opens into the river. */
export function canalJoins(map: MapState): JoinTest {
  return (x, y) => {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
    const i = y * map.w + x;
    return map.feature[i] === Feature.Canal || map.terrain[i] === Terrain.Water;
  };
}

/** Width of a canal's bed, and so of its water, as a fraction of a tile; the water layer needs it too. */
export const CANAL_WATER = 0.3;

/**
 * The bed lies a little to the south-east of the cut's centre line, which leaves the north and west
 * walls showing in shade. Fractions of a tile.
 */
export const CANAL_BED_DX = 0.03;
export const CANAL_BED_DY = 0.04;
