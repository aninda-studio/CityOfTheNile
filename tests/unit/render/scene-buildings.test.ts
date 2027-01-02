// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a building comes into the scene: by its photographs, which rise on an empty place or over what stood
// there when they come late, and by the old drawing where there is none; with work laid over it, its shadow, its
// smoke, and what flood water hides taken away. The list of photographs, the store and the chip are played
// by the tests.
import { Texture } from 'pixi.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/render/pictures', async (original) => {
  const real = await original<typeof import('../../../src/render/pictures')>();
  const all = ['idle', 'work', 'hurt', 'site0', 'site1', 'site2', 'site3'];
  const cells = (what: string, states: string[]) =>
    Object.fromEntries(states.map((state) => [`${what}-${state}`, [1, 1, 0, 0, 100, 100]]));
  // As the workshop makes them: nothing tells the heights of a damaged look, so the strip at its foot is marked.
  const look = (states: string[]) => ({
    b: Object.fromEntries(states.map((state) => [state, [-10, -64, 300, 330]])),
    low: cells('shade', ['idle']),
    low2: { ...cells('shade', states.slice(2)), ...cells('flood', ['hurt']) },
    front: Object.fromEntries(
      states
        .filter((state) => state !== 'work' && state !== 'hurt')
        .map((s) => [s, [4, 6, -3, -20, 94, 103]]),
    ),
    smoke: [[1, 1.2, 0.4, 0.5]],
    v: '1',
  });
  const step = { ...look(['idle']), low: { ...cells('shade', ['idle']), ...cells('flood', ['idle']) } };
  const drawing = { ppt: 128, small: 40, variants: 1, levels: [], facings: [], steps: [] };
  const list = {
    granary: { ...drawing, w: 3, h: 3, looks: { '': look(all) } },
    fishery: { ...drawing, w: 2, h: 2, looks: { '': look(all) } },
    bakery: {
      ...drawing,
      w: 2,
      h: 2,
      looks: {
        '': {
          ...look(all),
          smoke: [
            [1, 1.2, 0.4, 0.5],
            [1, 3.2, 0.4, 0.5],
          ],
        },
      },
    },
    pyramid: { ...drawing, w: 9, h: 9, steps: [0, 4], looks: { s00: step, s01: step } },
  };
  return { ...real, PICTURES: list };
});

import { CONTENT } from '../../../src/content';
import { QC } from '../../../src/core/constants';
import { floodSills } from '../../../src/core/flood';
import { createMap } from '../../../src/core/map';
import { makeBuilding } from '../../../src/core/state';
import {
  type Building,
  type BuildingId,
  type GameState,
  type MapState,
  type SimContext,
  Terrain,
} from '../../../src/core/types';
import { makeViewport } from '../../../src/render/camera';
import { QUAD, StandingDepth, Surface } from '../../../src/render/live/depth';
import { type LookFiles, lookFiles, PICTURES } from '../../../src/render/pictures';
import { BuildingLayer, type BuildingParts } from '../../../src/render/scene/buildings';
import { SpritePool } from '../../../src/render/scene/pool';
import type { Photo } from '../../../src/render/scene/textures';
import type { Frame } from '../../../src/render/scene/town';
import { RISE_MS, type Shore } from '../../../src/render/scene/under';
import type { WetPictures } from '../../../src/render/scene/wet';
import type { Scenery } from '../../../src/render/scenery';
import { TILE } from '../../../src/render/types';

const W = 24;

/** A photograph with a name, so that a test can see which one lies where. */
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

