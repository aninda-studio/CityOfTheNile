// SPDX-License-Identifier: GPL-3.0-or-later
//
// Marks drawn over the map for the player's hand: the ghost of what is about to be built or painted,
// the outline of the selected building and the ring that points at a tile. They sit on any ground,
// light or dark, wet or dry, so each is a dark line and a light line together; and "allowed" differs
// from "refused" in shape (a solid line against a broken one, a clear tile against a crossed one), not
// only in colour.
import type { Ctx2D } from '../art';
import type { MapState } from '../core/types';
import type { ViewTransform } from './camera';

const DARK = 'rgba(20,14,10,0.9)';
const LIGHT = '#ffffff';
const GOLD = '#ffd75e';
const OK_TINT = 'rgba(96,214,130,0.36)';
const BAD_TINT = 'rgba(226,58,44,0.5)';
const BAD_LINE = '#ffe3dc';

/** Width of the light line of an outline at this tile size; the dark line behind it is wider. */
function lineFor(px: number): number {
  return Math.max(2, Math.round(px / 14));
}

/** Tints one tile as allowed or refused. Refused tiles are crossed as well: see `crossTile`. */
export function tintTile(c: Ctx2D, x: number, y: number, px: number, ok: boolean): void {
  c.fillStyle = ok ? OK_TINT : BAD_TINT;
  c.fillRect(x, y, px, px);
}

/** The crosses of refused tiles, drawn after everything else so that nothing hides them. */
export function crossTile(c: Ctx2D, x: number, y: number, px: number): void {
  const inset = px * 0.24;
  const lw = lineFor(px);
  c.beginPath();
  c.moveTo(x + inset, y + inset);
  c.lineTo(x + px - inset, y + px - inset);
  c.moveTo(x + px - inset, y + inset);
  c.lineTo(x + inset, y + px - inset);
  c.lineCap = 'round';
  c.lineWidth = lw + 2;
  c.strokeStyle = DARK;
  c.stroke();
  c.lineWidth = lw;
  c.strokeStyle = BAD_LINE;
  c.stroke();
}

/**
 * A rectangle's outline as a dark line with a light one inside it. `dash` breaks the light line (in
 * pixels; 0 for solid) and `offset` slides the breaks along.
 */
export function outlineRect(
  c: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  px: number,
  colour: string,
  dash: number,
  offset: number,
): void {
  const lw = lineFor(px);
  c.lineJoin = 'miter';
  c.lineCap = 'butt';
  c.lineWidth = lw + 4;
  c.strokeStyle = DARK;
  c.strokeRect(x, y, w, h);
  c.lineWidth = lw;
  c.strokeStyle = colour;
  if (dash > 0) {
    c.setLineDash(setDash(dash));
    c.lineDashOffset = offset;
  }
  c.strokeRect(x, y, w, h);
  if (dash > 0) {
    c.setLineDash(NO_DASH);
    c.lineDashOffset = 0;
  }
}

// One dash array is kept and rewritten, so that an outline does not make a new array every frame.
const DASHES: number[] = [0, 0];
const NO_DASH: number[] = [];
function setDash(dash: number): number[] {
  DASHES[0] = dash;
  DASHES[1] = dash * 0.7;
  return DASHES;
}

/** The outline of a building's footprint while it is being placed: solid if allowed, broken if not. */
export function outlineGhost(
  c: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  px: number,
  ok: boolean,
): void {
  outlineRect(c, x, y, w, h, px, LIGHT, ok ? 0 : Math.max(4, px * 0.3), 0);
}

/** The selected building: a gold line whose breaks walk slowly round it (they stand still if asked). */
export function outlineSelected(
  c: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  px: number,
  timeMs: number,
  reducedMotion: boolean,
): void {
  const dash = Math.max(6, px * 0.4);
  const offset = reducedMotion ? 0 : -((timeMs / 60) % (dash * 1.7));
  const grow = Math.max(2, Math.round(px * 0.06));
  outlineRect(c, x - grow, y - grow, w + grow * 2, h + grow * 2, px, GOLD, dash, offset);
}

/** A ring that swells and fades over the tile at (x, y): "look here". Steady under reduced motion. */
export function markRing(
  c: Ctx2D,
  x: number,
  y: number,
  px: number,
  timeMs: number,
  reducedMotion: boolean,
): void {
  const beat = reducedMotion ? 0.35 : (timeMs % 1100) / 1100;
  const cx = x + px / 2;
  const cy = y + px / 2;
  const lw = lineFor(px);
  ring(c, cx, cy, px * 0.62, lw, 1);
  // The second ring travels outwards and thins away, then starts again.
  ring(c, cx, cy, px * (0.62 + 0.75 * beat), lw, reducedMotion ? 0.6 : 1 - beat);
}

function ring(c: Ctx2D, cx: number, cy: number, r: number, lw: number, alpha: number): void {
  if (alpha <= 0.02) return;
  c.globalAlpha = alpha;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.lineWidth = lw + 3;
  c.strokeStyle = DARK;
  c.stroke();
  c.lineWidth = lw;
  c.strokeStyle = GOLD;
  c.stroke();
  c.globalAlpha = 1;
}

/** Tints and crosses for a paint ghost: every tile about to be painted, allowed or refused. */
export function drawPaintGhost(
  c: Ctx2D,
  map: MapState,
  view: ViewTransform,
  tiles: readonly number[],
  ok: readonly boolean[],
): void {
  const px = view.tilePx;
  const lw = Math.max(1, Math.round(px / 20));
  for (let k = 0; k < tiles.length; k++) {
    const i = tiles[k] ?? 0;
    const tx = i % map.w;
    const x = tx * px - view.left;
    const y = ((i - tx) / map.w) * px - view.top;
    const fine = ok[k] === true;
    tintTile(c, x, y, px, fine);
    if (fine) {
      // A light frame just inside the tile, so that painted tiles read as a set on any ground.
      c.lineWidth = lw;
      c.strokeStyle = LIGHT;
      c.strokeRect(x + lw * 1.5, y + lw * 1.5, px - lw * 3, px - lw * 3);
    } else {
      crossTile(c, x, y, px);
    }
  }
}
