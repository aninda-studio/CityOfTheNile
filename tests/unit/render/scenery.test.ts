// SPDX-License-Identifier: GPL-3.0-or-later
//
// What grows on the land and stands in the yards: each kind of tree and plant on the ground where the evidence has
// it (docs/research/visual/land-plants.md), the same every time, whatever is built beside it; plants only where
// nobody builds, digs or sows; and the list made anew only when something has changed.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { newGame } from '../../../src/core';
import { createMap } from '../../../src/core/map';
import { makeBuilding } from '../../../src/core/state';
import {
  type Building,
  type BuildingId,
  Crop,
  Feature,
  type MapState,
  Terrain,
} from '../../../src/core/types';
import { theLandings } from '../../../src/render/land/landings';
import type { Drawing, PictureList } from '../../../src/render/pictures';
import { cutOf, type Reed, reedbedsOf } from '../../../src/render/reedbeds';
import {
  fabricOf,
  growScenery,
  isWild,
  looksOf,
  type Scenery,
  SceneryList,
  siteAt,
  TREES,
} from '../../../src/render/scenery';
import { openTown } from '../life/towns';

const KINDS = [...TREES.map((t) => t.name), 'tree-palmgroup', 'tree-persea', 'tree-hillock'];
const PLANTS = ['papyrus', 'reed', 'lotus', 'lotusLeaves', 'grass', 'scrub', 'stones'].map(
  (p) => `plant-${p}`,
);

/** As if every kind had been photographed with three looks. */
function drawing(name: string, w = 1): Drawing {
  const look = { b: { idle: [-60, -220, 260, 340] }, smoke: [], v: name } as const;
  const looks = Object.fromEntries([0, 1, 2].map((k) => [`v${k}`, look]));
  return { w, h: w, ppt: 128, small: 40, variants: 3, levels: [], facings: [], steps: [], looks };
}
const LIST: PictureList = Object.fromEntries(
  [...KINDS, ...PLANTS].map((name) => [name, drawing(name, name.endsWith('group') ? 2 : 1)]),
);

/**
 * A valley in strips from west to east: river to column 7, black land to 27 with a swamp at 28 to 31, sand to 59
 * and rock beyond.
 */
function valley(): MapState {
  const map = createMap(72, 60);
  for (let i = 0; i < map.terrain.length; i++) {
    const x = i % map.w;
    map.terrain[i] =
      x < 8
        ? Terrain.Water
        : x < 28
          ? Terrain.Soil
          : x < 32
            ? Terrain.Marsh
            : x < 60
              ? Terrain.Sand
              : Terrain.Rock;
  }
  map.rev++;
  return map;
}

const at = (map: MapState, x: number, y: number): number => y * map.w + x;

/** The valley with trees wherever they can stand. */
function wood(): MapState {
  const map = valley();
  for (let i = 0; i < map.feature.length; i++) {
    if (map.terrain[i] === Terrain.Soil || map.terrain[i] === Terrain.Sand) map.feature[i] = Feature.Trees;
  }
  return map;
}

const treesOf = (map: MapState, age: number) =>
  growScenery(LIST, map, age, [], []).filter((g) => g.kind === 'tree');
const plantsOf = (map: MapState, age: number) =>
  growScenery(LIST, map, age, [], []).filter((g) => g.kind === 'plant');