/** The parts of the scene as far as the buildings need them, and what was asked of them. */
function stage() {
  const here = new Map<string, Photo>();
  /** Files that could not be had, and how far those that came late have risen. */
  const lost = new Set<string>();
  const risen = new Map<string, number>();
  const asked: string[] = [];
  const smoke: { strength: number }[] = [];
  const drawings: string[] = [];
  const pictures = {
    want: (address: string) => {
      asked.push(address);
      return here.get(address) ?? null;
    },
    have: (address: string) => here.get(address) ?? null,
    comes: (address: string) => !here.has(address) && !lost.has(address),
    risen: (address: string) => risen.get(address) ?? 1,
  };
  const drawn = (label: string) => {
    const texture = new Texture();
    texture.label = label;
    return { texture, px: 64, ox: 32, oy: 64, asked: 64, bytes: 0, used: 0 };
  };
  const parts = {
    photos: pictures,
    standIns: {
      building: (desc: { type: string }) => {
        drawings.push(desc.type);
        return drawn(`old ${desc.type}`);
      },
    },
    wet: {
      get: (key: string, deep: number | Shore, dry: Parameters<WetPictures['get']>[2]) => {
        const name = `${key.replace('.webp?v=1', '')} in ${typeof deep === 'number' ? deep : 'part'}`;
        const shade = dry().shade ? { texture: drawn(`shade of ${name}`).texture, x: 0, y: 0 } : null;
        return { texture: drawn(`wet ${name}`).texture, x: 0, y: 0, shade, bytes: 0, used: 0 };
      },
    },
    town: { pictureIndex: () => 0 },
    standing: new SpritePool(),
    shadows: { pool: new SpritePool() },
    smoke: {
      add: (_x: number, _y: number, _px: number, _at: unknown, _own: number, strength: number) =>
        smoke.push({ strength }),
    },
    depth: new StandingDepth(),
  };
  return {
    parts,
    layer: new BuildingLayer(parts as unknown as BuildingParts),
    asked,
    smoke,
    drawings,
    /** The files that have arrived, without the mark of their contents. */
    arrive(...names: string[]) {
      for (const name of names) here.set(`${name}.webp?v=1`, photo(name));
    },
    /** A file cannot be had. */
    lose(name: string) {
      lost.add(`${name}.webp?v=1`);
    },
    /** How far a photograph has risen that came when the map was already waiting for it. */
    rises(name: string, share: number) {
      risen.set(`${name}.webp?v=1`, share);
    },
    /** What lies in a layer, back to front: names and how strongly. */
    lying: (pool: SpritePool) =>
      pool.node.children
        .filter((x) => x.visible)
        .map((x) => {
          const sprite = x as unknown as { texture: Texture; alpha: number };
          return `${sprite.texture.label}${sprite.alpha < 1 ? ` ${sprite.alpha.toFixed(2)}` : ''}`;
        }),
  };
}

const map = createMap(W, W);
// A river along the west side, and land that lies no higher than its bed: water stands on it as high as the river.
for (let y = 0; y < W; y++) map.terrain[y * W] = Terrain.Water;
map.elev.fill(0);
const ctx = { content: CONTENT, mission: null } as unknown as SimContext;

/** The same river, and a step in the land: north of row 13 it lies at 9 cubits, south of it at 17. */
const step = createMap(W, W);
for (let y = 0; y < W; y++) step.terrain[y * W] = Terrain.Water;
for (let i = 0; i < W * W; i++) step.elev[i] = (i < 13 * W ? 9 : 17) * QC;

beforeEach(() => {
  drain();
  map.rev++;
});

const finished = (type: BuildingId, more: Partial<Building> = {}): Building => ({
  ...makeBuilding(CONTENT, 1, type, 2, 4),
  built: 1,
  ...more,
});

/** The river comes over the land, as the rules let it. */
function flood(level = Number.POSITIVE_INFINITY, on = map): void {
  const sills = floodSills(on);
  for (let i = 0; i < W * W; i++) on.water[i] = (sills[i] as number) < level * QC ? 1 : 0;
  on.waterRev++;
}

function drain(): void {
  map.water.fill(0);
  map.waterRev++;
}

