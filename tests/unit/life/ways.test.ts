// SPDX-License-Identifier: GPL-3.0-or-later
//
// Ways on foot over a plan drawn by hand: how far something is when a wall lies between, short ways close along a
// wall, the way out for one who flees, and who is found among many.
import { describe, expect, it } from 'vitest';
import type { Being } from '../../../src/life/being';
import { CrowdGrid } from '../../../src/life/crowd';
import type { Point } from '../../../src/life/floors';
import { G } from '../../../src/life/land';
import { Route } from '../../../src/life/ways';
import { plan } from './plan';

describe('how far it is on foot', () => {
  const { land, ways, tile } = plan(
    '...........',
    '.#########.',
    '.#.......#.',
    '.#.......#.',
    '.###.#####.',
    '...........',
    '...........',
  );
  const from = (x: number, y: number, reach = 40): void => ways.around('person', x + 0.5, y + 0.5, reach);

  it('is the way round a wall, not the straight line through it', () => {
    from(8, 0);
    // Two tiles as the kite flies: along the wall, down its side, to the gate in the south and up again.
    expect(ways.afoot(tile(8, 2))).toBeGreaterThan(15);
    expect(ways.afoot(tile(8, 0))).toBe(0);
    expect(ways.afoot(tile(4, 0))).toBeCloseTo(4, 5);
  });

  it('has no end where nobody can get to, or farther than was asked', () => {
    from(8, 0);
    expect(ways.afoot(tile(5, 1))).toBe(Number.POSITIVE_INFINITY);
    from(7, 0, 6);
    expect(ways.afoot(tile(7, 2))).toBe(Number.POSITIVE_INFINITY);
    expect(ways.afoot(tile(2, 0))).toBeCloseTo(5, 5);
    // What was measured farther out answers a nearer question, too.
    from(8, 0);
    from(8, 0, 6);
    expect(ways.afoot(tile(8, 2))).toBeGreaterThan(15);
  });

  it('is asked anew from another point, and after the ground has changed', () => {
    from(3, 3);
    expect(ways.afoot(tile(3, 3))).toBe(0);
    expect(ways.afoot(tile(4, 5))).toBeLessThan(4);
    from(8, 0);
    expect(ways.afoot(tile(3, 3))).toBeGreaterThan(10);
    expect(land.ground[tile(0, 0)]).toBe(G.Bare);
  });

  it('counts tiles, and not what they cost', () => {
    const over = plan('=====', 'sssss', 'sssss');
    over.ways.around('person', 0.5, 0.5, 20);
    expect(over.ways.afoot(over.tile(4, 0))).toBeCloseTo(4, 5);
    over.ways.around('person', 0.5, 2.5, 20);
    // It may take the road, which is longer and easier; the length is that of the way it takes.
    expect(over.ways.afoot(over.tile(4, 2))).toBeGreaterThanOrEqual(4);
    expect(over.ways.afoot(over.tile(4, 2))).toBeLessThan(6);
  });
});

describe('a few steps', () => {
  const { ways } = plan('......', '..##..', '..##..', '......');

  it('need no search close along a wall, but do round its corner', () => {
    // A hand's breadth from the north wall, from the one corner to the other.
    expect(ways.hop('person', 2.1, 0.9, 3.5, 0.9)).toBe(true);
    // Straight through the corner.
    expect(ways.hop('person', 1.7, 1.6, 2.4, 0.8)).toBe(false);
    expect(ways.hop('person', 1.5, 1.5, 4.5, 1.5)).toBe(false);
  });

  it('are found at once, longer ways along a wall in their turn', () => {
    const short = new Route();
    ways.ask(short, 'person', 2.1, 0.9, 3.5, 0.9);
    expect(short.state).toBe('ready');
    expect(short.whole).toBe(true);
    const round = new Route();
    ways.ask(round, 'person', 1.5, 1.5, 4.5, 1.5);
    expect(round.state).toBe('asked');
    for (let k = 0; k < 20 && round.state !== 'ready'; k++) ways.work(200);
    expect(round.whole).toBe(true);
    expect(round.length).toBeGreaterThan(3.4);
  });

  it('are what one takes who follows another, over whatever grows, but never through a wall', () => {
    expect(ways.after('person', 2.1, 0.9, 3.3, 0.9)).toBe(true);
    // Farther off it keeps the usual room, and so does not graze the corner.
    expect(ways.after('person', 0.5, 0.9, 5.5, 0.9)).toBe(false);
    expect(ways.after('person', 0.5, 0.5, 5.5, 0.5)).toBe(true);
    expect(ways.after('person', 1.8, 1.5, 2.6, 1.5)).toBe(false);
  });
});

