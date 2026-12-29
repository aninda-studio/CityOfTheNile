// SPDX-License-Identifier: GPL-3.0-or-later
//
// The swamps as the living know them: pools between the reeds that bear a duck and that whoever goes on foot walks round,
// arms of the river that fall dry in winter, and stems that stand where a bird sits on them. The pools are painted with
// the land by the graphics chip, and reckoned once more in src/render/land/edge.ts; here is watched that both do it alike.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Feature, Terrain } from '../../../src/core/types';
import { GREEN, grows } from '../../../src/life/beasts/common';
import { type Flock, flocksOf } from '../../../src/life/beasts/flock';
import { HABITS } from '../../../src/life/beasts/habits';
import { on } from '../../../src/life/beasts/presence';
import { SKY } from '../../../src/life/beasts/sky';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { G } from '../../../src/life/land';
import { Dice } from '../../../src/life/scatter';
import { LAND_FRAGMENT } from '../../../src/render/land/land-glsl';
import { LINE_REACH, LINE_SCALE, Line, Lines, layYards, toYard } from '../../../src/render/land/lines';
import { FILLED, staysWet } from '../../../src/render/land/swamp';
import { clumpsOn, type Reed, seatOn, theCut } from '../../../src/render/reedbeds';
import { type InTown, inTown, riverAt } from './in-town';

const EDGE = readFileSync(new URL('../../../src/render/land/edge.ts', import.meta.url), 'utf8');

/** What a line of the shader says, and the same in edge.ts. The lanes between the reeds are compared in reedbeds.test.ts. */
const SAME: readonly (readonly [chip: string, here: string])[] = [
  ['smoothstep(-.13, .13, inside + (small.a - .5) * .30)', 'step(-0.13, 0.13, inside + (fine - 0.5) * 0.3)'],
  ['clamp(soil.a + (mid.r - .5) * .40, 0., 1.)', 'clamp(wet + (mid - 0.5) * 0.4, 0, 1)'],
  [`1. - smoothstep(${FILLED[0]}, ${FILLED[1]}, linesAt(p).y)`, '1 - step(FILLED[0], FILLED[1], yard)'],
  [
    'marsh * open_ * (1. - filled) + (.3 - rel) * .45 + (small.g - .5) * .25',
    'marsh * laneAt(x, y, inside) * (1 - filled) + (cloudAt(x, y, SMALL, 1) - 0.5) * 0.25',
  ],
  ['float sunk = (1. - full) * .8;', 'const sunk = (1 - full) * 0.8;'],
  ['smoothstep(.50 + sunk, .66 + sunk, hollow)', 'step(0.5 + sunk, 0.66 + sunk, hollow)'],
  // A field lies over them, and its edges bend.
  ['(big.ar - .5) * .95 + (mid.ar - .5) * .24 + (small.ar - .5) * .08, -.46, .46', '-0.46, 0.46)'],
  ['(big.ar - .5) * .95', '(big - 0.5) * 0.95 + (middling - 0.5) * 0.24 + (least - 0.5) * 0.08'],
];

const TOWNS = ['m1', 'm5', 'm8'] as const;
/** The first days of November, of January, of March and of May. */
const [NOVEMBER, JANUARY, MARCH, MAY] = [on(11, 5), on(1, 20), on(3, 10), on(5, 10)];

/** Points of a fine grid on all swamp tiles, `n` by `n` to a tile; without those at the river, whose own water reaches in. */
function points({ t, town }: InTown, n: number): { x: number; y: number; tile: number }[] {
  const { map } = t.state;
  const list: { x: number; y: number; tile: number }[] = [];
  for (let tile = 0; tile < map.terrain.length; tile++) {
    if (map.terrain[tile] !== Terrain.Marsh || town.land.shore[tile] < 2) continue;
    for (let k = 0; k < n * n; k++) {
      const x = (tile % map.w) + ((k % n) + 0.5) / n;
      list.push({ x, y: Math.floor(tile / map.w) + (Math.floor(k / n) + 0.5) / n, tile });
    }
  }
  return list;
}

