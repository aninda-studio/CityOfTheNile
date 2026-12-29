// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways down to the river. Every landing, fishery and gauge on the bank has one, a ferry a second on the other bank,
// and so have the homes; each leads to the lowest water of the year, slantwise where the bank is steep, and through
// nothing that stands there. When a new one is trodden, only the ground near it is painted again.
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { type Building, Feature, Terrain } from '../../../src/core/types';
import { WaterEdge } from '../../../src/render/land/edge';
import { LANE, type Landing, STAIRS, theLandings, type WayPoint } from '../../../src/render/land/landings';
import { BLOCK, LINE_REACH, LINE_SCALE, Line, Lines } from '../../../src/render/land/lines';
import { openTown, setBuilding, type TestTown } from '../life/towns';

const TOWNS = ['m1', 'm5', 'm8'] as const;
const AT_THE_RIVER = new Set(['dock', 'ferry', 'fishery', 'nilometer']);

const waysOf = ({ state }: TestTown): readonly Landing[] => theLandings(state.map, state.buildings);
const apart = (a: WayPoint, b: WayPoint): number => Math.hypot(a.x - b.x, a.y - b.y);
const topOf = ({ way }: Landing): WayPoint => way.find((p) => p.wide > 0) as WayPoint;
const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;

/** Tiles of a way down the bank, from its lip to the lowest water, and how long the shortest way there would be. */
function lengths(edge: WaterEdge, way: readonly WayPoint[]): [long: number, short: number] {
  const from = way.findIndex((p) => edge.out(p.x, p.y) >= -0.12);
  let long = 0;
  for (let k = from + 1; k < way.length; k++) long += apart(way[k - 1] as WayPoint, way[k] as WayPoint);
  let { x, y } = way[from] as WayPoint;
  let short = 0;
  for (; short < 5 && edge.out(x, y) < 0.36; short += 0.05) {
    const east = edge.out(x + 0.3, y) - edge.out(x - 0.3, y);
    const south = edge.out(x, y + 0.3) - edge.out(x, y - 0.3);
    const steep = Math.hypot(east, south) || 1;
    x += (east / steep) * 0.05;
    y += (south / steep) * 0.05;
  }
  return [long, short];
}