/** The river stands at two cubits when nothing else is said: six steps of water, over the knee. */
function frame(
  b: Building,
  now = 0,
  more: Partial<{ left: number; still: boolean; level: number; on: MapState }> = {},
): Frame {
  const flood = { level: more.level ?? 2 };
  return {
    s: {
      map: more.on ?? map,
      buildings: [b],
      day: 0,
      flood,
      labour: { worksHands: 4 },
    } as unknown as GameState,
    ctx,
    o: { reducedMotion: more.still ?? false } as Frame['o'],
    vp: makeViewport(800, 800, 1),
    view: { tilePx: TILE, left: more.left ?? 0, top: 0 },
    tiles: { x0: 0, y0: 0, x1: W, y1: W },
    now,
    number: 1,
  };
}

/** Puts one building into the scene, as one frame does. */
function show(t: ReturnType<typeof stage>, b: Building, f = frame(b)) {
  const { standing, shadows } = t.parts;
  t.smoke.length = 0;
  t.drawings.length = 0;
  standing.begin();
  shadows.pool.begin();
  t.parts.depth.begin();
  t.layer.begin(f);
  t.layer.put(b);
  t.layer.end();
  standing.end();
  shadows.pool.end();
  return { standing: t.lying(standing), shadows: t.lying(shadows.pool) };
}

describe('a building with photographs', () => {
  it('leaves its place empty until the photograph is there, and never shows the old drawing meanwhile', () => {
    const t = stage();
    expect(show(t, finished('granary')).standing).toEqual([]);
    expect([t.layer.photographed, t.layer.drawn]).toEqual([0, 0]);
    expect(t.asked).toContain('granary.webp?v=1');
    expect(t.asked).toContain('granary-low.webp?v=1');
    t.arrive('granary', 'granary-low');
    expect(show(t, finished('granary'))).toEqual({
      standing: ['granary'],
      shadows: ['granary-low#shade-idle'],
    });
    expect([t.layer.photographed, t.layer.drawn]).toEqual([1, 0]);
  });

  it('is shown by its old drawing when the photograph cannot be had', () => {
    const t = stage();
    t.lose('granary');
    expect(show(t, finished('granary')).standing).toEqual(['old granary']);
    expect([t.layer.photographed, t.layer.drawn]).toEqual([0, 1]);
  });

  it('rises on its place, shadow and all, when the photograph comes late, and is simply there with reduced motion', () => {
    const t = stage();
    const b = finished('granary');
    t.arrive('granary', 'granary-low');
    t.rises('granary', 0.4);
    expect(show(t, b)).toEqual({ standing: ['granary 0.40'], shadows: ['granary-low#shade-idle 0.40'] });
    expect(t.layer.fading).toBe(true);
    expect(show(t, b, frame(b, 0, { still: true })).standing).toEqual(['granary']);
    expect(t.layer.fading).toBe(false);
    t.rises('granary', 1);
    expect(show(t, b).standing).toEqual(['granary']);
    expect(t.layer.fading).toBe(false);
  });

  it('keeps what stood there until the photograph of its next look has risen over it', () => {
    const t = stage();
    t.arrive('granary-site0', 'granary-low2');
    expect(show(t, finished('granary', { built: 0.1 })).standing).toEqual(['granary-site0']);
    const next = finished('granary', { built: 0.3 });
    expect(show(t, next).standing).toEqual(['granary-site0']);
    t.arrive('granary-site1');
    t.rises('granary-site1', 0.5);
    expect(show(t, next).standing).toEqual(['granary-site0', 'granary-site1 0.50']);
    expect(t.layer.photographed).toBe(1);
    t.rises('granary-site1', 1);
    expect(show(t, next).standing).toEqual(['granary-site1']);
  });

  it('has its work laid over it and its smoke only while it is busy, and always the same shadow', () => {
    const t = stage();
    t.arrive('granary', 'granary-low', 'granary-work');
    const busy = show(t, finished('granary', { active: true }));
    expect(busy.standing).toEqual(['granary', 'granary-work']);
    expect(busy.shadows).toEqual(['granary-low#shade-idle']);
    expect(t.smoke).toEqual([{ strength: 1 }]);
    expect(show(t, finished('granary', { active: false })).standing).toEqual(['granary']);
    expect(t.smoke).toEqual([]);
  });

  it('is shown damaged, and whole for as long as that picture is on its way', () => {
    const t = stage();
    t.arrive('granary', 'granary-low');
    const hurt = finished('granary', { hp: 40 });
    expect(show(t, hurt).standing).toEqual(['granary']);
    t.arrive('granary-hurt', 'granary-low2');
    expect(show(t, hurt)).toEqual({ standing: ['granary-hurt'], shadows: ['granary-low2#shade-hurt'] });
    expect(t.smoke).toEqual([]);
  });

  it('is shown at its step while it is being built', () => {
    const t = stage();
    t.arrive('granary', 'granary-site0', 'granary-site2', 'granary-low2');
    expect(show(t, finished('granary', { built: 0.1 })).standing).toEqual(['granary-site0']);
    expect(show(t, finished('granary', { built: 0.6 })).standing).toEqual(['granary-site2']);
  });

  it('stands on whole pixels of the screen, so that its picture stays sharp', () => {
    const t = stage();
    t.arrive('granary', 'granary-low');
    const f = frame(finished('granary'), 0, { left: 13 });
    show(t, finished('granary'), f);
    const [sprite] = t.parts.standing.node.children;
    expect(sprite?.x).toBeCloseTo(Math.round(sprite?.x ?? 0.5), 6);
    expect(sprite?.y).toBeCloseTo(Math.round(sprite?.y ?? 0.5), 6);
  });

  it('is left out when neither it nor its shadow can be seen', () => {
    const t = stage();
    t.arrive('granary', 'granary-low');
    const b = finished('granary');
    expect(show(t, b, frame(b, 0, { left: 4000 })).standing).toEqual([]);
    expect(show(t, b, frame(b, 0, { left: -4000 })).standing).toEqual([]);
  });
});

