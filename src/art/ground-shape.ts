// SPDX-License-Identifier: GPL-3.0-or-later
//
// Rounded outlines for areas made of whole tiles: water against land, rock against sand, flood water
// against dry ground. The map is a grid, but nothing natural on it should show a square corner. A corner
// of an area is rounded off where the area ends on both sides of it, and filled in where the area wraps
// around it, which turns every one-tile step in a bank into a smooth S-curve.
//
// The tracing functions take anything a path can be built on: a drawing context, or a Path2D that is
// kept and filled again on later frames (the water layer does that).
import type { MapState } from '../core/types';
import type { Ctx2D } from './brush';

/** Tells whether tile (x, y) belongs to the area being outlined. */
export type TileTest = (x: number, y: number) => boolean;

// Sides and corners are numbered clockwise from the north-west corner: side k leaves corner k in the
// direction SIDE[k]; the tile across side k is at NEIGH[k]; the tile diagonally across corner k is at DIAG[k].
const SIDE_DX: readonly number[] = [1, 0, -1, 0];
const SIDE_DY: readonly number[] = [0, 1, 0, -1];
const NEIGH_DX: readonly number[] = [0, 1, 0, -1];
const NEIGH_DY: readonly number[] = [-1, 0, 1, 0];
const DIAG_DX: readonly number[] = [-1, 1, 1, -1];
const DIAG_DY: readonly number[] = [-1, -1, 1, 1];

function at(list: readonly number[], k: number): number {
  return list[k & 3] ?? 0;
}

/** Offset of the tile across side k (0 north, 1 east, 2 south, 3 west). */
export function neighbourDx(k: number): number {
  return at(NEIGH_DX, k);
}

export function neighbourDy(k: number): number {
  return at(NEIGH_DY, k);
}

/** Offset of the tile diagonally across corner k (0 north-west, 1 north-east, 2 south-east, 3 south-west). */
export function diagonalDx(k: number): number {
  return at(DIAG_DX, k);
}

export function diagonalDy(k: number): number {
  return at(DIAG_DY, k);
}

function radius(x0: number, y0: number, x1: number, y1: number): number {
  return Math.min(x1 - x0, y1 - y0) / 2;
}

function cornerX(k: number, x0: number, x1: number): number {
  const q = k & 3;
  return q === 0 || q === 3 ? x0 : x1;
}

function cornerY(k: number, y0: number, y1: number): number {
  return (k & 3) < 2 ? y0 : y1;
}

/**
 * Adds the sliver between corner k of a tile and the quarter circle facing it: the piece that fills an
 * inside corner of an area which wraps around this tile.
 */
export function traceCornerPiece(
  c: CanvasPath,
  k: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const r = radius(x0, y0, x1, y1);
  const cx = cornerX(k, x0, x1);
  const cy = cornerY(k, y0, y1);
  c.moveTo(cx, cy);
  c.lineTo(cx + at(SIDE_DX, k) * r, cy + at(SIDE_DY, k) * r);
  c.arcTo(cx, cy, cx - at(SIDE_DX, k + 3) * r, cy - at(SIDE_DY, k + 3) * r, r);
  c.closePath();
}

/** Adds the square that lies under corner k of a tile when that corner is rounded off. */
export function traceCornerPatch(
  c: CanvasPath,
  k: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const r = radius(x0, y0, x1, y1);
  const q = k & 3;
  c.rect(q === 0 || q === 3 ? x0 : x1 - r, q < 2 ? y0 : y1 - r, r, r);
}

/**
 * Tells whether a tile of an area is a free-standing outer corner of it, and which (0 north-west,
 * 1 north-east, 2 south-east, 3 south-west; -1 if it is none). Such a corner has the area on its two
 * other sides and diagonally behind it, and the edge runs straight on from it both ways: it is the
 * corner of a block, not a step of a staircase. It can be rounded with a whole tile's radius.
 */