describe('the pools between the reeds', () => {
  it('are reckoned with the numbers of the shader', () => {
    for (const [there, here] of SAME) {
      expect(LAND_FRAGMENT, `land-glsl.ts no longer has "${there}": change edge.ts with it`).toContain(there);
      expect(EDGE, `edge.ts no longer has "${here}": change land-glsl.ts with it`).toContain(here);
    }
  });

  it('shrink through the winter as the arms fall dry, and never go altogether', () => {
    for (const name of TOWNS) {
      let before = 1;
      let dry = 0;
      for (const day of [NOVEMBER, JANUARY, MARCH, MAY]) {
        const w = inTown(name, [], { day, before: riverAt(3) });
        const { land } = w.town;
        const all = points(w, 4);
        const bears = all.filter(({ x, y }) => land.depthAt(x, y) > 0.03);
        const share = bears.length / all.length;
        expect(share, `${name} on day ${day}`).toBeLessThanOrEqual(before);
        expect(share, `${name} on day ${day}`).toBeGreaterThan(0.05);
        before = share;
        const parched = all.filter(({ tile }) => land.ground[tile] === G.Parched).length / all.length;
        expect(parched, `${name} on day ${day}`).toBeGreaterThanOrEqual(dry);
        dry = parched;
        if (day === NOVEMBER) expect(parched).toBe(0);
        // Nobody drowns in them: at the deepest they reach to a man's knee.
        expect(Math.max(...all.map(({ x, y }) => land.depthAt(x, y)))).toBeLessThanOrEqual(0.1001);
      }
      expect(dry, name).toBeGreaterThan(0.4);
      expect(dry, name).toBeLessThan(0.7);
    }
  });

  it('those by the desert last, and those of a drying arm do not', () => {
    const w = inTown('m8', [], { day: JANUARY, before: riverAt(3) });
    const { land } = w.town;
    const stays = staysWet(w.t.state.map);
    // Of what bears a duck now: how much will bear one in some weeks, where the ground keeps its water and where it does not.
    const [keeps, dries] = [
      { now: 0, later: 0 },
      { now: 0, later: 0 },
    ];
    for (const { x, y, tile } of points(w, 4)) {
      const now = land.depthAt(x, y);
      const then = land.lasting(x, y);
      expect(then).toBeLessThanOrEqual(now + 1e-6);
      if (now < 0.03) continue;
      const of = stays[tile] > 200 ? keeps : dries;
      of.now++;
      if (then > 0.03) of.later++;
    }
    expect(keeps.now).toBeGreaterThan(300);
    expect(keeps.later / keeps.now).toBeGreaterThan(0.9);
    expect(dries.now).toBeGreaterThan(50);
    expect(dries.later / dries.now).toBeLessThan(0.5);
  });

  it('there are none on a way, a dike, a field, or before a door', () => {
    for (const name of TOWNS) {
      const w = inTown(name, [], { day: NOVEMBER, before: riverAt(3) });
      const { land, places } = w.town;
      const { map, buildings } = w.t.state;
      for (const b of buildings)
        for (const { outX, outY } of places.doors(b))
          expect(land.depthAt(outX, outY), `${name}, ${b.type} at ${b.x}, ${b.y}`).toBe(0);
      for (const { x, y, tile } of points(w, 3)) {
        const feature = map.feature[tile];
        if (feature === Feature.None && map.bld[tile] === 0) continue;
        if (feature !== Feature.Canal) expect(land.depthAt(x, y), `${name} at ${x}, ${y}`).toBe(0);
      }
      // Beside a swamp its line swings over the next field; there one sees the field.
      for (let i = 0; i < map.crop.length; i++) {
        if (map.crop[i] === 0 || land.left[i] === 0) continue;
        const [x, y] = [i % map.w, Math.floor(i / map.w)];
        const ofFields = [i, i - 1, i + 1, i - map.w, i + map.w].every((k) => map.crop[k] !== 0);
        if (ofFields) expect(land.depthAt(x + 0.5, y + 0.5)).toBe(0);
      }
    }
  });

  it('the ground round a house is measured as the painter measures it', () => {
    const { t } = inTown('m5', []);
    const { map, buildings } = t.state;
    const lines = new Lines(map);
    lines.notice(map, buildings);
    for (let k = lines.nextStale(0, 0); k >= 0; k = lines.nextStale(0, 0)) lines.draw(map, k);
    const yards = new Uint8Array(map.w * map.h);
    layYards(map, buildings, yards);
    const dice = new Dice(7);
    for (let k = 0; k < 4000; k++) {
      const i = Math.floor(dice.roll() * map.w * LINE_SCALE);
      const j = Math.floor(dice.roll() * map.h * LINE_SCALE);
      const painted = (lines.data[(j * lines.w + i) * 4 + Line.Yard] / 255) * LINE_REACH;
      const here = toYard(yards, map.w, map.h, (i + 0.5) / LINE_SCALE, (j + 0.5) / LINE_SCALE);
      expect(Math.abs(Math.min(LINE_REACH, here) - painted)).toBeLessThan(0.02);
    }
  });
});

