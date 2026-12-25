// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tests for the living things and the icons (trees, people, boats, goods and paint tools). There is no
// canvas here, so the drawings are made on a stand-in context that writes down every command; that is
// enough to check the drawing contract: same input, same picture; sound numbers at every size; every
// kind different from the others; the walk and the sway really move; the context is handed back as it
// came. How the pictures look, and that they keep inside their bounds pixel by pixel, is judged on the
// sheet (dev-ground.html).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GOOD_IDS } from '../core/types';
import { drawBoat } from './boats';
import type { Ctx2D } from './brush';
import { drawGoodIcon, drawToolIcon, type ToolIconId } from './icons-goods';
import type { BoatKind, PersonKind } from './index';
import { PAL } from './palette';
import { drawPerson, PERSON_HEIGHT, WOMAN_LOOK } from './people';
import { arm, type Build, body, joint, poise } from './people-body';
import { line, oval, paint, tick } from './people-sketch';
import { drawTree, treeHeight } from './trees';

const KINDS: readonly PersonKind[] = ['farmer', 'porter', 'builder', 'fisher', 'scribe', 'priest', 'hauler'];
const BOATS: readonly BoatKind[] = ['skiff', 'barge'];
const TOOLS: readonly ToolIconId[] = ['road', 'grain-field', 'flax-field', 'dike', 'canal', 'erase'];
const TILES = [14, 20, 32, 64, 96] as const;

function show(value: unknown): string {
  if (typeof value === 'number')
    return Number.isFinite(value) ? String(Math.round(value * 1e4) / 1e4) : 'BAD';
  if (typeof value === 'string') return value;
  return typeof value;
}

/** Draws on a stand-in for a 2D context and returns every call and every property set, in order. */
function record(draw: (c: Ctx2D) => void): string[] {
  const log: string[] = [];
  const target: Record<string, unknown> = {};
  const c = new Proxy(target, {
    get(t, prop) {
      const name = String(prop);
      if (name in t) return t[name];
      return (...args: unknown[]): void => {
        log.push(name + '(' + args.map(show).join(',') + ')');
      };
    },
    set(t, prop, value) {
      t[String(prop)] = value;
      log.push(String(prop) + '=' + show(value));
      return true;
    },
  });
  draw(c as unknown as Ctx2D);
  return log;
}

function count(log: readonly string[], call: string): number {
  return log.filter((entry) => entry.startsWith(call + '(')).length;
}

/** The drawing is sound: something was painted, no number went wrong, and the context was restored. */
function expectSound(log: readonly string[]): void {
  expect(count(log, 'fill') + count(log, 'stroke')).toBeGreaterThan(0);
  expect(log.some((entry) => entry.includes('BAD') || entry.includes('undefined'))).toBe(false);
  expect(count(log, 'save')).toBe(count(log, 'restore'));
}

/** Every colour set in the log, in order. */
function colours(log: readonly string[]): string[] {
  return log.filter((entry) => /^(fill|stroke)Style=/.test(entry)).map((entry) => entry.split('=')[1] ?? '');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the sketch buffer', () => {
  it('paints every outlined shape twice, details once, and then is empty', () => {
    const log = record((c) => {
      line(0, 0, 1, 1, 0.1, '#111111');
      oval(0.5, 0.5, 0.2, 0.2, '#222222');
      tick(0, 0, 1, 0, 0.02, '#333333');
      paint(c, 0.05, '#000000');
    });
    expect(count(log, 'lineTo')).toBe(3);
    expect(count(log, 'ellipse')).toBe(2);
    expect(colours(log)).toEqual(['#000000', '#000000', '#111111', '#222222', '#333333']);
    expect(record((c) => paint(c, 0.05))).toEqual([]);
  });

  it('grows the outline of a stroke by the edge on both sides', () => {
    const log = record((c) => {
      line(0, 0, 1, 0, 0.1, '#111111');
      paint(c, 0.05);
    });
    expect(log.filter((entry) => entry.startsWith('lineWidth='))).toEqual(['lineWidth=0.2', 'lineWidth=0.1']);
  });
});