describe('a building in the flood', () => {
  const NOW = 10_000;

  /** Shows a building dry, then lets the water come, and answers how it is shown a while later. */
  function rise(
    t: ReturnType<typeof stage>,
    b: Building,
    after: number,
    more: { still?: boolean; level?: number } = {},
  ) {
    show(t, b, frame(b, NOW, more));
    flood();
    show(t, b, frame(b, NOW + 1, more));
    return show(t, b, frame(b, NOW + 1 + after, more));
  }

  /** The bakery's sheet of heights is there. */
  const known = ['bakery', 'bakery-low', 'bakery-front'];

  it('goes under as deep as the river stands there, with its shadow, within a second', () => {
    const t = stage();
    t.arrive(...known);
    const b = finished('bakery');
    expect(rise(t, b, RISE_MS / 2)).toEqual({
      standing: ['wet bakery in 6', 'bakery 0.50'],
      shadows: ['shade of wet bakery in 6 0.50', 'bakery-low#shade-idle 0.50'].map((x) =>
        x.replace('of wet', 'of'),
      ),
    });
    expect(t.layer.fading).toBe(true);
    const later = NOW + 5 * RISE_MS;
    expect(show(t, b, frame(b, later))).toEqual({
      standing: ['wet bakery in 6'],
      shadows: ['shade of bakery in 6'],
    });
    expect(t.layer.fading).toBe(false);
    // From then on the water climbs its walls with the river, and falls with it.
    expect(show(t, b, frame(b, later + 1, { level: 3 })).standing).toEqual(['wet bakery in 9']);
    expect(show(t, b, frame(b, later + 2, { level: 1 })).standing).toEqual(['wet bakery in 3']);
    expect(t.layer.fading).toBe(false);
  });

  it('comes out of the water from where it last stood', () => {
    const t = stage();
    t.arrive(...known);
    const b = finished('bakery');
    rise(t, b, 2 * RISE_MS, { level: 1 });
    drain();
    const gone = NOW + 9 * RISE_MS;
    show(t, b, frame(b, gone, { level: 0 }));
    const half = show(t, b, frame(b, gone + RISE_MS / 2, { level: 0 }));
    expect(half.standing).toEqual(['wet bakery in 3', 'bakery 0.50']);
    expect(show(t, b, frame(b, gone + RISE_MS, { level: 0 })).standing).toEqual(['bakery']);
  });

  it('stands as if it were dry until its sheet of heights has come, but nobody works there', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low', 'bakery-work');
    const b = finished('bakery', { active: true });
    expect(rise(t, b, 2 * RISE_MS)).toEqual({ standing: ['bakery'], shadows: ['bakery-low#shade-idle'] });
    expect(t.smoke).toEqual([]);
    expect(t.asked).toContain('bakery-front.webp?v=1');
    t.arrive('bakery-front');
    expect(show(t, b, frame(b, NOW + 5 * RISE_MS)).standing).toEqual(['wet bakery in 6']);
  });

  it('loses the strip at its foot when it is damaged, for nothing tells how high its ruins stand', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low', 'bakery-hurt', 'bakery-low2', 'bakery-front');
    expect(rise(t, finished('bakery', { hp: 40 }), 2 * RISE_MS)).toEqual({
      standing: ['wet bakery-hurt by its strip in 6'],
      shadows: ['shade of bakery-hurt by its strip in 6'],
    });
  });

  it('goes under while it is being built, too', () => {
    const t = stage();
    t.arrive('bakery-site1', 'bakery-low2', 'bakery-front');
    expect(rise(t, finished('bakery', { built: 0.3 }), 2 * RISE_MS).standing).toEqual([
      'wet bakery-site1 in 6',
    ]);
  });

  it('changes at once when motion is reduced', () => {
    const t = stage();
    t.arrive(...known);
    expect(rise(t, finished('bakery'), 0, { still: true }).standing).toEqual(['wet bakery in 6']);
  });

  it('has nobody at work in the water and no fire', () => {
    const t = stage();
    t.arrive('granary', 'granary-low', 'granary-work', 'granary-front');
    for (const level of [0.4, 2]) {
      map.water.fill(0);
      const b = finished('granary', { active: true, id: 10 + level });
      // Hardly deeper than the ground is uneven, the water is measured point by point.
      const how = level < 1 ? `of ${b.id} in part` : 'in 6';
      expect(rise(t, b, 2 * RISE_MS, { level })).toEqual({
        standing: [`wet granary ${how}`],
        shadows: [`shade of granary ${how}`],
      });
      expect(t.smoke.filter((x) => x.strength > 0)).toEqual([]);
    }
  });

  it('is worked at up to the knees where work belongs at the water, and no deeper', () => {
    const t = stage();
    t.arrive('fishery', 'fishery-low', 'fishery-work', 'fishery-front');
    const shallow = rise(t, finished('fishery', { active: true }), 2 * RISE_MS, { level: 0.7 });
    expect(shallow.standing).toEqual(['wet fishery of 1 in part', 'wet fishery-work of 1 in part']);
    expect(shallow.shadows).toEqual(['shade of fishery of 1 in part']);
    // Its hearth lies in the water.
    expect(t.smoke).toEqual([{ strength: 0 }]);
    const b = finished('fishery', { active: true });
    const deep = show(t, b, frame(b, NOW + 5 * RISE_MS, { level: 1.1 }));
    expect(deep.standing).toEqual(['wet fishery in 3']);
    expect(deep.shadows).toEqual(['shade of fishery in 3']);
    expect(t.smoke.filter((x) => x.strength > 0)).toEqual([]);
  });
});

