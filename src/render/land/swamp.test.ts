// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests for the swamps and the side arms of the river: a line that winds along their tiles, a gap in the bank through
// which the flood comes in before it covers the land, and arms that dry out in winter from the river on.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../content';
import { K } from '../../core/constants';
import { createMap } from '../../core/map';
import { plotsOf } from '../../core/plots';
import { newGame } from '../../core/sim';
import { type MapState, Terrain } from '../../core/types';
import { Cells } from './cells';
import { WaterEdge } from './edge';
import { FORM_SCALE, theForm } from './form';
import { staysWet, sunkBed, swampField, waterLeft } from './swamp';

const VALLEYS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'free-small', 'free-medium', 'free-large'];
const mapOf = (id: string): MapState => newGame(CONTENT, id, 'standard').state.map;
const terrainAt = (map: MapState, x: number, y: number): number =>
  map.terrain[Math.floor(y) * map.w + Math.floor(x)] as number;

/** How many pieces something falls into; `corners`: pieces that touch at a corner are one. */
function pieces(w: number, h: number, is: (i: number) => boolean, corners: boolean): number {
  const seen = new Uint8Array(w * h);
  let count = 0;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !is(start)) continue;
    count++;
    seen[start] = 1;
    const list = [start];
    for (const i of list) {
      const x = i % w;
      for (let ny = Math.max(0, (i - x) / w - 1); ny <= Math.min(h - 1, (i - x) / w + 1); ny++)
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const j = ny * w + nx;
          if (seen[j] || !is(j) || (!corners && nx !== x && j - nx !== i - x)) continue;
          seen[j] = 1;
          list.push(j);
        }
    }
  }
  return count;
}

/** The tiles beside the river, a row and a side at a time: the line of the bank, and the way inland. */
function* banks(map: MapState): Generator<{ y: number; line: number; inland: 1 | -1; tile: number }> {
  const { w, h, terrain } = map;
  for (let y = 1; y < h - 1; y++) {
    const row = Array.from(terrain.subarray(y * w, y * w + w));
    const west = row.indexOf(Terrain.Water);
    const east = row.lastIndexOf(Terrain.Water);
    if (west > 0) yield { y, line: west, inland: -1, tile: row[west - 1] as number };
    if (east >= 0 && east < w - 1) yield { y, line: east + 1, inland: 1, tile: row[east + 1] as number };
  }
}

describe('the line round a swamp', () => {
  it.each(VALLEYS)('%s: keeps to its tiles and is as wide as they are', (id) => {
    const map = mapOf(id);
    const { swamp } = theForm(map);
    const [W, H] = [map.w * FORM_SCALE, map.h * FORM_SCALE];
    let tiles = 0;
    let middles = 0;
    let area = 0;
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++) {
        if (terrainAt(map, x, y) !== Terrain.Marsh) continue;
        tiles++;
        if ((swamp[(y * FORM_SCALE + 2) * W + x * FORM_SCALE + 2] as number) > 0) middles++;
      }
    for (let v = 0; v < H; v++)
      for (let u = 0; u < W; u++) {
        if ((swamp[v * W + u] as number) <= 0) continue;
        const [x, y] = [(u + 0.5) / FORM_SCALE, (v + 0.5) / FORM_SCALE];
        // Out in the river it goes on a little, so that the arm does not close there.
        if (terrainAt(map, x, y) === Terrain.Water) continue;
        area++;
        let near = false;
        for (let ty = Math.floor(y) - 1; ty <= y + 1; ty++)
          for (let tx = Math.floor(x) - 1; tx <= x + 1; tx++)
            if (tx >= 0 && ty >= 0 && tx < map.w && ty < map.h && terrainAt(map, tx, ty) === Terrain.Marsh)
              near = true;
        expect(near, `${x}, ${y}`).toBe(true);
      }
    expect(tiles).toBeGreaterThan(100);
    expect(middles / tiles).toBeGreaterThan(0.9);
    expect(area / FORM_SCALE ** 2 / tiles).toBeGreaterThan(0.95);
    expect(area / FORM_SCALE ** 2 / tiles).toBeLessThan(1.05);
    // No arm has been pinched in two.
    const drawn = pieces(W, H, (i) => (swamp[i] as number) > 0, false);
    expect(drawn).toBeLessThanOrEqual(pieces(map.w, map.h, (i) => map.terrain[i] === Terrain.Marsh, true));
  });

  it('winds, where the sides of the tiles run only along the map and across it', () => {
    const straight = (map: MapState, swamp: Float32Array): number => {
      const W = map.w * FORM_SCALE;
      let along = 0;
      let all = 0;
      for (let i = W + 1; i < swamp.length - W - 1; i++) {
        if (Math.abs(swamp[i] as number) > 0.18) continue;
        const east = (swamp[i + 1] as number) - (swamp[i - 1] as number);
        const south = (swamp[i + W] as number) - (swamp[i - W] as number);
        if (Math.hypot(east, south) < 0.2) continue;
        all++;
        const turned = (Math.abs(Math.atan2(south, east)) / (Math.PI / 2)) % 1;
        if (turned < 0.055 || turned > 0.945) along++;
      }
      return along / all;
    };
    // A line that runs every way alike lies in these eleven hundredths of all directions for eleven hundredths of its length.
    for (const id of VALLEYS) {
      const map = mapOf(id);
      expect(straight(map, theForm(map).swamp), id).toBeLessThan(0.4);
    }
  });

  it('is nowhere on a map without swamps, and its distances end at the reach', () => {
    const dry = createMap(12, 12);
    dry.terrain.fill(Terrain.Soil);
    expect(new Set(swampField(dry, FORM_SCALE))).toEqual(new Set([-1.25]));
    const { swamp } = theForm(mapOf('m5'));
    let [least, most] = [0, 0];
    for (const v of swamp) {
      least = Math.min(least, v);
      most = Math.max(most, v);
    }
    expect(least).toBeCloseTo(-1.25, 5);
    expect(most).toBeGreaterThan(0.9);
    expect(most).toBeLessThanOrEqual(1.2501);
  });
});