export function softCorner(inside: TileTest, tx: number, ty: number): number {
  for (let k = 0; k < 4; k++) {
    // The two sides that meet at corner k are sides k + 3 and k.
    if (inside(tx + at(NEIGH_DX, k + 3), ty + at(NEIGH_DY, k + 3))) continue;
    if (inside(tx + at(NEIGH_DX, k), ty + at(NEIGH_DY, k))) continue;
    if (!inside(tx + at(NEIGH_DX, k + 1), ty + at(NEIGH_DY, k + 1))) return -1;
    if (!inside(tx + at(NEIGH_DX, k + 2), ty + at(NEIGH_DY, k + 2))) return -1;
    if (!inside(tx + at(DIAG_DX, k + 2), ty + at(DIAG_DY, k + 2))) return -1;
    // A step of a staircase has the area again diagonally beside the corner; that keeps the small radius.
    if (inside(tx + at(DIAG_DX, k + 3), ty + at(DIAG_DY, k + 3))) return -1;
    if (inside(tx + at(DIAG_DX, k + 1), ty + at(DIAG_DY, k + 1))) return -1;
    return k;
  }
  return -1;
}

/**
 * Adds a tile as a quarter disc a whole tile in radius, centred on the corner opposite corner k: the
 * shape of a free-standing outer corner (see `softCorner`). It meets the straight edges of the tiles
 * on both sides without a kink.
 */
export function traceSoftCorner(
  c: CanvasPath,
  k: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): void {
  const cx = cornerX(k + 2, x0, x1);
  const cy = cornerY(k + 2, y0, y1);
  const start = ((k & 3) - 2) * (Math.PI / 2);
  c.moveTo(cx, cy);
  c.ellipse(cx, cy, x1 - x0, y1 - y0, 0, start, start + Math.PI / 2);
  c.closePath();
}

/**
 * Adds to the current path the part of the area that lies inside the square of tile (tx, ty), whose
 * pixel corners are (x0, y0) and (x1, y1). For a tile of the area that is its square with the outer
 * corners rounded; for a tile outside it, the slivers in corners that the area wraps around. With
 * `soft`, a free-standing outer corner is rounded with a whole tile's radius instead of half a tile's,
 * which turns a small square block into something close to a disc. `square` names outer corners that
 * are to stay square all the same (bit 0 north-west, 1 north-east, 2 south-east, 3 south-west).
 */
export function traceAreaTile(
  c: CanvasPath,
  inside: TileTest,
  tx: number,
  ty: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  soft = false,
  square = 0,
): void {
  const n = inside(tx, ty - 1);
  const e = inside(tx + 1, ty);
  const s = inside(tx, ty + 1);
  const w = inside(tx - 1, ty);
  if (!inside(tx, ty)) {
    // The area wraps round a corner only if the tile diagonally across belongs to it too. Where two
    // tiles of the area merely touch at their corners they stay apart, each with its own rounded corner.
    if (w && n && inside(tx - 1, ty - 1)) traceCornerPiece(c, 0, x0, y0, x1, y1);
    if (n && e && inside(tx + 1, ty - 1)) traceCornerPiece(c, 1, x0, y0, x1, y1);
    if (e && s && inside(tx + 1, ty + 1)) traceCornerPiece(c, 2, x0, y0, x1, y1);
    if (s && w && inside(tx - 1, ty + 1)) traceCornerPiece(c, 3, x0, y0, x1, y1);
    return;
  }
  if (n && e && s && w) {
    c.rect(x0, y0, x1 - x0, y1 - y0);
    return;
  }
  if (soft) {
    const corner = softCorner(inside, tx, ty);
    if (corner >= 0 && (square & (1 << corner)) === 0) {
      traceSoftCorner(c, corner, x0, y0, x1, y1);
      return;
    }
  }
  const r = radius(x0, y0, x1, y1);
  const nw = !n && !w && (square & 1) === 0;
  c.moveTo(x0 + (nw ? r : 0), y0);
  if (!n && !e && (square & 2) === 0) {
    c.lineTo(x1 - r, y0);
    c.arcTo(x1, y0, x1, y0 + r, r);
  } else c.lineTo(x1, y0);
  if (!e && !s && (square & 4) === 0) {
    c.lineTo(x1, y1 - r);
    c.arcTo(x1, y1, x1 - r, y1, r);
  } else c.lineTo(x1, y1);
  if (!s && !w && (square & 8) === 0) {
    c.lineTo(x0 + r, y1);
    c.arcTo(x0, y1, x0, y1 - r, r);
  } else c.lineTo(x0, y1);
  if (nw) {
    c.lineTo(x0, y0 + r);
    c.arcTo(x0, y0, x0 + r, y0, r);
  }
  c.closePath();
}

