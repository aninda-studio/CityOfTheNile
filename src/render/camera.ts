// SPDX-License-Identifier: GPL-3.0-or-later
//
// Camera maths for the map renderer: plain functions over numbers, so that they can be tested without
// a canvas. Screen positions handed in and out are CSS pixels relative to the canvas; inside, everything
// is worked out in device pixels so that tiles always land on whole pixels.
//
// The zoom the player asks for (camera.zoom) is continuous, but the picture is drawn at the nearest
// zoom whose tile is a whole number of device pixels. Art drawn at a fractional tile size shows hairline
// gaps between tiles and cached drawings would have to be resampled; one device pixel per tile is a
// step too small to notice while pinching. Every conversion below uses that snapped size, so picking
// always matches the picture.
import { type Camera, TILE, ZOOM_MAX, ZOOM_MIN } from './types';

/** Device pixel ratios above this cost fill rate for no visible gain on a phone. */
export const DPR_MAX = 2;

/** World pixels of empty surround the camera may show beyond each edge of the map. */
export const EDGE_MARGIN = TILE * 1.5;

/** Smallest tile the renderer will draw, in device pixels. */
const TILE_PX_MIN = 4;

export interface Viewport {
  /** Canvas size in CSS pixels. */
  cssW: number;
  cssH: number;
  /** Device pixels per CSS pixel used for the backing store (already capped). */
  dpr: number;
  /** Backing store size in device pixels. */
  pxW: number;
  pxH: number;
  /** How many of the points across that the device could show the canvas has: 1, or less where it was made coarser. */
  share: number;
}

/** Where the map sits on the canvas this frame, in whole device pixels. */
export interface ViewTransform {
  /** Side of one tile in device pixels. */
  tilePx: number;
  /** Tile (tx, ty) has its north-west corner at (tx * tilePx - left, ty * tilePx - top). */
  left: number;
  top: number;
}

/** A block of tiles: x0..x1-1 by y0..y1-1. Empty when x1 <= x0 or y1 <= y0. */
export interface TileRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function capDpr(dpr: number): number {
  if (!(dpr > 0)) return 1;
  return Math.min(DPR_MAX, Math.max(1, dpr));
}

