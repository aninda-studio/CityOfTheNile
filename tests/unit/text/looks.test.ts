// SPDX-License-Identifier: GPL-3.0-or-later
//
// The check of letters, colours and signs (scripts/dev/hand-made/looks.ts) on small files made up for it, and that
// the reader of the game's own files (game.ts) misses none. Whether the game passes is not asked here: that is
// `npm run check:hand-made`.
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkGame, gameTexts, report, sourceFiles } from '../../../scripts/dev/hand-made/game';
import {
  checkColours,
  checkLetters,
  checkSigns,
  coloursOf,
  readColour,
} from '../../../scripts/dev/hand-made/looks';

const file = (path: string, text: string) => ({ path, text });
const FACE = '@font-face { font-family: "Reed"; src: url("/ui/reed.woff2") format("woff2"); }';

describe('letters', () => {
  const letters = (css: string, there = true) => checkLetters([file('a.css', css)], () => there);

  it('are ours when their file comes with the game', () => {
    expect(letters(`${FACE} body { font-family: "Reed", serif; }`)).toEqual([]);
    expect(letters(`${FACE} :root { --hand: Reed, serif; } body { font-family: var(--hand); }`)).toEqual([]);
    expect(letters(`${FACE} body { font: 600 1rem/1.4 Reed, serif; }`)).toEqual([]);
  });

  it('are not ours when their file is missing', () => {
    const found = letters(`${FACE}\nbody { font-family: Reed; }`, false);
    expect(found.map((f) => [f.where, f.certain])).toEqual([
      ['a.css:1', true],
      ['a.css:2', true],
    ]);
  });

  it('are not ours when every program uses them, with a file or without', () => {
    expect(letters('body { font-family: system-ui, Roboto, sans-serif; }')[0]?.what).toBe(
      'system-ui, Roboto, sans-serif',
    );
    const inter = '@font-face { font-family: Inter; src: url(/inter.woff2); } b { font-family: Inter; }';
    expect(letters(inter)[0]?.what).toBe('Inter');
    // Behind ours, too: on some device it would be seen.
    expect(letters(`${FACE} body { font-family: Reed, Arial, serif; }`)[0]?.what).toBe('Arial');
  });

  it('are found in code as well', () => {
    const found = checkLetters([file('a.tsx', "const s = { fontFamily: 'Georgia' };")], () => true);
    expect(found).toMatchObject([{ what: 'Georgia', certain: true }]);
  });

  it('are missing altogether when nobody names any', () => {
    expect(letters('body { color: red; }')[0]?.what).toBe('no letters are named');
  });

  it('are only shipped, not used, when nothing loads or names them', () => {
    const body = file('b.css', 'body { font-family: "Reed", serif; }');
    const unlinked = checkLetters(
      [file('a.css', FACE), body],
      () => true,
      (path) => path !== 'a.css',
    );
    expect(unlinked.filter((f) => !f.certain)[0]?.what).toContain('nothing loads');
    expect(unlinked.filter((f) => f.certain)).toHaveLength(1);
    const unused = letters(`${FACE.replace('Reed', 'Ink')} ${FACE} body { font-family: Reed; }`);
    expect(unused).toMatchObject([
      { certain: false, what: expect.stringContaining('nothing is written in it') },
    ]);
  });
});

describe('colours', () => {
  const PALETTE = { ink: '#231a13', ochre: { light: '#c98', dark: 'rgb(120, 80, 40)' }, row: ['#010203'] };

  it('reads every way of writing one', () => {
    expect(readColour('#c98')).toEqual([204, 153, 136]);
    expect(readColour('#23 1a13')).toBeNull();
    expect(readColour('rgba(35, 26, 19, 0.5)')).toEqual([35, 26, 19]);
    expect(readColour('rgb(100% 0% 0% / 40%)')).toEqual([255, 0, 0]);
    expect(readColour('hsl(120, 100%, 50%)')).toEqual([0, 255, 0]);
    expect(readColour('#00000000')).toBeNull();
    expect(coloursOf(PALETTE).map((c) => c.name)).toEqual(['ink', 'light', 'dark', 'row']);
  });

  it('are ours at any strength, and no others are', () => {
    const css = '.a { color: #231A13; background: rgba(204, 153, 136, 0.3) }\n.b { color: #231a14 }';
    expect(checkColours([file('a.css', css)], PALETTE)).toMatchObject([
      { where: 'a.css:2', what: '#231a14, nearest of ours: ink #231a13', certain: true },
    ]);
  });

  it('knows that Android writes the strength first', () => {
    const xml = (hex: string) => checkColours([file('a.xml', `<color>${hex}</color>`)], PALETTE);
    expect(xml('#80231a13')).toEqual([]);
    expect(xml('#231a1380')).toHaveLength(1);
  });

  it('finds colours called by name, but not in words that only contain one', () => {
    const css = '.gold { color: tomato; border: 1px solid black; background: var(--red) no-repeat }';
    expect(checkColours([file('a.css', css)], PALETTE).map((f) => f.what)).toEqual([
      'the colour named "tomato"',
      'the colour named "black"',
    ]);
    expect(checkColours([file('a.css', '.a { color: inherit; fill: none }')], PALETTE)).toEqual([]);
  });

  it('reads no comments', () => {
    expect(checkColours([file('a.ts', '// was #ffffff\n/* and #000 */ const a = 1;')], PALETTE)).toEqual([]);
  });
});

