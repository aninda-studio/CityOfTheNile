// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living layer without a graphics chip: reading the list and its files (with a small file made by hand
// here), packing figures, choosing near or far bodies, the depth of what stands, the town's clock, the
// marks on the ground, and the measure that lets a slow device draw less.
import * as fc from 'fast-check';
import { Rectangle, Texture, TextureSource } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import type { LiveList, ModelEntry, SetEntry } from '../../art/live-types';
import { Ids } from '../../life/ids';
import type { ActRef, BodyRef, Figure, Trace, Weather } from '../../life/types';
import { LifeClock, type Place } from './clock';
import { QUAD, StandingDepth, Surface, southOnSheet, southWithoutSheet } from './depth';
import { BrokenFile, LiveFiles, POINT_BYTES, POSE_WIDTH, paletteOf, readFile } from './files';
import { LIVE_LIST, Models, readList } from './list';
import { TRACE } from './live-glsl';
import { momentOf, Packing, ROW, scatter } from './pack';
import { ENOUGH, Measure, SLOW_MS, STEPS, smaller } from './quality';
import { TRACE_ROW, TraceRows } from './traces';

// ---------------------------------------------------------------- a small file made by hand

/** Two flat squares on one bone each (a beast and a basket on its back), with two moments of one act and one of another. */
function handMade(turned = false): { list: LiveList; bytes: ArrayBuffer } {
  const points = 8;
  const indices = 12;
  const texels = 3 * 2 * 2;
  const indicesAt = points * POINT_BYTES;
  const posesAt = indicesAt + indices * 2;
  const bytes = new ArrayBuffer(posesAt + texels * 8);
  const view = new DataView(bytes);
  for (let i = 0; i < points; i++) {
    const o = i * POINT_BYTES;
    view.setInt16(o, (i & 1) * 8000, true);
    view.setInt16(o + 2, ((i >> 1) & 1) * 8000, true);
    view.setInt8(o + 10, 127);
    view.setUint8(o + 14, 255);
  }
  const square = turned ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2];
  for (let i = 0; i < indices; i++) view.setUint16(indicesAt + i * 2, square[i % 6] as number, true);
  const beasts: SetEntry = {
    file: 'art/live/beasts.bin',
    mark: 'abc',
    reach: 2,
    points: [0, points],
    indices: [indicesAt, indices],
    poses: [posesAt, texels],
    colours: ['#102030'],
    rigs: { ox: { bones: ['root', 'head'], acts: { walk: [0, 2, 0.5, 0, 0], leap: [8, 1, 0, 800, 1] } } },
    models: {
      ox: { rig: 'ox', kind: 'body', near: [0, 4, 0, 6], far: [4, 4, 6, 3], box: [0.5, 0.15, 0.4] },
      basket: { rig: 'ox', kind: 'load', near: [4, 4, 6, 6], box: [0.1, 0.1, 0.1] },
    },
  };
  return { list: { v: 2, sets: { beasts } }, bytes };
}

const entryOf = (list: LiveList): SetEntry => list.sets.beasts as SetEntry;

