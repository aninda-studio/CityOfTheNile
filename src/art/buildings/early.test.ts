// SPDX-License-Identifier: GPL-3.0-or-later
//
// The drawings of the first villages (the store pit and the fishing place), and the way a mission
// shows them in place of a later building's own (`MissionDef.drawAs`), checked without a browser on a
// context that only records what it is asked to do, as in buildings.test.ts. What the pictures look
// like at phone size is seen with scripts/dev/shot-early.mjs.
import { afterEach, describe, expect, it } from 'vitest';
import { BUILDINGS } from '../../content/buildings';
import { M1_VILLAGE } from '../../content/missions/m1-village';
import type { BuildingId } from '../../core/types';
import {
  type BuildingSprite,
  buildingHeight,
  type Ctx2D,
  drawBuilding,
  drawIcon,
  drawnAs,
  iconDrawnAs,
  otherDrawings,
  showDrawingsOf,
} from '../index';
import { PAL } from '../palette';
import { EARLY, type EarlyDrawing } from './early';
import { MAT, Pen } from './kit';
import { dress } from './site';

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

/** The building each early drawing stands for, whose footprint it keeps. */
const STANDS_FOR: Record<EarlyDrawing, BuildingId> = { storePit: 'granary', fishingPlace: 'fishery' };
const NAMES = Object.keys(STANDS_FOR) as EarlyDrawing[];
const DRAW_AS = { granary: 'storePit', fishery: 'fishingPlace' } as const;

function spriteOf(type: BuildingId, over: Partial<BuildingSprite> = {}): BuildingSprite {
  const def = BUILDINGS[type];
  return {
    type,
    w: def.w,
    h: def.h,
    level: 0,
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

/** The states the renderer may ask for. */
function statesOf(type: BuildingId): BuildingSprite[] {
  const out: BuildingSprite[] = [];
  for (const variant of [0, 1, 2, 3]) {
    out.push(spriteOf(type, { variant }));
    out.push(spriteOf(type, { variant, active: false }));
    out.push(spriteOf(type, { variant, hp: 40 }));
    out.push(spriteOf(type, { variant, flooded: true }));
  }
  out.push(spriteOf(type, { hp: 10, active: false }));
  for (const built of [0, 0.25, 0.5, 0.75]) out.push(spriteOf(type, { built, active: false }));
  return out;
}

function record(s: BuildingSprite, tile = 32, timeMs = 0): Recorder {
  const rec = recorder();
  drawBuilding(rec.ctx, s, tile, timeMs);
  return rec;
}

/** Colours filled where it shows. */
function fills(rec: Recorder): Set<string> {
  const painted = rec.calls.filter((c) => !c.hidden && (c.name === 'fill' || c.name === 'fillRect'));
  return new Set(painted.map((c) => c.fill));
}

/** The y of every straight-edged thing drawn, in pixels. */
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

/** The colours of brick and whitewash, which the first villages did not have. */
const BRICK = [PAL.mudbrick, PAL.mudbrickLight, PAL.mudbrickDark, PAL.plaster, PAL.plasterShade];

afterEach(() => showDrawingsOf(null));

describe('drawAs: the lookup', () => {
  it('draws every building as itself while no mission is on screen', () => {
    for (const type of Object.keys(BUILDINGS) as BuildingId[]) expect(drawnAs(type)).toBe(type);
  });

  it('lists the drawings a mission may name', () => {
    expect(otherDrawings().sort()).toEqual([...NAMES].sort());
  });

  it('draws the building as the other drawing: the very calls that drawing makes', () => {
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      for (const s of statesOf(type)) {
        showDrawingsOf({ drawAs: DRAW_AS });
        const shown = record(s).calls;
        // The other drawing by itself, dressed as any ordinary building is.
        const rec = recorder();
        const pen = new Pen(rec.ctx, 32, 0);
        pen.flooded = s.flooded === true;
        rec.ctx.save();
        dress(pen, s, EARLY[name].draw);
        rec.ctx.restore();
        expect(shown, `${name} built ${s.built}`).toEqual(rec.calls);
        // And not the building's own.
        showDrawingsOf(null);
        expect(record(s).calls, `${type} built ${s.built}`).not.toEqual(shown);
      }
    }
  });

  it('touches no building the mission does not name', () => {
    const own = record(spriteOf('house', { level: 1 })).calls;
    showDrawingsOf({ drawAs: DRAW_AS });
    expect(record(spriteOf('house', { level: 1 })).calls).toEqual(own);
    expect(drawnAs('house')).toBe('house');
  });

  it('gives the name pictures are kept under, so that no mission is shown another mission’s picture', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    expect(drawnAs('granary')).toBe('storePit');
    expect(iconDrawnAs('granary')).toBe('storePit');
    expect(iconDrawnAs('grain')).toBe('grain');
    expect(iconDrawnAs('road')).toBe('road');
    showDrawingsOf({});
    expect(drawnAs('granary')).toBe('granary');
    expect(iconDrawnAs('granary')).toBe('granary');
  });

  it('passes over a name the art does not have, and shows the usual building', () => {
    const own = record(spriteOf('granary')).calls;
    showDrawingsOf({ drawAs: { granary: 'noSuchDrawing' } });
    expect(drawnAs('granary')).toBe('granary');
    expect(record(spriteOf('granary')).calls).toEqual(own);
    showDrawingsOf({ drawAs: { granary: 'constructor' } });
    expect(drawnAs('granary')).toBe('granary');
  });

  it('uses the other drawing’s rise and shows it as the icon', () => {
    const own = recorder();
    drawIcon(own.ctx, 'granary', 48);
    showDrawingsOf({ drawAs: DRAW_AS });
    expect(buildingHeight('granary', 0)).toBe(EARLY.storePit.rise);
    expect(buildingHeight('fishery', 0)).toBe(EARLY.fishingPlace.rise);
    const pit = recorder();
    drawIcon(pit.ctx, 'granary', 48);
    expect(pit.calls).not.toEqual(own.calls);
    expect(pit.depth()).toBe(0);
    for (const colour of BRICK) expect(fills(pit).has(colour), colour).toBe(false);
  });

  it('is what mission 1 asks for', () => {
    showDrawingsOf(M1_VILLAGE);
    expect(drawnAs('granary')).toBe('storePit');
    expect(drawnAs('fishery')).toBe('fishingPlace');
  });
});

