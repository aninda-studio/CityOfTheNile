// SPDX-License-Identifier: GPL-3.0-or-later
//
// People at their work, whatever their trade: where nobody can work, nobody does.
import { describe, expect, it } from 'vitest';
import { floodReachAt } from '../../../src/core/flood';
import { HOUSEHOLDS } from '../../../src/life/errands';
import { inTown } from './in-town';
import type { TestTown } from './towns';

/** Lets the river stand so high, in cubits, for as long as the test lasts. */
const riverAt =
  (cubits: number) =>
  ({ state }: TestTown): void => {
    state.flood.level = cubits;
    state.map.water.set(floodReachAt(state.map, cubits));
    state.map.waterRev++;
  };

describe('at work', () => {
  it('stands nobody deeper in the water than to the knee', () => {
    // In Thebes some places at the water's edge then lie deep under it.
    const w = inTown('m8', [HOUSEHOLDS], { hour: 8, before: riverAt(17) });
    const { land } = w.town;
    const deep = w.t.state.buildings.filter((b) => land.depthAt(b.x + b.w / 2, b.y + b.h / 2) > 0.2);
    expect(deep.length).toBeGreaterThan(3);
    const wet = new Set<string>();
    let dry = 0;
    w.pass(40, () => {
      for (const me of w.town.beings) {
        if (me.hidden || me.step?.do !== 'stay' || me.step.why !== 'work') continue;
        if (land.depthAt(me.x, me.y) > 0.1)
          wet.add(`${me.step.act} at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`);
        else dry++;
      }
    });
    expect([...wet]).toEqual([]);
    expect(dry).toBeGreaterThan(1000);
  });
});
