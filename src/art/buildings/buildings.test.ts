// SPDX-License-Identifier: GPL-3.0-or-later
//
// The drawing contract for buildings and icons, checked without a browser: every drawing is run on a
// context that only records what it is asked to do. The pixel-exact checks (true rise, overhang) are
// made by the development sheet; these tests guard what must never break silently.
import { describe, expect, it } from 'vitest';
import { BUILDINGS } from '../../content/buildings';
import { MONUMENTS } from '../../content/monuments';
import { type BuildingId, GOOD_IDS } from '../../core/types';
import {
  type BuildingSprite,
  buildingHeight,
  type Ctx2D,
  drawBuilding,
  drawIcon,
  drawnBuildings,
  type IconId,
} from '../index';
import { PAL } from '../palette';
import { MAT } from './kit';

interface Call {
  name: string;
  args: readonly unknown[];
  fill: string;
  /** Made under an empty clip (the building site's survey of the finished drawing): nothing shows. */
  hidden: boolean;
}

interface Recorder {
  ctx: Ctx2D;
  calls: Call[];
  /** Saves not yet restored. */
  depth: () => number;
}

/** A stand-in for a 2D context: remembers every call and the fill colour in force when it was made. */
function recorder(): Recorder {
  const calls: Call[] = [];
  const state: Record<string, unknown> = { fillStyle: '' };
  let depth = 0;
  /** The save depth at which an empty clip was set, while it lasts. */
  let blind = 0;
  let lastRect: readonly unknown[] = [];
  const ctx = new Proxy(state, {
    get(target, key) {
      if (typeof key !== 'string') return undefined;
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        if (key === 'save') depth++;
        if (key === 'rect') lastRect = args;
        if (key === 'clip' && lastRect[2] === 0 && lastRect[3] === 0) blind = depth;
        calls.push({ name: key, args, fill: String(target.fillStyle), hidden: blind > 0 });
        if (key === 'restore') {
          if (depth === blind) blind = 0;
          depth--;
        }
      };
    },
    set(target, key, value) {
      if (typeof key === 'string') target[key] = value;
      return true;
    },
  });
  return { ctx: ctx as unknown as Ctx2D, calls, depth: () => depth };
}

function spriteOf(type: BuildingId, over: Partial<BuildingSprite> = {}): BuildingSprite {
  const def = BUILDINGS[type];
  return {
    type,
    w: def.w,
    h: def.h,
    level: type === 'house' ? 2 : 0,
    built: 1,
    stage: 0,
    progress: 1,
    hp: 100,
    variant: 0,
    active: true,
    season: 1,
    ...over,
  };
}

function record(s: BuildingSprite, tile = 32, timeMs = 0): Recorder {
  const rec = recorder();
  drawBuilding(rec.ctx, s, tile, timeMs);
  return rec;
}

/** Colours filled while the drawing ran. */
function fills(rec: Recorder): Set<string> {
  const painted = rec.calls.filter((c) => !c.hidden && (c.name === 'fill' || c.name === 'fillRect'));
  return new Set(painted.map((c) => c.fill));
}

/** The y of every straight-edged thing drawn (rectangles and path corners), in pixels. */
function straightYs(rec: Recorder): number[] {
  const ys: number[] = [];
  for (const { name, args, hidden } of rec.calls) {
    if (hidden) continue;
    if (name === 'fillRect' || name === 'strokeRect' || name === 'moveTo' || name === 'lineTo') {
      ys.push(Number(args[1]));
    }
  }
  return ys;
}

/** The highest wall top on a building site (bare brick or stone), in pixels from the footprint's north edge. */
function wallTop(rec: Recorder): number {
  const tops = rec.calls.filter(
    (c) => !c.hidden && c.name === 'fillRect' && (c.fill === PAL.mudbrickLight || c.fill === PAL.limestone),
  );
  return Math.min(...tops.map((c) => Number(c.args[1])));
}

const ALL = Object.keys(BUILDINGS) as BuildingId[];
const ORDINARY = ALL.filter((type) => !MONUMENTS[type]);
const TOOLS: IconId[] = ['road', 'grain-field', 'flax-field', 'dike', 'canal', 'erase'];

/** The states the renderer may ask for, for one type. */
function statesOf(type: BuildingId): BuildingSprite[] {
  const out: BuildingSprite[] = [];
  for (const level of type === 'house' ? [1, 2, 3, 4, 5] : [0]) {
    for (const variant of [0, 1, 2, 3]) {
      out.push(spriteOf(type, { level, variant }));
      out.push(spriteOf(type, { level, variant, active: false }));
      out.push(spriteOf(type, { level, variant, hp: 40 }));
    }
    out.push(spriteOf(type, { level, hp: 10, active: false }));
    for (const built of [0, 0.25, 0.5, 0.75]) out.push(spriteOf(type, { level, built, active: false }));
  }
  return out;
}

