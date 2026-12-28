// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a beast gets about in a yard with the whole of its body: round a wall, where it can turn, up to a trough and
// through a gate. On floors drawn by hand, and on those of all pictures.
import { describe, expect, it } from 'vitest';
import LIST from '../../../src/art/floors.json';
import { behindTheHead } from '../../../src/life/crowd';
import { Floor, floorOf } from '../../../src/life/floors';
import { type Goal, Leeway, type Long, leewayOf, type Stance, type Stand } from '../../../src/life/leeway';
import { turnBetween } from '../../../src/life/walk';
import { PICTURES } from '../../../src/render/pictures';

/** A floor drawn by hand, a cell for each letter: `.` in the open, `o` under a roof, `^` a step higher, `#` none. */
function drawn(...rows: readonly string[]): Floor {
  const letters = '#.o^';
  const cells = [...rows.join('')].map((c) => letters.indexOf(c));
  return new Floor(rows[0]?.length ?? 0, rows.length, Uint8Array.from(cells));
}

/** The middle of a cell, in tiles. */
const cell = (n: number): number => (n + 0.5) / LIST.per;
const at = (i: number, j: number, face = 0): Stance => ({ x: cell(i), y: cell(j), face });

const [EAST, SOUTH, WEST, NORTH] = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/** Three cells and a half long, one broad. */
const GOAT = { length: 0.22, breadth: 0.07 };
/** Five cells and a half long, less than two broad. */
const DONKEY = { length: 0.345, breadth: 0.11 };
/** Seven cells and a half long, more than two broad. */
const OX = { length: 0.47, breadth: 0.14 };

/** Every stance of somebody who goes this way: turns on the spot at each stand, and walks straight between them. */
function* stances(from: Stance, stands: readonly Stand[], to: Goal): Generator<Stance> {
  let here = from;
  const turn = function* (face: number): Generator<Stance> {
    const by = turnBetween(here.face, face);
    const n = Math.ceil(Math.abs(by) / 0.05);
    for (let k = 1; k <= n; k++) yield { x: here.x, y: here.y, face: here.face + (by * k) / n };
    here = { ...here, face };
  };
  for (const next of [...stands, { x: to.x, y: to.y, face: to.face ?? undefined } as Stand]) {
    const far = Math.hypot(next.x - here.x, next.y - here.y);
    if (far > 0.001) {
      const way = next.back ? -1 : 1;
      yield* turn(Math.atan2((next.y - here.y) * way, (next.x - here.x) * way));
      const n = Math.ceil(far / 0.02);
      const { x, y, face } = here;
      for (let k = 1; k <= n; k++)
        yield { x: x + ((next.x - x) * k) / n, y: y + ((next.y - y) * k) / n, face };
      here = { x: next.x, y: next.y, face };
    }
    if (next.face !== undefined) yield* turn(next.face);
  }
}

/** Whether it has floor under it all the way; not counting its outline, which may graze the corner of a wall. */
const isClear = (floor: Floor, { length, breadth }: Long, path: Iterable<Stance>): boolean => {
  for (const { x, y, face } of path) if (!floor.bears(x, y, face, length * 0.9, breadth * 0.8)) return false;
  return true;
};