describe('who goes on foot', () => {
  it('is given a place beside them, whatever it looks for', () => {
    const w = inTown('m8', [], { day: JANUARY, before: riverAt(3) });
    const { land, places } = w.town;
    const dice = new Dice(3);
    const by = points(w, 1);
    for (const what of ['grazing', 'high', 'marsh', 'open'] as const) {
      let found = 0;
      for (let k = 0; k < 400; k++) {
        const { x, y } = dice.pick(by);
        const walker = dice.pick(['person', 'herd', 'wild', 'dog'] as const);
        const spot = places.near(what, x, y, dice, { reach: 3, by: walker, roam: 1 });
        if (!spot) continue;
        found++;
        expect(land.depthAt(spot.x, spot.y), `${what} for ${walker}`).toBe(0);
      }
      expect(found, what).toBeGreaterThan(200);
    }
  });

  it('goes over the bed of a swamp that has fallen dry, and finds nothing to eat there', () => {
    for (const name of TOWNS) {
      const { town } = inTown(name, [], { day: MARCH, before: riverAt(3) });
      const { land, ways } = town;
      let dry = 0;
      for (let i = 0; i < land.ground.length; i++) {
        if (land.ground[i] !== G.Parched) continue;
        dry++;
        const [x, y] = [(i % land.w) + 0.5, Math.floor(i / land.w) + 0.5];
        for (const walker of ['person', 'herd', 'wild', 'dog'] as const)
          expect(ways.open(walker, x, y)).toBe(true);
        expect(ways.open('boat', x, y)).toBe(false);
        expect(grows(town, GREEN, x, y)).toBe(false);
      }
      expect(dry, name).toBeGreaterThan(50);
      // In the flood it is water like all the rest.
      const wet = inTown(name, [], { day: on(9, 10), before: riverAt(15) }).town.land;
      expect(wet.ground.includes(G.Parched), name).toBe(false);
    }
  });
});

/** One kind of bird that finds no other ground than the swamp. */
function inTheReeds(kind: string): CompanyKind {
  const habit = HABITS.find((h) => (h.name ?? h.kind) === kind);
  if (!habit) throw new Error(`no flock ${kind}`);
  // Which of them are in the valley today is another matter: here they are.
  return { ...flocksOf({ ...habit, grounds: ['marsh'] }), sites: () => [1, 2, 3] };
}