describe('the shared body', () => {
  const build: Build = { lean: 0.3, stride: 0.15, trail: 0, hem: 0.3, robe: false, hair: true };

  it('stands one figure height tall when upright', () => {
    poise({ ...build, lean: 0 }, 0);
    expect(joint.top).toBeGreaterThan(0.95);
    expect(joint.top).toBeLessThan(1.05);
  });

  it('leans the shoulder forward and rides higher when the legs pass', () => {
    poise(build, 0);
    const stride = { ...joint };
    expect(stride.sx).toBeGreaterThan(0.05);
    poise(build, 1);
    expect(joint.sy).toBeGreaterThan(stride.sy);
    poise(build, 0, 2);
    expect(joint.sx).toBeCloseTo(stride.sx + 2, 6);
  });

  it('gives a shaven head no hair and a robe one more shape', () => {
    const drawn = (b: Build): string[] =>
      record((c) => {
        poise(b, 0);
        body(b, 0, '#a8683c');
        arm(0.2, 0.6, '#a8683c');
        paint(c, 0.02);
      });
    // Each shape is traced twice: once for the outline and once for its colour.
    expect(count(drawn({ ...build, hair: false }), 'ellipse')).toBe(count(drawn(build), 'ellipse') - 2);
    expect(count(drawn({ ...build, robe: true }), 'lineTo')).toBe(count(drawn(build), 'lineTo') + 2);
  });
});

describe('people', () => {
  it('draws every kind soundly at every size, facing and step', () => {
    for (const kind of KINDS) {
      for (const tile of TILES) {
        for (const facing of [-1, 1] as const) {
          for (const phase of [0, 0.25, 0.5, 0.75, 0.999]) {
            for (const look of [0, 1, WOMAN_LOOK, WOMAN_LOOK + 1]) {
              expectSound(record((c) => drawPerson(c, kind, facing, phase, tile, look)));
            }
          }
        }
      }
    }
  });

  it('gives the same picture for the same arguments, whatever was drawn before', () => {
    for (const kind of KINDS) {
      const first = record((c) => drawPerson(c, kind, 1, 0.25, 32));
      record((c) => drawPerson(c, 'hauler', -1, 0.75, 64, 3));
      expect(record((c) => drawPerson(c, kind, 1, 0.25, 32))).toEqual(first);
    }
  });

  it('walks in two steps: each half of the cycle is one pose', () => {
    for (const kind of KINDS) {
      const at = (phase: number): string[] => record((c) => drawPerson(c, kind, 1, phase, 32));
      expect(at(0.1)).toEqual(at(0.4));
      expect(at(0.6)).toEqual(at(0.9));
      expect(at(0.1)).not.toEqual(at(0.6));
      expect(at(1.1)).toEqual(at(0.1));
      expect(at(-0.4)).toEqual(at(0.6));
    }
  });

  it('mirrors the figure for the other facing and scales it with the tile', () => {
    const right = record((c) => drawPerson(c, 'porter', 1, 0.25, 32));
    const left = record((c) => drawPerson(c, 'porter', -1, 0.25, 32));
    const size = 32 * PERSON_HEIGHT;
    expect(right).toContain(`scale(${show(size)},${show(-size)})`);
    expect(left).toContain(`scale(${show(-size)},${show(-size)})`);
    expect(left.slice(2)).toEqual(right.slice(2));
  });

  it('draws seven kinds that all differ', () => {
    const pictures = KINDS.map((kind) => record((c) => drawPerson(c, kind, 1, 0.25, 32)).join(';'));
    expect(new Set(pictures).size).toBe(KINDS.length);
  });

  it('uses the look for skin tone and for the second load of farmers and porters', () => {
    const at = (kind: PersonKind, look?: number): string[] =>
      record((c) => drawPerson(c, kind, 1, 0.25, 64, look));
    expect(at('farmer')).toEqual(at('farmer', 0));
    for (const kind of KINDS) expect(at(kind, 1)).not.toEqual(at(kind, 0));
    expect(colours(at('builder', 0))).not.toEqual(colours(at('builder', 1)));
    // Four skin tones, each as a man and as a woman: a look eight steps on is the same figure again.
    expect(at('builder', 4)).toEqual(at('builder', 0));
    expect(at('porter', 8)).toEqual(at('porter', 0));
    expect(at('porter', 13)).toEqual(at('porter', 5));
    expect(count(at('porter', 1), 'ellipse')).toBeGreaterThan(count(at('porter', 0), 'ellipse'));
  });

  it('dresses everyone in white linen and gives only the priest a shaven head', () => {
    for (const kind of KINDS) {
      const used = colours(record((c) => drawPerson(c, kind, 1, 0.25, 64)));
      expect(used).toContain('#f6f1e2');
      expect(used.includes('#1f1712')).toBe(kind !== 'priest');
    }
  });

  it('has women among farmers and porters, in a long dress, and only men in the gangs', () => {
    const at = (kind: PersonKind, look: number): string[] =>
      record((c) => drawPerson(c, kind, 1, 0.25, 64, look));
    for (const kind of ['farmer', 'porter'] as const) {
      for (let look = 0; look < WOMAN_LOOK; look++) {
        const man = at(kind, look);
        const woman = at(kind, look + WOMAN_LOOK);
        expect(woman).not.toEqual(man);
        // The same four skin tones for both, and white linen and black hair on both.
        const skin = PAL.skin.filter((tone) => colours(man).includes(tone));
        for (const colour of [...skin, PAL.kilt, PAL.hair]) expect(colours(woman)).toContain(colour);
      }
    }
    for (const kind of ['builder', 'hauler'] as const) {
      expect(at(kind, WOMAN_LOOK)).toEqual(at(kind, 0));
    }
    // The dress covers the chest and has a strap; the long hair is one more stroke.
    const build: Build = { lean: 0, stride: 0.1, trail: 0, hem: 0.1, robe: false, hair: true };
    const drawn = (b: Build): string[] =>
      record((c) => {
        poise(b, 0);
        body(b, 0, '#a8683c');
        paint(c, 0.02);
      });
    const linen = (log: string[]): number => colours(log).filter((colour) => colour === PAL.kilt).length;
    expect(linen(drawn({ ...build, dress: true }))).toBe(linen(drawn(build)) + 2);
  });

  it('leaves out fine detail on small tiles', () => {
    const at = (tile: number): number =>
      count(
        record((c) => drawPerson(c, 'scribe', 1, 0.25, tile)),
        'beginPath',
      );
    expect(at(14)).toBeLessThan(at(64));
  });
});

