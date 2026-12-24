// SPDX-License-Identifier: GPL-3.0-or-later
//
// Off-screen drawing surfaces for cached ground, sprites and patterns.
import type { Ctx2D } from '../art';

export type Surface = OffscreenCanvas | HTMLCanvasElement;

/** A canvas that is never shown, at least one pixel in each direction. */
export function makeSurface(width: number, height: number): Surface {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}

/**
 * The drawing context of a surface. `opaque` surfaces have no transparency, which lets the browser copy
 * them to the screen without blending; use it only where every pixel will be painted.
 */
export function contextOf(surface: Surface, opaque = false): Ctx2D {
  // Both kinds of canvas take the same arguments here; the cast only picks one of the two signatures.
  const c = (surface as HTMLCanvasElement).getContext('2d', { alpha: !opaque });
  if (!c) throw new Error('This device cannot give a 2D drawing surface.');
  return c;
}

/** Gives a surface's memory back at once rather than when the collector next runs. */
export function releaseSurface(surface: Surface): void {
  surface.width = 0;
  surface.height = 0;
}
