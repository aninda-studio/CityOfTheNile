// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { createMap } from '../../../src/core/map';
import { CropStage, Feature } from '../../../src/core/types';
import { makeViewport, tilePxFor, viewTransform, visibleTiles } from '../../../src/render/camera';
import {
  CELL_PX_MAX,
  CHUNK_TILES,
  cellSignature,
  cellTilesFor,
  visibleCells,
} from '../../../src/render/chunks';
import { ZOOM_MAX, ZOOM_MIN } from '../../../src/render/types';

const cells = () => ({ cx0: 0, cy0: 0, cx1: 0, cy1: 0 });

describe('cell size', () => {
  it('is a whole chunk until that would make too big a canvas, then halves', () => {
    expect(cellTilesFor(29)).toBe(CHUNK_TILES);
    expect(cellTilesFor(64)).toBe(CHUNK_TILES);
    expect(cellTilesFor(65)).toBe(8);
    expect(cellTilesFor(128)).toBe(8);
    expect(cellTilesFor(192)).toBe(4);
  });

  it('never asks for a canvas beyond the limit at any zoom the camera allows', () => {
    for (const dpr of [1, 2]) {
      for (let zoom = ZOOM_MIN; zoom <= ZOOM_MAX; zoom += 0.05) {
        const px = tilePxFor(zoom, dpr);
        expect(cellTilesFor(px) * px).toBeLessThanOrEqual(CELL_PX_MAX);
      }
    }
  });
});

describe('which cells are in view', () => {
  it('takes every cell that holds a visible tile and no other', () => {
    expect(visibleCells({ x0: 0, y0: 0, x1: 16, y1: 16 }, 16, cells())).toEqual({
      cx0: 0,
      cy0: 0,
      cx1: 1,
      cy1: 1,
    });
    expect(visibleCells({ x0: 15, y0: 16, x1: 17, y1: 33 }, 16, cells())).toEqual({
      cx0: 0,
      cy0: 1,
      cx1: 2,
      cy1: 3,
    });
    expect(visibleCells({ x0: 5, y0: 9, x1: 13, y1: 30 }, 8, cells())).toEqual({
      cx0: 0,
      cy0: 1,
      cx1: 2,
      cy1: 4,
    });
  });

  it('takes none when no tile is in view', () => {
    const none = visibleCells({ x0: 7, y0: 3, x1: 7, y1: 9 }, 16, cells());
    expect((none.cx1 - none.cx0) * (none.cy1 - none.cy0)).toBe(0);
  });

  it('needs only a handful of chunks for a phone screen at zoom 1, whatever the map size', () => {
    const vp = makeViewport(412, 915, 2);
    const view = viewTransform({ x: 1500, y: 2000, zoom: 1 }, vp, { tilePx: 0, left: 0, top: 0 });
    const tiles = visibleTiles(view, vp, 96, 128, { x0: 0, y0: 0, x1: 0, y1: 0 });
    const c = visibleCells(tiles, cellTilesFor(view.tilePx), cells());
    expect((c.cx1 - c.cx0) * (c.cy1 - c.cy0)).toBeLessThanOrEqual(6);
  });
});

describe('cell signature', () => {
  it('changes when the ground in the cell changes and only then', () => {
    const map = createMap(40, 40);
    const before = cellSignature(map, 16, 16, 16);
    const elsewhere = cellSignature(map, 0, 0, 16);
    map.feature[20 * 40 + 20] = Feature.Road;
    expect(cellSignature(map, 16, 16, 16)).not.toBe(before);
    expect(cellSignature(map, 0, 0, 16)).toBe(elsewhere);
    const withRoad = cellSignature(map, 16, 16, 16);
    map.crop[21 * 40 + 20] = 1;
    map.cropStage[21 * 40 + 20] = CropStage.Ripe;
    expect(cellSignature(map, 16, 16, 16)).not.toBe(withRoad);
  });

  it('copes with a cell that hangs over the edge of the map', () => {
    const map = createMap(40, 40);
    const before = cellSignature(map, 32, 32, 16);
    map.plan[39 * 40 + 39] = Feature.Dike;
    expect(cellSignature(map, 32, 32, 16)).not.toBe(before);
  });
});
