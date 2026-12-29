// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests for the river's bed: sand on the inner side of each bend and a steep bank on the outer, a channel everywhere, and
// a river that goes on falling in the picture until the next one comes.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../content';
import { K, QC } from '../../core/constants';
import { floodSills, riverLevel } from '../../core/flood';
import { newGame } from '../../core/sim';
import { Feature, type MapState, Terrain } from '../../core/types';
import { WaterEdge } from './edge';
import { CUBIT, theForm } from './form';
import { Floor, FROM_BESIDE, Ground, groundOf, OF_SWAMP, RiverGauge, shownLevel, sillsBeside } from './tide';

const VALLEYS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'free-small', 'free-medium', 'free-large'];
const mapOf = (id: string): MapState => newGame(CONTENT, id, 'standard').state.map;
const STEP = 0.05;

/** The river's tiles in a row: the first, and the one after the last. */
function banks(map: MapState, y: number): [west: number, east: number] {
  let west = -1;
  let east = -1;
  for (let x = 0; x < map.w; x++) {
    if (map.terrain[y * map.w + x] !== Terrain.Water) continue;
    if (west < 0) west = x;
    east = x + 1;
  }
  return [west, east];
}

/** Across the bed in the middle of a row: at every step from the west bank how deep the water is, in tiles; below 0 where it is dry. */
function across(edge: WaterEdge, map: MapState, y: number, level: number): number[] {
  const [west, east] = banks(map, y);
  const out: number[] = [];
  for (let x = west + STEP / 2; x < east; x += STEP) out.push(edge.depth(x, y + 0.5, level));
  return out;
}

/** Tiles of bare bed to both sides of the deepest line. */
function bare(profile: number[]): [west: number, east: number] {
  const deepest = profile.indexOf(Math.max(...profile));
  const dry = (part: number[]): number => part.filter((d) => d <= 0).length * STEP;
  return [dry(profile.slice(0, deepest)), dry(profile.slice(deepest))];
}

/** How the river's middle bends, over four rows to each side: above 0 where it bulges to the west. */
function bends(map: MapState): number[] {
  let middle = Array.from({ length: map.h }, (_, y) => banks(map, y).reduce((a, b) => a + b) / 2);
  const at = (y: number): number => middle[Math.max(0, Math.min(map.h - 1, y))] as number;
  for (let k = 0; k < 4; k++) middle = middle.map((v, y) => (at(y - 1) + 2 * v + at(y + 1)) / 4);
  return middle.map((v, y) => at(y - 4) - 2 * v + at(y + 4));
}

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length;