describe('a way out', () => {
  /** How near a way comes to a point, looked at in every twentieth of a tile. */
  function nearest(from: Point, way: readonly Point[], to: Point): number {
    let least = Number.POSITIVE_INFINITY;
    let at = from;
    for (const next of way) {
      const steps = Math.ceil(Math.hypot(next.x - at.x, next.y - at.y) * 20);
      for (let k = 0; k <= steps; k++) {
        const [x, y] = [at.x + ((next.x - at.x) * k) / steps, at.y + ((next.y - at.y) * k) / steps];
        least = Math.min(least, Math.hypot(x - to.x, y - to.y));
      }
      at = next;
    }
    return least;
  }
  const anywhere = (): boolean => true;
  const me = { x: 5.5, y: 1.5 };

  it('leads round the corner of a lane, away from whoever comes along it', () => {
    const { ways } = plan('#######', '#.....#', '#####.#', '#####.#', '#####.#', '#####.#', '#######');
    const from = { x: 3.5, y: 1.5 };
    const dog = { x: 1.5, y: 1.5, keeps: 1.7 };
    const way = ways.out('dog', from, [dog], 7, anywhere) as Point[];
    const end = way[way.length - 1];
    expect([Math.floor(end.x), Math.floor(end.y)]).toEqual([5, 5]);
    // In two stretches, neither of them through the wall.
    expect(way.length).toBe(2);
    let at: Point = from;
    for (const next of way) {
      expect(ways.after('dog', at.x, at.y, next.x, next.y)).toBe(true);
      at = next;
    }
    expect(nearest(from, way, dog)).toBeGreaterThan(1.9);
  });

  it('goes the long way round when the short one leads past them', () => {
    const { ways } = plan('#########', '#.......#', '#.#####.#', '#.#####.#', '#.......#', '#########');
    // From the middle of the north lane there are two ways to the south; the dog stands in the shorter.
    const from = { x: 3.5, y: 1.5 };
    const dog = { x: 1.5, y: 1.5, keeps: 1.7 };
    const way = ways.out('dog', from, [dog], 12, anywhere) as Point[];
    expect(way[0].x).toBeGreaterThan(5);
    expect(nearest(from, way, dog)).toBeGreaterThanOrEqual(1.7);
    expect(Math.hypot(way[way.length - 1].x - dog.x, way[way.length - 1].y - dog.y)).toBeGreaterThan(5);
  });

  it('does not lead past a second danger, either', () => {
    const { ways } = plan('###########', '#.........#', ...Array(5).fill('#####.#####'), '###########');
    const dog = { x: 2.5, y: 1.5, keeps: 2 };
    const alone = ways.out('dog', me, [dog], 6, anywhere) as Point[];
    expect(alone[alone.length - 1].x).toBeGreaterThan(9);
    const man = { x: 8.5, y: 1.5, keeps: 2 };
    const way = ways.out('dog', me, [dog, man], 6, anywhere) as Point[];
    expect(way[way.length - 1].y).toBeGreaterThan(5);
    expect(nearest(me, way, man)).toBeGreaterThanOrEqual(2);
  });

  it('is none in a dead end, and none where nobody could stay', () => {
    const { ways } = plan('#######', '#.....#', '#######');
    const dog = { x: 2.5, y: 1.5, keeps: 2 };
    expect(ways.out('dog', me, [dog], 6, anywhere)).toBeNull();
    const open = plan('#########', '#.......#', '#########').ways;
    // The dog is a tile away, so that is the most one can keep from it.
    const close = { ...dog, keeps: 0.85 };
    expect(open.out('dog', { x: 3.5, y: 1.5 }, [close], 6, anywhere)).not.toBeNull();
    expect(open.out('dog', { x: 3.5, y: 1.5 }, [close], 6, () => false)).toBeNull();
  });

  it('is no farther than the middle of its own tile for a small one in the corner of it, and never nowhere', () => {
    const { ways } = plan('#####', '#...#', '#...#', '#...#', '#####');
    const goose = { x: 2.1, y: 2.1 };
    const child = { x: 1.6, y: 1.6, keeps: 0.3 };
    const middle = (x: number, y: number): boolean => Math.floor(x) === 2 && Math.floor(y) === 2;
    expect(ways.out('person', goose, [child], 0.9, middle)).toEqual([{ x: 2.5, y: 2.5 }]);
    // But not when the way to it leads past whoever comes.
    const before = { x: 2.35, y: 2.35, keeps: 0.3 };
    expect(ways.out('person', goose, [before], 0.9, middle)).toBeNull();
  });

  it('is walked as it was seen, without a search', () => {
    const { ways } = plan('......', '..##..', '..##..', '......');
    const route = new Route();
    const way = [
      { x: 5, y: 0.5 },
      { x: 5, y: 3 },
    ];
    ways.lay(route, 'dog', 1, 0.5, way);
    expect([route.state, route.whole, route.n]).toEqual(['ready', true, 2]);
    expect(route.length).toBeCloseTo(6.5, 5);
    expect([route.x1, route.y1]).toEqual([5, 3]);
  });
});