/**
 * Adds, as open lines for stroking, the part of the area's boundary that runs through the square of
 * tile (tx, ty). Calling it for every tile draws the whole rounded boundary once, with no lines
 * between neighbouring tiles of the area. `square` names outer corners of this tile that stay square,
 * as in `traceAreaTile`.
 */
export function traceAreaEdge(
  c: CanvasPath,
  inside: TileTest,
  tx: number,
  ty: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  square = 0,
): void {
  const r = radius(x0, y0, x1, y1);
  if (!inside(tx, ty)) {
    for (let k = 0; k < 4; k++) {
      const before = inside(tx + at(NEIGH_DX, k + 3), ty + at(NEIGH_DY, k + 3));
      if (!before || !inside(tx + at(NEIGH_DX, k), ty + at(NEIGH_DY, k))) continue;
      if (!inside(tx + at(DIAG_DX, k), ty + at(DIAG_DY, k))) continue;
      const cx = cornerX(k, x0, x1);
      const cy = cornerY(k, y0, y1);
      c.moveTo(cx + at(SIDE_DX, k) * r, cy + at(SIDE_DY, k) * r);
      c.arcTo(cx, cy, cx - at(SIDE_DX, k + 3) * r, cy - at(SIDE_DY, k + 3) * r, r);
    }
    return;
  }
  for (let k = 0; k < 4; k++) {
    if (inside(tx + at(NEIGH_DX, k), ty + at(NEIGH_DY, k))) continue;
    const dx = at(SIDE_DX, k);
    const dy = at(SIDE_DY, k);
    // The line is shortened where the boundary turns: outwards round this tile's own corner, or
    // inwards into the corner of the tile across this side.
    const startOpen = !inside(tx + at(NEIGH_DX, k + 3), ty + at(NEIGH_DY, k + 3));
    const startTurns = startOpen
      ? (square & (1 << k)) === 0
      : inside(tx + at(DIAG_DX, k), ty + at(DIAG_DY, k));
    const endOpen = !inside(tx + at(NEIGH_DX, k + 1), ty + at(NEIGH_DY, k + 1));
    const endRounds = endOpen && (square & (1 << ((k + 1) & 3))) === 0;
    const endTurns = endOpen ? endRounds : inside(tx + at(DIAG_DX, k + 1), ty + at(DIAG_DY, k + 1));
    const sx = cornerX(k, x0, x1) + (startTurns ? dx * r : 0);
    const sy = cornerY(k, y0, y1) + (startTurns ? dy * r : 0);
    const ex = cornerX(k + 1, x0, x1);
    const ey = cornerY(k + 1, y0, y1);
    c.moveTo(sx, sy);
    c.lineTo(ex - (endTurns ? dx * r : 0), ey - (endTurns ? dy * r : 0));
    if (endRounds) c.arcTo(ex, ey, ex + at(SIDE_DX, k + 1) * r, ey + at(SIDE_DY, k + 1) * r, r);
  }
}

/**
 * Adds the part of a disc that lies in one of the three squares outside a rounded corner. The corner is
 * corner m of a tile of the area, at pixel (px, py), and is rounded with radius `rho`; the disc shares
 * the centre of that rounding and is `reach` in radius. `part` chooses the square: 0 the tile across
 * side m, 1 the tile across side m + 3, 2 the tile diagonally across (which a small disc does not
 * reach). Returns whether it added anything.
 */
