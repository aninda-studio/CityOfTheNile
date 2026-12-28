// SPDX-License-Identifier: GPL-3.0-or-later
//
// How trees and standing plants come into the scene: by their photographs, each on its own foot with its shadow
// beside it, swaying about that foot in the wind; plants only near to and where nothing has been sown or flooded.
import { Texture } from 'pixi.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMap } from '../../../src/core/map';
import { Crop, type GameState, Terrain } from '../../../src/core/types';
import { mildWeather } from '../../../src/life/weather';
import { makeViewport } from '../../../src/render/camera';
import { StandingDepth, Surface } from '../../../src/render/live/depth';
import { type Drawing, type LookFiles, lookFiles } from '../../../src/render/pictures';
import { GrowthLayer, type GrowthParts, leanOf } from '../../../src/render/scene/growth';
import { SpritePool } from '../../../src/render/scene/pool';
import type { Photo } from '../../../src/render/scene/textures';
import type { Frame } from '../../../src/render/scene/town';
import type { Scenery } from '../../../src/render/scenery';
import { TILE } from '../../../src/render/types';

const W = 24;
const map = createMap(W, W);
// A river along the west side, and land that lies no higher than its bed: water stands on it as high as the river.
for (let y = 0; y < W; y++) map.terrain[y * W] = Terrain.Water;
map.elev.fill(0);

const DRAWING: Drawing = {
  w: 1,
  h: 1,
  ppt: 128,
  small: 64,
  variants: 1,
  levels: [],
  facings: [],
  steps: [],
  looks: {
    '': {
      b: { idle: [-64, -256, 256, 384] },
      low: { 'shade-idle': [1, 1, 20, -100, 180, 160], 'flood-idle': [200, 1, 10, 40, 44, 20] },
      front: { idle: [1, 1, -32, -128, 128, 192] },
      smoke: [],
      v: '1',
    },
  },
};

function thing(name: string, more: Partial<Scenery> = {}): Scenery {
  return {
    kind: name.startsWith('plant') ? 'plant' : 'tree',
    name,
    files: lookFiles({ [name]: { ...DRAWING } }, name, '') as LookFiles,
    x: 6,
    y: 8,
    w: 1,
    h: 1,
    dx: 0,
    dy: 0,
    size: 1,
    rise: 2,
    own: 0.4,
    ...more,
  };
}

function photo(name: string): Photo {
  const texture = new Texture();
  texture.label = name;
  const cell = (part: string) => {
    const t = new Texture();
    t.label = `${name}#${part}`;
    return t;
  };
  return { texture, cell, destroy: () => {} } as unknown as Photo;
}

function stage() {
  const here = new Map<string, Photo>();
  const lost = new Set<string>();
  const late = { risen: 1 };
  const asked: string[] = [];
  const parts = {
    photos: {
      want: (address: string) => {
        asked.push(address);
        return here.get(address) ?? null;
      },
      comes: (address: string) => !here.has(address) && !lost.has(address),
      risen: () => late.risen,
    },
    wet: {
      get: (key: string, deep: number) => {
        const [texture, shade] = [new Texture(), new Texture()];
        texture.label = `wet ${key} in ${deep}`;
        shade.label = `shade of ${key} in ${deep}`;
        // The water stands higher on the screen than the ground: the shadow comes up with it.
        return { texture, x: -64, y: -256, shade: { texture: shade, x: 20, y: -112 }, bytes: 0, used: 0 };
      },
    },
    standing: new SpritePool(),
    shadows: { pool: new SpritePool() },
    depth: new StandingDepth(),
  };
  const arrive = (...names: string[]): void => {
    for (const name of names) here.set(`${name}.webp?v=1`, photo(name));
  };
  const lose = (name: string): void => {
    lost.add(`${name}.webp?v=1`);
  };
  return { parts, asked, arrive, lose, late, layer: new GrowthLayer(parts as unknown as GrowthParts) };
}

function frame(more: { zoom?: number; timeMs?: number; still?: boolean; left?: number } = {}): Frame {
  return {
    // Two cubits of water where there is any: six steps.
    s: { map, buildings: [], day: 0, flood: { level: 2 } } as unknown as GameState,
    ctx: {} as Frame['ctx'],
    o: { reducedMotion: more.still ?? false, timeMs: more.timeMs ?? 0 } as Frame['o'],
    vp: makeViewport(800, 800, 1),
    view: { tilePx: TILE * (more.zoom ?? 1), left: more.left ?? 0, top: 0 },
    tiles: { x0: 0, y0: 0, x1: W, y1: W },
    now: 0,
    number: 1,
  };
}