describe('the ways down to the river', () => {
  it.each(TOWNS)('%s: each place at the river has one, and it leads to the lowest water', (name) => {
    const town = openTown(name);
    const { map, buildings } = town.state;
    const edge = new WaterEdge(map);
    const ways = waysOf(town);
    const there = buildings.filter((b) => AT_THE_RIVER.has(b.type) && b.built >= 1);
    expect(there.length).toBeGreaterThan(2);
    for (const b of there) {
      const own = ways.filter((l) => l.of === b.id && !l.over);
      expect(own, b.type).toHaveLength(1);
      expect(ways.filter((l) => l.of === b.id && l.over)).toHaveLength(b.type === 'ferry' ? 1 : 0);
      const [{ way, common, stair }] = own as [Landing];
      const [top] = way as [WayPoint];
      expect(top.x > b.x && top.x < b.x + b.w && top.y > b.y && top.y < b.y + b.h, b.type).toBe(true);
      expect([common, stair], b.type).toEqual([false, b.type === 'nilometer']);
    }
    for (const { way } of ways) {
      const top = way[0] as WayPoint;
      const foot = way[way.length - 1] as WayPoint;
      expect(edge.depth(top.x, top.y, K.lowWater)).toBeLessThanOrEqual(0);
      expect(edge.depth(foot.x, foot.y, K.lowWater)).toBeGreaterThan(0.03);
      for (let k = 1; k < way.length; k++)
        expect(apart(way[k - 1] as WayPoint, way[k] as WayPoint)).toBeLessThan(5);
    }
    // Homes near the river have theirs too, and the painter has room for every flight of steps.
    expect(ways.filter((l) => l.common).length).toBeGreaterThanOrEqual(5);
    expect(ways.filter((l) => l.stair).length).toBeLessThanOrEqual(STAIRS);
  });

  it.each(TOWNS)(
    '%s: none goes through a building, a field or a canal, or over to the other bank',
    (name) => {
      const town = openTown(name);
      const { map, buildings } = town.state;
      const { w, bld, crop, feature, terrain } = map;
      const at = (x: number, y: number): number => Math.floor(y) * w + Math.floor(x);
      for (const { of, common, over, way } of waysOf(town)) {
        for (const p of way) {
          const i = at(p.x, p.y);
          expect(bld[i] === 0 || (bld[i] === of && !over), `${bld[i]} at ${p.x},${p.y}`).toBe(true);
          expect(crop[i]).toBe(0);
          expect(feature[i]).not.toBe(Feature.Canal);
        }
        const home = buildings.find((b) => b.id === of);
        if (!common || over || !home) continue;
        const top = way.find((p) => p.wide > 0) as WayPoint;
        const [mx, my] = [home.x + home.w / 2, home.y + home.h / 2];
        for (let t = 0; t <= 1; t += 0.02)
          expect(terrain[at(mx + (top.x - mx) * t, my + (top.y - my) * t)]).not.toBe(Terrain.Water);
      }
    },
  );

  it('goes slantwise down a steep bank, straight over sand, and straight and broad where boats land', () => {
    const steep: number[] = [];
    const flat: number[] = [];
    for (const name of TOWNS) {
      const town = openTown(name);
      const edge = new WaterEdge(town.state.map);
      const typeOf = (l: Landing): string | undefined =>
        town.state.buildings.find((b) => b.id === l.of)?.type;
      for (const l of waysOf(town)) {
        if (l.stair) continue;
        const [long, short] = lengths(edge, l.way);
        // Where a ferry lands on the other bank, there is room for a boat's bow, common or not.
        if (l.over) expect((l.way[l.way.length - 1] as WayPoint).wide).toBeGreaterThan(1.5 * LANE);
        else if (l.common) {
          for (const p of l.way) expect(p.wide).toBeLessThanOrEqual(LANE);
          if (short < 1) steep.push(long / short);
          else if (short > 1.4 && short < 4) flat.push(long / short);
        } else if (typeOf(l) === 'dock') {
          expect(long / short).toBeLessThan(1.15);
          expect((l.way[l.way.length - 1] as WayPoint).wide).toBeGreaterThan(2.5 * LANE);
        }
      }
    }
    expect(steep.length).toBeGreaterThan(6);
    expect(flat.length).toBeGreaterThan(6);
    expect(mean(steep)).toBeGreaterThan(1.8);
    expect(mean(flat)).toBeLessThan(1.45);
  });

  it.each(TOWNS)('%s: neighbours share one, and none begins right beside a landing', (name) => {
    const ways = waysOf(openTown(name));
    const common = ways.filter((l) => l.common);
    for (const a of common)
      for (const b of ways) {
        if (a === b) continue;
        const far = apart(topOf(a), topOf(b));
        // Two roads may come to the river nearer to each other than two homes send for water; and a ferry lands at the
        // end of a road.
        const roads = a.of === 0 || b.of === 0 || a.over || b.over;
        expect(far).toBeGreaterThanOrEqual(!b.common ? 2.9 : roads ? 4 : 6);
      }
  });

  it('lets the boat of a ferry land right across the river, on open ground', () => {
    let ferries = 0;
    for (const name of TOWNS) {
      const { state } = openTown(name);
      const { map, buildings } = state;
      const { w, terrain, bld, crop } = map;
      const ways = theLandings(map, buildings);
      for (const b of buildings) {
        if (b.type !== 'ferry') continue;
        ferries++;
        const [here, there] = [false, true].map((over) =>
          ways.find((l) => l.of === b.id && l.over === over),
        ) as [Landing, Landing];
        const [from, to] = [here.way[here.way.length - 1], there.way[there.way.length - 1]] as [
          WayPoint,
          WayPoint,
        ];
        // The river is five tiles broad, and it is crossed nearly straight: nobody rows a boat far against the stream.
        expect(Math.abs(to.y - from.y)).toBeLessThan(4);
        const between: number[] = [];
        for (let t = 0; t <= 1; t += 0.02) {
          const [x, y] = [from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t];
          between.push(terrain[Math.floor(y) * w + Math.floor(x)] as number);
        }
        expect(between.filter((t) => t !== Terrain.Water)).toEqual([]);
        // Each bank has its own.
        const middle = (from.x + to.x) / 2;
        expect(Math.sign(topOf(here).x - middle)).toBe(-Math.sign(topOf(there).x - middle));
        const top = topOf(there);
        const i = Math.floor(top.y) * w + Math.floor(top.x);
        expect([Terrain.Soil, Terrain.Sand]).toContain(terrain[i]);
        expect([bld[i], crop[i]]).toEqual([0, 0]);
      }
    }
    expect(ferries).toBeGreaterThan(1);
  });

  it('is worked out once for a map, and again when something is built there', () => {
    const town = openTown('m5');
    const { map, buildings } = town.state;
    const before = waysOf(town);
    expect(waysOf(town)).toBe(before);
    // On the bank beside the river, where nothing stands yet.
    let place: [number, number] | null = null;
    for (let y = 2; y < map.h - 2 && !place; y++) {
      const x = map.terrain.subarray(y * map.w, (y + 1) * map.w).indexOf(Terrain.Water) - 2;
      const free = [0, 1].every((dy) =>
        [0, 1].every((dx) => {
          const i = (y + dy) * map.w + x + dx;
          return map.bld[i] === 0 && map.feature[i] === 0 && map.terrain[i] === Terrain.Soil;
        }),
      );
      const isRiver = [0, 1].every((dy) => map.terrain[(y + dy) * map.w + x + 2] === Terrain.Water);
      if (free && isRiver && before.every((l) => Math.abs(topOf(l).y - y) > 3)) place = [x, y];
    }
    const [x, y] = place as unknown as [number, number];
    const b: Building = setBuilding(town, 'fishery', x, y);
    const after = waysOf(town);
    expect(after).not.toBe(before);
    expect(after.filter((l) => l.of === b.id)).toHaveLength(1);
    expect(buildings).toContain(b);
  });
});