describe('where an arm meets the river', () => {
  it.each(VALLEYS)('%s: the bank has a gap, dry at low water, by which the flood comes in first', (id) => {
    const map = mapOf(id);
    const edge = new WaterEdge(map);
    const sides = [...banks(map)];
    const isMouth = (y: number, side: number): boolean =>
      sides.some((b) => b.y === y && b.inland === side && b.tile === Terrain.Marsh);
    let mouths = 0;
    let shut = 0;
    let whole = 0;
    for (const { y, line, inland, tile } of sides) {
      /** The deepest water anywhere in the gap, so many tiles from the line of the bank. */
      const inGap = (far: number, level: number): number => {
        let most = -1;
        for (let py = y - 0.4; py <= y + 1.4; py += 0.05) {
          const px = line + inland * far;
          if (edge.inside(px, py) > 0.1) most = Math.max(most, edge.depth(px, py, level));
        }
        return most;
      };
      if (tile === Terrain.Marsh) {
        mouths++;
        // Two and a half metres of river more than at low water, and it runs in; the bank itself holds five.
        for (const far of [0.3, 0.6, 0.9, 1.2])
          expect(inGap(far, 12), `row ${y}, ${far} in`).toBeGreaterThan(0);
        expect(inGap(0.6, K.lowWater), `row ${y} at low water`).toBeLessThanOrEqual(0);
      } else if (tile === Terrain.Soil && !isMouth(y - 1, inland) && !isMouth(y + 1, inland)) {
        shut++;
        if (edge.depth(line + inland * 0.8, y + 0.5, 12) <= 0) whole++;
      }
    }
    expect(mouths).toBeGreaterThan(6);
    expect(shut).toBeGreaterThan(60);
    expect(whole / shut).toBeGreaterThan(0.98);
  });

  it('the rising river fills the arms and the swamps before it covers the land beside them', () => {
    for (const id of VALLEYS) {
      const map = mapOf(id);
      const edge = new WaterEdge(map);
      const inIt: number[][] = [];
      const beside: number[][] = [];
      for (let y = 0.25; y < map.h; y += 0.5)
        for (let x = 0.25; x < map.w; x += 0.5) {
          if (edge.out(x, y) > -1.2) continue;
          const inside = edge.inside(x, y);
          if (inside > 0.3) inIt.push([x, y]);
          else if (inside < -0.45 && inside > -1.2 && terrainAt(map, x, y) === Terrain.Soil)
            beside.push([x, y]);
        }
      const wet = (list: number[][], level: number): number =>
        list.filter(([x, y]) => edge.depth(x as number, y as number, level) > 0).length / list.length;
      expect(wet(inIt, 8), id).toBeLessThan(0.02);
      expect(wet(inIt, 9.5), id).toBeGreaterThan(0.7);
      expect(wet(beside, 9.5), id).toBeLessThan(0.05);
      expect(wet(inIt, 12), id).toBeGreaterThan(0.98);
      expect(wet(beside, 12), id).toBeLessThan(0.65);
    }
  });
});

