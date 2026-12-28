// SPDX-License-Identifier: GPL-3.0-or-later
//
// The floors that the workshop has read off its models (art/blender/floors.py), against the pictures made from the
// same models; and the way round a wall.
import { describe, expect, it } from 'vitest';
import LIST from '../../../src/art/floors.json';
import { across, Floor, floorOf } from '../../../src/life/floors';
import { PICTURES } from '../../../src/render/pictures';

/** A floor drawn by hand, a cell for each letter: `.` in the open, `o` under a roof, `^` a step higher, `#` none. */
function drawn(...rows: readonly string[]): Floor {
  const letters = '#.o^';
  const cells = [...rows.join('')].map((c) => letters.indexOf(c));
  return new Floor(rows[0]?.length ?? 0, rows.length, Uint8Array.from(cells));
}

/** The middle of a cell, in tiles. */
const cell = (n: number): number => (n + 0.5) / LIST.per;

/** Every look that has a floor. */
const LOOKS = Object.entries(PICTURES).flatMap(([name, drawing]) =>
  Object.entries(drawing.looks).flatMap(([look, has]) => {
    const key = look ? `${name}-${look}` : name;
    const floor = floorOf(key, drawing.w, drawing.h);
    return floor ? [{ key, floor, look: has, w: drawing.w, h: drawing.h }] : [];
  }),
);

describe('the floors of the pictures', () => {
  it('belong to looks that there are, and have their size', () => {
    expect(LOOKS.length).toBe(Object.keys(LIST.looks).length);
    for (const { key, w, h } of LOOKS) {
      const line = (LIST.looks as Readonly<Record<string, string>>)[key] ?? '';
      let cells = 0;
      for (const [, , many] of line.matchAll(/([a-z])(\d*)/g)) cells += many ? Number(many) : 1;
      expect([key, cells]).toEqual([key, w * h * LIST.per ** 2]);
    }
  });

  it('are there for every house, shop, pen and post in which somebody stands', () => {
    const missing = Object.entries(PICTURES).flatMap(([name, drawing]) =>
      Object.entries(drawing.looks)
        // The river gauge is nothing but a stair down to the water.
        .filter(
          ([, look]) => (look.folk?.length ?? 0) > 0 && drawing.w * drawing.h <= 20 && name !== 'nilometer',
        )
        .map(([look]) => (look ? `${name}-${look}` : name))
        .filter((key) => !(key in LIST.looks)),
    );
    expect(missing).toEqual([]);
  });

  it('hold nearly everybody who stands on the ground in the picture', () => {
    const [on, off] = [[] as string[], [] as string[]];
    for (const { key, floor, look } of LOOKS) {
      for (const [x, y, z] of look.folk ?? []) {
        // On a roof, on a scaffold, or down in a pit.
        if (z > 0.06 || z < -0.02) continue;
        const beside = Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8).some((way) =>
          floor.floored(x + Math.cos(way) * 0.1, y + Math.sin(way) * 0.1),
        );
        (floor.floored(x, y) || beside ? on : off).push(`${key} ${x},${y}`);
      }
    }
    expect(on.length).toBeGreaterThan(560);
    expect(off).toEqual([]);
  });

  it('and most of those have a way there from the door', () => {
    let [all, reached] = [0, 0];
    for (const { floor, look } of LOOKS) {
      const [door] = look.doors ?? [];
      if (!door) continue;
      for (const [x, y, z] of look.folk ?? []) {
        if (z > 0.06) continue;
        all++;
        if (floor.way(door[0], door[1], x, y)) reached++;
      }
    }
    expect(all).toBeGreaterThan(250);
    expect(reached / all).toBeGreaterThan(0.92);
  });
});

describe('whether two places of a yard belong together', () => {
  it('is known without looking for the way, and as surely as if one had', () => {
    let apart = 0;
    let asked = 0;
    const wrong: string[] = [];
    for (const { key, floor, w, h } of LOOKS) {
      for (let k = 0; k < 24; k++) {
        const [x0, y0] = [w * ((k * 0.6180339 + 0.31) % 1), h * ((k * 0.7548776 + 0.13) % 1)];
        const [x1, y1] = [w * ((k * 0.5698402 + 0.57) % 1), h * ((k * 0.4142135 + 0.71) % 1)];
        if (!floor.floored(x0, y0) || !floor.floored(x1, y1)) continue;
        asked++;
        const way = floor.way(x0, y0, x1, y1) !== null;
        if (!way) apart++;
        if (floor.joined(x0, y0, x1, y1) !== way)
          wrong.push(`${key}: ${x0.toFixed(2)},${y0.toFixed(2)} to ${x1.toFixed(2)},${y1.toFixed(2)}`);
      }
    }
    expect(asked).toBeGreaterThan(1000);
    expect(apart).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  });
});

