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
import { faults, judge, report, type Town } from '../../../scripts/dev/hand-made/town-report';
import { shownAs, streetsOf } from '../../../scripts/dev/hand-made/towns';
import { play } from '../../../src/bots/bench';
import { CONTENT } from '../../../src/content';
import { makeBuilding } from '../../../src/core/state';
import type { Building, BuildingId } from '../../../src/core/types';
import { PICTURES, type PictureList } from '../../../src/render/pictures';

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

  it('one that stands a step back from the road, but not three', () => {
    expect(found(['a   ', 'a bb', '  bb', '===='])).toEqual(['ab1']);
    expect(found(['aa', '  ', '  ', '==', 'bb'])).toEqual(['ab across']);
    expect(found(['aa', '  ', '  ', '  ', '==', 'bb'])).toEqual([]);
  });

  it('along a road that bends by one tile, but not one that turns off', () => {
    expect(found(['aa  ', 'aabb', '==bb', ' ==='])).toEqual(['ab0']);
    expect(found(['aa  ', 'aa  ', '==bb', ' =bb', ' ==='])).toEqual([]);
    // Each has a road before the door, but not the same one.
    expect(found(['   bb', 'aa bb', 'aa===', '     ', '==   '])).toEqual([]);
  });

  it('not one beyond a side street, unless the two face one another across it', () => {
    // The side street runs up between them: they look at one another, and there is no gap.
    expect(found(['aa=bb', 'aa=bb', '====='])).toEqual(['ab across']);
    expect(found(['a = b', 'a = b', '====='])).toEqual(['ab across']);
    expect(found(['a=b', '==='])).toEqual(['ab across']);
    // Too wide a square to look across.
    expect(found(['aa====bb', 'aa====bb', '========'])).toEqual([]);
    // Both ends of a street that meets another: they face one another across it, no more.
    expect(found(['aa ', '===', 'bb='])).toEqual(['ab across']);
  });

  it('not one behind a third that stands between them, forward or back', () => {
    expect(found(['a   b', 'a   b', '  c  ', '====='])).toEqual(['ac1', 'bc1']);
    expect(found(['a c b', 'a   b', '====='])).toEqual(['ac1', 'bc1']);
    expect(found(['a c b', 'a   b', 'a   b', '====='])).toEqual([]);
  });
});

describe('what is measured', () => {
  it('counts the same look among those of one kind only', () => {
    const town = street(['abcdE', '====='], { a: 'one', b: 'one', c: 'one', d: 'two', E: 'two' });
    const m = measure(town);
    expect(m).toMatchObject({ pairs: 4, kin: 3, same: 2, touching: 4, gaps: [] });
    expect(m.kinds).toEqual([{ type: 'house', same: 2, of: 3 }]);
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
    const m = judge([town('m1', ruler), town('m5', ruler), town('m7', ruler), town('m6', { gaps: [1] })]);
    expect(m).toMatchObject({ even: ['m1'], tooEven: true });
    expect(m.gaps).toHaveLength(13);
  });

  it('puts the gaps of small towns together, so that none escapes for having few', () => {
    const few = { gaps: [1, 1, 1, 1, 1, 1] };
    expect(judge([town('m1', few)]).tooEven).toBeNull();
    const two = judge([town('m1', few), town('m2', few)]);
    expect(two).toMatchObject({ even: [], tooEven: true });
    expect(faults(two)).toHaveLength(1);
    // A town that is laid out by the state lends the others nothing.
    expect(judge([town('m1', few), town('m5', few)]).tooEven).toBeNull();
  });

  it('says so in the report', () => {
    expect(report([town('m1', {})])).toMatch(/\nPassed\.$/);
    expect(report([town('m1', { gaps: [1, 2] })])).toContain('Too few gaps');
    const kinds = [{ type: 'house', same: 12, of: 20 }];
    const said = report([town('m1', { same: 12, kinds }), town('m2', ruler), town('m5', ruler)]);
    expect(said).toContain('house 12 of 20');
    expect(said).toContain('Together 12 of 60 pairs, 20 %. At most 5 % may look the same.');
    expect(said).toContain('laid out by the state, not judged');
    expect(said).toContain('Not passed: too many neighbours look the same; the gaps are too even in m2.');
    expect(report([town('m7', ruler)])).not.toContain('TOO EVEN');
  });
});

describe('what is shown of a building', () => {
  const { s, ctx } = play({ content: CONTENT, mission: 'm1', difficulty: 'standard', years: 1 });
  const later = CONTENT.missions.find((m) => m.id === 'm5');
  if (!later) throw new Error('The fifth mission is gone.');
  const built = (type: BuildingId, more: Partial<Building> = {}, x = 5): Building => ({
    ...makeBuilding(CONTENT, x, type, x, 5),
    built: 1,
    variant: 0,
    ...more,
  });
  /** A list made up for this: a home of two ranks in two variants, and a granary, both photographed. */
  const granary = PICTURES.granary;
  const look = Object.values(granary?.looks ?? {})[0];
  if (!granary || !look) throw new Error('The granary has no photograph.');
  const photographed: PictureList = {
    house: {
      ...granary,
      variants: 2,
      levels: [1, 2],
      looks: { l1v0: look, l1v1: look, l2v0: look, l2v1: look },
    },
    granary: { ...granary, variants: 1, looks: { '': look } },
  };
  const shown = (b: Building, list = photographed): string => shownAs(b, s, later, list);

  it('its photograph, where there is one: another for another variant or rank, the same for the same', () => {
    expect(shown(built('house'))).toMatch(/^house-l1v0\./);
    expect(shown(built('house', {}, 9))).toBe(shown(built('house')));
    expect(shown(built('house', { variant: 1 }))).toMatch(/^house-l1v1\./);
    expect(shown(built('house', { variant: 2 }))).toMatch(/^house-l1v0\./);
    expect(shown(built('house', { level: 2 }))).toMatch(/^house-l2v0\./);
  });

  it('else the old drawing, told apart by its strokes', () => {
    const drawn = shown(built('house'), {});
    expect(drawn).toContain('fill');
    expect(shown(built('house', {}, 9), {})).toBe(drawn);
    expect(shown(built('house', { level: 3 }), {})).not.toBe(drawn);
    expect(shown(built('granary'), {})).not.toBe(drawn);
  });

  it('as the mission draws it: the first one has a store pit for a granary', () => {
    expect(ctx.mission.drawAs?.granary).toBeDefined();
    for (const list of [photographed, {}])
      expect(shownAs(built('granary'), s, ctx.mission, list)).not.toBe(shown(built('granary'), list));
  });

  it('as when it is finished, whole and quiet, whatever its day is like', () => {
    for (const list of [photographed, {}])
      for (const type of ['house', 'granary'] as const)
        expect(shown(built(type, { active: true, hp: 30, built: 0.5 }), list)).toBe(shown(built(type), list));
  });

  it('for every building of a town, with the roads between them', () => {
    const town = streetsOf(s, ctx);
    expect(town.plots.map((p) => p.look)).toEqual(s.buildings.map((b) => shownAs(b, s, ctx.mission)));
    expect(neighbours(town).length).toBeGreaterThan(0);
  });
});