describe('the way of a whole body through a yard', () => {
  // Nine rows with a wall down the middle, and ten without.
  const yard = drawn(
    '##########################',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#...........##...........#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '#........................#',
    '##########################',
  );

  it('is straight where nothing stands in it', () => {
    expect(leewayOf(yard, GOAT).way(at(4, 14), at(20, 14))).toEqual([]);
  });

  it('leads round a wall, with room for the whole of it at every step and in every turn', () => {
    for (const size of [GOAT, DONKEY]) {
      const [from, to] = [at(6, 5, NORTH), at(19, 5, NORTH)];
      const stands = leewayOf(yard, size).way(from, to);
      expect(stands?.length).toBeGreaterThan(0);
      expect(isClear(yard, size, stances(from, stands ?? [], to))).toBe(true);
      // Straight on it would have gone through the wall.
      expect(isClear(yard, size, stances(from, [], to))).toBe(false);
    }
  });

  it('is not there where a gap is too narrow for it, and a smaller one goes through', () => {
    const narrow = drawn(
      '####################',
      '#........#.........#',
      '#........#.........#',
      '#........#.........#',
      '#..................#',
      '#..................#',
      '#........#.........#',
      '#........#.........#',
      '#........#.........#',
      '####################',
    );
    const [from, to] = [at(5, 2, EAST), at(14, 7, EAST)];
    const kid = { length: 0.12, breadth: 0.04 };
    expect(leewayOf(narrow, { length: 0.345, breadth: 0.15 }).way(from, to)).toBeNull();
    const way = leewayOf(narrow, kid).way(from, to);
    expect(way && isClear(narrow, kid, stances(from, way, to))).toBe(true);
  });

  it('leads to where it can turn, when it cannot turn on the spot', () => {
    // A lane between two walls that opens into a court in the east.
    const lane = drawn(
      '######################',
      '###########..........#',
      '###########..........#',
      '#....................#',
      '#....................#',
      '#....................#',
      '###########..........#',
      '###########..........#',
      '######################',
    );
    const size = { length: 0.345, breadth: 0.11 };
    const [from, to] = [at(5, 4, EAST), at(5, 4, WEST)];
    const stands = leewayOf(lane, size).way(from, to);
    expect(stands?.some((s) => s.x > cell(11))).toBe(true);
    expect(isClear(lane, size, stances(from, stands ?? [], to))).toBe(true);
    // Without the court it never gets round.
    const deadEnd = drawn(
      '##############',
      '#............#',
      '#............#',
      '#............#',
      '##############',
    );
    expect(leewayOf(deadEnd, size).way(at(5, 2, EAST), at(5, 2, WEST))).toBeNull();
    expect(leewayOf(deadEnd, size).way(at(4, 2, EAST), at(9, 2, EAST))).toEqual([]);
  });

  it('ends before a trough with its head over the rim, and begins by a step back from it', () => {
    const fed = drawn(
      '####################',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#.......####.......#',
      '#.......####.......#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '####################',
    );
    const size = GOAT;
    // Its muzzle is nearly a cell inside the trough.
    const eats = { x: 8 / LIST.per - 0.06, y: cell(5), face: EAST };
    expect(fed.bears(eats.x, eats.y, eats.face, size.length, size.breadth)).toBe(false);
    const { length, breadth, ...trunk } = behindTheHead({ ...eats, heading: eats.face, ...size });
    expect(fed.bears(trunk.x, trunk.y, eats.face, length, breadth)).toBe(true);
    const from = at(14, 2, WEST);
    const there = leewayOf(fed, size).way(from, eats) ?? [];
    const last = there[there.length - 1];
    // One step before it, already turned to it.
    expect(last?.face).toBe(eats.face);
    expect(eats.x - (last?.x ?? 0)).toBeGreaterThan(0);
    expect(eats.x - (last?.x ?? 0)).toBeLessThan(size.length);
    expect(isClear(fed, size, stances(from, there.slice(0, -1), { ...eats, ...last, face: eats.face }))).toBe(
      true,
    );
    const [first, ...others] = leewayOf(fed, size).way(eats, from) ?? [];
    expect([first?.back, first?.y, first?.face]).toEqual([true, eats.y, eats.face]);
    expect(eats.x - (first?.x ?? 0)).toBeGreaterThan(0);
    expect(eats.x - (first?.x ?? 0)).toBeLessThan(size.length * 0.6);
    const backed = { ...eats, x: first?.x ?? 0 };
    expect(isClear(fed, size, stances(backed, others, from))).toBe(true);
    // Where it would stand in the trough with its feet it does not go.
    expect(leewayOf(fed, size).way(from, at(8, 5, EAST))).toBeNull();
  });

  it('goes backwards out of a corner in which it cannot turn, and on forwards as soon as it can', () => {
    // A niche three cells broad in the west wall of a court.
    const niche = drawn(
      '######################',
      '##########...........#',
      '##########...........#',
      '##########...........#',
      '#....................#',
      '#....................#',
      '#....................#',
      '##########...........#',
      '##########...........#',
      '##########...........#',
      '######################',
    );
    for (const size of [GOAT, DONKEY]) {
      const from = at(4, 5, WEST + 0.05);
      const to = at(16, 5, NORTH);
      const stands = leewayOf(niche, size).way(from, to) ?? [];
      expect(stands[0]?.back).toBe(true);
      // It backs no farther than it has to: as soon as it can turn, it does.
      expect(stands.filter((s) => s.back).length).toBeLessThan(3);
      expect(Math.max(...stands.filter((s) => s.back).map((s) => s.x))).toBeLessThan(cell(14));
      expect(isClear(niche, size, stances(from, stands, to))).toBe(true);
      expect(leewayOf(niche, size).from(from)(to)).toBe(true);
    }
    // Where it can turn round it does not go backwards.
    expect(leewayOf(yard, DONKEY).way(at(20, 15, WEST), at(20, 15, EAST))).toEqual([]);
  });

  it('goes straight through a gate until the whole of it is inside, also when it was stopped half-way', () => {
    const gated = drawn(
      '####################',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '########...#########',
      '########...#########',
    );
    const gate = { x: cell(9), y: 10 / LIST.per, face: NORTH };
    const leeway = leewayOf(gated, DONKEY);
    const inside = leeway.behind(gate);
    expect(inside?.x).toBeCloseTo(gate.x);
    expect(inside && gated.bears(inside.x, inside.y, NORTH, DONKEY.length, DONKEY.breadth)).toBe(true);
    const bed = at(4, 4, SOUTH);
    // Its hind legs are still outside.
    const stopped = { x: cell(9), y: cell(8), face: NORTH + 0.1 };
    expect(gated.bears(stopped.x, stopped.y, stopped.face, DONKEY.length, DONKEY.breadth)).toBe(false);
    const stands = leeway.way(stopped, bed, gate) ?? [];
    expect(stands[0]).toEqual({ x: inside?.x, y: inside?.y });
    const from = { ...(inside ?? gate), face: NORTH };
    expect(isClear(gated, DONKEY, stances(from, stands.slice(1), bed))).toBe(true);
  });

  it('tells for many places at once which of them can be reached', () => {
    const reached = leewayOf(yard, DONKEY).from(at(6, 5, NORTH));
    expect(reached(at(19, 5, NORTH))).toBe(true);
    expect(reached(at(6, 15, EAST))).toBe(true);
    const parted = drawn(
      '########################',
      '#..........#...........#',
      '#..........#...........#',
      '#..........#...........#',
      '#..........#...........#',
      '#..........#...........#',
      '#......................#',
      '#......................#',
      '#..........#...........#',
      '#..........#...........#',
      '#..........#...........#',
      '#..........#...........#',
      '########################',
    );
    const [small, large] = [DONKEY, OX].map((size) => leewayOf(parted, size).from(at(5, 5, EAST)));
    expect([small?.(at(5, 6, WEST)), small?.(at(17, 5, EAST))]).toEqual([true, true]);
    // The gap in the wall is two cells high.
    expect([large?.(at(5, 6, WEST)), large?.(at(17, 5, EAST))]).toEqual([true, false]);
  });
});

