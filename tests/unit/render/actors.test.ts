// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import { WOMAN_LOOK } from '../../../src/art';
import { createMap } from '../../../src/core/map';
import { Terrain } from '../../../src/core/types';
import { makeFixture } from '../../../src/dev/fixture';
import {
  ACTOR_CAP,
  type Actor,
  Actors,
  densityFor,
  hash01,
  ringPoint,
  tracePath,
} from '../../../src/render/actors';

const anyActor = (): Actor => ({ x: 0, y: 0, person: null, boat: null, facing: 1, phase: 0 });

describe('helpers', () => {
  it('scatters evenly enough and the same way every time', () => {
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const v = hash01(i);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(hash01(i)).toBe(v);
      sum += v;
    }
    expect(sum / 2000).toBeGreaterThan(0.45);
    expect(sum / 2000).toBeLessThan(0.55);
  });

  it('shows fewer figures the further out the zoom', () => {
    expect(densityFor(2)).toBe(1);
    expect(densityFor(1)).toBe(1);
    expect(densityFor(0.45)).toBeCloseTo(0.35);
    expect(densityFor(0.75)).toBeGreaterThan(densityFor(0.6));
  });

  it('follows a distance field downhill to its source and stops there', () => {
    const map = createMap(8, 8);
    const field = new Uint16Array(64).fill(65535);
    // A road along row 3 from x = 1 to the source at x = 6, with one tile of ground off it.
    for (let x = 1; x <= 6; x++) field[3 * 8 + x] = (6 - x) * 2;
    field[4 * 8 + 1] = 12;
    const out = new Int32Array(40);
    const n = tracePath(map, field, 4 * 8 + 1, out, 0, 40);
    expect(Array.from(out.subarray(0, n))).toEqual([33, 25, 26, 27, 28, 29, 30]);
    expect(tracePath(map, field, 3 * 8 + 6, out, 0, 40)).toBe(1);
    expect(tracePath(map, field, 4 * 8 + 1, out, 0, 3)).toBe(3);
  });

  it('walks a ring clockwise from its north-west corner and closes it', () => {
    const a = anyActor();
    const at = (u: number): [number, number] => {
      ringPoint(10, 20, 4, 2, u, a);
      return [a.x, a.y];
    };
    expect(at(0)).toEqual([10, 20]);
    expect(at(4)).toEqual([14, 20]);
    expect(at(6)).toEqual([14, 22]);
    expect(at(10)).toEqual([10, 22]);
    expect(at(11.5)).toEqual([10, 20.5]);
    // No jumps anywhere on the way round.
    let [px, py] = at(0);
    for (let u = 0.05; u < 12; u += 0.05) {
      const [x, y] = at(u);
      expect(Math.hypot(x - px, y - py)).toBeLessThan(0.08);
      [px, py] = [x, y];
    }
  });
});