function show(t: ReturnType<typeof stage>, g: Scenery, f = frame()) {
  const { standing, shadows, depth } = t.parts;
  standing.begin();
  shadows.pool.begin();
  depth.begin();
  t.layer.begin(f, { ...mildWeather(), heading: Math.PI / 2 });
  const there = t.layer.put(g);
  standing.end();
  shadows.pool.end();
  const [sprite] = standing.node.children.filter((x) => x.visible);
  const [shade] = shadows.pool.node.children.filter((x) => x.visible);
  return { there, sprite, shade };
}

const labelOf = (sprite: unknown): string => (sprite as { texture: Texture }).texture.label ?? '';

beforeEach(() => {
  map.water.fill(0);
  map.crop.fill(Crop.None);
});

describe('a tree', () => {
  it('is not there until its photograph is; only when that cannot be had may the old drawing stand in', () => {
    const t = stage();
    const waiting = show(t, thing('tree-palm'));
    expect([waiting.there, waiting.sprite]).toEqual([true, undefined]);
    expect(t.asked).toEqual(['tree-palm.webp?v=1', 'tree-palm-low.webp?v=1']);
    t.lose('tree-palm');
    expect(show(t, thing('tree-palm')).there).toBe(false);
    t.arrive('tree-palm', 'tree-palm-low');
    const { there, sprite, shade } = show(t, thing('tree-palm'));
    expect(there).toBe(true);
    expect([labelOf(sprite), labelOf(shade)]).toEqual(['tree-palm', 'tree-palm-low#shade-idle']);
  });

  it('rises when its photograph comes late, and is simply there with reduced motion', () => {
    const t = stage();
    t.arrive('tree-palm', 'tree-palm-low');
    t.late.risen = 0.3;
    const { sprite, shade } = show(t, thing('tree-palm'));
    expect([sprite?.alpha, shade?.alpha]).toEqual([0.3, 0.3]);
    expect(t.layer.rising).toBe(1);
    expect(show(t, thing('tree-palm'), frame({ still: true })).sprite?.alpha).toBe(1);
    expect(t.layer.rising).toBe(0);
  });

  it('stands and bends about its foot, and its shadow about the same point', () => {
    const t = stage();
    t.arrive('tree-palm', 'tree-palm-low');
    const g = thing('tree-palm', { dx: 0.1, dy: -0.2 });
    const { sprite, shade } = show(t, g, frame({ timeMs: 700 }));
    const foot = { x: Math.round(6.6 * TILE), y: Math.round((8 + 0.88 - 0.2) * TILE) };
    expect(sprite?.position).toMatchObject(foot);
    expect(shade?.position).toMatchObject(foot);
    // Where the foot lies in the photograph, from its corner: at (0.5, 0.88) of the tile.
    expect(sprite?.pivot).toMatchObject({ x: 64 + 64, y: 0.88 * 128 + 256 });
    expect(shade?.pivot).toMatchObject({ x: 0.5 * 64 - 20, y: 0.88 * 64 + 100 });
    expect(sprite?.skew.x).not.toBe(0);
    expect(Math.sign(shade?.skew.x ?? 0)).toBe(Math.sign(sprite?.skew.x ?? 0));
  });

  it('is noted for the living at the place of its foot', () => {
    const t = stage();
    t.arrive('tree-palm', 'tree-palm-low');
    show(t, thing('tree-palm', { dy: -0.2 }), frame({ still: true }));
    const [batch] = t.parts.depth.batches;
    expect(batch?.numbers[11]).toBe(Surface.upright);
    expect(batch?.numbers[9]).toBeCloseTo(8.68, 4);
    expect(batch?.numbers[0]).toBeCloseTo(6.5 * TILE - 128 / 4, 4);
  });

  it('stands in the flood without the part of its trunk that is under water, and its shadow lies on the water', () => {
    const t = stage();
    t.arrive('tree-palm', 'tree-palm-low');
    const feet = ({ sprite, shade }: ReturnType<typeof show>) =>
      [sprite, shade].map((s) => ({ x: s?.pivot.x ?? 0, y: s?.pivot.y ?? 0 }));
    const dry = feet(show(t, thing('tree-palm')));
    expect(t.asked).not.toContain('tree-palm-front.webp?v=1');
    map.water[8 * W + 6] = 1;
    // Its sheet of heights is fetched only now: until it has come, the strip at its foot is taken away.
    expect(labelOf(show(t, thing('tree-palm')).sprite)).toBe('wet tree-palm.webp?v=1 by its strip in 6');
    expect(t.asked).toContain('tree-palm-front.webp?v=1');
    t.arrive('tree-palm-front');
    const wet = show(t, thing('tree-palm'));
    expect([wet.sprite, wet.shade].map(labelOf)).toEqual([
      'wet tree-palm.webp?v=1 in 6',
      'shade of tree-palm.webp?v=1 in 6',
    ]);
    // Twelve points of the small sheet higher than on dry ground, and nowhere else.
    const [tree, shade] = dry as [{ x: number; y: number }, { x: number; y: number }];
    expect(feet(wet)).toEqual([tree, { x: shade.x, y: shade.y + 12 }]);
  });

  it('that is small stands as much deeper in the water for its size', () => {
    const t = stage();
    t.arrive('tree-palm', 'tree-palm-low', 'tree-palm-front');
    map.water[8 * W + 6] = 1;
    const small = show(t, thing('tree-palm', { size: 0.75 }));
    expect(labelOf(small.sprite)).toBe('wet tree-palm.webp?v=1 in 8');
  });

  it('is left out when neither it nor its shadow can be seen', () => {
    const t = stage();
    t.arrive('tree-palm', 'tree-palm-low');
    expect(show(t, thing('tree-palm'), frame({ left: 4000 })).sprite).toBeUndefined();
    expect(show(t, thing('tree-palm'), frame({ left: -4000 })).sprite).toBeUndefined();
    expect(t.asked).toEqual([]);
  });
});