function traceBandCorner(
  c: CanvasPath,
  m: number,
  px: number,
  py: number,
  rho: number,
  reach: number,
  part: number,
): boolean {
  // U points along the edge towards the tile across side m + 3, V towards the tile across side m; the
  // corner lies rho along each of them from the centre. Angles are measured from U towards V.
  const ux = at(NEIGH_DX, m + 3);
  const uy = at(NEIGH_DY, m + 3);
  const vx = at(NEIGH_DX, m);
  const vy = at(NEIGH_DY, m);
  const cx = px - rho * (ux + vx);
  const cy = py - rho * (uy + vy);
  const turn = ((m & 3) - 2) * (Math.PI / 2);
  // Where the circle crosses the two lines through the corner: `far` if beyond the corner itself.
  const cross = Math.sqrt(Math.max(0, reach * reach - rho * rho));
  const far = cross > rho;
  const low = Math.atan2(Math.min(rho, cross), Math.max(rho, cross));
  const high = Math.PI / 2 - low;
  if (part === 0) {
    c.moveTo(cx + rho * vx, cy + rho * vy);
    if (far) c.lineTo(px, py);
    c.arc(cx, cy, reach, turn + high, turn + Math.PI / 2);
  } else if (part === 1) {
    c.moveTo(cx + rho * ux, cy + rho * uy);
    c.arc(cx, cy, reach, turn, turn + low);
    if (far) c.lineTo(px, py);
  } else {
    if (!far) return false;
    c.moveTo(px, py);
    c.arc(cx, cy, reach, turn + low, turn + high);
  }
  c.closePath();
  return true;
}

/**
 * Adds the part of a band round an area that lies in the square of tile (tx, ty), a tile outside the
 * area: the ground within `depth` pixels of the area's rounded boundary. Calling it for the tiles round
 * an area lays the same band a stroke along the boundary would, but as plain filled pieces, each kept
 * to its own tile: the caller chooses tile by tile where the band may lie and in which colour, and
 * nothing needs clipping. With `soft`, the area's free-standing corners have a whole tile's radius, as
 * in `traceAreaTile`. Returns whether it added anything.
 */
