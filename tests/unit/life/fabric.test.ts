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
  Crop,
  Feature,
  type GameState,
  type SimContext,
  Terrain,
} from '../../../src/core/types';
import { type FabricSources, growFabric, type Piece } from '../../../src/life/fabric';

/** As if every piece had been photographed with three looks, and the ground plain and dry. */
const ALL: FabricSources = { looks: () => 3, doors: () => [] };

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

function home(s: GameState, x: number, y: number, since?: number, level = 3): Building {
  const b = makeBuilding(CONTENT, s.buildings.length + 1, 'house', x, y);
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