describe('trees', () => {
  it('draws every variant soundly at every size and time', () => {
    for (const tile of TILES) {
      for (let variant = 0; variant < 8; variant++) {
        for (const time of [0, 160, 800, 123456])
          expectSound(record((c) => drawTree(c, tile, variant, time)));
      }
    }
  });

  it('gives the same picture for the same arguments', () => {
    for (let variant = 0; variant < 4; variant++) {
      const first = record((c) => drawTree(c, 32, variant, 320));
      expect(record((c) => drawTree(c, 32, variant, 320))).toEqual(first);
    }
  });

  it('makes four different trees of the four variants: palms even, acacias odd', () => {
    const pictures = [0, 1, 2, 3].map((variant) => record((c) => drawTree(c, 32, variant, 0)));
    expect(new Set(pictures.map((log) => log.join(';'))).size).toBe(4);
    const leaves = pictures.map((log) => count(log, 'quadraticCurveTo'));
    expect(leaves[0]).toBeGreaterThan((leaves[1] ?? 0) * 2);
    expect(leaves[2]).toBeGreaterThan((leaves[3] ?? 0) * 2);
  });

  it('sways with time, returns after one period and meets itself played forwards and back', () => {
    for (let variant = 0; variant < 4; variant++) {
      const at = (time: number): string[] => record((c) => drawTree(c, 32, variant, time));
      expect(at(0)).not.toEqual(at(800));
      expect(at(1600)).toEqual(at(0));
      expect(at(480)).toEqual(at(1600 - 480));
    }
  });

  it('accepts any whole or broken variant number', () => {
    expect(record((c) => drawTree(c, 32, -3, 0))).toEqual(record((c) => drawTree(c, 32, 3, 0)));
    expectSound(record((c) => drawTree(c, 32, 2.7, 0)));
    expectSound(record((c) => drawTree(c, 32, 1e6 + 1, 0)));
  });

  it('rises one tile above its own', () => {
    expect(treeHeight()).toBe(1);
  });
});

describe('boats', () => {
  it('draws both boats soundly at every size, facing and phase', () => {
    for (const kind of BOATS) {
      for (const tile of TILES) {
        for (const facing of [-1, 1] as const) {
          for (const phase of [0, 0.25, 0.5, 0.75, 1.3])
            expectSound(record((c) => drawBoat(c, kind, facing, phase, tile)));
        }
      }
    }
  });

  it('gives the same picture for the same arguments and bobs with the phase', () => {
    for (const kind of BOATS) {
      const at = (phase: number): string[] => record((c) => drawBoat(c, kind, 1, phase, 32));
      expect(at(0.2)).toEqual(at(0.2));
      expect(at(0.2)).not.toEqual(at(0.7));
      expect(at(1.2)).toEqual(at(0.2));
    }
  });

  it('cuts the hull off at the waterline', () => {
    for (const kind of BOATS) {
      const log = record((c) => drawBoat(c, kind, 1, 0, 32));
      const clip = log.indexOf('clip()');
      expect(clip).toBeGreaterThan(0);
      expect(log[clip - 1]).toBe('rect(-2,-3,4,3)');
    }
  });

  it('loads the barge with stone one way and with jars the other', () => {
    const stone = colours(record((c) => drawBoat(c, 'barge', 1, 0, 64)));
    const jars = colours(record((c) => drawBoat(c, 'barge', -1, 0, 64)));
    expect(stone).toContain('#f3ecd8');
    expect(jars).not.toContain('#f3ecd8');
    expect(jars).toContain('#c47c4e');
    expect(stone).not.toContain('#c47c4e');
  });

  it('puts a crew on both boats', () => {
    for (const kind of BOATS) {
      expect(colours(record((c) => drawBoat(c, kind, 1, 0, 64)))).toContain('#f6f1e2');
    }
  });
});