describe('the bed of the river', () => {
  it('has sand on the inner side of a bend, and on the outer a steep bank with the deep water before it', () => {
    const inner: number[] = [];
    const outer: number[] = [];
    let nearer = 0;
    for (const id of VALLEYS) {
      const map = mapOf(id);
      const edge = new WaterEdge(map);
      const bend = bends(map);
      for (let y = 6; y < map.h - 6; y++) {
        // What the river lays down lies a little below the bend, and it flows north.
        const turn = bend[y + 2] as number;
        if (Math.abs(turn) < 1.2) continue;
        const profile = across(edge, map, y, K.lowWater);
        const [west, east] = bare(profile);
        inner.push(turn > 0 ? east : west);
        outer.push(turn > 0 ? west : east);
        const deepest = profile.indexOf(Math.max(...profile)) / profile.length;
        if (turn > 0 ? deepest < 0.5 : deepest > 0.5) nearer++;
      }
    }
    expect(inner.length).toBeGreaterThan(100);
    expect(mean(inner)).toBeGreaterThan(1.3);
    expect(mean(inner)).toBeLessThan(2.6);
    expect(mean(outer)).toBeLessThan(0.7);
    expect(inner.filter((v, i) => v > (outer[i] as number)).length / inner.length).toBeGreaterThan(0.95);
    expect(nearer / inner.length).toBeGreaterThan(0.95);
  });

  it.each(VALLEYS)(
    '%s: lies bare for a good third to a half at low water, and nowhere without a channel',
    (id) => {
      const map = mapOf(id);
      const edge = new WaterEdge(map);
      const widths: number[] = [];
      for (let y = 0; y < map.h; y++) {
        const profile = across(edge, map, y, K.lowWater);
        let run = 0;
        let widest = 0;
        for (const depth of profile) {
          run = depth > 0 ? run + 1 : 0;
          widest = Math.max(widest, run);
        }
        expect(widest * STEP, `row ${y}`).toBeGreaterThan(1.2);
        // Seventy centimetres: a skiff and the ferry float all year.
        expect(Math.max(...profile), `row ${y}`).toBeGreaterThan(0.15);
        widths.push(profile.filter((d) => d > 0).length / profile.length);
        // The flood covers all of it but the lip of the bank.
        const full = across(edge, map, y, 16);
        expect(
          full.slice(20, -20).every((d) => d > 0),
          `row ${y} in the flood`,
        ).toBe(true);
      }
      expect(mean(widths)).toBeGreaterThan(0.45);
      expect(mean(widths)).toBeLessThan(0.68);
    },
  );

  it('comes out of the water month by month, and behind some bars a long pool stays until the spring', () => {
    const share = new Map<number, number>();
    const pools = new Map<number, number>();
    const days = [K.fallEnd, 210, 240, 270, 300, 345];
    for (const doy of days) {
      const dry: number[] = [];
      let behind = 0;
      for (const id of ['m1', 'm5', 'm8']) {
        const map = mapOf(id);
        const edge = new WaterEdge(map);
        for (let y = 0; y < map.h; y++) {
          const profile = across(edge, map, y, shownLevel(K.lowWater, doy)).map((d) => d > 0);
          dry.push(profile.filter((wet) => !wet).length / profile.length);
          // Two waters in one row, with at least a fifth of a tile of sand between them.
          const text = profile.map((wet) => (wet ? 'w' : '.')).join('');
          if (/w{4}\.{4,}w{4}/.test(text)) behind++;
        }
      }
      share.set(doy, mean(dry));
      pools.set(doy, behind);
    }
    for (let k = 1; k < days.length; k++)
      expect(share.get(days[k] as number)).toBeGreaterThan(
        (share.get(days[k - 1] as number) as number) + 0.005,
      );
    expect(pools.get(240)).toBeGreaterThan(12);
    expect(pools.get(345)).toBeLessThan((pools.get(240) as number) / 2);
  });

  it('has no inner and no outer side where the river runs in two arms', () => {
    const map = mapOf('m1');
    const island = { ...map, terrain: map.terrain.slice() };
    for (let y = 0; y < map.h; y++) {
      const [west, east] = banks(map, y);
      island.terrain[y * map.w + ((west + east) >> 1)] = Terrain.Soil;
    }
    expect(Math.max(...theForm(map).flat.subarray(0, 4000))).toBeGreaterThan(0.9);
    expect(theForm(island).flat.every((v) => v === 0)).toBe(true);
    // And the banks fall as steeply as everywhere before: at low water the river still fills its bed.
    const edge = new WaterEdge(island);
    for (let y = 8; y < map.h - 8; y++) {
      const [west] = banks(map, y);
      expect(edge.depth(west + 0.9, y + 0.5, K.lowWater), `row ${y}`).toBeGreaterThan(0);
    }
  });
});