describe('who is near', () => {
  const someone = (x: number, y: number, more: Partial<Being> = {}): Being =>
    ({
      x,
      y,
      hidden: false,
      air: null,
      gone: false,
      bearer: null,
      holed: false,
      kind: { length: 0.1 },
      length: 0.1,
      ...more,
    }) as unknown as Being;

  it('is asked for by what one looks for: a hundred others may stand nearer', () => {
    const dog = someone(12.5, 12.5);
    const crowd = Array.from({ length: 100 }, (_, k) =>
      someone(8 + (k % 10) * 0.4, 8 + Math.floor(k / 10) * 0.4),
    );
    const grid = new CrowdGrid();
    grid.fill([dog, ...crowd], 20, 20);
    const out: Being[] = [];
    const any = grid.around(10, 10, 5, out, 32);
    expect(any).toBe(32);
    expect(out.slice(0, any)).not.toContain(dog);
    const wanted = grid.around(10, 10, 5, out, 32, (b) => b === dog);
    expect(out.slice(0, wanted)).toEqual([dog]);
  });

  it('is a boat too, with every part of her hull, once and among the first', () => {
    const boat = someone(10, 14, { kind: { length: 2.6 }, length: 2.6 } as unknown as Partial<Being>);
    const dog = someone(10, 14.5);
    const grid = new CrowdGrid();
    grid.fill([dog, boat], 20, 20);
    const out: Being[] = [];
    // Her bow may be within two tiles and a half of the point, although her middle is not.
    expect(out.slice(0, grid.around(10, 11, 2.5, out, 32))).toEqual([boat]);
    expect(grid.around(10, 9, 2.5, out, 32)).toBe(0);
    expect(out.slice(0, grid.around(10, 14, 2.5, out, 32))).toEqual([boat, dog]);
  });

  it('is nobody who is indoors, in the air, down a hole or on a back', () => {
    const grid = new CrowdGrid();
    const away = [{ hidden: true }, { air: {} }, { holed: true }, { bearer: {} }, { gone: true }];
    grid.fill(
      away.map((more) => someone(5, 5, more as unknown as Partial<Being>)),
      10,
      10,
    );
    expect(grid.around(5, 5, 3, [], 10)).toBe(0);
  });
});
