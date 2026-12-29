// SPDX-License-Identifier: GPL-3.0-or-later
//
// People at their work, whatever their trade: where nobody can work, nobody does; and in the fields each does
// what the pictures of the time show.
import { describe, expect, it } from 'vitest';
import { Crop, CropStage } from '../../../src/core';
import { HOUSEHOLDS } from '../../../src/life/errands';
import { inTown, riverAt } from './in-town';
import type { TestTown, TownName } from './towns';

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

describe('in the fields at harvest', () => {
  /** A third of the fields is ripe grain, a third ripe flax, and a third was cut lately, or long ago in every second row. */
  const harvest = ({ state }: TestTown): void => {
    const { map } = state;
    for (let i = 0; i < map.crop.length; i++) {
      if (map.crop[i] === Crop.None) continue;
      const third = Math.floor((i % map.w) / 2) % 3;
      map.crop[i] = third === 1 ? Crop.Flax : Crop.Grain;
      map.cropStage[i] = third === 2 ? CropStage.Stubble : CropStage.Ripe;
      map.cropAge[i] = third < 2 ? 155 : Math.floor(i / map.w) % 2 === 0 ? 3 : 60;
    }
    map.cropRev++;
    state.labour.farmHands = 90;
  };

  /** Who was seen at what, as "man: reap", with the times at which the ground did not fit the work. */
  const seenIn = (name: TownName): { done: Set<string>; amiss: Set<string> } => {
    const w = inTown(name, [HOUSEHOLDS], { hour: 8, before: harvest });
    const { map } = w.t.state;
    const fits = (why: string, x: number, y: number): boolean => {
      const i = w.town.land.tile(x, y);
      if (map.cropStage[i] === CropStage.Stubble) return why === 'glean' && map.cropAge[i] < 10;
      return why === (map.crop[i] === Crop.Flax ? 'pull' : 'reap');
    };
    const done = new Set<string>();
    const amiss = new Set<string>();
    // Some women pull flax for more than a minute before they glean.
    w.pass(120, () => {
      for (const me of w.town.beings) {
        const { step } = me;
        if (me.hidden || step?.do !== 'stay' || !['reap', 'pull', 'glean'].includes(step.why)) continue;
        done.add(`${me.role}: ${step.act}`);
        // Whoever stands at the edge of a field has its corn before the feet.
        const right = [0, 0.1, -0.1].some(
          (d) => fits(step.why, me.x + d, me.y) || fits(step.why, me.x, me.y + d),
        );
        if (!right) amiss.add(`${step.act} at ${me.x.toFixed(2)}, ${me.y.toFixed(2)}`);
      }
    });
    return { done, amiss };
  };

  it('cuts the grain and pulls the flax, bent to the ground, and no woman is at it in the age of the pyramids', () => {
    const { done, amiss } = seenIn('m5');
    expect([...amiss]).toEqual([]);
    expect([...done].sort()).toEqual(['man: pluck', 'man: reap']);
  });

  it('does both almost upright in the eighth mission, where women pull flax too and glean behind the reapers', () => {
    const { done, amiss } = seenIn('m8');
    expect([...amiss]).toEqual([]);
    expect([...done].sort()).toEqual(['man: pluck-up', 'man: reap-up', 'woman: glean', 'woman: pluck-up']);
  });
});
