// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living town in the scene, where the chip or the files say no: the old figures stay, nobody can be
// tapped, and nothing breaks. (That bodies are drawn is seen in the browser tests and in the stable.)
import type { WebGLRenderer } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';
import type { LiveList } from '../../../src/art/live-types';
import type { Life } from '../../../src/life/types';
import { Program } from '../../../src/render/live/chip';
import { LiveFiles, type SetFile } from '../../../src/render/live/files';
import { Measure } from '../../../src/render/live/quality';
import { Living } from '../../../src/render/scene/living';
import type { Shadows } from '../../../src/render/scene/shadows';
import type { Frame } from '../../../src/render/scene/town';

const NOBODY: LiveList = { v: 2, sets: {} };
const BEASTS = {
  v: 2,
  sets: {
    beasts: { file: 'x.bin', mark: '1', models: { ibis: {} } },
    boats: { file: 'y.bin', mark: '1', models: {} },
  },
} as unknown as LiveList;

function setUp(list: LiveList, here: ReadonlySet<string> = new Set()) {
  const laid: unknown[] = [];
  const shadows = { withLiving: (t: unknown) => laid.push(t), standing: null } as unknown as Shadows;
  const life = {
    update: vi.fn(),
    figures: [],
    count: 0,
    traceCount: 0,
    weather: { wind: 0 },
  } as unknown as Life;
  const files = new LiveFiles(list, async () => null);
  if (here.size > 0) files.get = (set) => (here.has(set) ? ({} as SetFile) : null);
  // A chip that has no room for anything: every shader fails.
  const gl = new Proxy({}, { get: (_, name) => () => (name === 'isContextLost' ? false : null) });
  const living = new Living({ gl } as unknown as WebGLRenderer, shadows, life, files, new Measure());
  return { living, life, laid };
}

const frame = { o: { reducedMotion: false, pace: 1 }, now: 0 } as unknown as Frame;

describe('a scene without living bodies', () => {
  it('keeps the old figures when there is no list', async () => {
    const { living, life, laid } = setUp(NOBODY);
    await living.prepare();
    expect([living.node, living.standing, living.figures]).toEqual([null, null, null]);
    expect(living.update(frame)).toBe(false);
    living.begin();
    living.draw(frame);
    living.took(500);
    expect(laid).toEqual([null]);
    expect(life.update).not.toHaveBeenCalled();
    expect([living.shown, living.replaces('people'), living.moves(frame), living.waiting]).toEqual([
      false,
      false,
      false,
      0,
    ]);
    living.destroy();
  });

  it('keeps them too when the chip refuses the shaders, or the file never comes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { living } = setUp(BEASTS);
    await living.prepare();
    expect(living.update(frame)).toBe(false);
    expect([living.shown, living.replaces('beasts'), living.waiting]).toEqual([false, false, 0]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('who can be drawn', () => {
  it('is asked of the files: nobody as long as theirs is on its way', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { life } = setUp(BEASTS, new Set(['people']));
    expect([life.drawable('people'), life.drawable('beasts'), life.drawable('boats')]).toEqual([
      true,
      false,
      false,
    ]);
    warn.mockRestore();
  });
});

describe('the files of the living bodies', () => {
  it('say which kinds of old figures are not needed: from the start, until a file turns out to be missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const files = new LiveFiles(BEASTS, async () => null);
    // Beasts are on their way; the list has no boats and does not speak of people.
    expect([files.brings('beasts'), files.brings('boats'), files.brings('people')]).toEqual([
      true,
      false,
      false,
    ]);
    await files.prepare();
    expect(files.brings('beasts')).toBe(false);
    warn.mockRestore();
  });
});

describe('a program of the chip', () => {
  /** A chip that has finished after a while, well or badly. */
  const chip = (state: { done: boolean; good: boolean; lost: boolean }) =>
    ({
      LINK_STATUS: 1,
      createProgram: () => ({}),
      createShader: () => ({}),
      getExtension: () => ({}),
      isContextLost: () => state.lost,
      getProgramParameter: (_: unknown, what: number) => (what === 1 ? state.good : state.done),
      getShaderInfoLog: () => 'line 3',
      getProgramInfoLog: () => '',
      shaderSource() {},
      compileShader() {},
      attachShader() {},
      linkProgram() {},
      deleteShader() {},
    }) as unknown as WebGL2RenderingContext;

  it('is not waited for while the chip makes it, and stays ready afterwards', () => {
    const state = { done: false, good: true, lost: false };
    const program = new Program(chip(state), '', '');
    expect(program.ready).toBe(false);
    state.done = true;
    expect(program.ready).toBe(true);
    state.done = false;
    expect(program.ready).toBe(true);
  });

  it('says why when the chip could not make it, but blames nobody when the chip is gone', () => {
    const state = { done: true, good: false, lost: true };
    const program = new Program(chip(state), '', '');
    expect(program.ready).toBe(false);
    state.lost = false;
    expect(() => program.ready).toThrow('line 3');
  });
});
