// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests for the river's bed: sand on the inner side of each bend and a steep bank on the outer, a channel everywhere, and
// a river that goes on falling in the picture until the next one comes.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../content';
import { K, QC } from '../../core/constants';
import { floodSills, riverLevel } from '../../core/flood';
import { newGame } from '../../core/sim';
import { type MapState, Terrain } from '../../core/types';
import { WaterEdge } from './edge';
import { theForm } from './form';
import { RiverGauge, shownLevel } from './tide';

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
        expect(Math.max(...profile), `row ${y}`).toBeGreaterThan(0.25);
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

  it('leaves the banks as they are where no river runs from edge to edge', () => {
    const map = mapOf('m1');
    const none = { ...map, terrain: map.terrain.slice() };
    // A lake with a corner of land in it has no inner and no outer side.
    for (let i = 0; i < none.terrain.length; i++)
      if (none.terrain[i] === Terrain.Water && i % map.w === 24) none.terrain[i] = Terrain.Soil;
    const { flat } = theForm(none);
    const rows = Array.from({ length: map.h }, (_, y) => y).filter((y) => {
      const [west, east] = banks(map, y);
      return west < 24 && east > 25;
    });
    expect(rows.length).toBeGreaterThan(20);
    const middle = rows[rows.length >> 1] as number;
    const row = flat.subarray(middle * 4 * map.w * 4, (middle * 4 + 1) * map.w * 4);
    expect(Math.max(...row)).toBeLessThan(0.6);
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
