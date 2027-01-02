// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways over the bank beside a boat (src/life/boats/bank.ts): round what stands or lies there, and through no more
// deep water than a stroke or two.
import { describe, expect, it } from 'vitest';
import { Bank, CELL, type Goes } from '../../../src/life/boats/bank';

interface At {
  readonly x: number;
  readonly y: number;
}

const HERE: At = { x: 10, y: 10 };
const GOAL: At = { x: 10 + 10 * CELL, y: 10 };

/** Finds the way to the goal over ground of which `goes` says how one gets over it. */
function wayOver(goes: (at: At) => Goes, goal = GOAL): { way: At[]; far: number; long: number } {
  const bank = new Bank(HERE, goes);
  let far = Number.POSITIVE_INFINITY;
  bank.spreads((at, length) => {
    if (Math.hypot(at.x - goal.x, at.y - goal.y) > CELL / 2) return false;
    far = length;
    return true;
  });
  const way = bank.wayTo(goal);
  let long = 0;
  let from = HERE;
  for (const to of way) {
    long += Math.hypot(to.x - from.x, to.y - from.y);
    from = to;
  }
  return { way, far, long };
}

/** What lies under such a way, looked at every hundredth of a tile. */
function under(way: readonly At[], goes: (at: At) => Goes): Goes[] {
  const seen: Goes[] = [];
  let from = HERE;
  for (const to of way) {
    const parts = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 100);
    for (let k = 1; k <= parts; k++)
      seen.push(
        goes({ x: from.x + ((to.x - from.x) * k) / parts, y: from.y + ((to.y - from.y) * k) / parts }),
      );
    from = to;
  }
  return seen;
}

/** A strip across the straight way, so many cells broad, from `from` to `to` along it. */
const strip =
  (what: Goes, cells: number, from: number, to: number) =>
  ({ x, y }: At): Goes => {
    const across = (x - HERE.x) / CELL;
    const isIn = across > 4.5 && across < 4.5 + cells && y - HERE.y > from && y - HERE.y < to;
    return isIn ? what : 'walks';
  };

describe('ways over the bank beside a boat', () => {
  it('goes straight on where nothing is in the way', () => {
    const { way, far, long } = wayOver(() => 'walks');
    expect(way).toHaveLength(1);
    expect(long).toBeCloseTo(10 * CELL, 5);
    expect(far).toBeCloseTo(10 * CELL, 5);
  });

  it('goes round a wall by the nearer end, and not through a corner of it', () => {
    const wall = strip('barred', 2, -0.6, 1.5);
    const { way, long } = wayOver(wall);
    expect(way.length).toBeGreaterThan(1);
    expect(way.at(-1)?.x).toBeCloseTo(GOAL.x, 5);
    expect(way.every(({ y }) => y < HERE.y + 0.01)).toBe(true);
    expect(under(way, wall).filter((what) => what === 'barred').length).toBeLessThan(3);
    expect(long).toBeLessThan(2.2);
  });

  it('does not slip through where two walls touch at their corners', () => {
    // Everything is closed but for two rooms that have only a corner in common.
    const rooms = ({ x, y }: At): Goes => {
      const [i, j] = [Math.round((x - HERE.x) / CELL), Math.round((y - HERE.y) / CELL)];
      const isIn = (i >= -2 && i <= 2 && j >= -2 && j <= 2) || (i >= 3 && i <= 7 && j >= 3 && j <= 7);
      return isIn ? 'walks' : 'barred';
    };
    const { way, far } = wayOver(rooms, { x: 10 + 5 * CELL, y: 10 + 5 * CELL });
    expect(far).toBe(Number.POSITIVE_INFINITY);
    expect(way).toEqual([]);
  });

  it('swims a stroke or two through deep water, but not across a river, and sooner walks round it', () => {
    const [LEFT, RIGHT] = [-9, 9];
    const narrow = wayOver(strip('swims', 4, LEFT, RIGHT));
    expect(narrow.way.at(-1)?.x).toBeCloseTo(GOAL.x, 5);
    // It is toil, and so counts for more than it is long.
    expect(narrow.far).toBeGreaterThan(narrow.long + 0.5);

    const broad = wayOver(strip('swims', 7, LEFT, RIGHT), { x: 10 + 14 * CELL, y: 10 });
    expect(broad.way).toEqual([]);

    const ford = strip('swims', 4, -0.4, RIGHT);
    const round = wayOver(ford);
    expect(under(round.way, ford).filter((what) => what === 'swims').length).toBeLessThan(3);
    expect(round.long).toBeLessThan(1.8);
  });

  it('tells of the nearer places first', () => {
    const lengths: number[] = [];
    new Bank(HERE, strip('barred', 2, -0.6, 1.5)).spreads((_, far) => {
      lengths.push(far);
      return far > 2;
    });
    expect(lengths.length).toBeGreaterThan(400);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });
});