describe('signs', () => {
  it('are small line drawings, wherever they are used', () => {
    const files = [
      file(
        'glyph.tsx',
        'export function Glyph({ id, size = 20 }) {\n  return <svg width={size} height={size}><path d={D[id]} /></svg>;\n}',
      ),
      file(
        'bar.tsx',
        "<Glyph id=\"tick\" />\n<Glyph id={good ? 'up' : 'down'} />\n<Glyph id={TABLE[kind]} />",
      ),
    ];
    expect(checkSigns(files).map((f) => [f.where, f.what, f.certain])).toEqual([
      ['bar.tsx:1', 'Glyph tick', true],
      ['bar.tsx:2', 'Glyph up or down', true],
      ['bar.tsx:3', 'Glyph (chosen while the game runs)', true],
    ]);
  });

  it('may be diagrams when they are large', () => {
    const ring = 'function Ring() { return <svg width="220" height="220" />; }';
    expect(checkSigns([file('ring.tsx', ring)])).toMatchObject([{ certain: false }]);
  });

  it('are emoji, arrows and dingbats in texts, code and style sheets, but not the signs of sums', () => {
    expect(checkSigns([], [{ where: 'x', text: 'Grain 🌾 → beer ✓' }])).toHaveLength(3);
    expect(checkSigns([], [{ where: 'x', text: '2 × 3 = 6, −4, ½, 20 °C, 5 % · © 2026' }])).toEqual([]);
    expect(checkSigns([file('a.css', '.a::after { content: "x" } .b::after { content: "" }')])).toHaveLength(
      1,
    );
    expect(checkSigns([file('a.css', '.a { background: url("tick.svg") }')])).toHaveLength(1);
  });
});

describe('the game as it is read', () => {
  it('leaves out no text table and no style sheet', () => {
    const checked = checkGame();
    const tables = readdirSync('src/content/text').filter((name) => name.endsWith('.en.ts'));
    expect(checked.tables).toBe(tables.length);
    expect(checked.texts).toBeGreaterThan(1000);
    const paths = sourceFiles().map((f) => f.path);
    expect(paths).toContain('index.html');
    expect(paths).toContain('src/ui/theme.css');
    expect(paths).toContain('android/app/src/main/res/values/strings.xml');
    expect(paths.filter((p) => /^src\/(dev|bots)\/|\.test\.ts$/.test(p))).toEqual([]);
  });

  it('reads what stands outside the tables, too', () => {
    const texts = gameTexts([
      file('res/values/strings.xml', '<string name="app_name">A town</string>'),
      file('index.html', '<title>The river</title>'),
    ]).map((e) => e.text);
    expect(texts).toEqual(expect.arrayContaining(['A town', 'The river']));
  });

  it('counts what the report leaves out', () => {
    const findings = Array.from({ length: 10 }, (_, k) => ({
      rule: 'three in a row',
      where: `key.${k}`,
      what: 'a, b and c',
      certain: false,
    }));
    const checked = { texts: 10, tables: 1, files: 1, findings };
    expect(report(checked, false)).toContain('and 2 more: --all shows them');
    expect(report(checked, true)).toContain('key.9');
    expect(report(checked, true)).toContain('Passed');
    expect(report({ ...checked, findings: findings.map((f) => ({ ...f, certain: true })) }, false)).toContain(
      'Not passed: 10 against the rules.',
    );
  });
});