describe('trees', () => {
  it('knows the river bank, the swamp, the plain, the seam of the desert and the sand', () => {
    const map = valley();
    const row = (x: number) => siteAt(map, x, 30);
    expect([row(9), row(18), row(27), row(29), row(33), row(35), row(45)]).toEqual([
      'bank',
      'plain',
      'swamp',
      'swamp',
      'seam',
      'sand',
      'sand',
    ]);
  });

  it('puts one on every tile of trees, and in the last two ages four palms in a square now and then as one group', () => {
    const map = wood();
    const covered = new Uint8Array(map.w * map.h);
    for (const g of treesOf(map, 8))
      for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) covered[at(map, x, y)]++;
    for (let i = 0; i < covered.length; i++)
      expect(covered[i]).toBe(map.feature[i] === Feature.Trees ? 1 : 0);
    const groves = (age: number): boolean => treesOf(map, age).some((g) => g.name === 'tree-palmgroup');
    expect([1, 2, 3, 4, 5, 6, 7, 8].filter(groves)).toEqual([7, 8]);
  });

  it('grows each kind only where the evidence has it', () => {
    const map = wood();
    const found = (name: string): Set<string> =>
      new Set(
        treesOf(map, 8)
          .filter((g) => g.name === name)
          .map((g) => siteAt(map, g.x, g.y)),
      );
    for (const t of TREES) {
      const sites = Object.keys(t.on);
      expect(found(t.name).size, t.name).toBeGreaterThan(0);
      for (const site of found(t.name)) expect(sites, `${t.name} on ${site}`).toContain(site);
    }
    // The tamarisk belongs to the sand, never to the middle of the fields; willow and sycamore to the water and the villages.
    expect(found('tree-tamarisk').has('plain')).toBe(false);
    expect(found('tree-willow').has('sand')).toBe(false);
    expect(found('tree-sycamore').has('sand')).toBe(false);
  });

  it('stands a tamarisk on the hillock of sand that it has caught, on most of the bare sand and nowhere else', () => {
    const map = wood();
    for (const age of [1, 5, 8]) {
      const onSand = (name: string): number[] =>
        treesOf(map, age)
          .filter((g) => g.name === name)
          .map((g) => map.terrain[at(map, g.x, g.y)] as number);
      const [hillocks, bushes] = [onSand('tree-hillock'), onSand('tree-tamarisk')];
      expect(new Set(hillocks)).toEqual(new Set([Terrain.Sand]));
      const level = bushes.filter((t) => t === Terrain.Sand).length;
      expect(hillocks.length / (hillocks.length + level)).toBeGreaterThan(0.55);
      expect(hillocks.length / (hillocks.length + level)).toBeLessThan(0.85);
      expect(bushes.length, 'level ones on the bank and by the swamp too').toBeGreaterThan(level);
    }
  });

  it('has doum palms only where and when their fruits were found, and few of them', () => {
    const map = wood();
    const doum = (age: number): number => treesOf(map, age).filter((g) => g.name === 'tree-dom').length;
    expect([1, 3, 4, 5].map(doum)).toEqual([0, 0, 0, 0]);
    for (const age of [2, 6, 7, 8]) {
      expect(doum(age)).toBeGreaterThan(0);
      expect(doum(age)).toBeLessThan(treesOf(map, age).length * 0.08);
    }
  });

  it('has no date palm in the first village, single ones up to the sixth mission, and many in the last two', () => {
    const map = wood();
    const share = (age: number, name: string): number => {
      const all = treesOf(map, age).flatMap((g) => Array<string>(g.w * g.h).fill(g.name));
      return all.filter((n) => n.startsWith(name)).length / all.length;
    };
    expect(share(1, 'tree-palm')).toBe(0);
    for (const age of [2, 3, 4, 5, 6]) {
      expect(share(age, 'tree-palm')).toBeGreaterThan(0);
      expect(share(age, 'tree-palm')).toBeLessThan(0.08);
    }
    for (const age of [7, 8]) expect(share(age, 'tree-palm')).toBeGreaterThan(0.12);
    // The commonest tree of every age was the acacia.
    for (const age of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const t of TREES) {
        if (t.name !== 'tree-acacia') expect(share(age, t.name)).toBeLessThan(share(age, 'tree-acacia'));
      }
    }
  });

  it('leaves a tree the same whatever is built, dug or cut beside it', () => {
    const map = wood();
    const before = new Map(treesOf(map, 5).map((g) => [`${g.x},${g.y}`, g]));
    for (let x = 12; x < 20; x++) map.feature[at(map, x, 21)] = Feature.Canal;
    for (const [x, y] of [
      [14, 20],
      [15, 20],
    ] as const)
      map.bld[at(map, x, y)] = 7;
    for (const g of treesOf(map, 5)) {
      const old = before.get(`${g.x},${g.y}`);
      // A palm of a group of which one was felled now stands by itself.
      if (!old || old.name === 'tree-palmgroup') continue;
      expect(g).toEqual(old);
    }
  });

  it('gives trees many sizes and stands them off the middle of their tiles, never outside', () => {
    const all = treesOf(wood(), 5);
    const sizes = all.map((g) => g.size);
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(1.2);
    for (const g of all) {
      expect(Math.abs(g.dx)).toBeLessThanOrEqual(0.2);
      expect(g.dy).toBeLessThanOrEqual(0);
      expect(g.dy).toBeGreaterThanOrEqual(-0.3);
    }
  });
});

