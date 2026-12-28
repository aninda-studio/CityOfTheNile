// SPDX-License-Identifier: GPL-3.0-or-later
//
// No two neighbours alike: a new building takes a look that those beside it do not have.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { putBuilding } from '../../../src/core/commands';
import { newGame } from '../../../src/core/sim';
import { lookApart, makeBuilding } from '../../../src/core/state';
import type { Building, BuildingId } from '../../../src/core/types';
import { PICTURES } from '../../../src/render/pictures';

const looksOf = (type: BuildingId): number => PICTURES[type]?.variants ?? 1;
const look = (b: Building): number => b.variant % looksOf(b.type);

/** Builds a block of the same building, `across` in a row, in the order in which a player would. */
function block(type: BuildingId, across: number, down: number, step: number): Building[] {
  const { state: s, ctx } = newGame(CONTENT, 'm5', 'standard');
  s.buildings.length = 0;
  const all: Building[] = [];
  for (let k = 0; k < across * down; k++)
    all.push(putBuilding(s, ctx, type, 4 + (k % across) * step, 4 + Math.floor(k / across) * step));
  return all;
}

describe('the looks of neighbours', () => {
  it('differ in a block of houses: always beside and behind, nearly always across the corner', () => {
    const all = block('house', 5, 5, 2);
    let corners = 0;
    for (const a of all) {
      for (const b of all) {
        if (a.id >= b.id || Math.abs(a.x - b.x) > 2 || Math.abs(a.y - b.y) > 2) continue;
        const corner = a.x !== b.x && a.y !== b.y;
        if (corner && look(a) === look(b)) corners++;
        if (!corner) expect(look(a), `houses at ${a.x},${a.y} and ${b.x},${b.y}`).not.toBe(look(b));
      }
    }
    // Of 32 pairs that meet at a corner only.
    expect(corners).toBeLessThanOrEqual(4);
    // Every look is used, and about as often as the others.
    const counts = [0, 1, 2, 3].map((n) => all.filter((b) => look(b) === n).length);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(4);
  });

  it('differ between two granaries, and take turns in a row of them', () => {
    expect(looksOf('granary')).toBe(2);
    const row = block('granary', 6, 1, 3);
    for (let k = 1; k < row.length; k++)
      expect(look(row[k] as Building)).not.toBe(look(row[k - 1] as Building));
  });

  it('are not changed by what is built beside them later', () => {
    const { state: s, ctx } = newGame(CONTENT, 'm5', 'standard');
    const before = s.buildings.map((b) => [b.id, b.variant]);
    for (let k = 0; k < 8; k++) putBuilding(s, ctx, 'house', 4 + k * 2, 4);
    expect(s.buildings.slice(0, before.length).map((b) => [b.id, b.variant])).toEqual(before);
  });

  it('are left to chance where nobody stands near', () => {
    const far = { ...makeBuilding(CONTENT, 3, 'house', 40, 40), variant: 5 };
    const other = makeBuilding(CONTENT, 4, 'granary', 10, 13);
    const b = { ...makeBuilding(CONTENT, 5, 'house', 10, 10), variant: 5 };
    expect(lookApart([far, other], b)).toBe(5);
    expect(lookApart([b], b)).toBe(5);
  });

  it('are counted as the photographs count them', () => {
    // One look too many or too few in the rules, and twins would stand side by side again.
    for (const type of Object.keys(CONTENT.buildings) as BuildingId[]) {
      const looks = looksOf(type);
      if (looks < 2 || type === 'quarry') continue;
      const first = { ...makeBuilding(CONTENT, 1, type, 10, 10), variant: 0 };
      const taken = [first];
      for (let k = 1; k < looks; k++) {
        const next = { ...makeBuilding(CONTENT, 1 + k, type, 10 + k, 10), variant: 0 };
        next.variant = lookApart(taken, next);
        taken.push(next);
      }
      expect(new Set(taken.map(look)).size, type).toBe(looks);
      // One too many would only be seen when all of them have been given out once.
      for (let k = looks; k < 16; k++) {
        const next = { ...makeBuilding(CONTENT, 1 + k, type, 10 + k, 10), variant: 0 };
        next.variant = lookApart(taken, next);
        expect(look(next), `${type} number ${k + 1} of a row`).not.toBe(look(taken[k - 1] as Building));
        taken.push(next);
      }
    }
  });
});
