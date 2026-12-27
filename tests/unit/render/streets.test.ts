// SPDX-License-Identifier: GPL-3.0-or-later
//
// The measure of a town's streets (scripts/dev/hand-made/streets.ts) on streets drawn for it, and the names it
// gives to what is shown of a building. Whether the test towns pass is not asked here: that is
// `npm run check:streets`.
import { describe, expect, it } from 'vitest';
import {
  commonest,
  looksAlike,
  measure,
  neighbours,
  type Streets,
  tooEven,
  UNEVEN_FROM,
} from '../../../scripts/dev/hand-made/streets';
import { judge, report, type Town } from '../../../scripts/dev/hand-made/town-report';
import { streetsOf } from '../../../scripts/dev/hand-made/towns';
import { play } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';

/**
 * A street drawn with letters: `=` is road, every other letter a building one or more tiles large. A small letter
 * is a house, a capital a granary; `looks` gives a building a look of its own kind, else all look the same.
 */
function street(rows: readonly string[], looks: Readonly<Record<string, string>> = {}): Streets {
  const plots = new Map<string, { x: number; y: number; w: number; h: number }>();
  rows.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '=' || c === ' ') return;
      const p = plots.get(c) ?? { x, y, w: 1, h: 1 };
      plots.set(c, { x: p.x, y: p.y, w: x - p.x + 1, h: y - p.y + 1 });
    });
  });
  return {
    road: (x, y) => rows[y]?.[x] === '=',
    plots: [...plots].map(([c, p]) => ({
      ...p,
      id: c.charCodeAt(0),
      type: c === c.toLowerCase() ? 'house' : 'granary',
      look: looks[c] ?? 'plain',
    })),
  };
}

const found = (rows: readonly string[]): string[] =>
  neighbours(street(rows))
    .map(({ a, b, gap }) => {
      const [m, n] = [a.id, b.id].sort((i, j) => i - j);
      return `${String.fromCharCode(m ?? 0)}${String.fromCharCode(n ?? 0)}${gap ?? ' across'}`;
    })
    .sort();

describe('who is a neighbour', () => {
  it('the next one on the same side, wall to wall or with a gap', () => {
    expect(found(['aabb  cc', 'aabb  cc', '========'])).toEqual(['ab0', 'bc2']);
  });

  it('the one across the road, met once', () => {
    expect(found(['aa', '==', 'bb'])).toEqual(['ab across']);
    expect(found(['aa', '==', '==', '==', 'bb'])).toEqual(['ab across']);
    expect(found(['aa', '==', '==', '==', '==', 'bb'])).toEqual([]);
  });

  it('along a street that runs down the map as well', () => {
    expect(found(['aa=', 'aa=', '  =', 'bb='])).toEqual(['ab1']);
  });

  it('nobody without a road before the door, or behind another house', () => {
    expect(found(['aabb', 'aabb'])).toEqual([]);
    expect(found(['aa  bb', '==  =='])).toEqual([]);
    expect(found(['aa', 'bb', '=='])).toEqual([]);
  });

  it('not the one after next, and not one too far away', () => {
    expect(found(['a b c', '====='])).toEqual(['ab1', 'bc1']);
    expect(found(['a      b', '========'])).toEqual(['ab6']);
    expect(found(['a       b', '========='])).toEqual([]);
  });

  it('one that stands a step back from the road', () => {
    expect(found(['a   ', 'a bb', '  bb', '===='].map((r) => r))).toEqual(['ab1']);
  });
});

describe('what is measured', () => {
  it('counts the same look among those of one kind only', () => {
    const town = street(['abcD', '===='], { a: 'one', b: 'one', c: 'two', D: 'two' });
    const m = measure(town);
    expect(m).toMatchObject({ pairs: 3, kin: 2, same: 1, touching: 3, gaps: [] });
    expect(m.kinds).toEqual([{ type: 'house', same: 1, of: 2 }]);
  });

  it('tells which gaps hold something', () => {
    const town = street(['a b  c', '======']);
    expect(measure(town).filled).toBe(0);
    expect(measure(town, (x, y) => x === 1 && y === 0)).toMatchObject({ gaps: [1, 2], filled: 1 });
  });

  it('knows the commonest width', () => {
    expect(commonest([1, 2, 1, 3])).toEqual({ width: 1, times: 2 });
    expect(commonest([])).toEqual({ width: 0, times: 0 });
  });
});

describe('the limits', () => {
  it('lets one pair in twenty look the same, and not one more', () => {
    expect(looksAlike({ kin: 20, same: 1 })).toBe(false);
    expect(looksAlike({ kin: 20, same: 2 })).toBe(true);
    expect(looksAlike({ kin: 0, same: 0 })).toBe(false);
  });

  it('wants gaps as uneven as those of the old town that was measured', () => {
    expect(UNEVEN_FROM).toBeCloseTo(0.472, 3);
    expect(tooEven([1, 1, 1, 1, 1, 1, 1, 1, 1, 1])).toBe(true);
    expect(tooEven([1, 1, 1, 2, 1, 1, 1, 2, 1, 1])).toBe(true);
    expect(tooEven([1, 1, 4, 1, 2, 6, 1, 3, 1, 1])).toBe(false);
    expect(tooEven([1, 1, 1])).toBeNull();
  });

  const town = (mission: string, more: Partial<Town>): Town => ({
    mission,
    years: 4,
    people: 100,
    buildings: 20,
    pairs: 20,
    kin: 20,
    same: 0,
    kinds: [{ type: 'house', same: 0, of: 20 }],
    touching: 5,
    gaps: [1, 1, 4, 1, 2, 6, 1, 3, 1, 1],
    filled: 0,
    ...more,
  });
  const ruler = { gaps: Array.from({ length: 12 }, () => 1) };

  it('judges the looks of all towns together, the gaps of each town that grew', () => {
    expect(judge([town('m1', {}), town('m2', { same: 2 })])).toMatchObject({ alike: false, even: [] });
    expect(judge([town('m1', { same: 1 }), town('m2', { same: 2 })])).toMatchObject({ alike: true });
    expect(judge([town('m1', ruler), town('m5', ruler), town('m6', { gaps: [1] })])).toMatchObject({
      even: ['m1'],
      unsure: ['m6'],
    });
  });

  it('says so in the report', () => {
    expect(report([town('m1', {})])).toContain('\nPassed.');
    const kinds = [{ type: 'house', same: 12, of: 20 }];
    const said = report([town('m1', { same: 12, kinds }), town('m2', ruler), town('m5', ruler)]);
    expect(said).toContain('house 12 of 20');
    expect(said).toContain('Together 12 of 60 pairs, 20 %. At most 5 % may look the same.');
    expect(said).toContain('laid out by the state, not judged');
    expect(said).toContain('Not passed: too many neighbours look the same; the gaps are too even in m2.');
  });
});

describe('a town of the game', () => {
  const { s, ctx } = play({ content: CONTENT, mission: 'm1', difficulty: 'standard', years: 1 });

  it('has its roads and buildings, and every building a look', () => {
    const town = streetsOf(s, ctx);
    expect(town.plots).toHaveLength(s.buildings.length);
    expect(town.plots.every((p) => p.look.length > 5)).toBe(true);
    expect(neighbours(town).length).toBeGreaterThan(0);
  });

  it('shows the same thing of a building whatever its day is like', () => {
    const looks = (): string[] => streetsOf(s, ctx).plots.map((p) => p.look);
    const before = looks();
    for (const b of s.buildings) {
      b.active = !b.active;
      b.hp = 40;
    }
    expect(looks()).toEqual(before);
  });
});