describe('the list of living bodies', () => {
  it('is empty when it is missing or of another version, and the game goes on', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(readList(undefined).sets).toEqual({});
    expect(readList({ v: 1, sets: { beasts: {} } }).sets).toEqual({});
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('finds a model by the reference of a figure, and the near body where there is no far one', () => {
    const { list } = handMade();
    const models = new Models(list);
    const [ox, basket] = new Ids(list, {}).all as [BodyRef, BodyRef];
    expect(models.of(ox)).toMatchObject({ far: { first: 6, count: 3 }, near: { first: 0, count: 6 } });
    expect(models.of(basket)?.far).toEqual(models.of(basket)?.near);
    expect(models.of({ ...ox, name: 'sphinx' })).toBeNull();
  });
});

describe('a file of living bodies', () => {
  it('is read into points, triangles counted from the first point of the file, and whole rows of poses', () => {
    const { list, bytes } = handMade();
    const file = readFile(entryOf(list), bytes);
    expect(file.points).toHaveLength(8 * POINT_BYTES);
    expect([...file.indices]).toEqual([0, 1, 2, 1, 3, 2, 4, 5, 6, 5, 7, 6]);
    expect(file.poses).toHaveLength(POSE_WIDTH * 4 * file.poseRows);
  });

  it('knows which way its triangles turn', () => {
    const one = handMade();
    const other = handMade(true);
    expect(readFile(entryOf(one.list), one.bytes).turnsRight).toBe(true);
    expect(readFile(entryOf(other.list), other.bytes).turnsRight).toBe(false);
  });

  it('is refused when it is shorter than the list says, or when an act lies outside it', () => {
    const { list, bytes } = handMade();
    expect(() => readFile(entryOf(list), bytes.slice(0, -8))).toThrow(BrokenFile);
    const rigs = { ox: { bones: ['root', 'head'], acts: { walk: [4, 3, 0.5, 0, 0] as const } } };
    expect(() => readFile({ ...entryOf(list), rigs }, bytes)).toThrow(BrokenFile);
  });

  it('has the colours of its list from the fourth part on', () => {
    expect([...paletteOf(['#102030']).slice(16, 20)]).toEqual([16, 32, 48, 255]);
  });
});

describe('the files as they come', () => {
  it('are fetched once, by their mark', async () => {
    const { list, bytes } = handMade();
    const asked: string[] = [];
    const files = new LiveFiles(list, async (address) => {
      asked.push(address);
      return bytes;
    });
    await Promise.all([files.prepare(), files.prepare()]);
    expect(asked).toEqual(['art/live/beasts.bin?v=abc']);
    expect([files.arrived, files.pending]).toEqual([1, 0]);
    expect(files.get('beasts')).not.toBeNull();
    expect(files.get('people')).toBeNull();
  });

  it('may be missing or broken: nobody waits for ever, and nothing breaks', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { list, bytes } = handMade();
    let tries = 0;
    const refused = new LiveFiles(
      list,
      async () => {
        tries++;
        throw new Error('no line');
      },
      0,
    );
    const missing = new LiveFiles(list, async () => null);
    const broken = new LiveFiles(list, async () => bytes.slice(0, 40));
    for (const files of [refused, missing, broken]) {
      await files.prepare();
      expect([files.arrived, files.pending, files.get('beasts')]).toEqual([0, 0, null]);
    }
    expect(tries).toBe(3);
    warn.mockRestore();
  });
});

// ---------------------------------------------------------------- figures

const { list: LIST } = handMade();
const [OX, BASKET] = new Ids(LIST, {}).all as [BodyRef, BodyRef];
const WALK = OX.acts.walk as ActRef;

const figure = (more: Partial<Figure> = {}): Figure => ({
  body: OX,
  load: null,
  tool: null,
  x: 3,
  y: 4,
  z: 0,
  heading: 0,
  pitch: 0,
  roll: 0,
  size: 1,
  act: WALK,
  phase: 0,
  from: WALK,
  fromPhase: 0,
  mix: 0,
  colours: [0x010203, 0, 0, 0],
  pied: 0,
  seed: 1,
  mirrored: false,
  sunk: 0,
  corn: 0,
  who: 1,
  ...more,
});

const packing = () => new Packing(new Models(LIST), () => true);
const runsOf = (p: Packing) =>
  p.runs.slice(0, p.calls).map((r) => [r.part.first, r.part.count, r.at, r.count]);

describe('a moment of an act', () => {
  const at = (act: ActRef, phase: number) => momentOf({ a: 0, b: 0, share: 0 }, act, phase, 2);

  it('lies between two neighbouring rows, and after the last comes the first', () => {
    expect(at(WALK, 0)).toEqual({ a: 0, b: 4, share: 0 });
    expect(at(WALK, 0.25)).toEqual({ a: 0, b: 4, share: 0.5 });
    expect(at(WALK, 0.75)).toEqual({ a: 4, b: 0, share: 0.5 });
    expect(at(WALK, 7.75)).toEqual(at(WALK, 0.75));
    expect(at(WALK, -0.25)).toEqual(at(WALK, 0.75));
  });

  it('is held at the end of an act that is done once', () => {
    const once: ActRef = { ...WALK, at: 8, moments: 3, once: true };
    expect(at(once, 0.5)).toEqual({ a: 12, b: 16, share: 0 });
    expect(at(once, 1)).toEqual({ a: 16, b: 16, share: 0 });
    expect(at(once, 5)).toEqual({ a: 16, b: 16, share: 0 });
  });

  it('never leaves the act, whatever the phase', async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: -1e6, max: 1e6, noNaN: true }),
        fc.integer({ min: 1, max: 24 }),
        fc.boolean(),
        (phase, moments, once) => {
          const { a, b, share } = at({ ...WALK, at: 100, moments, once }, phase);
          for (const row of [a, b]) {
            expect(row).toBeGreaterThanOrEqual(100);
            expect(row).toBeLessThanOrEqual(100 + (moments - 1) * 4);
            expect(row % 4).toBe(0);
          }
          expect(share).toBeGreaterThanOrEqual(0);
          expect(share).toBeLessThan(1);
        },
      ),
    );
  });
});

