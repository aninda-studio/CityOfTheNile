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
 * which turns a small square block into something close to a disc.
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
    if (corner >= 0) {
      traceSoftCorner(c, corner, x0, y0, x1, y1);
      return;
    }
  }
  const r = radius(x0, y0, x1, y1);
  const nw = !n && !w;
  c.moveTo(x0 + (nw ? r : 0), y0);
  if (!n && !e) {
    c.lineTo(x1 - r, y0);
    c.arcTo(x1, y0, x1, y0 + r, r);
  } else c.lineTo(x1, y0);
  if (!e && !s) {
    c.lineTo(x1, y1 - r);
    c.arcTo(x1, y1, x1 - r, y1, r);
  } else c.lineTo(x1, y1);
  if (!s && !w) {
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
 * between neighbouring tiles of the area.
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
    const startTurns =
      !inside(tx + at(NEIGH_DX, k + 3), ty + at(NEIGH_DY, k + 3)) ||
      inside(tx + at(DIAG_DX, k), ty + at(DIAG_DY, k));
    const endRounds = !inside(tx + at(NEIGH_DX, k + 1), ty + at(NEIGH_DY, k + 1));
    const endTurns = endRounds || inside(tx + at(DIAG_DX, k + 1), ty + at(DIAG_DY, k + 1));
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