describe('a building that stands in the flood with one end only', () => {
  const known = ['bakery', 'bakery-low', 'bakery-work', 'bakery-front'];
  /** Six tiles long; its fires burn 1.2 and 3.2 tiles from its northern end. */
  const long = (y: number) => finished('bakery', { x: 10, y, w: 2, h: 6, active: true });
  const at14 = (b: Building) => frame(b, 0, { on: step, level: 14 });

  it('is worked at on the dry ground, and only the fire there burns', () => {
    const t = stage();
    t.arrive(...known);
    flood(14, step);
    const b = long(11);
    expect(show(t, b, at14(b))).toEqual({
      standing: ['wet bakery of 1 in part', 'wet bakery-work of 1 in part'],
      shadows: ['shade of bakery of 1 in part'],
    });
    expect(t.smoke.map((x) => x.strength)).toEqual([0, 1]);
  });

  it('is left to the river when most of it stands in deep water', () => {
    const t = stage();
    t.arrive(...known);
    flood(14, step);
    const b = long(9);
    expect(show(t, b, at14(b)).standing).toEqual(['wet bakery of 1 in part']);
    expect(t.smoke.filter((x) => x.strength > 0)).toEqual([]);
  });

  it('stands as if it were dry until its sheet of heights has come, and is worked at if most of it is', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low', 'bakery-work');
    flood(14, step);
    const dry = long(11);
    expect(show(t, dry, at14(dry)).standing).toEqual(['bakery', 'bakery-work']);
    expect(t.smoke.map((x) => x.strength)).toEqual([1, 1]);
    expect(t.asked).toContain('bakery-front.webp?v=1');
    const wet = { ...long(9), id: 2 };
    expect(show(t, wet, at14(wet)).standing).toEqual(['bakery']);
    expect(t.smoke).toEqual([]);
  });
});