describe('a standing plant', () => {
  it('comes into view only when one is near enough to see it', () => {
    const t = stage();
    t.arrive('plant-grass', 'plant-grass-low');
    const alpha = (zoom: number): number => show(t, thing('plant-grass'), frame({ zoom })).sprite?.alpha ?? 0;
    expect(alpha(0.45)).toBe(0);
    expect(alpha(0.74)).toBeGreaterThan(0);
    expect(alpha(0.74)).toBeLessThan(1);
    expect(alpha(1)).toBe(1);
  });

  it('is gone where a field has been sown, and under the flood unless it belongs in the water', () => {
    const t = stage();
    t.arrive('plant-grass', 'plant-grass-low', 'plant-papyrus', 'plant-papyrus-low');
    map.crop[8 * W + 6] = Crop.Grain;
    expect(show(t, thing('plant-grass')).sprite).toBeUndefined();
    map.crop.fill(Crop.None);
    map.water[8 * W + 6] = 1;
    expect(show(t, thing('plant-grass')).sprite).toBeUndefined();
    expect(labelOf(show(t, thing('plant-papyrus')).sprite)).toBe('plant-papyrus');
  });
});

describe('the wind', () => {
  const weather = { ...mildWeather(), wind: 0.7, heading: Math.PI / 2 };
  /** How far something swings to either side in a minute, and how often it goes over the middle. */
  function minute(bend: number, tall: number, w = weather) {
    let far = 0;
    let turns = 0;
    let last = 0;
    for (let k = 0; k <= 6000; k++) {
      const v = leanOf(bend, tall, 0.3, 5, 5, w, k / 100);
      far = Math.max(far, Math.abs(v));
      if (Math.sign(v) !== Math.sign(last)) turns++;
      last = v;
    }
    return { far, turns };
  }

  it('moves tall things more slowly than low ones, and stiff ones less than soft ones', () => {
    expect(minute(0.02, 3).turns).toBeLessThan(minute(0.02, 1).turns);
    expect(minute(0.008, 2).far).toBeLessThan(minute(0.09, 2).far);
  });

  it('bends more in a gale, holds things over to the side it blows to, and leaves them still in a calm', () => {
    expect(minute(0.02, 2, { ...weather, wind: 1.4 }).far).toBeGreaterThan(minute(0.02, 2).far * 1.6);
    const mean = (heading: number): number => {
      let sum = 0;
      for (let k = 0; k < 6000; k++) sum += leanOf(0.02, 2, 0.3, 5, 5, { ...weather, heading }, k / 100);
      return sum / 6000;
    };
    expect(mean(0)).toBeGreaterThan(0.005);
    expect(mean(Math.PI)).toBeLessThan(-0.005);
    expect(minute(0.02, 2, { ...weather, wind: 0 }).far).toBe(0);
  });

  it('never moves a stone, nor anything when motion is reduced or everything is very small', () => {
    const t = stage();
    t.arrive('plant-stones', 'plant-stones-low', 'tree-palm', 'tree-palm-low');
    expect(show(t, thing('plant-stones'), frame({ timeMs: 700 })).sprite?.skew.x).toBeCloseTo(0, 9);
    expect(t.layer.swaying).toBe(0);
    expect(show(t, thing('tree-palm'), frame({ timeMs: 700, still: true })).sprite?.skew.x).toBeCloseTo(0, 9);
    expect(t.layer.swaying).toBe(0);
    show(t, thing('tree-palm'), frame({ timeMs: 700, zoom: 0.45 }));
    expect(t.layer.swaying).toBe(0);
    show(t, thing('tree-palm'), frame({ timeMs: 700 }));
    expect(t.layer.swaying).toBe(1);
  });
});