describe('the drawings of the first villages', () => {
  it('draws each in every state, and leaves the context as it found it', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      for (const s of statesOf(STANDS_FOR[name])) {
        for (const tile of [14, 32, 64]) {
          const rec = record(s, tile);
          expect(rec.calls.length, `${name} at tile ${tile}`).toBeGreaterThan(4);
          expect(rec.depth(), `${name}: save and restore`).toBe(0);
          for (const call of rec.calls) {
            for (const arg of call.args) {
              if (typeof arg === 'number') expect(Number.isFinite(arg), `${name} ${call.name}`).toBe(true);
            }
          }
        }
      }
    }
  });

  it('gives the same picture for the same input', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      for (const s of statesOf(STANDS_FOR[name])) {
        expect(record(s, 32, 1234).calls, name).toEqual(record(s, 32, 1234).calls);
      }
    }
  });

  it('declares a rise that its straight edges keep to', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    const tile = 32;
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      const rise = buildingHeight(type, 0);
      expect(rise, name).toBeGreaterThan(0);
      for (const s of statesOf(type)) {
        const top = Math.min(...straightYs(record(s, tile)));
        expect(-top / tile, `${name} built ${s.built}`).toBeLessThanOrEqual(rise + 1 / tile);
      }
    }
  });

  it('builds no wall and lays no brick, finished or as a site', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      const pen = new Pen(recorder().ctx, 32, 0);
      EARLY[name].draw(pen, spriteOf(type));
      expect(pen.masses, name).toEqual([]);
      for (const s of statesOf(type)) {
        const painted = fills(record(s));
        for (const colour of BRICK) expect(painted.has(colour), `${name} built ${s.built}: ${colour}`).toBe(false);
      }
    }
  });

  it('shows a place at work differently from an idle one, and lights no fire in either', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      const working = record(spriteOf(type));
      const idle = record(spriteOf(type, { active: false }));
      expect(idle.calls, name).not.toEqual(working.calls);
      expect(working.calls.length, name).toBeGreaterThan(idle.calls.length);
      expect(fills(working).has(MAT.smoke), name).toBe(false);
    }
  });

  it('opens the store pit on its grain only while it is at work', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    // The heap of grain in the open pit is the only thing drawn in this colour.
    expect(fills(record(spriteOf('granary'))).has(PAL.gold)).toBe(true);
    expect(fills(record(spriteOf('granary', { active: false }))).has(PAL.gold)).toBe(false);
  });

  it('shows water at the fishing place, and wet mud at either when the flood stands on it', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    expect(fills(record(spriteOf('fishery', { active: false }))).has(PAL.shallows)).toBe(true);
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      expect(fills(record(spriteOf(type))).has(MAT.mudWet), name).toBe(false);
      expect(fills(record(spriteOf(type, { flooded: true }))).has(MAT.mudWet), name).toBe(true);
    }
  });

  it('adds flood mud to a damaged one, and more to a ruinous one', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      const sound = record(spriteOf(type));
      const damaged = record(spriteOf(type, { hp: 40 }));
      const ruinous = record(spriteOf(type, { hp: 20 }));
      expect(fills(sound).has(MAT.mud), name).toBe(false);
      expect(fills(damaged).has(MAT.mud), name).toBe(true);
      expect(ruinous.calls.length, name).toBeGreaterThan(damaged.calls.length);
    }
  });

  it('turns its layout about for every other building, so that a row of them is not a stamp', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      expect(record(spriteOf(type, { variant: 1 })).calls, name).not.toEqual(record(spriteOf(type)).calls);
    }
  });

  it('fits its icon into the square: scaled to it and clipped', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const type of ['granary', 'fishery'] as const) {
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
      expect(Math.max(w ?? 0, h ?? 0), type).toBeGreaterThan(px * 0.7);
    }
  });
});