describe('building drawings', () => {
  it('has a drawing for every ordinary building', () => {
    const drawn = new Set(drawnBuildings());
    expect(ORDINARY.filter((type) => !drawn.has(type))).toEqual([]);
  });

  it('draws every type in every state, and leaves the context as it found it', () => {
    for (const type of ALL) {
      for (const s of statesOf(type)) {
        for (const tile of [14, 32, 64]) {
          const rec = record(s, tile);
          expect(rec.calls.length, `${type} at tile ${tile}`).toBeGreaterThan(4);
          expect(rec.depth(), `${type}: save and restore`).toBe(0);
        }
      }
    }
  });

  it('gives the same picture for the same input', () => {
    for (const type of ALL) {
      for (const s of statesOf(type)) {
        expect(record(s, 32, 1234).calls, type).toEqual(record(s, 32, 1234).calls);
      }
    }
  });

  it('never draws a number that is not finite', () => {
    for (const type of ALL) {
      for (const s of statesOf(type)) {
        for (const call of record(s).calls) {
          for (const arg of call.args) {
            if (typeof arg === 'number') expect(Number.isFinite(arg), `${type} ${call.name}`).toBe(true);
          }
        }
      }
    }
  });

  it('declares a rise that its straight edges keep to', () => {
    const tile = 32;
    for (const type of ORDINARY) {
      for (const s of statesOf(type)) {
        const rise = buildingHeight(type, s.level);
        expect(rise, type).toBeGreaterThan(0);
        expect(rise, type).toBeLessThanOrEqual(1.6);
        const top = Math.min(...straightYs(record(s, tile)));
        expect(-top / tile, `${type} level ${s.level} built ${s.built}`).toBeLessThanOrEqual(rise + 1 / tile);
      }
    }
  });
});

describe('the looks shared by all buildings', () => {
  it('lights no fire and shows no smoke at an idle building', () => {
    for (const type of ORDINARY) {
      for (const variant of [0, 1, 2, 3]) {
        const level = type === 'house' ? 1 + variant : 0;
        const idle = fills(record(spriteOf(type, { level, variant, active: false })));
        expect(idle.has(MAT.smoke), type).toBe(false);
      }
    }
    // the rank 1 home has a cooking fire, so the check above can fail
    expect(fills(record(spriteOf('house', { level: 1 }))).has(MAT.smoke)).toBe(true);
  });

  it('draws an idle building differently from a working one', () => {
    for (const type of ['house', 'bakery', 'scribes', 'shrine', 'temple', 'guardPost'] as const) {
      const working = record(spriteOf(type)).calls;
      const idle = record(spriteOf(type, { active: false })).calls;
      expect(idle, type).not.toEqual(working);
    }
  });

  it('adds flood mud and cracks to a damaged building, and more to a ruinous one', () => {
    for (const type of ORDINARY) {
      const sound = record(spriteOf(type));
      const damaged = record(spriteOf(type, { hp: 40 }));
      const ruinous = record(spriteOf(type, { hp: 20 }));
      expect(fills(sound).has(MAT.mud), type).toBe(false);
      expect(fills(damaged).has(MAT.mud), type).toBe(true);
      expect(damaged.calls.length, type).toBeGreaterThan(sound.calls.length);
      expect(ruinous.calls.length, type).toBeGreaterThan(damaged.calls.length);
    }
  });

  it('raises the walls of a building site as the work goes on', () => {
    for (const type of ['house', 'bakery', 'scribes', 'temple', 'guardPost', 'townCentre'] as const) {
      const tops = [0.25, 0.5, 0.75].map((built) =>
        wallTop(record(spriteOf(type, { built, active: false }), 64)),
      );
      expect(tops[1], type).toBeLessThan(tops[0] ?? 0);
      expect(tops[2], type).toBeLessThan(tops[1] ?? 0);
    }
  });

  it('shows a site, not the finished building, until the work is done', () => {
    const finished = record(spriteOf('scribes', { active: false })).calls;
    for (const built of [0, 0.25, 0.5, 0.75]) {
      expect(record(spriteOf('scribes', { built, active: false })).calls).not.toEqual(finished);
    }
  });
});

describe('icons', () => {
  it('draws an icon for every building, good and paint tool', () => {
    const ids: IconId[] = [...ALL, ...GOOD_IDS, ...TOOLS];
    for (const id of ids) {
      for (const px of [32, 48]) {
        const rec = recorder();
        drawIcon(rec.ctx, id, px);
        expect(rec.calls.length, id).toBeGreaterThan(2);
        expect(rec.depth(), id).toBe(0);
      }
    }
  });

  it('fits a building into the square: scaled to it and clipped', () => {
    for (const type of ALL) {
      const px = 48;
      const rec = recorder();
      drawIcon(rec.ctx, type, px);
      const clip = rec.calls.findIndex((call) => call.name === 'clip');
      const frame = rec.calls[clip - 1];
      expect(frame?.name, type).toBe('rect');
      const [x, y, w, h] = (frame?.args ?? []) as number[];
      expect(x, type).toBeGreaterThanOrEqual(0);
      expect(y, type).toBeGreaterThanOrEqual(0);
      expect((x ?? 0) + (w ?? px), type).toBeLessThanOrEqual(px);
      expect((y ?? 0) + (h ?? px), type).toBeLessThanOrEqual(px);
      // the picture fills most of the square one way or the other
      expect(Math.max(w ?? 0, h ?? 0), type).toBeGreaterThan(px * 0.7);
    }
  });

  it('gives the same icon for the same input', () => {
    for (const id of ['house', 'temple', 'pyramid', 'grain', 'erase'] as const) {
      const a = recorder();
      const b = recorder();
      drawIcon(a.ctx, id, 32);
      drawIcon(b.ctx, id, 32);
      expect(a.calls, id).toEqual(b.calls);
    }
  });
});