describe('birds of the swamp', () => {
  it.each(['duck', 'teal'])('swim on the pools, each in its own place: %s', (kind) => {
    const w = inTown('m8', [inTheReeds(kind)], { day: JANUARY, before: riverAt(3) });
    w.at(9, 40);
    const { town } = w;
    let [afloat, onAnother, all] = [0, 0, 0];
    w.pass(60, () => {
      const down = town.beings.filter((m) => !m.air);
      all += down.length;
      for (const a of down) {
        if (town.land.depthAt(a.x, a.y) > 0.01) afloat++;
        if (down.some((b) => b !== a && b.distanceTo(a.x, a.y) < a.length * 0.45)) onAnother++;
      }
    });
    const down = town.beings.filter((m) => !m.air);
    expect(down.length).toBeGreaterThan(15);
    expect(afloat / all).toBeGreaterThan(0.94);
    expect(onAnother / all).toBeLessThan(0.02);
    // No two flocks lie on one pool.
    const flocks = [...new Set(down.map((m) => m.company as Flock))];
    for (const a of flocks)
      for (const b of flocks)
        if (a !== b && a.place && b.place)
          expect(Math.hypot(a.place.x - b.place.x, a.place.y - b.place.y)).toBeGreaterThan(0.5);
  });

  it('that cannot swim walk round them: a crane does not wade in over its hocks', () => {
    for (const name of ['m1', 'm8'] as const) {
      const w = inTown(name, [inTheReeds('crane')], { day: JANUARY, before: riverAt(3) });
      w.at(9, 40);
      const { town } = w;
      expect(town.beings.length).toBeGreaterThan(5);
      let [up, tooDeep, all] = [0, 0, 0];
      w.pass(120, () => {
        for (const m of town.beings) {
          all++;
          if (m.air) up++;
          else if (town.land.depthAt(m.x, m.y) > 0.06) tooDeep++;
        }
      });
      expect(tooDeep / all, name).toBeLessThan(0.0002);
      // In two minutes a flock goes to another ground once at most: some twelve seconds in the air.
      expect(up / all, `${name}: in the air`).toBeLessThan(0.15);
    }
  });

  const kingfishers = SKY.find((sort) => sort.name === 'kingfishers-air') as CompanyKind;

  /** Every seat that somebody takes in so many seconds. */
  function seats(w: InTown, seconds: number): { me: Being; x: number; y: number; z: number }[] {
    const list: { me: Being; x: number; y: number; z: number }[] = [];
    w.pass(seconds, () => {
      for (const me of w.town.beings) {
        const last = list.filter((s) => s.me === me).pop();
        if (me.air || (last && me.distanceTo(last.x, last.y) < 0.01)) continue;
        list.push({ me, x: me.x, y: me.y, z: me.z });
      }
    });
    return list;
  }

  it('the kingfisher sits on a stem that stands there, or on a bough, and hardly ever on the bare bank', () => {
    let [onStems, onBoughs, below] = [0, 0, 0];
    for (const name of TOWNS) {
      const w = inTown(name, [kingfishers], { day: JANUARY, before: riverAt(3) });
      w.at(9, 5);
      const { map } = w.t.state;
      for (const { x, y, z } of seats(w, 300)) {
        const tile = w.town.land.tile(x, y);
        if (z === 0) {
          below++;
          continue;
        }
        if (w.town.land.ground[tile] === G.Trees) {
          onBoughs++;
          continue;
        }
        onStems++;
        const row = [-map.w, 0, map.w];
        const beside = row.flatMap((r) => [-1, 0, 1].flatMap((d) => clumpsOn(map, tile + r + d)));
        const under = beside.find((r) => {
          const [first, last] = [seatOn(r, 0), seatOn(r, 1)];
          const along = x > Math.min(first.x, last.x) - 0.02 && x < Math.max(first.x, last.x) + 0.02;
          return along && Math.abs(first.y - y) < 0.02 && Math.abs(first.z - z) < 0.02;
        });
        expect(under, `${name}: nothing stands at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBeDefined();
        expect(theCut(map, w.t.state.buildings).has(under as Reed), `${name}: it was cut`).toBe(false);
      }
    }
    expect(onStems).toBeGreaterThan(5);
    expect(onStems + onBoughs).toBeGreaterThan(below * 3);
  });

  it('nobody sits on reeds that the flood has drowned', () => {
    const w = inTown('m8', [kingfishers], { day: on(9, 10), before: riverAt(16) });
    w.at(9, 5);
    for (const { x, y, z } of seats(w, 200)) expect(z).toBeGreaterThanOrEqual(w.town.land.depthAt(x, y));
  });
});
