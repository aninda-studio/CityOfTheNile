// SPDX-License-Identifier: GPL-3.0-or-later
//
// The order in which the town is handed to the scene: from the back of the map to the front, walkers
// between the buildings they pass, and nothing that cannot be seen.
import { describe, expect, it } from 'vitest';
import { makeFixture } from '../../../src/dev/fixture';
import type { Actor } from '../../../src/render/actors';
import { makeViewport, type TileRect, viewTransform, visibleTiles } from '../../../src/render/camera';
import { type Frame, Town, type Visitor } from '../../../src/render/scene/town';
import type { Standing } from '../../../src/render/standing';
import { TILE } from '../../../src/render/types';

const { state, ctx } = makeFixture({ season: 'growing' });

/** One frame of the test valley, seen from a point of it. */
function frameAt(x: number, y: number, reducedMotion = false): Frame {
  const vp = makeViewport(400, 800, 1);
  const camera = { x: x * TILE, y: y * TILE, zoom: 1 };
  const view = viewTransform(camera, vp, { tilePx: TILE, left: 0, top: 0 });
  const tiles = visibleTiles(view, vp, state.map.w, state.map.h, { x0: 0, y0: 0, x1: 0, y1: 0 });
  return {
    s: state,
    ctx,
    o: {
      lens: 'none',
      lensLevel: 16,
      lensReach: 'store',
      ghost: null,
      selectedId: 0,
      markTile: -1,
      timeMs: 4000,
      dayFraction: 0,
      reducedMotion,
    },
    vp,
    view,
    tiles,
    now: 0,
    number: 1,
  };
}

type Seen = { what: 'tree' | 'building' | 'actor'; row: number; left: number; right: number };

function walk(f: Frame, area: TileRect, reach: number): { seen: Seen[]; count: number } {
  const town = new Town(() => {});
  town.gather(f);
  const seen: Seen[] = [];
  const stand =
    (what: 'tree' | 'building') =>
    (item: Standing): void => {
      seen.push({ what, row: item.south, left: item.x, right: item.x + item.w });
    };
  const visitor: Visitor = {
    tree: stand('tree'),
    building: (_, item) => stand('building')(item),
    actor: (a: Actor) => seen.push({ what: 'actor', row: a.y, left: a.x, right: a.x }),
  };
  return { seen, count: town.visit(area, reach, visitor) };
}

describe('handing out the town', () => {
  const f = frameAt(20, 32);
  const { seen, count } = walk(f, f.tiles, 6);

  it('goes from the back to the front, with everybody between the buildings they walk past', () => {
    expect(seen.filter((x) => x.what === 'building').length).toBeGreaterThan(5);
    expect(seen.filter((x) => x.what === 'actor').length).toBeGreaterThan(0);
    for (let i = 1; i < seen.length; i++) {
      const [before, after] = [seen[i - 1] as Seen, seen[i] as Seen];
      // A walker level with a south edge is in front of what stands there.
      expect(after.row).toBeGreaterThanOrEqual(before.row);
    }
  });

  it('counts the trees and buildings, and hands out each once', () => {
    expect(count).toBe(seen.filter((x) => x.what !== 'actor').length);
    const places = seen.filter((x) => x.what === 'building').map((x) => `${x.left},${x.row}`);
    expect(new Set(places).size).toBe(places.length);
  });

  it('leaves out what lies wholly above or beside the tiles asked for', () => {
    for (const x of seen) {
      if (x.what === 'actor') continue;
      expect(x.row).toBeGreaterThan(f.tiles.y0);
      expect(x.right + 1).toBeGreaterThan(f.tiles.x0);
      expect(x.left - 1).toBeLessThan(f.tiles.x1);
    }
  });

  it('goes on below the tiles asked for, as far as things there may rise into view', () => {
    const area = { x0: 0, y0: 10, x1: state.map.w, y1: 20 };
    const low = walk(f, area, 0).seen.filter((x) => x.what !== 'actor');
    const high = walk(f, area, 8).seen.filter((x) => x.what !== 'actor');
    expect(high.length).toBeGreaterThan(low.length);
    expect(Math.max(...high.map((x) => x.row))).toBeGreaterThan(20);
  });

  it('keeps the people when motion is reduced: a town with nobody in it reads as abandoned', () => {
    const still = walk(frameAt(20, 32, true), f.tiles, 6);
    expect(still.seen.some((x) => x.what === 'actor')).toBe(true);
  });
});
