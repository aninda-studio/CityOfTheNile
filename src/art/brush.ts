// SPDX-License-Identifier: GPL-3.0-or-later
//
// Small drawing helpers shared by all art code. Sizes are given as fractions of a tile so that a
// drawing looks the same at every zoom.
import { PAL } from './palette';

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Outline width for a given tile size: firm at phone sizes, never hairline, never heavy. */
export function lineW(tile: number): number {
  return Math.max(1, Math.round(tile / 24));
}

/** Stateless noise in [0, 1) for visual variety (same inputs, same value). */
export function vary(a: number, b = 0, c = 0): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Filled shape with the house outline. Call after building a path. */
export function fillInk(c: Ctx2D, fill: string, tile: number, ink: string = PAL.ink): void {
  c.fillStyle = fill;
  c.fill();
  c.lineWidth = lineW(tile);
  c.lineJoin = 'round';
  c.strokeStyle = ink;
  c.stroke();
}

/** Outlined rectangle. */
export function box(
  c: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  tile: number,
  ink: string = PAL.ink,
): void {
  c.beginPath();
  c.rect(x, y, w, h);
  fillInk(c, fill, tile, ink);
}

/** Outlined polygon from a flat list of x, y pairs. */
export function poly(
  c: Ctx2D,
  pts: readonly number[],
  fill: string,
  tile: number,
  ink: string = PAL.ink,
): void {
  c.beginPath();
  c.moveTo(pts[0] ?? 0, pts[1] ?? 0);
  for (let i = 2; i + 1 < pts.length; i += 2) c.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
  c.closePath();
  fillInk(c, fill, tile, ink);
}

/** Outlined ellipse. */
export function oval(
  c: Ctx2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: string,
  tile: number,
  ink: string = PAL.ink,
): void {
  c.beginPath();
  c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  fillInk(c, fill, tile, ink);
}

/** A line in the outline colour (door jambs, beams, cracks). */
export function stroke(
  c: Ctx2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tile: number,
  colour: string = PAL.ink,
  width = 1,
): void {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.lineWidth = lineW(tile) * width;
  c.lineCap = 'round';
  c.strokeStyle = colour;
  c.stroke();
}

/** Soft ground shadow to the south-east of a standing thing (light comes from the upper left). */
export function groundShadow(c: Ctx2D, x: number, y: number, w: number, h: number): void {
  c.fillStyle = PAL.shade;
  c.beginPath();
  c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  c.fill();
}
