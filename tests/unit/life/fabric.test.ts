// SPDX-License-Identifier: GPL-3.0-or-later
//
// The town's fabric: it grows on free, dry ground only, never before a door, never across anybody's way,
// the same every time, denser as the town grows older, and it gives way to what the player builds.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { newGame } from '../../../src/core';
import { makeBuilding } from '../../../src/core/state';
import {
  type Building,
  type BuildingId,
  Crop,
  Feature,
  type GameState,
  type SimContext,
  Terrain,
} from '../../../src/core/types';
import { type FabricSources, growFabric, type Piece } from '../../../src/life/fabric';

/** As if every piece had been photographed with three looks, and every building had walls right round its plot. */
const ALL: FabricSources = { looks: () => 3, doors: () => [], gap: () => 0.06 };

/** A flat dry plain without river, trees or roads, and the mission's own rules. */
function plain(mission = 'm5'): { s: GameState; ctx: SimContext } {
  const { state: s, ctx } = newGame(CONTENT, mission, 'standard');
  const { map } = s;
  map.terrain.fill(Terrain.Soil);
  map.elev.fill(100);
  map.water.fill(0);
  map.feature.fill(Feature.None);
  map.plan.fill(0);
  map.crop.fill(Crop.None);
  map.bld.fill(0);
  map.rev++;
  s.buildings = [];
  s.day = 5000;
  return { s, ctx };
}

function home(
  s: GameState,
  x: number,
  y: number,
  since?: number,
  level = 3,
  type: BuildingId = 'house',
): Building {
  const b = makeBuilding(CONTENT, s.buildings.length + 1, type, x, y);
  b.built = 1;
  b.level = level;
  if (since !== undefined) b.since = since;
  s.buildings.push(b);
  for (let ty = y; ty < y + b.h; ty++)
    for (let tx = x; tx < x + b.w; tx++) s.map.bld[ty * s.map.w + tx] = b.id;
  return b;
}

/** A quarter of homes with lanes of two tiles between them. */
function quarter(mission = 'm5', since?: number): { s: GameState; ctx: SimContext } {
  const { s, ctx } = plain(mission);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) home(s, 14 + col * 4, 14 + row * 4, since);
  }
  return { s, ctx };
}

const tilesOf = (p: Piece): [number, number][] =>
  Array.from({ length: p.w * p.h }, (_, k) => [p.x + (k % p.w), p.y + Math.floor(k / p.w)]);

/** How many parts the ground falls into that people can walk on. */
function partsOfTheGround(s: GameState, pieces: readonly Piece[]): number {
  const { map } = s;
  const shut = new Uint8Array(map.w * map.h);
  for (let i = 0; i < shut.length; i++) shut[i] = map.bld[i] !== 0 ? 1 : 0;
  for (const p of pieces) if (p.closed) for (const [x, y] of tilesOf(p)) shut[y * map.w + x] = 1;
  let parts = 0;
  for (let i = 0; i < shut.length; i++) {
    if (shut[i]) continue;
    parts++;
    const todo = [i];
    shut[i] = 1;
    while (todo.length > 0) {
      const at = todo.pop() as number;
      const x = at % map.w;
      for (const [near, ok] of [
        [at - 1, x > 0],
        [at + 1, x < map.w - 1],
        [at - map.w, at >= map.w],
        [at + map.w, at < shut.length - map.w],
      ] as const) {
        if (ok && !shut[near]) {
          shut[near] = 1;
          todo.push(near);
        }
      }
    }
  }
  return parts;
}