describe('icons of goods and paint tools', () => {
  /** Every coordinate handed to a path command, in units of the icon's square. */
  function coordinates(log: readonly string[]): number[] {
    const out: number[] = [];
    for (const entry of log) {
      const m = /^(moveTo|lineTo|rect|quadraticCurveTo|bezierCurveTo|arc|ellipse)\((.*)\)$/.exec(entry);
      if (!m) continue;
      const nums = (m[2] ?? '').split(',').map(Number);
      const name = m[1] ?? '';
      if (name === 'rect') {
        out.push(
          nums[0] ?? 0,
          nums[1] ?? 0,
          (nums[0] ?? 0) + (nums[2] ?? 0),
          (nums[1] ?? 0) + (nums[3] ?? 0),
        );
      } else if (name === 'arc') {
        out.push((nums[0] ?? 0) - (nums[2] ?? 0), (nums[0] ?? 0) + (nums[2] ?? 0));
      } else if (name === 'ellipse') {
        out.push(nums[0] ?? 0, nums[1] ?? 0);
      } else out.push(...nums);
    }
    return out;
  }

  const draw = (id: string, px: number): string[] =>
    record((c) => {
      if ((TOOLS as readonly string[]).includes(id)) drawToolIcon(c, id as ToolIconId, px);
      else drawGoodIcon(c, id as (typeof GOOD_IDS)[number], px);
    });
  const ids: readonly string[] = [...GOOD_IDS, ...TOOLS];

  it('has a picture for each of the 21 goods and the 6 paint tools', () => {
    expect(GOOD_IDS.length).toBe(21);
    for (const id of ids) {
      for (const px of [16, 24, 32, 48, 96]) expectSound(draw(id, px));
    }
  });

  it('draws 27 pictures that all differ', () => {
    expect(new Set(ids.map((id) => draw(id, 32).join(';'))).size).toBe(27);
  });

  it('gives the same picture for the same arguments', () => {
    for (const id of ids) expect(draw(id, 24)).toEqual(draw(id, 24));
  });

  it('scales the square to the size asked for and keeps its shapes inside it', () => {
    for (const id of ids) {
      const log = draw(id, 48);
      expect(log).toContain('scale(48,48)');
      // Paths that are clipped to a tool's square of ground may run past it; nothing else may.
      const clipped = log.includes('clip()');
      for (const v of coordinates(log)) {
        expect(v).toBeGreaterThanOrEqual(clipped ? -0.01 : 0.03);
        expect(v).toBeLessThanOrEqual(clipped ? 1.01 : 0.97);
      }
    }
  });

  it('outlines in whole pixels: one at 24 and 32, two at 48', () => {
    const widths = (px: number): string[] =>
      draw('mudbrick', px).filter((entry) => entry.startsWith('lineWidth='));
    expect(widths(24)[0]).toBe(`lineWidth=${show(1 / 24)}`);
    expect(widths(32)[0]).toBe(`lineWidth=${show(1 / 32)}`);
    expect(widths(48)[0]).toBe(`lineWidth=${show(2 / 48)}`);
  });

  it('adds a second rank of detail only where there is room', () => {
    expect(count(draw('limestone', 24), 'beginPath')).toBeLessThan(count(draw('limestone', 48), 'beginPath'));
  });
});

describe('determinism', () => {
  it('never asks for a random number or the time', () => {
    const random = vi.spyOn(Math, 'random');
    const now = vi.spyOn(Date, 'now');
    record((c) => {
      for (const kind of KINDS) drawPerson(c, kind, 1, 0.3, 32, 1);
      for (const kind of BOATS) drawBoat(c, kind, -1, 0.3, 32);
      for (let variant = 0; variant < 4; variant++) drawTree(c, 32, variant, 500);
      for (const id of GOOD_IDS) drawGoodIcon(c, id, 32);
      for (const id of TOOLS) drawToolIcon(c, id, 32);
    });
    expect(random).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
  });
});