describe('the bed of a swamp', () => {
  it('is cut into the land as far as the lowest land of the valley, but never as a wall', () => {
    for (const height of [8, 8.6, 10, 11, 13, 16.5]) {
      let before = height;
      expect(sunkBed(height, -0.2)).toBe(height);
      for (let inside = -0.2; inside <= 0.6; inside += 0.05) {
        const now = sunkBed(height, inside);
        expect(now).toBeLessThanOrEqual(before);
        before = now;
      }
      expect(before).toBeCloseTo(Math.max(Math.min(height, 8.6), height - 2.4), 9);
    }
  });
});

describe('the water in the swamps', () => {
  const map = mapOf('m5');
  const stays = staysWet(map);
  const { w } = map;
  /** Tiles to the nearest one of some ground, along the row. */
  const along = (i: number, is: (t: number) => boolean): number => {
    const x = i % w;
    let best = w;
    for (let k = 0; k < w; k++)
      if (is(map.terrain[i - x + k] as number)) best = Math.min(best, Math.abs(k - x));
    return best;
  };
  const swamp = Array.from(map.terrain.keys()).filter((i) => map.terrain[i] === Terrain.Marsh);
  const isSand = (t: number): boolean => t === Terrain.Sand || t === Terrain.Rock;

  it('is told for swamp tiles and those that touch them, and for no others', () => {
    for (let i = 0; i < stays.length; i++) {
      const x = i % w;
      let touches = false;
      for (const down of [-w, 0, w])
        for (const over of [-1, 0, 1])
          if (x + over >= 0 && x + over < w && map.terrain[i + down + over] === Terrain.Marsh) touches = true;
      expect((stays[i] as number) > 0, `tile ${x}, ${Math.floor(i / w)}`).toBe(touches);
    }
  });

  it('is there after the flood in every arm, and goes from the river on, month by month', () => {
    const full = (doy: number): number =>
      swamp.reduce((sum, i) => sum + waterLeft(stays[i] as number, doy), 0) / swamp.length;
    for (const doy of [45, 80, K.fallEnd]) expect(full(doy), `day ${doy}`).toBeGreaterThan(0.97);
    const days = [K.fallEnd, 180, 210, 240, 270, 300, 345];
    for (let k = 1; k < days.length; k++)
      expect(full(days[k] as number)).toBeLessThan(full(days[k - 1] as number) - 0.01);
    const byTheRiver = swamp.filter((i) => along(i, (t) => t === Terrain.Water) <= 2);
    const byTheDesert = swamp.filter((i) => along(i, isSand) <= 1);
    expect(byTheRiver.length).toBeGreaterThan(15);
    expect(byTheDesert.length).toBeGreaterThan(50);
    const left = (list: number[], doy: number): number =>
      list.reduce((sum, i) => sum + waterLeft(stays[i] as number, doy), 0) / list.length;
    // In February the mouths are mud; at the foot of the desert there is water on the driest day of the year.
    expect(left(byTheRiver, 230)).toBeLessThan(0.25);
    for (const i of byTheDesert) expect(waterLeft(stays[i] as number, 345)).toBeGreaterThan(0.6);
  });

  it('comes back with the next flood, and until then the arms lie as the summer has left them', () => {
    for (const s of [1, 60, 130, 200, 255]) {
      for (const doy of [0, 10, 26]) expect(waterLeft(s, doy)).toBeCloseTo(waterLeft(s, 364), 1);
      let before = waterLeft(s, 26);
      for (let doy = 26; doy <= 42; doy++) {
        expect(waterLeft(s, doy)).toBeGreaterThanOrEqual(before);
        before = waterLeft(s, doy);
      }
      expect(before).toBe(1);
      // And it goes no faster than in weeks.
      for (let doy = K.fallEnd + 1; doy < K.daysPerYear; doy++)
        expect(waterLeft(s, doy - 1) - waterLeft(s, doy)).toBeLessThan(0.04);
    }
  });

  it('reaches the painter with the tiles, day by day', () => {
    const cells = new Cells(map.w, map.h, plotsOf(map, 'm5'));
    const all = { x0: 0, y0: 0, x1: map.w, y1: map.h };
    for (const doy of [100, 230, 345]) {
      cells.pack(map, all, doy);
      for (let i = 0; i < stays.length; i++) {
        const s = stays[i] as number;
        expect(cells.soil[i * 4 + 3]).toBe(s === 0 ? 0 : Math.round(waterLeft(s, doy) * 255));
      }
      expect(cells.soilChanged).toBe(true);
    }
    cells.pack(map, all, 345);
    expect(cells.soilChanged).toBe(false);
  });
});