describe('a great work', () => {
  it('is shown by the step it has reached, and covered with mud at the foot when it is damaged', () => {
    const t = stage();
    t.arrive('pyramid-s00', 'pyramid-s00-low', 'pyramid-s01', 'pyramid-s01-low');
    const work = finished('pyramid', { stage: 0, built: 0 });
    expect(show(t, work).standing).toEqual(['pyramid-s00']);
    const mud = show(t, { ...work, hp: 45 }).standing;
    expect(mud).toEqual(['pyramid-s00', 'pyramid-s00-low#flood-idle 0.50']);
    expect(show(t, { ...work, hp: 10 }).standing).toEqual(['pyramid-s00', 'pyramid-s00-low#flood-idle 0.80']);
  });
});

describe('a yard between the buildings', () => {
  const yard = (): Scenery => ({
    kind: 'piece',
    name: 'bakery',
    files: lookFiles(PICTURES, 'bakery', '') as LookFiles,
    x: 6,
    y: 6,
    w: 2,
    h: 2,
    dx: 0,
    dy: 0,
    size: 1,
    rise: 0.5,
    own: 0.3,
  });

  /** Puts one yard into the scene, as one frame does. */
  function put(t: ReturnType<typeof stage>, g: Scenery, strength = 1, now = 0, day = 0, more = {}) {
    const { standing, shadows } = t.parts;
    const f = frame(finished('granary'), now, more);
    (f.s as { day: number }).day = day;
    t.smoke.length = 0;
    standing.begin();
    shadows.pool.begin();
    t.parts.depth.begin();
    t.layer.begin(f);
    t.layer.putYard(g, strength);
    t.layer.end();
    standing.end();
    shadows.pool.end();
    return { standing: t.lying(standing), shadows: t.lying(shadows.pool) };
  }

  it('is drawn like a building once its photograph is there, and not counted as one', () => {
    const t = stage();
    const g = yard();
    expect(put(t, g).standing).toEqual([]);
    t.arrive('bakery', 'bakery-low');
    expect(put(t, g).standing).toEqual(['bakery']);
    expect(put(t, g).shadows).toEqual(['bakery-low#shade-idle']);
    expect([t.layer.photographed, t.layer.drawn]).toEqual([0, 0]);
    expect(t.parts.depth.quads).toBe(1);
  });

  it('is in use on some days and idle on others, and never in the flood', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low', 'bakery-work', 'bakery-front');
    const g = yard();
    const days = Array.from({ length: 40 }, (_, k) => put(t, g, 1, 0, k * 45).standing.length);
    expect(days.filter((n) => n === 2).length).toBeGreaterThan(8);
    expect(days.filter((n) => n === 1).length).toBeGreaterThan(8);
    // On the sixtieth day of forty years, when the river stands high.
    flood();
    put(t, g, 1, 1000, 60);
    for (let k = 0; k < 40; k++) {
      expect(put(t, g, 1, 9000, 60 + k * 365).standing).toEqual(['wet bakery in 6']);
      expect(t.smoke).toEqual([]);
    }
  });

  it('stays in use where only a corner of it lies in the water', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low', 'bakery-work', 'bakery-front');
    flood(14, step);
    const g = { ...yard(), y: 11, h: 6 };
    const days = Array.from(
      { length: 40 },
      (_, k) => put(t, g, 1, 0, 60 + k * 365, { on: step, level: 14 }).standing.length,
    );
    expect(days.filter((n) => n === 2).length).toBeGreaterThan(8);
    expect(days.filter((n) => n === 1).length).toBeGreaterThan(8);
  });

  it('steps back while the player places something: faint, with a faint shadow, and hiding nobody', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low');
    const { standing, shadows } = put(t, yard(), 0.25);
    expect(standing).toEqual(['bakery 0.25']);
    expect(shadows).toEqual(['bakery-low#shade-idle 0.25']);
    expect(t.parts.depth.quads).toBe(0);
  });
});

