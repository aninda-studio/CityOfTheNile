// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  capDpr,
  centreCameraOn,
  chooseBuildPx,
  clampCamera,
  EDGE_MARGIN,
  makeViewport,
  panCamera,
  screenOfTile,
  tileAtPoint,
  tilePxFor,
  viewTransform,
  visibleTiles,
  ZOOM_REST_MS,
  type ZoomRest,
  zoomCameraAt,
} from '../../../src/render/camera';
import { type Camera, TILE, ZOOM_MAX, ZOOM_MIN } from '../../../src/render/types';

const ZOOMS = [ZOOM_MIN, 0.61, 0.8, 1, 1.37, 2, ZOOM_MAX];
const RATIOS = [1, 1.5, 2, 2.75];

/** A phone held upright, as in the frame-time target. */
const phone = (dpr = 2) => makeViewport(412, 915, dpr);

describe('viewport', () => {
  it('caps the device pixel ratio at 2 and never goes below 1', () => {
    expect(capDpr(3.5)).toBe(2);
    expect(capDpr(2)).toBe(2);
    expect(capDpr(1.25)).toBe(1.25);
    expect(capDpr(0.5)).toBe(1);
    expect(capDpr(Number.NaN)).toBe(1);
    expect(makeViewport(412, 915, 3)).toMatchObject({ dpr: 2, pxW: 824, pxH: 1830, share: 1 });
  });

  it('can be held to fewer points than the screen has, and says how many are left', () => {
    expect(makeViewport(412, 915, 3, 1)).toMatchObject({ dpr: 1, pxW: 412, pxH: 915, share: 0.5 });
    expect(makeViewport(412, 915, 1.5, 1).share).toBeCloseTo(1 / 1.5);
    expect(makeViewport(1440, 900, 1, 1)).toMatchObject({ dpr: 1, share: 1 });
  });

  it('draws tiles a whole number of device pixels wide at every zoom', () => {
    for (const dpr of RATIOS) {
      for (let zoom = ZOOM_MIN; zoom <= ZOOM_MAX; zoom += 0.013) {
        const px = tilePxFor(zoom, capDpr(dpr));
        expect(Number.isInteger(px)).toBe(true);
        expect(px).toBeGreaterThanOrEqual(4);
      }
    }
  });
});

describe('picking', () => {
  it('tileAt undoes screenOf at several zooms, ratios and camera positions', () => {
    for (const dpr of RATIOS) {
      const vp = phone(dpr);
      for (const zoom of ZOOMS) {
        for (const [cx, cy] of [
          [0, 0],
          [733.3, 1201.7],
          [48 * TILE, 64 * TILE],
        ] as const) {
          const cam: Camera = { x: cx, y: cy, zoom };
          for (const [tx, ty] of [
            [0, 0],
            [7, 3],
            [23, 37],
            [47, 63],
            [-2, 70],
          ] as const) {
            const p = screenOfTile(cam, vp, tx, ty);
            expect(tileAtPoint(cam, vp, p.x, p.y)).toEqual({ x: tx, y: ty });
          }
        }
      }
    }
  });

  it('puts the centred tile in the middle of the view', () => {
    const vp = phone();
    const cam: Camera = { x: 0, y: 0, zoom: 1 };
    centreCameraOn(cam, 20, 30);
    const p = screenOfTile(cam, vp, 20, 30);
    expect(p.x).toBeCloseTo(206, 0);
    expect(p.y).toBeCloseTo(457.5, 0);
    expect(tileAtPoint(cam, vp, 206, 457)).toEqual({ x: 20, y: 30 });
  });

  it('matches the picture: a tile starts where the view transform says it is drawn', () => {
    const vp = phone();
    const cam: Camera = { x: 500.4, y: 900.9, zoom: 1.3 };
    const view = viewTransform(cam, vp, { tilePx: 0, left: 0, top: 0 });
    // The device pixel at the north-west corner of tile (9, 14), and the one just before it.
    const sx = (9 * view.tilePx - view.left) / vp.dpr;
    const sy = (14 * view.tilePx - view.top) / vp.dpr;
    expect(tileAtPoint(cam, vp, sx, sy)).toEqual({ x: 9, y: 14 });
    expect(tileAtPoint(cam, vp, sx - 1 / vp.dpr, sy - 1 / vp.dpr)).toEqual({ x: 8, y: 13 });
  });
});

