// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the texts of the shaders must not hold. No unit test compiles them, and a graphics chip that cannot bear one
// of them does not always say so.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const RENDER = new URL('../../../src/render/', import.meta.url);
const TYPE = '(?:float|u?int|bool|[iub]?vec[234]|mat[234](?:x[234])?)';

/** Lists that are written into a shader: `const float TOP[3]`, `float[](…)`, `vec2[4](…)`. */
const LISTS = [
  new RegExp(`\\bconst\\s+(?:(?:low|medium|high)p\\s+)?${TYPE}\\s*(?:\\[[^\\]]*\\]\\s*\\w+|\\w+\\s*\\[)`),
  new RegExp(`\\b${TYPE}\\s*\\[[^\\]]*\\]\\s*\\(`),
];

function* sources(folder: URL): Generator<URL> {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory()) yield* sources(new URL(`${entry.name}/`, folder));
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts'))
      yield new URL(entry.name, folder);
  }
}

describe('the texts of the shaders', () => {
  it('hold no list of constants, which the renderer of the Android emulator lays over the uniforms', () => {
    const files = [...sources(RENDER)];
    const texts = files.map((file) => readFileSync(file, 'utf8'));
    expect(texts.filter((text) => text.includes('#version 300 es')).length).toBeGreaterThan(4);
    for (const [i, text] of texts.entries())
      for (const list of LISTS) expect(text.match(list)?.[0], `${files[i]}`).toBeUndefined();
  });

  it('would be caught with one', () => {
    for (const text of [
      'const float TOP[3] = float[](1., 2., 3.);',
      'const highp vec2[2] a = x;',
      'b = vec4[4](c);',
    ])
      expect(
        LISTS.some((list) => list.test(text)),
        text,
      ).toBe(true);
    for (const text of [
      'uniform vec4 uStairs[4];',
      'float t = uStairs[i].x * (a);',
      'const vec2 SAND = vec2(0., .05);',
    ])
      expect(
        LISTS.some((list) => list.test(text)),
        text,
      ).toBe(false);
  });
});