export function traceBandTile(
  c: CanvasPath,
  inside: TileTest,
  tx: number,
  ty: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  depth: number,
  soft = false,
): boolean {
  if (inside(tx, ty)) return false;
  let sides = 0;
  let diags = 0;
  for (let k = 0; k < 4; k++) {
    if (inside(tx + at(NEIGH_DX, k), ty + at(NEIGH_DY, k))) sides |= 1 << k;
    if (inside(tx + at(DIAG_DX, k), ty + at(DIAG_DY, k))) diags |= 1 << k;
  }
  if (sides === 0 && diags === 0) return false;
  const w = x1 - x0;
  const h = y1 - y0;
  const whole = Math.min(w, h);
  const r = whole / 2;
  const on = (mask: number, k: number): boolean => (mask & (1 << (k & 3))) !== 0;
  // The radius with which corner m of the area's tile (dx, dy) away is rounded.
  const radiusOf = (dx: number, dy: number, m: number): number =>
    soft && softCorner(inside, tx + dx, ty + dy) === (m & 3) ? whole : r;
  let drew = false;
  // Corners. Corner j of this tile is shared with the tiles across sides j + 3 and j and the one
  // diagonally across; whichever of them belongs to the area decides what the boundary does here.
  for (let j = 0; j < 4; j++) {
    const a = on(sides, j + 3);
    const b = on(sides, j);
    const g = on(diags, j);
    const px = cornerX(j, x0, x1);
    const py = cornerY(j, y0, y1);
    if (a && b && g) {
      // The area wraps round this corner: the band follows the inside of its quarter circle.
      if (depth >= r) traceCornerPatch(c, j, x0, y0, x1, y1);
      else {
        const ux = at(NEIGH_DX, j + 3);
        const uy = at(NEIGH_DY, j + 3);
        const vx = at(NEIGH_DX, j);
        const vy = at(NEIGH_DY, j);
        const cx = px - r * (ux + vx);
        const cy = py - r * (uy + vy);
        const inner = r - depth;
        const turn = (j - 2) * (Math.PI / 2);
        c.moveTo(cx + inner * ux, cy + inner * uy);
        c.lineTo(cx + r * ux, cy + r * uy);
        c.lineTo(px, py);
        c.lineTo(cx + r * vx, cy + r * vy);
        c.arc(cx, cy, inner, turn + Math.PI / 2, turn, true);
        c.closePath();
      }
      drew = true;
      continue;
    }
    // A rounded outer corner of a neighbour: this tile takes its share of the ring round it.
    if (a && !g) {
      const rho = radiusOf(at(NEIGH_DX, j + 3), at(NEIGH_DY, j + 3), j + 1);
      if (traceBandCorner(c, j + 1, px, py, rho, rho + depth, 0)) drew = true;
    }
    if (b && !g) {
      const rho = radiusOf(at(NEIGH_DX, j), at(NEIGH_DY, j), j + 3);
      if (traceBandCorner(c, j + 3, px, py, rho, rho + depth, 1)) drew = true;
    }
    if (!a && !b && g) {
      const rho = radiusOf(at(DIAG_DX, j), at(DIAG_DY, j), j + 2);
      if (traceBandCorner(c, j + 2, px, py, rho, rho + depth, 2)) drew = true;
    }
  }
  // Straight runs: a strip along each side that has the area beyond it, stopping short of an end where
  // the boundary turns (the corner pieces above take over there).
  for (let q = 0; q < 4; q++) {
    if (!on(sides, q)) continue;
    if (soft) {
      const corner = softCorner(inside, tx + at(NEIGH_DX, q), ty + at(NEIGH_DY, q));
      if (corner === ((q + 2) & 3) || corner === ((q + 3) & 3)) continue;
    }
    const len = q & 1 ? h : w;
    const from = on(diags, q) && !on(sides, q + 3) ? 0 : r;
    const to = on(diags, q + 1) && !on(sides, q + 1) ? len : len - r;
    if (to <= from) continue;
    if (q === 0) c.rect(x0 + from, y0, to - from, depth);
    else if (q === 1) c.rect(x1 - depth, y0 + from, depth, to - from);
    else if (q === 2) c.rect(x1 - to, y1 - depth, to - from, depth);
    else c.rect(x0, y1 - to, depth, to - from);
    drew = true;
  }
  return drew;
}

/**
 * Adds a shallow tongue that bulges out of side k of a tile (0 north, 1 east, 2 south, 3 west): half
 * an ellipse `along` long to either side of the side's middle (moved `shift` along the side) and
 * `depth` deep. Tongues of different depths on neighbouring tiles overlap into one wavy edge, which
 * hides the straight runs of the grid where one kind of ground lies against another.
 */
export function traceSideLobe(
  c: CanvasPath,
  k: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  along: number,
  depth: number,
  shift: number,
): void {
  const q = k & 3;
  const level = q === 0 || q === 2;
  const cx = level ? (x0 + x1) / 2 + shift : q === 1 ? x1 : x0;
  const cy = level ? (q === 0 ? y0 : y1) : (y0 + y1) / 2 + shift;
  const rx = level ? along : depth;
  const ry = level ? depth : along;
  c.moveTo(cx + rx, cy);
  c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

/** Clips to the part of the region that lies on the map, so that nothing spills over either edge. */
export function clipToRegion(
  c: Ctx2D,
  map: MapState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  tile: number,
): void {
  const x0 = Math.max(0, -rx) * tile;
  const y0 = Math.max(0, -ry) * tile;
  const x1 = Math.min(rw, map.w - rx) * tile;
  const y1 = Math.min(rh, map.h - ry) * tile;
  c.beginPath();
  c.rect(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  c.clip();
}