describe('figures packed for the chip', () => {
  it('lie sorted by model, one call for each, with what they bear in calls of its own', () => {
    const p = packing();
    const all = [figure({ load: BASKET }), figure({ x: 5 }), figure({ x: 6, load: BASKET })];
    p.fill(all, 3, 64);
    expect(runsOf(p)).toEqual([
      [0, 6, 0, 3],
      [6, 6, 3, 2],
    ]);
    expect([p.rows, p.figures]).toEqual([5, 3]);
    expect([0, 1, 2].map((row) => p.floats[row * ROW])).toEqual([3, 5, 6]);
    // The basket goes where its bearer goes.
    expect([3, 4].map((row) => p.floats[row * ROW])).toEqual([3, 6]);
  });

  it('take the plainer body below forty pixels to the tile, if they are less than fourteen long there', () => {
    const p = packing();
    // The ox is half a tile long, and one of two fifths the size as large as a kid.
    p.fill([figure(), figure({ size: 0.4 })], 2, 64);
    expect(runsOf(p)).toEqual([
      [0, 6, 0, 1],
      [6, 3, 1, 1],
    ]);
    for (const [px, part] of [
      [39, [0, 6]],
      [28, [0, 6]],
      [27, [6, 3]],
    ] as const) {
      p.fill([figure()], 1, px);
      expect(runsOf(p), `${px} pixels to the tile`).toEqual([[...part, 0, 1]]);
    }
    // Shadows are content with the plainer one.
    p.fill([figure()], 1, 64);
    expect(p.runs[0]?.shadow).toEqual({ first: 6, count: 3 });
  });

  it('show the large beasts with their legs at the distance at which the game opens on a desktop screen', () => {
    const models = new Models(LIVE_LIST);
    const p = new Packing(models, () => true);
    const drawnFull = (name: string) => {
      const body = new Ids(LIVE_LIST, {}).all.find((b) => b.set === 'beasts' && b.name === name) as BodyRef;
      const act = body.acts.stand as ActRef;
      p.fill([figure({ body, act, from: act })], 1, 32);
      expect(models.of(body)?.far, name).not.toEqual(models.of(body)?.near);
      return p.runs[0]?.part.first === models.of(body)?.near.first;
    };
    for (const name of ['ox', 'cow', 'aurochs', 'hippo', 'crocodile'])
      expect(drawnFull(name), name).toBe(true);
    for (const name of ['donkey', 'sheep', 'dog', 'goose']) expect(drawnFull(name), name).toBe(false);
  });

  it('stand on their place by the middle of the body, and what they bear is put back with them', () => {
    // The middle of this ox lies an eighth of a tile before the point from which its points are measured.
    const beasts = entryOf(LIST);
    const models = { ...beasts.models, ox: { ...(beasts.models.ox as ModelEntry), ahead: 0.125 } };
    const list: LiveList = { ...LIST, sets: { beasts: { ...beasts, models } } };
    const [ox, basket] = new Ids(list, {}).all as [BodyRef, BodyRef];
    const p = new Packing(new Models(list), () => true);
    const place = (row: number): number[] => [...p.floats.slice(row * ROW, row * ROW + 3)];
    const near = (row: number, x: number, y: number, z: number): void =>
      place(row).forEach((v, k) => {
        expect(v).toBeCloseTo([x, y, z][k] as number, 5);
      });
    p.fill([figure({ body: ox, load: basket, size: 2 })], 1, 64);
    near(0, 2.75, 4, 0);
    near(1, 2.75, 4, 0);
    p.fill([figure({ body: ox, load: basket, size: 2, heading: Math.PI / 2 })], 1, 64);
    near(0, 3, 3.75, 0);
    near(1, 3, 3.75, 0);
    // On its way up a bank it turns about its middle: that stays where it is, and so its hind feet come lower.
    p.fill([figure({ body: ox, size: 2, pitch: Math.PI / 6 })], 1, 64);
    near(0, 3 - 0.25 * Math.cos(Math.PI / 6), 4, -0.125);
  });

  it('tell the chip who is a mirror image, and whatever such a one bears is turned with it', () => {
    const p = packing();
    p.fill([figure({ load: BASKET, mirrored: true }), figure({ load: BASKET })], 2, 64);
    const words = new Uint32Array(p.floats.buffer);
    // Two oxen, then their two baskets.
    expect([0, 1, 2, 3].map((row) => (words[row * ROW + 19] as number) >>> 24)).toEqual([255, 0, 255, 0]);
  });

  it('leave out what is too small to be seen, what has no file, and what has no place', () => {
    const p = packing();
    p.fill([figure()], 1, 3);
    expect(p.calls).toBe(0);
    // At ten pixels to the tile the ox is seen, the basket on its back is not.
    p.fill([figure({ load: BASKET })], 1, 10);
    expect([p.rows, p.figures]).toEqual([1, 1]);
    p.fill([figure({ x: Number.NaN })], 1, 64);
    expect(p.rows).toBe(0);
    const none = new Packing(new Models(LIST), () => false);
    none.fill([figure()], 1, 64);
    expect(none.rows).toBe(0);
  });

  it('are let down into the water, and only those in it are cut off there', () => {
    const p = packing();
    p.fill([figure({ sunk: 0.125 }), figure({ z: 0.5 })], 2, 64);
    expect([p.floats[2], p.floats[7]]).toEqual([-0.125, 1]);
    expect([p.floats[ROW + 2], p.floats[ROW + 7]]).toEqual([0.5, 0]);
  });

  it('stand in the corn with their feet on the ground, and what they bear is hidden by it as they are', () => {
    const p = packing();
    p.fill([figure({ corn: 0.125, load: BASKET }), figure({ corn: 0.125, z: 0.5 })], 2, 64);
    const rows = [0, 1, 2].map((k) => [p.floats[k * ROW + 2], p.floats[k * ROW + 7]]);
    expect(rows.sort((a, b) => a[0] - b[0])).toEqual([
      [0, -0.125],
      [0, -0.125],
      // A bird that has flown up out of it is seen whole.
      [0.5, 0],
    ]);
  });

  it('carry their colours with red in the lowest byte, and beside the first how pied they are', () => {
    const p = packing();
    p.fill([figure({ pied: 1 })], 1, 64);
    const words = new Uint32Array(p.floats.buffer);
    expect(words[16]).toBe(0xff030201);
  });

  it('grow in number and shrink again without leaving anybody behind', () => {
    const p = packing();
    const many = Array.from({ length: 600 }, (_, i) => figure({ x: i, load: BASKET }));
    p.fill(many, 600, 64);
    expect([p.rows, p.figures]).toEqual([1200, 600]);
    p.fill(many, 2, 64);
    expect([p.rows, runsOf(p).length]).toEqual([4, 2]);
  });
});