describe('the floor under the river', () => {
  const size = (v: number): number => {
    const e = (v & 0x7c00) >> 10;
    return e === 0 ? (v & 0x3ff) * 2 ** -24 : (1 + (v & 0x3ff) / 1024) * 2 ** (e - 15);
  };

  /** The sills in cubits of the tiles round a tile that stand on ground of some sort, its own with them. */
  const round = (map: MapState, i: number, sort: number): number[] => {
    const [x, y] = [i % map.w, Math.floor(i / map.w)];
    const list: number[] = [];
    for (let ny = Math.max(0, y - 1); ny <= Math.min(map.h - 1, y + 1); ny++)
      for (let nx = Math.max(0, x - 1); nx <= Math.min(map.w - 1, x + 1); nx++) {
        const j = ny * map.w + nx;
        if (groundOf(map, j) === sort) list.push(Math.min(24, (floodSills(map)[j] as number) / QC));
      }
    return list;
  };

  /** Giza's valley with even land at 14 cubits round a point, a block of ditches west of it and one of dikes east of it. */
  const worked = (): { map: MapState; x: number; y: number } => {
    const map = structuredClone(mapOf('m5'));
    const [cx, cy] = [30, 20];
    for (let y = cy - 8; y <= cy + 8; y++)
      for (let x = cx - 8; x <= cx + 8; x++) {
        const i = y * map.w + x;
        map.terrain[i] = Terrain.Soil;
        map.feature[i] = Feature.None;
        map.elev[i] = 14 * QC;
        if (Math.abs(y - cy) > 1) continue;
        if (Math.abs(x - cx + 4) <= 1) map.feature[i] = Feature.Canal;
        else if (Math.abs(x - cx - 4) <= 1) {
          map.feature[i] = Feature.Dike;
          map.dikeHp[i] = 100;
        }
      }
    return { map, x: cx, y: cy };
  };

  it('slopes down from its own bank, and gives way to open ground wherever some is near', () => {
    const { map } = worked();
    const { beside } = sillsBeside(map);
    const floor = new Floor(map);
    floor.follow(map, 0, true);
    let banked = 0;
    let dug = 0;
    for (let i = 0; i < beside.length; i++) {
      const [sum, share] = [size(floor.data[i * 4] as number), size(floor.data[i * 4 + 1] as number)];
      const ground = groundOf(map, i);
      if (ground === Ground.Open) {
        expect(beside[i]).toBe(0);
        expect(share).toBe(1);
        continue;
      }
      // Faint enough to count for nothing beside land, and strong enough for the shader, which asks for a hundredth.
      expect(share).toBe(FROM_BESIDE);
      expect(share).toBeGreaterThan(0.02);
      expect(share).toBeLessThan(0.05);
      expect(sum / share).toBeCloseTo(beside[i] as number, 1);
      const own = Math.min(24, (floodSills(map)[i] as number) / QC);
      if (ground === Ground.Dike) {
        // The top of the dike, by which the rules let the water over it.
        expect(beside[i]).toBeCloseTo(own, 5);
        dug++;
        continue;
      }
      if (ground === Ground.Canal) {
        // Not its bed: that has a place of its own in the floor.
        expect(beside[i]).toBeCloseTo(Math.max(own, (map.elev[i] as number) / QC), 5);
        expect(size(floor.data[i * 4 + 2] as number)).toBeCloseTo(own, 1);
        dug++;
        continue;
      }
      const open = round(map, i, Ground.Open);
      if (open.length === 0) continue;
      banked++;
      expect(beside[i]).toBeGreaterThanOrEqual(Math.min(...open) - 0.01);
      expect(beside[i]).toBeLessThanOrEqual(Math.max(...open) + 0.01);
    }
    expect(banked).toBeGreaterThan(300);
    expect(dug).toBe(18);
  });

  it('is as high as the land between ditches too, where no open tile is near', () => {
    const { map, x, y } = worked();
    const edge = new WaterEdge(map);
    const land = Math.max(...round(map, y * map.w + x, Ground.Open));
    for (const flood of [land + 1.5, land + 3]) {
      // On the ditches it is as deep as on the land beside them, within the unevenness of the ground.
      const [open, ditches, dikes] = [0, -4, 4].map((dx) => edge.depth(x + dx + 0.5, y + 0.5, flood));
      expect(open).toBeGreaterThan(0);
      expect(Math.abs((ditches as number) - (open as number))).toBeLessThan(1.2 * CUBIT);
      // A dike of three tiles stands above it: by the rules the water does not come over one.
      expect(dikes).toBeLessThan(0);
    }
  });

  it('knows the bed of a swamp in its tiles and all round them, and nowhere else', () => {
    const map = mapOf('m5');
    const { swamp } = sillsBeside(map);
    const floor = new Floor(map);
    floor.follow(map, 0, true);
    let swamps = 0;
    for (let i = 0; i < swamp.length; i++) {
      const [sum, share] = [size(floor.data[i * 4 + 2] as number), size(floor.data[i * 4 + 3] as number)];
      const ground = groundOf(map, i);
      if (ground === Ground.Canal) {
        expect(share).toBe(1);
        continue;
      }
      const wet = round(map, i, Ground.Swamp);
      if (wet.length === 0 || ground === Ground.Dike) {
        expect(swamp[i]).toBe(0);
        expect(share).toBe(0);
        continue;
      }
      // So little that the shader, which asks for a fiftieth, does not take it for a canal.
      expect(share).toBe(OF_SWAMP);
      expect(share).toBeLessThan(0.02);
      expect(sum / share).toBeCloseTo(swamp[i] as number, 1);
      expect(swamp[i]).toBeGreaterThanOrEqual(Math.min(...wet) - 0.01);
      expect(swamp[i]).toBeLessThanOrEqual(Math.max(...wet) + 0.01);
      if (ground !== Ground.Swamp) continue;
      swamps++;
      expect(swamp[i]).toBeCloseTo(Math.min(24, (floodSills(map)[i] as number) / QC), 5);
    }
    expect(swamps).toBeGreaterThan(200);
  });
});

