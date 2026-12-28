// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { createMap } from '../../../src/core/map';
import { makeBuilding } from '../../../src/core/state';
import { type Building, type BuildingId, Feature } from '../../../src/core/types';
import type { Piece } from '../../../src/life/fabric';
import { PICTURES } from '../../../src/render/pictures';
import { growScenery } from '../../../src/render/scenery';
import {
  collectStanding,
  compareStanding,
  firstSouthOf,
  type Standing,
  StandingList,
} from '../../../src/render/standing';

const typeIndexOf = (type: BuildingId): number => Object.keys(CONTENT.buildings).indexOf(type);

function scene(): { map: ReturnType<typeof createMap>; buildings: Building[] } {
  const map = createMap(24, 24);
  const buildings = [
    makeBuilding(CONTENT, 1, 'granary', 10, 10), // 3 by 3: south edge 13
    makeBuilding(CONTENT, 2, 'house', 4, 11), // 2 by 2: south edge 13
    makeBuilding(CONTENT, 3, 'well', 6, 3), // 1 by 1: south edge 4
    makeBuilding(CONTENT, 4, 'temple', 15, 2), // 4 by 5: south edge 7
  ];
  for (const [x, y] of [
    [2, 12],
    [20, 3],
    [9, 12],
    [3, 20],
  ] as const) {
    map.feature[y * map.w + x] = Feature.Trees;
  }
  return { map, buildings };
}

describe('order of standing things', () => {
  it('is back to front by the south edge of the footprint', () => {
    const { map, buildings } = scene();
    const list = collectStanding(map, buildings, typeIndexOf);
    expect(list).toHaveLength(8);
    for (let i = 1; i < list.length; i++) {
      expect((list[i] as Standing).south).toBeGreaterThanOrEqual((list[i - 1] as Standing).south);
    }
    const order = list.map((s) => (s.building ? s.building.type : `tree@${s.x},${s.y}`));
    expect(order).toEqual([
      'well',
      'tree@20,3',
      'temple',
      'tree@2,12',
      'house',
      'tree@9,12',
      'granary',
      'tree@3,20',
    ]);
  });

  it('sorts by the south edge, not the north: a tall footprint goes behind a small one in front of it', () => {
    const { map } = scene();
    const temple = makeBuilding(CONTENT, 1, 'temple', 2, 2); // rows 2 to 6
    const well = makeBuilding(CONTENT, 2, 'well', 7, 4); // row 4, beside the temple's middle
    const hut = makeBuilding(CONTENT, 3, 'house', 3, 7); // rows 7 and 8, in front
    map.feature.fill(0);
    const list = collectStanding(map, [hut, temple, well], typeIndexOf);
    expect(list.map((s) => s.building?.type)).toEqual(['well', 'temple', 'house']);
  });

  it('takes things on one row from west to east and the same way every time', () => {
    const a = { south: 5, x: 9, tree: false } as Standing;
    const b = { south: 5, x: 2, tree: false } as Standing;
    const tree = { south: 5, x: 2, tree: true } as Standing;
    expect(compareStanding(b, a)).toBeLessThan(0);
    expect(compareStanding(a, b)).toBeGreaterThan(0);
    expect(compareStanding(tree, b)).toBeLessThan(0);
    expect(compareStanding(a, a)).toBe(0);
    expect([a, b, tree].sort(compareStanding)).toEqual([tree, b, a]);
  });

  it('draws a low wall beneath the houses it runs between, whichever way it runs', () => {
    const map = createMap(24, 24);
    const wall = { look: 0, of: 1, closed: true };
    const orderOf = (homes: [number, number][], piece: Piece): (string | undefined)[] => {
      const houses = homes.map(([x, y], k) => makeBuilding(CONTENT, k + 1, 'house', x, y));
      const list = collectStanding(map, houses, typeIndexOf, growScenery(PICTURES, map, 5, [piece], []));
      const built = list.filter((s) => s.grown?.kind !== 'plant' && s.grown?.kind !== 'tree');
      return built.map((s) => s.grown?.name ?? `house ${s.building?.id}`);
    };
    for (const y of [8, 9])
      expect(
        orderOf(
          [
            [4, 8],
            [8, 8],
          ],
          { ...wall, name: 'fab-wall', x: 6, y, w: 2, h: 1 },
        ),
        `row ${y}`,
      ).toEqual(['fab-wall', 'house 1', 'house 2']);
    // From north to south it stands before the one and behind the other.
    expect(
      orderOf(
        [
          [4, 4],
          [4, 8],
        ],
        { ...wall, name: 'fab-wallDown', x: 4, y: 6, w: 1, h: 2 },
      ),
    ).toEqual(['house 1', 'fab-wallDown', 'house 2']);
  });

  it('leaves out trees under a building and carries what the sprite key needs', () => {
    const { map, buildings } = scene();
    map.feature[11 * map.w + 11] = Feature.Trees;
    map.bld[11 * map.w + 11] = 1;
    const list = collectStanding(map, buildings, typeIndexOf);
    expect(list.filter((s) => s.tree)).toHaveLength(4);
    const granary = list.find((s) => s.building?.type === 'granary');
    expect(granary?.typeIndex).toBe(typeIndexOf('granary'));
    for (const s of list.filter((t) => t.tree)) {
      expect(s.variant).toBeGreaterThanOrEqual(0);
      expect(s.variant).toBeLessThan(4);
    }
  });
});

describe('finding where to start', () => {
  it('finds the first thing whose footprint ends beyond a row', () => {
    const { map, buildings } = scene();
    const list = collectStanding(map, buildings, typeIndexOf);
    expect(firstSouthOf(list, -1)).toBe(0);
    expect(firstSouthOf(list, 3)).toBe(0);
    expect(firstSouthOf(list, 4)).toBe(2);
    expect(firstSouthOf(list, 12)).toBe(3);
    expect(firstSouthOf(list, 13)).toBe(7);
    expect(firstSouthOf(list, 99)).toBe(list.length);
    expect(firstSouthOf([], 5)).toBe(0);
  });
});

describe('the kept list', () => {
  it('is rebuilt when the map or the buildings change and not otherwise', () => {
    const { map, buildings } = scene();
    const kept = new StandingList();
    kept.ensure(map, buildings, typeIndexOf);
    const first = kept.items;
    expect(kept.deepest).toBe(5);
    kept.ensure(map, buildings, typeIndexOf);
    expect(kept.items).toBe(first);
    map.feature[5 * map.w + 5] = Feature.Trees;
    map.rev++;
    kept.ensure(map, buildings, typeIndexOf);
    expect(kept.items).not.toBe(first);
    expect(kept.items).toHaveLength(9);
    const second = kept.items;
    buildings.push(makeBuilding(CONTENT, 9, 'well', 1, 1));
    kept.ensure(map, buildings, typeIndexOf);
    expect(kept.items).not.toBe(second);
  });
});