it('neighbouring seeds have nothing in common', () => {
  const drawn = Array.from({ length: 200 }, (_, i) => scatter(i));
  expect(new Set(drawn).size).toBe(200);
  expect(Math.min(...drawn)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...drawn)).toBeLessThan(1);
  const mean = drawn.reduce((a, b) => a + b) / drawn.length;
  expect(mean).toBeGreaterThan(0.4);
  expect(mean).toBeLessThan(0.6);
  expect(scatter(0.25)).not.toBe(scatter(0.75));
});

// ---------------------------------------------------------------- what stands

describe('how far south a wall stands', () => {
  it('is read from the front sheet as the workshop has written it', () => {
    // Contract 1: y = v * (h + 2) / 255 - 1.
    expect(southOnSheet(255, 3)).toBe(4);
    expect(southOnSheet(51, 3)).toBe(0);
  });

  it('is taken to be the south edge where there is no sheet, but no nearer than a low wall seen there', () => {
    expect(southWithoutSheet(3, 3)).toBe(3);
    // At the building's back, seen above its footprint: somebody on the ground behind it is hidden ...
    const back = southWithoutSheet(-0.5, 3);
    expect(back).toBeGreaterThan(-0.5);
    // ... and a bird that flies high in front of that point is not.
    const bird = { y: 1.5, z: 2.5 };
    expect(bird.y - 0.78 * bird.z).toBeCloseTo(-0.45);
    expect(bird.y).toBeGreaterThan(back);
  });
});