describe('in the yards of all pictures', () => {
  const LOOKS = Object.entries(PICTURES).flatMap(([name, drawing]) =>
    Object.keys(drawing.looks).flatMap((look) => {
      const key = look ? `${name}-${look}` : name;
      const floor = floorOf(key, drawing.w, drawing.h);
      return floor && drawing.w * drawing.h <= 9 ? [{ key, floor, w: drawing.w, h: drawing.h }] : [];
    }),
  );

  it.each([
    ['a goat', GOAT],
    ['a donkey', DONKEY],
  ] as const)('%s has floor under all of its body on every way that is found for it', (_, size) => {
    let [asked, bent, none] = [0, 0, 0];
    const wrong: string[] = [];
    for (const { key, floor, w, h } of LOOKS) {
      const leeway = leewayOf(floor, size);
      const places: Stance[] = [];
      for (let k = 0; k < 400 && places.length < 6; k++) {
        const x = w * ((k * 0.6180339 + 0.31) % 1);
        const y = h * ((k * 0.7548776 + 0.13) % 1);
        const face = ((k * 0.5698402) % 1) * Math.PI * 2;
        if (leeway.fits(x, y, face)) places.push({ x, y, face });
      }
      places.forEach((from, k) => {
        for (const to of places.slice(k + 1)) {
          asked++;
          const stands = leeway.way(from, to);
          if (!stands) {
            none++;
            continue;
          }
          if (stands.length > 0) bent++;
          if (!isClear(floor, size, stances(from, stands, to))) wrong.push(key);
        }
      });
    }
    expect(asked).toBeGreaterThan(1500);
    expect(bent).toBeGreaterThan(asked * 0.2);
    // Often it stands where there is no room to turn, and none to go on: that is told as well.
    expect(none).toBeLessThan(asked * 0.5);
    expect(wrong).toEqual([]);
  });

  it('is measured once for those of nearly one size', () => {
    const { floor } = LOOKS[0] ?? { floor: null };
    if (!floor) throw new Error('no floors');
    expect(leewayOf(floor, { length: 0.341, breadth: 0.11 })).toBe(
      leewayOf(floor, { length: 0.345, breadth: 0.108 }),
    );
    expect(leewayOf(floor, GOAT)).not.toBe(leewayOf(floor, DONKEY));
    expect(leewayOf(floor, GOAT)).toBeInstanceOf(Leeway);
  });
});