describe('the painter of the ways down', () => {
  const town = openTown('m5');
  const { map, buildings } = town.state;
  const lines = new Lines(map);
  const drawAll = (): number[] => {
    const drawn: number[] = [];
    for (let k = lines.nextStale(0, 0); k >= 0; k = lines.nextStale(0, 0)) {
      lines.draw(map, k);
      drawn.push(k);
    }
    return drawn;
  };
  /** How far a point is from the middle of a road, in tiles: what is less than LANE is trodden. */
  const toRoad = (x: number, y: number): number => {
    const i = Math.floor(y * LINE_SCALE) * lines.w + Math.floor(x * LINE_SCALE);
    return ((lines.data[i * 4 + Line.Road] as number) / 255) * LINE_REACH;
  };

  it('treads each of them as broad as it is, and no steps of the gauge', () => {
    lines.notice(map, buildings);
    drawAll();
    for (const { way, stair } of waysOf(town)) {
      for (let k = 1; k < way.length; k++) {
        const [a, b] = [way[k - 1] as WayPoint, way[k] as WayPoint];
        if (stair || Math.min(a.wide, b.wide) < LANE - 0.001) continue;
        const long = apart(a, b);
        const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        expect(toRoad(x, y)).toBeLessThan(0.1);
        // To its edge and not much farther, wherever nothing else is trodden.
        const wide = Math.min(a.wide, b.wide) - 0.09;
        expect(toRoad(x - ((b.y - a.y) / long) * wide, y + ((b.x - a.x) / long) * wide)).toBeLessThan(LANE);
      }
      if (!stair) continue;
      const [top, foot] = way as [WayPoint, WayPoint];
      expect(toRoad((top.x + foot.x) / 2, (top.y + foot.y) / 2)).toBeGreaterThan(LANE);
    }
  });

  it('draws again only what a new one touches', () => {
    expect(drawAll()).toEqual([]);
    // The first way that a home has trodden goes when the home does.
    const before = waysOf(town);
    const gone = before.find((l) => l.common && l.of !== 0 && !l.over) as Landing;
    const home = buildings.find((b) => b.id === gone.of) as Building;
    buildings.splice(buildings.indexOf(home), 1);
    for (let i = 0; i < map.bld.length; i++) if (map.bld[i] === home.id) map.bld[i] = 0;
    map.rev++;
    const isIn = (list: readonly Landing[], l: Landing): boolean =>
      list.some((o) => apart(topOf(o), topOf(l)) < 0.01);
    const now = waysOf(town);
    const changed = [...before.filter((l) => !isIn(now, l)), ...now.filter((l) => !isIn(before, l))];
    expect(changed).toContain(gone);
    lines.notice(map, buildings);
    const drawn = drawAll();
    expect(drawn.length).toBeGreaterThan(0);
    for (const block of drawn) {
      const [tx, ty] = [(block % lines.columns) * BLOCK, Math.floor(block / lines.columns) * BLOCK];
      const near = (p: { x: number; y: number }): boolean =>
        p.x > tx - 6 && p.x < tx + BLOCK + 6 && p.y > ty - 6 && p.y < ty + BLOCK + 6;
      expect(near(home) || changed.some((q) => q.way.some(near))).toBe(true);
    }
    expect(drawn.length).toBeLessThan((lines.columns * lines.rows) / 4);
  });
});