function sheet(width: number, height: number, frame = new Rectangle(0, 0, width, height)): Texture {
  return new Texture({ source: new TextureSource({ width, height }), frame });
}

describe('the list of what stands', () => {
  it('holds a picture with its front sheet: where it lies, and which points of the sheet belong to it', () => {
    const list = new StandingDepth();
    list.begin();
    const front = sheet(100, 50, new Rectangle(10, 20, 40, 30));
    const at = { top: 200, north: 7, h: 3 };
    list.building(sheet(64, 32), 90, 180, 0.5, at, { texture: front, x: 80, y: 170, scale: 2 });
    const n = [...(list.batches[0]?.numbers.slice(0, QUAD) ?? [])];
    expect(n.slice(0, 8)).toEqual([90, 180, 32, 16, 0, 0, 1, 1]);
    expect(n.slice(8, 12)).toEqual([200, 7, 3, Surface.sheet]);
    // Ten pixels right of the sheet's corner are five of its points.
    expect(n[12]).toBeCloseTo((10 + 5) / 100);
    expect(n[13]).toBeCloseTo((20 + 5) / 50);
    expect(n[14]).toBeCloseTo(1 / 200);
    expect(n.slice(16).map((v) => Math.round(v * 100))).toEqual([10, 40, 50, 100]);
  });

  it('says so when there is no sheet, and gives a tree the place of its foot', () => {
    const list = new StandingDepth();
    list.begin();
    list.building(sheet(64, 32), 0, 0, 1, { top: 0, north: 7, h: 3 }, null);
    list.upright(sheet(64, 32), 0, 0, 1, 9.88);
    expect(list.batches[0]?.numbers[11]).toBe(Surface.building);
    expect(list.batches[1]?.numbers[9]).toBeCloseTo(9.88);
    expect(list.batches[1]?.numbers[11]).toBe(Surface.upright);
  });

  it('puts all that share a picture into one call, and forgets them with the next frame', () => {
    const list = new StandingDepth();
    const [palm, house] = [sheet(8, 8), sheet(8, 8)];
    list.begin();
    for (let i = 0; i < 30; i++) list.upright(i % 3 ? palm : house, i, 0, 1, i);
    expect([list.used, list.quads]).toEqual([2, 30]);
    expect(list.batches.slice(0, 2).map((b) => b.count)).toEqual([10, 20]);
    list.begin();
    list.upright(palm, 1, 2, 1, 3);
    expect([list.used, list.batches[0]?.count, list.batches[0]?.picture]).toEqual([1, 1, palm]);
  });
});

// ---------------------------------------------------------------- time, marks and measure

describe("the town's clock", () => {
  const here: Place = { x: 10, y: 10, w: 8, h: 12, tile: 64 };

  it('goes with real time, faster at higher speeds, and stands while the game is paused', () => {
    const clock = new LifeClock();
    expect(clock.advance(1000, 1, false, here)).toBe(0);
    expect(clock.advance(1100, 1, false, here)).toBeCloseTo(0.1);
    expect(clock.advance(1200, 3, false, here)).toBeCloseTo(0.3);
    expect(clock.advance(1300, 0, false, here)).toBe(0);
    // A page that was hidden for a minute does not make up for it.
    expect(clock.advance(61_300, 1, false, here)).toBeLessThan(1);
  });

  it('with reduced motion puts the time by until the player looks at another place', () => {
    const clock = new LifeClock();
    clock.advance(0, 1, true, here);
    for (let t = 200; t <= 4000; t += 200) expect(clock.advance(t, 1, true, here)).toBe(0);
    // A small push of the map still shows some of the same people: they stand still.
    expect(clock.advance(4200, 1, true, { ...here, x: 14 })).toBe(0);
    expect(clock.advance(4400, 1, true, { ...here, x: 24 })).toBeCloseTo(4.4);
    expect(clock.advance(4600, 1, true, { ...here, x: 24 })).toBe(0);
  });
});