describe('what the living are told of a building', () => {
  /** The pictures noted in the last frame: which, by which front sheet, and the kind of surface. */
  const noted = (t: ReturnType<typeof stage>) => {
    const { batches, used } = t.parts.depth;
    return batches.slice(0, used).map((b) => [b.picture.label, b.front?.label ?? null, b.numbers[11]]);
  };

  it('is its picture with the front sheet, once that is there; till then only where its footprint ends', () => {
    const t = stage();
    t.arrive('bakery', 'bakery-low');
    const b = finished('bakery');
    show(t, b);
    expect(t.asked).toContain('bakery-front.webp?v=1');
    expect(noted(t)).toEqual([['bakery', null, Surface.building]]);
    expect([...(t.parts.depth.batches[0]?.numbers.slice(8, 11) ?? [])]).toEqual([b.y * TILE, b.y, b.h]);
    t.arrive('bakery-front');
    show(t, b);
    expect(noted(t)).toEqual([['bakery', 'bakery-front#front-idle', Surface.sheet]]);
  });

  it('lies exactly where the picture lies on the screen', () => {
    const t = stage();
    t.arrive('granary', 'granary-low');
    show(t, finished('granary'), frame(finished('granary'), 0, { left: 13 }));
    const [sprite] = t.parts.standing.node.children;
    const [x, y] = t.parts.depth.batches[0]?.numbers ?? [];
    expect([x, y]).toEqual([Math.fround(sprite?.x ?? 0), Math.fround(sprite?.y ?? 0)]);
  });

  it('is noted for old drawings and for work laid over it too, and nothing is noted out of view', () => {
    const t = stage();
    show(t, finished('temple'));
    expect(noted(t)).toEqual([['old temple', null, Surface.building]]);
    t.arrive('granary', 'granary-low', 'granary-work');
    const busy = finished('granary', { active: true, id: 2 });
    show(t, busy);
    expect(noted(t).map(([picture]) => picture)).toEqual(['granary', 'granary-work']);
    show(t, busy, frame(busy, 0, { left: 4000 }));
    expect(t.parts.depth.quads).toBe(0);
    expect(QUAD % 4).toBe(0);
  });
});

describe('a building without photographs', () => {
  it('is always shown by its old drawing', () => {
    const t = stage();
    expect(show(t, finished('temple'))).toEqual({ standing: ['old temple'], shadows: [] });
    expect([t.layer.photographed, t.layer.drawn]).toEqual([0, 1]);
    expect(t.asked).toEqual([]);
  });
});