describe('a floor', () => {
  const yard = drawn(
    '################',
    '#.......#......#',
    '#.......#......#',
    '#.......#......#',
    '#.......#......#',
    '#.......#......#',
    '#..............#',
    '#..............#',
    '#..............#',
    '#ooooo.........#',
    '#ooooo.....^^^^#',
    '################',
  );

  it('knows what is open, what has a roof, and where nobody can stand', () => {
    expect([yard.floored(cell(3), cell(3)), yard.open(cell(3), cell(3))]).toEqual([true, true]);
    expect([yard.floored(cell(3), cell(9)), yard.open(cell(3), cell(9))]).toEqual([true, false]);
    expect([yard.floored(cell(8), cell(3)), yard.open(cell(8), cell(3))]).toEqual([false, false]);
    expect(yard.floored(-1, 0.1) || yard.floored(0.1, 9)).toBe(false);
    expect(yard.height(cell(12), cell(10))).toBeCloseTo(LIST.rise);
    expect(yard.height(cell(12), cell(8))).toBe(0);
  });

  it('holds a beast where the whole of it has room, whichever way it lies', () => {
    const [x, y] = [cell(5), cell(4)];
    expect(yard.holds(x, y, 0, 0.3, 0.1)).toBe(true);
    // Too long to lie across, not to lie along.
    expect(yard.holds(x, y, 0, 0.42, 0.1)).toBe(false);
    expect(yard.holds(x, y, Math.PI / 2, 0.42, 0.1)).toBe(true);
    // Not half under the roof, and not with two feet on a step.
    expect(yard.holds(cell(5), cell(8), Math.PI / 2, 0.25, 0.1)).toBe(false);
    expect(yard.holds(cell(12), cell(9), Math.PI / 2, 0.2, 0.05)).toBe(false);
  });

  it('knows how far a wall to the south hides whoever stands there', () => {
    expect(yard.hidden(cell(4), cell(3))).toBe(0);
    // Three cells of it: beyond the footprint nothing stands.
    expect(yard.hidden(cell(4), cell(8))).toBe(0.75);
    expect(yard.hidden(cell(4), cell(6))).toBe(0.5);
  });

  it('is crossed round a wall, and straight where nothing is in the way', () => {
    expect(yard.way(cell(3), cell(2), cell(5), cell(7))).toEqual([]);
    const bends = yard.way(cell(5), cell(2), cell(12), cell(2));
    expect(bends?.length).toBeGreaterThan(0);
    // Every part of the way is on the floor, and it passes under the end of the wall.
    let at = { x: cell(5), y: cell(2) };
    for (const to of [...(bends ?? []), { x: cell(12), y: cell(2) }]) {
      for (let t = 0; t <= 1; t += 0.05)
        expect(yard.floored(at.x + (to.x - at.x) * t, at.y + (to.y - at.y) * t)).toBe(true);
      at = to;
    }
    expect(Math.max(...(bends ?? []).map((p) => p.y))).toBeGreaterThan(cell(5));
  });

  it('has no way where a wall goes right across, and says so', () => {
    const shut = drawn('.....#....', '.....#....', '.....#....', '.....#....');
    expect(shut.way(cell(1), cell(1), cell(8), cell(2))).toBeNull();
    // Whoever has to go there all the same goes straight.
    expect(across({ x: 5, y: 7, floor: shut }, { x: 5 + cell(1), y: 7 }, { x: 5 + cell(8), y: 7.1 })).toEqual(
      [],
    );
  });

  it('gives its bends on the map, from the corner of the building', () => {
    const [here] = across(
      { x: 10, y: 20, floor: yard },
      { x: 10 + cell(5), y: 20 + cell(2) },
      { x: 10 + cell(12), y: 20 + cell(2) },
    );
    expect(here?.x).toBeGreaterThan(10);
    expect(here?.y).toBeGreaterThan(20);
    expect(here?.x).toBeLessThan(11);
  });
});