describe('marks on the ground', () => {
  const calm: Weather = { wind: 1, heading: Math.PI / 2, heat: 0, dust: 0, mist: 0, rain: 0, cloud: 0 };
  const trace = (more: Partial<Trace>): Trace => ({
    kind: 'ring',
    x: 1,
    y: 2,
    size: 0.2,
    heading: 0,
    age: 0.5,
    strength: 1,
    ...more,
  });

  it('are left out when they are gone or too small, and dust goes with the wind', () => {
    const rows = new TraceRows();
    rows.fill(
      [trace({}), trace({ age: 1 }), trace({ size: 0.001 }), trace({ kind: 'dust' })],
      4,
      64,
      calm,
      null,
      0,
    );
    expect(rows.count).toBe(2);
    expect(rows.numbers[1]).toBe(2);
    expect(rows.numbers[TRACE_ROW + 1]).toBeGreaterThan(2.1);
    expect(rows.numbers[TRACE_ROW + 2]).toBeGreaterThan(0);
  });

  it('carry for a wake what its waves are worked out from, and nothing of it for the others', () => {
    const rows = new TraceRows();
    const wake = { seconds: 3, through: 0.4, length: 1.75, breadth: 0.75, left: 0.5, right: 1.25 };
    rows.fill([trace({ kind: 'wake', wake }), trace({ kind: 'wake' }), trace({})], 3, 64, calm, null, 0);
    // A wake that nobody can tell anything of is left out.
    expect(rows.count).toBe(2);
    const row = (k: number) => [...rows.numbers.slice(k * TRACE_ROW, (k + 1) * TRACE_ROW)];
    expect(row(0)).toEqual([1, 2, 0.375, 1.75, TRACE.wake, 0, 0.5, 1, 3, Math.fround(0.4), 0.5, 1.25]);
    expect(row(1).slice(4)).toEqual([TRACE.ring, 0, 0.5, 1, 0, 0, 0, 0]);
  });

  it('end with the one round somebody who has been tapped', () => {
    const rows = new TraceRows();
    rows.fill([trace({})], 1, 64, calm, { x: 7, y: 8, z: 0, size: 0.4 }, 0);
    expect(rows.count).toBe(2);
    expect([...rows.numbers.slice(TRACE_ROW, TRACE_ROW + 2)]).toEqual([7, 8]);
  });
});

describe('how much a device can draw', () => {
  /** More than any crowd may hold. */
  const TOWN = 1000;
  const run = (m: Measure, ms: number, pictures: number, figures = TOWN) => {
    for (let i = 0; i < pictures; i++) m.note(ms, figures);
  };

  it('stays at its best while pictures come in time, and a single slow one changes nothing', () => {
    const m = new Measure();
    for (let i = 0; i < 400; i++) m.note(i % 5 === 0 ? 400 : 17, TOWN);
    expect(m.quality).toBe(STEPS[0]);
  });

  it('gives up smooth edges first, then figures, one step at a time, and never goes back', () => {
    const m = new Measure();
    const seen = [m.quality];
    for (let i = 0; i < ENOUGH * 20; i++) if (m.note(SLOW_MS * 2, TOWN)) seen.push(m.quality);
    expect(seen).toEqual(STEPS);
    expect(STEPS.findIndex((q) => q.crowd !== 'all')).toBeGreaterThan(
      STEPS.findIndex((q) => q.samples === 0),
    );
    run(m, 5, 500);
    expect(m.quality).toBe(STEPS[STEPS.length - 1]);
  });

  it('sends nobody away on account of a picture that holds only a few', () => {
    const m = new Measure();
    run(m, SLOW_MS * 9, 1000, 40);
    expect(m.quality).toEqual({ samples: 0, crowd: 'all' });
    run(m, SLOW_MS * 9, 1000, 400);
    expect(m.quality).toEqual({ samples: 0, crowd: 'few' });
  });

  it('smooths no edges from the first picture on where there is no graphics chip', () => {
    const m = new Measure();
    m.withoutChip();
    expect(m.quality).toEqual({ samples: 0, crowd: 'all' });
    // Said again with every picture, it takes nothing back.
    run(m, SLOW_MS * 9, 1000);
    m.withoutChip();
    expect(m.quality).toBe(STEPS[STEPS.length - 1]);
    const asked = new Measure();
    asked.fixed = { samples: 4, crowd: 'all' };
    asked.withoutChip();
    expect(asked.quality.samples).toBe(4);
  });

  it('never shows more people than the player wants', () => {
    expect(smaller('all', 'few')).toBe('few');
    expect(smaller('none', 'fewer')).toBe('none');
    expect(smaller('fewer', 'all')).toBe('fewer');
  });
});