describe('standing plants', () => {
  const map = valley();
  const terrainOf = (g: { x: number; y: number }): number => map.terrain[at(map, g.x, g.y)] as number;

  /** The middle of the ground on which a clump of reeds stands: a little north of its foot. */
  const groundOf = (g: Scenery): [number, number] => [g.x + 0.5 + g.dx, g.y + 0.88 + g.dy - 0.22 * g.size];
  const isTall = (g: Scenery): boolean => g.name === 'plant-papyrus' || g.name === 'plant-reed';

  it('keeps papyrus, reed and lotus in the swamp, never on the open bank of the river', () => {
    const wet = plantsOf(map, 5).filter((g) => /papyrus|reed|lotus/.test(g.name));
    expect(wet.length).toBeGreaterThan(60);
    // Those of the swamps stand where reedbeds.ts has them, each on its own foot; and there are no others here.
    const beds = reedbedsOf(map);
    expect(wet.map((g) => g.name)).toEqual(beds.map((r) => r.name));
    wet.forEach((g, k) => {
      const r = beds[k] as Reed;
      expect([g.stays, g.size, g.own]).toEqual([r.stays, r.size, r.own]);
      const [x, y] = groundOf(g);
      expect(x).toBeCloseTo(r.x, 9);
      expect(y).toBeCloseTo(r.y, 9);
      // The line round the swamp strays a little from its tiles; the river is twenty tiles away.
      expect(x).toBeGreaterThan(27);
      expect(x).toBeLessThan(33);
      expect([Terrain.Marsh, Terrain.Soil, Terrain.Sand]).toContain(terrainOf(g));
      // Lilies alone have a second look for the time without flowers: the same patch, leaf for leaf.
      expect(g.bare?.name).toBe(
        g.name === 'plant-lotus' ? g.files.name.replace('lotus', 'lotusLeaves') : undefined,
      );
    });
  });

  it('fills the swamp with closed stands of reeds and papyrus, and leaves open water between them', () => {
    const swamp = createMap(60, 60);
    swamp.terrain.fill(Terrain.Marsh);
    for (let y = 0; y < 60; y++) swamp.terrain[at(swamp, 0, y)] = Terrain.Sand;
    swamp.rev++;
    const all = plantsOf(swamp, 5);
    const stands = all.filter(isTall);
    const covered = new Set(stands.map((g) => groundOf(g).map(Math.floor).join())).size / (60 * 59);
    expect(covered).toBeGreaterThan(0.45);
    expect(covered).toBeLessThan(0.8);
    // Where they stand they stand closed: more than two clumps to a tile.
    expect(stands.length / (60 * 59) / covered).toBeGreaterThan(2);
    // Papyrus and lilies want water that stays: they are found at the foot of the desert, in every third clump and more.
    const foot = all.filter((g) => g.x < 5);
    const share = (name: string): number => foot.filter((g) => g.name === name).length / foot.length;
    expect(share('plant-papyrus')).toBeGreaterThan(0.25);
    expect(share('plant-papyrus')).toBeLessThan(0.5);
    expect(share('plant-lotus')).toBeGreaterThan(0.04);
    expect(new Set(all.filter((g) => g.x > 7).map((g) => g.name))).toEqual(new Set(['plant-reed']));
  });

  it('leaves room for whatever is built, dug or planned in a swamp', () => {
    const built = valley();
    built.bld[at(built, 29, 20)] = 1;
    built.plan[at(built, 30, 30)] = 1;
    for (let x = 28; x < 32; x++) built.feature[at(built, x, 40)] = Feature.Road;
    const grown = plantsOf(built, 5).filter((g) => g.stays !== undefined);
    const before = plantsOf(map, 5).filter((g) => g.stays !== undefined);
    expect(grown.length).toBeLessThan(before.length);
    const taken = (x: number, y: number): boolean => {
      const i = at(built, Math.floor(x), Math.floor(y));
      return (built.bld[i] as number) + (built.plan[i] as number) + (built.feature[i] as number) > 0;
    };
    for (const g of before) {
      const [x, y] = groundOf(g);
      const near = [-0.35, 0.35].some((dx) => [-0.35, 0.35].some((dy) => taken(x + dx, y + dy)));
      const left = grown.some((o) => o.x === g.x && o.y === g.y && o.dx === g.dx && o.dy === g.dy);
      expect(left, `${g.name} at ${x}, ${y}`).toBe(!near);
    }
  });

  it('shows no clump that the reed cutters have cut', () => {
    const cutters = { type: 'reedCutter', x: 25, y: 28, w: 2, h: 2, built: 1 } as Building;
    const standing = (buildings: readonly Building[]): Scenery[] =>
      growScenery(LIST, map, 5, [], buildings).filter(isTall);
    const [before, left] = [standing([]), standing([cutters])];
    const cut = [...cutOf(map, [cutters])];
    expect(cut.length).toBeGreaterThan(3);
    expect(before.length - left.length).toBe(cut.length);
    for (const g of left) {
      const [x, y] = groundOf(g);
      expect(cut.some((r) => Math.hypot(r.x - x, r.y - y) < 0.01)).toBe(false);
    }
  });

  it('lets grass grow along a canal, and no clump of reeds by itself: they stand in beds in still water', () => {
    const dug = valley();
    for (let y = 2; y < 58; y++) dug.feature[at(dug, 18, y)] = Feature.Canal;
    const beside = (m: MapState): Scenery[] => plantsOf(m, 5).filter((g) => Math.abs(g.x - 18) === 1);
    expect(new Set(beside(dug).map((g) => g.name))).toEqual(new Set(['plant-grass']));
    expect(beside(dug).length).toBeGreaterThan(beside(valley()).length);
    // Every clump of reeds on the whole map belongs to a swamp.
    for (const m of [dug, ...(['m1', 'm5', 'm8'] as const).map((name) => openTown(name).state.map)])
      for (const g of plantsOf(m, 5)) if (g.name === 'plant-reed') expect(g.stays).toBeGreaterThan(0);
  });

  it('thins out the desert from the first ages to the last', () => {
    const wild = (age: number): number =>
      plantsOf(map, age).filter((g) => terrainOf(g) === Terrain.Sand && g.name !== 'plant-stones').length;
    expect(wild(4)).toBeLessThan(wild(1));
    expect(wild(8)).toBeLessThan(wild(4));
    expect(wild(8)).toBeGreaterThan(0);
  });

  it('puts none where somebody has built, dug, planned or sown, and fewer beside what is built', () => {
    const { state } = openTown('m5');
    const plants = plantsOf(state.map, 5);
    expect(plants.length).toBeGreaterThan(50);
    for (const g of plants) {
      const i = at(state.map, g.x, g.y);
      expect(state.map.bld[i] + state.map.feature[i] + state.map.plan[i]).toBe(0);
      expect(isWild(state.map, i)).toBe(state.map.crop[i] === Crop.None);
    }
  });

  it('is sparse: no more than one tile in five of the whole valley', () => {
    expect(plantsOf(map, 1).length).toBeLessThan((map.w * map.h) / 5);
  });
});