describe('the river that the picture shows', () => {
  it('is that of the rules as long as they have the flood, and then falls until May', () => {
    for (let doy = 0; doy < K.fallStart; doy++) expect(shownLevel(4.5, doy)).toBe(4.5);
    for (let doy = K.fallStart; doy < K.fallEnd; doy++) {
      const level = riverLevel(16, doy);
      expect(shownLevel(level, doy)).toBeGreaterThanOrEqual(level);
      if (level > 8) expect(shownLevel(level, doy)).toBe(level);
    }
    let before = 8;
    for (let doy = K.fallEnd; doy < K.daysPerYear; doy++) {
      const now = shownLevel(K.lowWater, doy);
      expect(now).toBeLessThanOrEqual(before);
      // Slowly: never more than a hand's breadth in a day.
      expect(before - now).toBeLessThan(0.06);
      before = now;
    }
    // From the table of the gauges: a third of the swell is left at the winter solstice, a tenth in March.
    const left = (doy: number): number => (shownLevel(K.lowWater, doy) - K.lowWater) / 14;
    expect(left(180)).toBeCloseTo(0.355, 3);
    expect(left(225)).toBeCloseTo(0.2225, 3);
    expect(left(270)).toBeCloseTo(0.105, 3);
    expect(left(300)).toBeCloseTo(0.05, 3);
    expect(left(350)).toBe(0);
  });

  it.each(VALLEYS)('%s: puts nothing under water that the rules have dry', (id) => {
    const map = mapOf(id);
    const sills = floodSills(map);
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < sills.length; i++)
      if (map.terrain[i] !== Terrain.Water) least = Math.min(least, sills[i] as number);
    for (let doy = K.fallEnd; doy < K.daysPerYear; doy++)
      expect(shownLevel(K.lowWater, doy) * QC).toBeLessThan(least);
  });

  it('goes on falling evenly through the days when the rules have it at its lowest', () => {
    const { state } = newGame(CONTENT, 'm1', 'standard');
    const gauge = new RiverGauge();
    state.flood.level = K.lowWater;
    state.day = 230;
    gauge.follow(state, 1, 0, true);
    expect(gauge.level).toBeCloseTo(shownLevel(K.lowWater, 230), 6);
    let before = gauge.level;
    let ms = 0;
    for (state.day = 231; state.day < 240; state.day++) {
      for (let f = 0.1; f <= 1.001; f += 0.1) {
        ms += 33;
        gauge.follow(state, f, ms, false);
        expect(gauge.level).toBeLessThan(before);
        before = gauge.level;
      }
      expect(gauge.level).toBeCloseTo(shownLevel(K.lowWater, state.day), 6);
    }
  });
});