describe('moving the camera', () => {
  it('panning carries the map with the finger', () => {
    for (const zoom of ZOOMS) {
      const vp = phone();
      const cam: Camera = { x: 800, y: 900, zoom };
      const before = screenOfTile(cam, vp, 20, 20);
      panCamera(cam, vp, 37, -52);
      const after = screenOfTile(cam, vp, 20, 20);
      expect(after.x - before.x).toBeCloseTo(37, 0);
      expect(after.y - before.y).toBeCloseTo(-52, 0);
    }
  });

  it('zooming keeps the point under the fingers where it is', () => {
    const vp = phone();
    for (const factor of [1.07, 0.93, 1.9, 0.4]) {
      const cam: Camera = { x: 700, y: 1100, zoom: 1 };
      const finger = { x: 300, y: 200 };
      const tile = tileAtPoint(cam, vp, finger.x, finger.y);
      const before = screenOfTile(cam, vp, tile.x, tile.y);
      zoomCameraAt(cam, vp, finger.x, finger.y, factor);
      const after = screenOfTile(cam, vp, tile.x, tile.y);
      // The tile's centre moves only as far as it lay from the finger, scaled; the finger's tile stays.
      expect(tileAtPoint(cam, vp, finger.x, finger.y)).toEqual(tile);
      expect(Math.abs(after.x - finger.x)).toBeLessThanOrEqual(Math.abs(before.x - finger.x) * 2 + 1);
    }
  });

  it('adds up many small pinch steps instead of rounding each away', () => {
    const vp = phone();
    const cam: Camera = { x: 700, y: 1100, zoom: 1 };
    for (let i = 0; i < 100; i++) zoomCameraAt(cam, vp, 200, 400, 1.004);
    expect(cam.zoom).toBeCloseTo(1.004 ** 100, 5);
  });

  it('keeps the zoom inside its range and ignores nonsense factors', () => {
    const vp = phone();
    const cam: Camera = { x: 0, y: 0, zoom: 1 };
    zoomCameraAt(cam, vp, 0, 0, 100);
    expect(cam.zoom).toBe(ZOOM_MAX);
    zoomCameraAt(cam, vp, 0, 0, 0.0001);
    expect(cam.zoom).toBe(ZOOM_MIN);
    zoomCameraAt(cam, vp, 0, 0, -3);
    zoomCameraAt(cam, vp, 0, 0, Number.NaN);
    expect(cam.zoom).toBe(ZOOM_MIN);
  });
});