describe('the fabric of a town', () => {
  it('fills an old quarter with many kinds of things, each on ground of its own', () => {
    const { s, ctx } = quarter();
    const pieces = growFabric(s, ctx, ALL);
    expect(pieces.length).toBeGreaterThan(40);
    expect(new Set(pieces.map((p) => p.name)).size).toBeGreaterThan(8);
    const seen = new Set<string>();
    for (const p of pieces) {
      for (const [x, y] of tilesOf(p)) {
        expect(s.map.bld[y * s.map.w + x]).toBe(0);
        expect(seen.has(`${x},${y}`)).toBe(false);
        seen.add(`${x},${y}`);
      }
    }
  });

  it('cuts off nobody: the ground hangs together as it did before', () => {
    const { s, ctx } = quarter();
    expect(partsOfTheGround(s, [])).toBe(1);
    expect(partsOfTheGround(s, growFabric(s, ctx, ALL))).toBe(1);
  });

  it('keeps the ground before every door free', () => {
    const { s, ctx } = quarter();
    const doors = (): [number, number][] => [[0.6, 1.9]];
    const pieces = growFabric(s, ctx, { ...ALL, doors });
    const taken = new Set(pieces.flatMap((p) => tilesOf(p).map(([x, y]) => `${x},${y}`)));
    for (const b of s.buildings) {
      expect(taken.has(`${b.x},${b.y + 2}`)).toBe(false);
      expect(taken.has(`${b.x},${b.y + 3}`)).toBe(false);
    }
  });

  it('is the same every time, and does not touch the state', () => {
    const { s, ctx } = quarter();
    const before = JSON.stringify(s.buildings);
    expect(growFabric(s, ctx, ALL)).toEqual(growFabric(s, ctx, ALL));
    expect(JSON.stringify(s.buildings)).toBe(before);
  });

  it('grows with the years', () => {
    const young = quarter('m5', 4990);
    const middle = quarter('m5', 4850);
    const old = quarter('m5', 1000);
    const count = (q: { s: GameState; ctx: SimContext }) =>
      growFabric(q.s, q.ctx, ALL).filter((p) => p.name !== 'fab-bricks').length;
    expect(count(young)).toBe(0);
    expect(count(middle)).toBeGreaterThan(0);
    expect(count(old)).toBeGreaterThan(count(middle));
  });

  it('makes bricks only beside what is walled with them, and none in the ages before', () => {
    const beside = (mission: string, type: BuildingId): number => {
      const { s, ctx } = plain(mission);
      for (let row = 0; row < 5; row++)
        for (let col = 0; col < 5; col++) home(s, 14 + col * 6, 14 + row * 6, undefined, 1, type).built = 0.4;
      return growFabric(s, ctx, ALL).filter((p) => p.name === 'fab-bricks').length;
    };
    for (const type of ['granary', 'potter', 'storehouse'] as const) {
      expect(beside('m3', type), `${type} in m3`).toBeGreaterThan(10);
      expect(beside('m2', type), `${type} in m2`).toBe(0);
    }
    for (const type of ['well', 'dock', 'market', 'shaduf', 'garden', 'pyramid'] as const)
      expect(beside('m5', type), type).toBe(0);
  });

  it('gives way to what the player builds, and leaves what is far away as it was', () => {
    const { s, ctx } = quarter();
    const before = growFabric(s, ctx, ALL);
    const gone = before.find((p) => p.closed && p.x > 26) as Piece;
    s.map.crop[gone.y * s.map.w + gone.x] = Crop.Grain;
    const after = growFabric(s, ctx, ALL);
    expect(after.some((p) => tilesOf(p).some(([x, y]) => x === gone.x && y === gone.y))).toBe(false);
    const west = (list: Piece[]) => list.filter((p) => p.x < 17 && Math.abs(p.y - gone.y) > 6);
    expect(west(after)).toEqual(west(before));
  });

  it('keeps off wet ground, roads and the bank', () => {
    const { s, ctx } = quarter();
    const { map } = s;
    for (let y = 0; y < map.h; y++) {
      map.terrain[y * map.w + 12] = Terrain.Water;
      map.feature[y * map.w + 25] = Feature.Road;
    }
    for (const p of growFabric(s, ctx, ALL)) {
      for (const [x] of tilesOf(p)) {
        expect(x).not.toBe(25);
        expect(Math.abs(x - 12)).toBeGreaterThan(1);
      }
    }
  });

  it('shows the early forms in the early missions, and nothing that has no picture', () => {
    const early = quarter('m1');
    expect(early.ctx.mission.yearBC).toBeGreaterThan(3300);
    const names = growFabric(early.s, early.ctx, ALL).map((p) => p.name);
    expect(names.filter((n) => n.startsWith('fab-')).every((n) => n.endsWith('Early'))).toBe(true);
    const later = quarter('m7');
    const known = { ...ALL, looks: (name: string) => (name === 'fab-oven' ? 2 : 0) };
    const only = growFabric(later.s, later.ctx, known);
    expect(only.length).toBeGreaterThan(0);
    expect(only.every((p) => p.name === 'fab-oven' && p.look < 2)).toBe(true);
  });

  it('runs a wall from the wall of one building to that of another, and puts none anywhere else', () => {
    const { s, ctx } = plain();
    const { map } = s;
    // Four nooks between buildings that wish for nothing but walls: one and two tiles broad, two open to the south and
    // two to the east. And a row with lanes that lead through.
    const corners = '14,14 17,14 15,12 24,14 28,14 26,12 24,12 14,24 14,27 12,25 24,24 24,28 22,26 22,24';
    for (const at of `${corners} 40,14 43,14 47,14 40,17 43,17 47,17`.split(' ')) {
      const [x, y] = at.split(',').map(Number) as [number, number];
      home(s, x, y, undefined, 0, 'physician');
    }
    const wallsWith = (gap: (b: Building, x: number, y: number) => number): Piece[] => {
      const list: Piece[] = [];
      for (let n = 0; n < 12; n++) {
        // Whether one has a wall is thrown for each building: with another number it is another throw.
        for (const b of s.buildings) b.id += 20;
        for (let i = 0; i < map.bld.length; i++) if (map.bld[i]) map.bld[i] = (map.bld[i] as number) + 20;
        // The doors lead away from the nooks.
        const doors = (b: Building): [number, number][] => [b.y < 20 ? [1, 0] : [0, 1]];
        list.push(...growFabric(s, ctx, { ...ALL, doors, gap }));
      }
      return list;
    };
    const walls = wallsWith(() => 0.13);
    expect([...new Set(walls.map((p) => p.name))].sort()).toEqual([
      'fab-wall',
      'fab-wallDown',
      'fab-wallShort',
      'fab-wallSmall',
    ]);
    const stands = (x: number, y: number): boolean => map.bld[y * map.w + x] !== 0;
    for (const { name, x, y, w, h } of walls) {
      const down = /Down|Short/.test(name);
      const both = down ? stands(x, y - 1) && stands(x, y + h) : stands(x - 1, y) && stands(x + w, y);
      expect(both, `${name} at ${x},${y}`).toBe(true);
      expect(x, 'in no lane').toBeLessThan(40);
    }
    // Next to buildings that stand far inside their plots, or have nothing there but posts, it would end in the air.
    expect(wallsWith(() => 0.2)).toEqual([]);
    const east = wallsWith((_, x, y) => (x === 28 || y === 28 ? 0.2 : 0));
    expect(new Set(east.map((p) => p.name))).toEqual(new Set(['fab-wallSmall', 'fab-wallShort']));
  });

  it('opens a yard towards its home', () => {
    const { s, ctx } = quarter();
    const yards = growFabric(s, ctx, ALL).filter((p) => p.name.startsWith('fab-yard'));
    expect(yards.length).toBeGreaterThan(5);
    for (const yard of yards) {
      const own = s.buildings.find((b) => b.id === yard.of) as Building;
      expect(yard.look === 2).toBe(yard.y < own.y);
    }
  });
});