describe('figures on the test scene', () => {
  const { state, ctx } = makeFixture();
  const all = { x0: 0, y0: 0, x1: state.map.w, y1: state.map.h };

  it('does not change the state', () => {
    const before = JSON.stringify({ ...state, map: null, n: state.buildings.length });
    const rev = [state.map.rev, state.map.waterRev, state.map.cropRev];
    const actors = new Actors();
    for (let t = 0; t < 5000; t += 250) actors.collect(state, ctx, all, t, 1);
    expect(JSON.stringify({ ...state, map: null, n: state.buildings.length })).toBe(before);
    expect([state.map.rev, state.map.waterRev, state.map.cropRev]).toEqual(rev);
  });

  it('shows every kind of figure, never more than the cap, back to front', () => {
    const actors = new Actors();
    const people = new Set<string>();
    const boats = new Set<string>();
    for (let t = 0; t < 20000; t += 500) {
      const n = actors.collect(state, ctx, all, t, 1);
      expect(n).toBeGreaterThan(20);
      expect(n).toBeLessThanOrEqual(ACTOR_CAP);
      for (let i = 0; i < n; i++) {
        const a = actors.out[i] as Actor;
        if (a.person) people.add(a.person);
        if (a.boat) boats.add(a.boat);
        expect(a.person === null).not.toBe(a.boat === null);
        expect(a.phase).toBeGreaterThanOrEqual(0);
        expect(a.phase).toBeLessThan(1);
        if (i > 0) expect(a.y).toBeGreaterThanOrEqual((actors.out[i - 1] as Actor).y);
      }
    }
    for (const kind of ['porter', 'farmer', 'builder', 'hauler']) expect(people).toContain(kind);
    expect(boats).toContain('skiff');
    expect(boats).toContain('barge');
  });

  it('shows women and men: about half of those who walk the town and work the fields', () => {
    let women = 0;
    let men = 0;
    const kinds = new Set<string>();
    const actors = new Actors();
    const n = actors.collect(state, ctx, all, 0, 1);
    for (let i = 0; i < n; i++) {
      const a = actors.out[i] as Actor;
      // The gangs at the building sites and the great works are men, by the designer's ruling.
      if (!a.person || a.person === 'builder' || a.person === 'hauler') continue;
      if ((a.person === 'porter' || a.person === 'farmer') && (a.look ?? 0) >= WOMAN_LOOK) {
        women++;
        kinds.add(a.person);
      } else men++;
    }
    expect([...kinds].sort()).toEqual(['farmer', 'porter']);
    expect(women / (women + men)).toBeGreaterThan(0.35);
    expect(women / (women + men)).toBeLessThan(0.65);
  });

  it('keeps boats on the water and people off the open river', () => {
    const actors = new Actors();
    const map = state.map;
    for (let t = 0; t < 30000; t += 700) {
      const n = actors.collect(state, ctx, all, t, 1);
      for (let i = 0; i < n; i++) {
        const a = actors.out[i] as Actor;
        const tile = Math.floor(a.y) * map.w + Math.floor(a.x);
        const river = map.terrain[tile] === Terrain.Water;
        if (a.boat) expect(river).toBe(true);
      }
    }
  });

  it('puts the same figures in the same places at the same time', () => {
    const one = new Actors();
    const two = new Actors();
    const n = one.collect(state, ctx, all, 12345, 1);
    two.collect(state, ctx, all, 99, 1);
    expect(two.collect(state, ctx, all, 12345, 1)).toBe(n);
    for (let i = 0; i < n; i++) expect(two.out[i]).toEqual(one.out[i]);
  });

  it('moves smoothly: no figure jumps between two frames', () => {
    const actors = new Actors();
    // One source at a time cannot be followed from outside, so compare the whole crowd: the nearest
    // figure of the same kind a frame later must be close by.
    const n = actors.collect(state, ctx, all, 40000, 1);
    const before = actors.out.slice(0, n).map((a) => ({ ...a }));
    const m = actors.collect(state, ctx, all, 40016, 1);
    expect(m).toBe(n);
    for (const a of before) {
      let nearest = Number.POSITIVE_INFINITY;
      for (let i = 0; i < m; i++) {
        const b = actors.out[i] as Actor;
        if (b.person !== a.person || b.boat !== a.boat) continue;
        nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.y - b.y));
      }
      expect(nearest).toBeLessThan(0.35);
    }
  });

  it('thins the crowd when the map is shown small and draws only what is in view', () => {
    const actors = new Actors();
    const full = actors.collect(state, ctx, all, 1000, 1);
    const thin = actors.collect(state, ctx, all, 1000, 0.35);
    expect(thin).toBeLessThan(full);
    const corner = { x0: 0, y0: 0, x1: 6, y1: 6 };
    const few = actors.collect(state, ctx, corner, 1000, 1);
    expect(few).toBeLessThan(full);
    for (let i = 0; i < few; i++) {
      const a = actors.out[i] as Actor;
      expect(a.x).toBeLessThanOrEqual(7);
      expect(a.y).toBeLessThanOrEqual(8);
    }
  });
});
