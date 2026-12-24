// SPDX-License-Identifier: GPL-3.0-or-later
//
// The drawings of the first villages (the store pit, the fishing place, the meeting ground, the reed
// cutters' bank and the heap of dried mud), and the way a mission shows them in place of a later thing's own
// (`MissionDef.drawAs`), checked without a browser on a context that only records what it is asked to
// do, as in buildings.test.ts. What the pictures look like at phone size is seen with
// scripts/dev/shot-early.mjs.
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
  goodDrawAsKey,
  iconDrawnAs,
  iconHomeRank,
  otherDrawings,
  otherGoodDrawings,
  showDrawingsOf,
} from '../index';
import { PAL } from '../palette';
import { EARLY, EARLY_GOODS, type EarlyDrawing } from './early';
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
const STANDS_FOR: Record<EarlyDrawing, BuildingId> = {
  storePit: 'granary',
  fishingPlace: 'fishery',
  meetingGround: 'townCentre',
  reedBank: 'reedCutter',
};
const NAMES = Object.keys(STANDS_FOR) as EarlyDrawing[];
const DRAW_AS = {
  granary: 'storePit',
  fishery: 'fishingPlace',
  townCentre: 'meetingGround',
  reedCutter: 'reedBank',
} as const;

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
    expect(drawnAs('townCentre')).toBe('meetingGround');
    expect(drawnAs('reedCutter')).toBe('reedBank');
    expect(iconDrawnAs('mudbrick')).toBe('driedMud');
    expect(iconHomeRank()).toBe(1);
  });
});

describe('drawAs: the picture of a good', () => {
  const MUD = { [goodDrawAsKey('mudbrick')]: 'driedMud' };

  it('lists the pictures a mission may name, under a key no building has', () => {
    expect(otherGoodDrawings().sort()).toEqual(Object.keys(EARLY_GOODS).sort());
    expect(goodDrawAsKey('mudbrick')).toBe('good:mudbrick');
    expect(Object.keys(BUILDINGS)).not.toContain(goodDrawAsKey('mudbrick'));
  });

  it('shows the heap of dried mud for the stack of bricks, and keeps it under its own name', () => {
    const bricks = recorder();
    drawIcon(bricks.ctx, 'mudbrick', 40);
    expect(iconDrawnAs('mudbrick')).toBe('mudbrick');
    showDrawingsOf({ drawAs: MUD });
    expect(iconDrawnAs('mudbrick')).toBe('driedMud');
    const mud = recorder();
    drawIcon(mud.ctx, 'mudbrick', 40);
    expect(mud.calls).not.toEqual(bricks.calls);
    expect(mud.depth()).toBe(0);
    for (const colour of BRICK) expect(fills(mud).has(colour), colour).toBe(false);
    // No lump is a rectangle: a moulded brick would be.
    expect(mud.calls.some((call) => call.name === 'rect' || call.name === 'fillRect')).toBe(false);
  });

  it('draws the heap inside its square at the sizes the interface uses', () => {
    showDrawingsOf({ drawAs: MUD });
    for (const px of [20, 22, 40, 56, 112]) {
      const rec = recorder();
      drawIcon(rec.ctx, 'mudbrick', px);
      expect(rec.calls.length, `at ${px}`).toBeGreaterThan(12);
      for (const call of rec.calls) {
        if (call.name !== 'moveTo' && call.name !== 'lineTo') continue;
        for (const v of call.args as number[]) {
          expect(v, `${call.name} at ${px}`).toBeGreaterThanOrEqual(0);
          expect(v, `${call.name} at ${px}`).toBeLessThanOrEqual(px);
        }
      }
    }
  });

  it('touches no other good, and no building of the same name', () => {
    const grain = recorder();
    drawIcon(grain.ctx, 'grain', 40);
    showDrawingsOf({ drawAs: MUD });
    const shown = recorder();
    drawIcon(shown.ctx, 'grain', 40);
    expect(shown.calls).toEqual(grain.calls);
    expect(iconDrawnAs('grain')).toBe('grain');
    // A building's drawing is not taken for a good's, nor a good's for a building's.
    showDrawingsOf({ drawAs: { [goodDrawAsKey('mudbrick')]: 'storePit', granary: 'driedMud' } });
    expect(iconDrawnAs('mudbrick')).toBe('mudbrick');
    expect(drawnAs('granary')).toBe('granary');
  });
});

describe('the icon of a home', () => {
  it('shows the usual rank unless the mission keeps homes below it', () => {
    expect(iconHomeRank()).toBe(2);
    expect(iconDrawnAs('house')).toBe('house');
    const usual = recorder();
    drawIcon(usual.ctx, 'house', 48);
    showDrawingsOf({ allowed: { maxHouseLevel: 1 } });
    expect(iconHomeRank()).toBe(1);
    expect(iconDrawnAs('house')).not.toBe('house');
    const hut = recorder();
    drawIcon(hut.ctx, 'house', 48);
    expect(hut.calls).not.toEqual(usual.calls);
    // The reed hut is daubed with mud at its foot, but nothing of it is whitewashed.
    for (const colour of [PAL.plaster, PAL.plasterShade, PAL.white]) {
      expect(fills(hut).has(colour), colour).toBe(false);
    }
    for (const highest of [2, 3, 5]) {
      showDrawingsOf({ allowed: { maxHouseLevel: highest } });
      expect(iconHomeRank(), `homes to rank ${highest}`).toBe(2);
      expect(iconDrawnAs('house')).toBe('house');
    }
    showDrawingsOf(null);
    expect(iconHomeRank()).toBe(2);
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
        for (const colour of BRICK)
          expect(painted.has(colour), `${name} built ${s.built}: ${colour}`).toBe(false);
      }
    }
  });

  it('shows a place at work differently from an idle one, and lights a fire only in a hearth in use', () => {
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const name of NAMES) {
      const type = STANDS_FOR[name];
      const working = record(spriteOf(type));
      const idle = record(spriteOf(type, { active: false }));
      expect(idle.calls, name).not.toEqual(working.calls);
      expect(working.calls.length, name).toBeGreaterThan(idle.calls.length);
      // Only the meeting ground has a hearth.
      expect(fills(working).has(MAT.smoke), name).toBe(name === 'meetingGround');
      expect(fills(idle).has(MAT.smoke), name).toBe(false);
      expect(fills(idle).has(PAL.red), name).toBe(false);
    }
  });

  it('gives the meeting ground no mast, no pennant and no whitewash', () => {
    const centre = fills(record(spriteOf('townCentre')));
    expect(centre.has(PAL.white)).toBe(true);
    showDrawingsOf({ drawAs: DRAW_AS });
    for (const s of statesOf('townCentre')) {
      const painted = fills(record(s));
      expect(painted.has(PAL.white), `built ${s.built}`).toBe(false);
      // The pennant is the town centre's only red besides its door; here red is the fire alone.
      if (!s.active) expect(painted.has(PAL.red), `built ${s.built}`).toBe(false);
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
    for (const type of ['granary', 'fishery', 'townCentre', 'reedCutter'] as const) {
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