describe('the trees that nobody planted', () => {
  const RIVER = 30;
  const WIDE = 5;
  const FROM: FabricSources = { ...ALL, tree: () => 'tree-acacia' };

  /** The plain with a river through it. */
  function riverside(mission = 'm5'): { s: GameState; ctx: SimContext } {
    const { s, ctx } = plain(mission);
    const { map } = s;
    for (let y = 0; y < map.h; y++)
      map.terrain.fill(Terrain.Water, y * map.w + RIVER, y * map.w + RIVER + WIDE);
    map.rev++;
    return { s, ctx };
  }

  const wild = (s: GameState, ctx: SimContext, from = FROM): Piece[] =>
    growFabric(s, ctx, from).filter((p) => p.of === 0);
  const fromTheWater = (p: Piece): number => (p.x < RIVER ? RIVER - p.x : p.x - RIVER - WIDE + 1);

  /** Of one bank: in which rows one stands, and the most rows on end without one. */
  function rowOf(trees: readonly Piece[], west: boolean, h: number): { rows: Set<number>; gap: number } {
    const rows = new Set(trees.filter((p) => p.x < RIVER === west && fromTheWater(p) <= 2).map((p) => p.y));
    let [gap, now] = [0, 0];
    for (let y = 1; y < h - 1; y++) {
      now = rows.has(y) ? 0 : now + 1;
      gap = Math.max(gap, now);
    }
    return { rows, gap };
  }

  it('stand in a loose row on both banks, on the lip or just behind it, with gaps between', () => {
    for (const mission of ['m3', 'm4', 'm5', 'm6', 'm7', 'm8']) {
      const { s, ctx } = riverside(mission);
      const trees = wild(s, ctx);
      expect(wild(s, ctx)).toEqual(trees);
      expect(trees.every((p) => !p.closed && p.name === 'tree-acacia')).toBe(true);
      expect(Math.max(...trees.map(fromTheWater)), mission).toBe(2);
      const onTheLip = trees.filter((p) => fromTheWater(p) === 1).length / trees.length;
      expect(onTheLip, mission).toBeGreaterThan(0.45);
      expect(onTheLip, mission).toBeLessThan(0.8);
      const banks = [true, false].map((west) => rowOf(trees, west, s.map.h));
      for (const { rows, gap } of banks) {
        expect(rows.size / s.map.h, mission).toBeGreaterThan(0.12);
        expect(rows.size / s.map.h, mission).toBeLessThan(0.6);
        expect(gap, mission).toBeGreaterThan(4);
      }
      expect([...(banks[0]?.rows ?? [])], 'the banks are not alike').not.toEqual([...(banks[1]?.rows ?? [])]);
    }
  });

  it('were more before there were fields, with single ones on the open plain', () => {
    const later = riverside('m3');
    const usual = wild(later.s, later.ctx).length / later.s.map.h;
    for (const mission of ['m1', 'm2']) {
      const { s, ctx } = riverside(mission);
      const trees = wild(s, ctx);
      const byTheWater = trees.filter((p) => fromTheWater(p) <= 2).length;
      expect(byTheWater / s.map.h, mission).toBeGreaterThan(usual * 1.3);
      const plainTiles = (s.map.w - WIDE - 4) * s.map.h;
      const alone = (trees.length - byTheWater) / plainTiles;
      expect(alone, mission).toBeGreaterThan(1 / 300);
      expect(alone, mission).toBeLessThan(1 / 80);
    }
  });

  it('make room for whatever people build, dig, plan or sow, and hide no door and no way to the water', () => {
    const { s, ctx } = riverside();
    const { map } = s;
    const trees = wild(s, ctx);
    const [road, canal, planned, field, house, way] = trees.filter((_, k) => k % 5 === 2) as Piece[];
    const tile = (p?: Piece): number => (p ? p.y * map.w + p.x : -1);
    map.feature[tile(road)] = Feature.Road;
    map.feature[tile(canal)] = Feature.Canal;
    map.plan[tile(planned)] = Feature.Dike;
    map.crop[tile(field)] = Crop.Grain;
    map.bld[tile(house) - map.w] = 999;
    map.rev++;
    const trodden = (x: number, y: number): boolean => x === way?.x && y === way.y;
    const gone = new Set([road, canal, planned, field, house, way].map(tile));
    expect(gone.size).toBe(6);
    // The house stands just north of its tree, where there may have been another.
    gone.add(tile(house) - map.w);
    expect(wild(s, ctx, { ...FROM, trodden })).toEqual(trees.filter((p) => !gone.has(tile(p))));
  });

  it('are missing where nobody can say what grows, or has no picture of it', () => {
    const { s, ctx } = riverside();
    expect(wild(s, ctx, ALL)).toEqual([]);
    expect(wild(s, ctx, { ...FROM, looks: (name) => (name === 'tree-acacia' ? 0 : 3) })).toEqual([]);
  });
});