describe('clamping', () => {
  it('never shows more than the margin beyond any edge of the map', () => {
    for (const zoom of ZOOMS) {
      const vp = phone();
      const scale = tilePxFor(zoom, vp.dpr) / TILE;
      const halfW = vp.pxW / (2 * scale);
      const halfH = vp.pxH / (2 * scale);
      for (const [x, y] of [
        [-1e6, -1e6],
        [1e6, 1e6],
        [-50, 1e6],
      ] as const) {
        const cam: Camera = { x, y, zoom };
        clampCamera(cam, vp, 96, 128);
        expect(cam.x - halfW).toBeGreaterThanOrEqual(-EDGE_MARGIN - 1e-6);
        expect(cam.y - halfH).toBeGreaterThanOrEqual(-EDGE_MARGIN - 1e-6);
        expect(cam.x + halfW).toBeLessThanOrEqual(96 * TILE + EDGE_MARGIN + 1e-6);
        expect(cam.y + halfH).toBeLessThanOrEqual(128 * TILE + EDGE_MARGIN + 1e-6);
      }
    }
  });

  it('leaves a camera that is already inside alone', () => {
    const cam: Camera = { x: 1500, y: 2000, zoom: 1.2 };
    clampCamera(cam, phone(), 96, 128);
    expect(cam).toEqual({ x: 1500, y: 2000, zoom: 1.2 });
  });

  it('centres a map smaller than the view, on each axis by itself', () => {
    const cam: Camera = { x: 9999, y: 9999, zoom: 1 };
    clampCamera(cam, phone(), 4, 6);
    expect(cam.x).toBe(2 * TILE);
    expect(cam.y).toBe(3 * TILE);
    // Narrower than the view but taller: centred across, clamped down.
    const tall: Camera = { x: 0, y: 1e6, zoom: 1 };
    clampCamera(tall, phone(), 4, 200);
    expect(tall.x).toBe(2 * TILE);
    expect(tall.y).toBeLessThan(200 * TILE);
  });

  it('repairs a broken camera', () => {
    const cam: Camera = { x: Number.NaN, y: Number.POSITIVE_INFINITY, zoom: Number.NaN };
    clampCamera(cam, phone(), 48, 64);
    expect(Number.isFinite(cam.x) && Number.isFinite(cam.y)).toBe(true);
    expect(cam.zoom).toBe(ZOOM_MIN);
  });
});

describe('visible tiles', () => {
  const rect = () => ({ x0: 0, y0: 0, x1: 0, y1: 0 });

  it('covers every tile a corner of the view lands on, and no tile outside the map', () => {
    for (const zoom of ZOOMS) {
      const vp = phone();
      const cam: Camera = { x: 700, y: 1000, zoom };
      const view = viewTransform(cam, vp, { tilePx: 0, left: 0, top: 0 });
      const t = visibleTiles(view, vp, 48, 64, rect());
      const nw = tileAtPoint(cam, vp, 0, 0);
      const se = tileAtPoint(cam, vp, 412 - 0.5, 915 - 0.5);
      expect(t.x0).toBe(Math.max(0, nw.x));
      expect(t.y0).toBe(Math.max(0, nw.y));
      expect(t.x1).toBe(Math.min(48, se.x + 1));
      expect(t.y1).toBe(Math.min(64, se.y + 1));
    }
  });

  it('is empty, not inside out, when the map is out of view', () => {
    const vp = phone();
    const view = viewTransform({ x: -5000, y: -5000, zoom: 1 }, vp, { tilePx: 0, left: 0, top: 0 });
    const t = visibleTiles(view, vp, 48, 64, rect());
    expect(t.x1 - t.x0).toBe(0);
    expect(t.y1 - t.y0).toBe(0);
  });
});

describe('the size caches are built at', () => {
  const fresh = (): ZoomRest => ({ buildPx: 0, lastPx: 0, changedAt: 0 });

  it('holds the old size while the zoom is moving and takes the new one once it rests', () => {
    const rest = fresh();
    expect(chooseBuildPx(rest, 64, 0)).toBe(64);
    expect(chooseBuildPx(rest, 66, 16)).toBe(64);
    expect(chooseBuildPx(rest, 70, 32)).toBe(64);
    expect(chooseBuildPx(rest, 70, 32 + ZOOM_REST_MS - 1)).toBe(64);
    expect(chooseBuildPx(rest, 70, 32 + ZOOM_REST_MS)).toBe(70);
  });

  it('gives up the old size when stretching it would look poor', () => {
    const rest = fresh();
    chooseBuildPx(rest, 64, 0);
    expect(chooseBuildPx(rest, 110, 16)).toBe(110);
    expect(chooseBuildPx(rest, 70, 32)).toBe(110);
    expect(chooseBuildPx(rest, 30, 48)).toBe(30);
  });
});