export function clampZoom(zoom: number): number {
  if (!(zoom > 0)) return ZOOM_MIN;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

/** `most`: more device pixels than this for one of the page's are not used, though the screen may have them. */
export function makeViewport(cssW: number, cssH: number, dpr: number, most = DPR_MAX): Viewport {
  const full = capDpr(dpr);
  const d = Math.min(full, most);
  return {
    cssW: Math.max(0, cssW),
    cssH: Math.max(0, cssH),
    dpr: d,
    pxW: Math.max(0, Math.round(cssW * d)),
    pxH: Math.max(0, Math.round(cssH * d)),
    share: d / full,
  };
}

/** Side of a tile in device pixels at this zoom: always a whole number. */
export function tilePxFor(zoom: number, dpr: number): number {
  return Math.max(TILE_PX_MIN, Math.round(TILE * clampZoom(zoom) * dpr));
}

/** Device pixels per world pixel actually drawn at this zoom. */
function scaleFor(zoom: number, dpr: number): number {
  return tilePxFor(zoom, dpr) / TILE;
}

/** Fills `out` with this frame's placement of the map on the canvas. */
export function viewTransform(cam: Camera, vp: Viewport, out: ViewTransform): ViewTransform {
  const tilePx = tilePxFor(cam.zoom, vp.dpr);
  const scale = tilePx / TILE;
  out.tilePx = tilePx;
  out.left = Math.round(cam.x * scale - vp.pxW / 2);
  out.top = Math.round(cam.y * scale - vp.pxH / 2);
  return out;
}

const scratch: ViewTransform = { tilePx: TILE, left: 0, top: 0 };

/** Tile under a point given in CSS pixels; may lie off the map. */
export function tileAtPoint(cam: Camera, vp: Viewport, sx: number, sy: number): { x: number; y: number } {
  const v = viewTransform(cam, vp, scratch);
  return {
    x: Math.floor((sx * vp.dpr + v.left) / v.tilePx),
    y: Math.floor((sy * vp.dpr + v.top) / v.tilePx),
  };
}

/** Centre of a tile in CSS pixels. */
export function screenOfTile(cam: Camera, vp: Viewport, tx: number, ty: number): { x: number; y: number } {
  const v = viewTransform(cam, vp, scratch);
  return {
    x: ((tx + 0.5) * v.tilePx - v.left) / vp.dpr,
    y: ((ty + 0.5) * v.tilePx - v.top) / vp.dpr,
  };
}

/**
 * Moves the map with the finger: after the call, what was under a point is `dxCss`, `dyCss` further
 * right and down on the screen.
 */
export function panCamera(cam: Camera, vp: Viewport, dxCss: number, dyCss: number): void {
  const scale = scaleFor(cam.zoom, vp.dpr);
  cam.x -= (dxCss * vp.dpr) / scale;
  cam.y -= (dyCss * vp.dpr) / scale;
}

/** Zooms by `factor`, keeping the world point under (sx, sy) where it is on the screen. */
export function zoomCameraAt(cam: Camera, vp: Viewport, sx: number, sy: number, factor: number): void {
  if (!(factor > 0)) return;
  const before = scaleFor(cam.zoom, vp.dpr);
  const offX = sx * vp.dpr - vp.pxW / 2;
  const offY = sy * vp.dpr - vp.pxH / 2;
  const worldX = cam.x + offX / before;
  const worldY = cam.y + offY / before;
  // The unsnapped zoom is kept, so that many small pinch steps add up instead of each being rounded away.
  cam.zoom = clampZoom(cam.zoom * factor);
  const after = scaleFor(cam.zoom, vp.dpr);
  cam.x = worldX - offX / after;
  cam.y = worldY - offY / after;
}

export function centreCameraOn(cam: Camera, tx: number, ty: number): void {
  cam.x = (tx + 0.5) * TILE;
  cam.y = (ty + 0.5) * TILE;
}

function clampAxis(value: number, halfView: number, size: number): number {
  const lo = halfView - EDGE_MARGIN;
  const hi = size - halfView + EDGE_MARGIN;
  // A map narrower than the view cannot be scrolled sensibly: hold it in the middle.
  if (lo >= hi) return size / 2;
  return Math.min(hi, Math.max(lo, value));
}

/** Keeps the zoom in range and the view within a small margin of a map of `mapW` by `mapH` tiles. */
export function clampCamera(cam: Camera, vp: Viewport, mapW: number, mapH: number): void {
  cam.zoom = clampZoom(cam.zoom);
  if (!Number.isFinite(cam.x)) cam.x = 0;
  if (!Number.isFinite(cam.y)) cam.y = 0;
  const scale = scaleFor(cam.zoom, vp.dpr);
  cam.x = clampAxis(cam.x, vp.pxW / (2 * scale), mapW * TILE);
  cam.y = clampAxis(cam.y, vp.pxH / (2 * scale), mapH * TILE);
}

/** Fills `out` with the tiles of a `mapW` by `mapH` map that are at least partly on the canvas. */
export function visibleTiles(
  view: ViewTransform,
  vp: Viewport,
  mapW: number,
  mapH: number,
  out: TileRect,
): TileRect {
  const px = view.tilePx;
  out.x0 = Math.max(0, Math.floor(view.left / px));
  out.y0 = Math.max(0, Math.floor(view.top / px));
  out.x1 = Math.min(mapW, Math.ceil((view.left + vp.pxW) / px));
  out.y1 = Math.min(mapH, Math.ceil((view.top + vp.pxH) / px));
  if (out.x1 < out.x0) out.x1 = out.x0;
  if (out.y1 < out.y0) out.y1 = out.y0;
  return out;
}

/** The tile size at which cached drawings should be made this frame; see `chooseBuildPx`. */
export interface ZoomRest {
  /** Tile size the caches were last told to build at; 0 before the first frame. */
  buildPx: number;
  /** Tile size drawn last frame. */
  lastPx: number;
  /** Clock time at which the tile size last changed. */
  changedAt: number;
}

/** How long the zoom must hold still before caches are rebuilt at the exact size. */
export const ZOOM_REST_MS = 140;

/** While a pinch is under way, caches are kept until the picture is this far from their size. */
const STRETCH_MAX = 1.6;
const SHRINK_MIN = 0.6;

/**
 * Cached drawings are made at one tile size and stretched while the zoom is moving. Rebuilding them at
 * every size a pinch passes through would waste the frame, so the size is held until the zoom rests or
 * has drifted so far that stretching would look poor.
 */
export function chooseBuildPx(rest: ZoomRest, tilePx: number, nowMs: number): number {
  if (tilePx !== rest.lastPx) {
    rest.lastPx = tilePx;
    rest.changedAt = nowMs;
  }
  if (rest.buildPx === 0) {
    rest.buildPx = tilePx;
  } else if (rest.buildPx !== tilePx) {
    const stretch = tilePx / rest.buildPx;
    const settled = nowMs - rest.changedAt >= ZOOM_REST_MS;
    if (settled || stretch > STRETCH_MAX || stretch < SHRINK_MIN) rest.buildPx = tilePx;
  }
  return rest.buildPx;
}
