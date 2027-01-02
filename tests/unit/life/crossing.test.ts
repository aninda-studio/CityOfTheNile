// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where a road meets a canal: earth and bundles of stalks lie in the ditch, and people cross on them with dry feet.
import { describe, expect, it } from 'vitest';
import type { Point } from '../../../src/life/floors';
import { G } from '../../../src/life/land';
import { Route } from '../../../src/life/ways';
import { GROUND, planAt } from './plan';

const ROWS = ['...c...', '...c...', '===c===', '...c...', '...c...'];
/** The water stands four cubits deep in the canal, two below the ground. */
const FULL = GROUND - 2;

describe('a road across a canal', () => {
  it('is dry on the dam, and beside it the water stands in the ditch', () => {
    const { land, tile } = planAt(FULL, ...ROWS);
    expect(land.ground[tile(3, 2)]).toBe(G.Road);
    expect(land.ground[tile(3, 1)]).not.toBe(G.Road);
    expect(land.depth[tile(3, 1)]).toBeGreaterThan(0.4);
    for (let x = 0.5; x < 7; x += 0.25)
      for (const off of [-0.2, 0, 0.2]) expect(land.depthAt(x, 2.5 + off)).toBe(0);
    expect(land.depthAt(3.5, 2.06)).toBeGreaterThan(0.1);
    expect(land.depthAt(3.5, 2.94)).toBeGreaterThan(0.1);
  });

  it('is the way that everybody takes, and nobody wades beside it', () => {
    const { ways } = planAt(FULL, ...ROWS);
    const route = new Route();
    ways.ask(route, 'person', 0.5, 0.5, 6.5, 0.5);
    while (route.state === 'asked') ways.work(400);
    expect(route.state).toBe('ready');
    const line: Point[] = [
      { x: 0.5, y: 0.5 },
      ...Array.from({ length: route.n }, (_, k) => ({ x: route.xs[k], y: route.ys[k] })),
    ];
    const at = line.slice(1).map((to, k) => {
      const from = line[k];
      return from.x < 3.5 && to.x >= 3.5 ? from.y + ((to.y - from.y) * (3.5 - from.x)) / (to.x - from.x) : 0;
    });
    const over = at.find((y) => y > 0) ?? 0;
    expect(Math.abs(over - 2.5)).toBeLessThan(0.3);
  });

  it('lies under water when the flood comes over the ground', () => {
    const { land, tile } = planAt(GROUND + 1, ...ROWS);
    expect(land.depth[tile(3, 2)]).toBeCloseTo(0.114, 3);
    expect(land.ground[tile(3, 2)]).not.toBe(G.Road);
    // The ditch beside it is six cubits deeper.
    expect(land.depth[tile(3, 1)]).toBeCloseTo(0.8, 1);
  });

  it('goes over the ditch only where it goes on beyond', () => {
    const { land, tile } = planAt(FULL, '...c...', '===c...', '...c...');
    expect(land.ground[tile(3, 1)]).not.toBe(G.Road);
    expect(land.depthAt(3.5, 1.5)).toBeGreaterThan(0.4);
  });
});