describe('the list', () => {
  it('counts only looks that have been photographed without a gap', () => {
    const d = drawing('x');
    const { v1: _, ...gap } = d.looks;
    expect(looksOf({ x: d }, 'x')).toBe(3);
    expect(looksOf({ x: { ...d, looks: gap } }, 'x')).toBe(1);
    expect(looksOf({}, 'x')).toBe(0);
  });

  it('is the same list until the map changes', () => {
    const { state, ctx } = newGame(CONTENT, 'm5', 'standard');
    const list = new SceneryList(LIST);
    const first = list.of(state, ctx);
    expect(list.of(state, ctx)).toBe(first);
    state.map.rev++;
    expect(list.of(state, ctx)).not.toBe(first);
  });

  it('runs a low wall only between buildings whose own walls stand at the edge of their plots', () => {
    /** Low walls in seventy nooks of one tile between two such buildings, west and east or north and south of it. */
    const wallsBetween = (one: BuildingId, other: BuildingId, down: boolean): string[] => {
      const { state: s, ctx } = newGame(CONTENT, 'm5', 'standard');
      const { map } = s;
      map.terrain.fill(Terrain.Soil);
      map.elev.fill(100);
      map.feature.fill(Feature.None);
      map.crop.fill(Crop.None);
      map.bld.fill(0);
      s.buildings = [];
      for (let n = 0; n < 70; n++) {
        const [x, y] = [5 + (n % 7) * 11, 5 + Math.floor(n / 7) * 9];
        for (const [k, type] of [one, other].entries()) {
          const b = makeBuilding(
            CONTENT,
            s.buildings.length + 1,
            type,
            down ? x : x + 3 * k,
            down ? y + 3 * k : y,
          );
          b.built = 1;
          s.buildings.push(b);
          for (let i = 0; i < 4; i++) map.bld[(b.y + (i >> 1)) * map.w + b.x + (i & 1)] = b.id;
        }
        // Trees close the nook at its far end, so that nobody goes through.
        map.feature[(down ? y + 2 : y - 1) * map.w + (down ? x - 1 : x + 2)] = Feature.Trees;
      }
      map.rev++;
      return fabricOf(s, ctx).flatMap((p) => (p.name.startsWith('fab-wall') ? [p.name] : []));
    };
    const across = wallsBetween('physician', 'scribes', false);
    expect(across.length).toBeGreaterThan(40);
    expect(new Set(across)).toEqual(new Set(['fab-wallSmall']));
    const down = wallsBetween('scribes', 'physician', true);
    expect(down.length).toBeGreaterThan(40);
    expect(new Set(down)).toEqual(new Set(['fab-wallShort']));
    // A market has posts and mats, and nothing that a wall could end at.
    expect(wallsBetween('physician', 'market', false)).toEqual([]);
    expect(wallsBetween('market', 'scribes', false)).toEqual([]);
    expect(wallsBetween('scribes', 'market', true)).toEqual([]);
    expect(wallsBetween('market', 'physician', true)).toEqual([]);
  });

  it('has wild trees along the banks of every town, of the kinds of its age, and none in the way to the water', () => {
    for (const [name, age] of [
      ['m1', 1],
      ['m5', 5],
      ['m8', 8],
    ] as const) {
      const { state, ctx } = openTown(name);
      const { map } = state;
      const trees = fabricOf(state, ctx).filter((p) => p.of === 0);
      expect(trees.length, name).toBeGreaterThan(20);
      const ways = theLandings(map, state.buildings).flatMap((l) => l.way);
      expect(ways.length).toBeGreaterThan(10);
      for (const { name: kind, x, y } of trees) {
        const here = `${name}: ${kind} at ${x},${y}`;
        const i = at(map, x, y);
        expect([map.terrain[i], map.feature[i], map.crop[i], map.bld[i]], here).toEqual([
          Terrain.Soil,
          Feature.None,
          Crop.None,
          0,
        ]);
        expect(kind, here).not.toBe('tree-hillock');
        if (age === 1) expect(kind, here).not.toMatch(/palm|dom/);
        const near = ways.filter((p) => Math.hypot(p.x - x - 0.5, p.y - y - 0.88) < 0.5);
        expect(near, here).toEqual([]);
      }
      // The scene knows them from the trees of a grove, because they make room for a field.
      const shown = growScenery(LIST, map, age, trees, []);
      expect(shown.filter((g) => g.wild).map((g) => [g.name, g.x, g.y])).toEqual(
        trees.map((p) => [p.name, p.x, p.y]),
      );
      expect(shown.some((g) => g.kind === 'tree' && !g.wild)).toBe(true);
    }
  });

  it('gives the scene and the living town the same yards, and looks at them again as the days go by', () => {
    const { state, ctx } = openTown('m8');
    const pieces = fabricOf(state, ctx);
    expect(fabricOf(state, ctx)).toBe(pieces);
    state.day += 1;
    expect(fabricOf(state, ctx)).toBe(pieces);
    state.day += 4000;
    const later = fabricOf(state, ctx);
    expect(later.length).toBeGreaterThanOrEqual(pieces.length);
  });
});
