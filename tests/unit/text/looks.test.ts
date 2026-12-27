// SPDX-License-Identifier: GPL-3.0-or-later
//
// The check of letters, colours and signs (scripts/dev/hand-made/looks.ts) on small files made up for it, and that
// the reader of the game's own files (game.ts) misses none. Whether the game passes is not asked here: that is
// `npm run check:hand-made`.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkAll, checkGame, gameTexts, report, sourceFiles } from '../../../scripts/dev/hand-made/game';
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

  it('reads no comments, and takes no path in quotation marks for one', () => {
    expect(checkColours([file('a.ts', '// was #ffffff\n/* and #000 */ const a = 1;')], PALETTE)).toEqual([]);
    const code = "import a from './land/*.ts';\nconst b = '#ffffff';\n/* the end */";
    expect(checkColours([file('a.ts', code)], PALETTE)).toMatchObject([{ where: 'a.ts:2' }]);
  });

  it('finds those that code writes in other ways', () => {
    const inCode = (code: string, path = 'a.ts') =>
      checkColours([file(path, code)], PALETTE).map((f) => [f.what.split(',')[0], f.certain]);
    expect(inCode('const SURROUND = 0x241b14;')).toEqual([['0x241b14', true]]);
    expect(inCode('const SURROUND = 0x231a13; const bits = n & 0x7fffff;')).toEqual([]);
    expect(inCode('val BACKGROUND: Int = Color.rgb(0x0F, 0x22, 0x33)', 'a.kt')).toHaveLength(1);
    expect(inCode('val BACKGROUND: Int = Color.rgb(0x23, 0x1A, 0x13)', 'a.kt')).toEqual([]);
    expect(inCode("const LIT = '250,247,241';")).toEqual([["'250", true]]);
    expect(inCode("c.fillStyle = 'white';")).toEqual([['the colour named "white"', true]]);
    expect(inCode('c.fillStyle = `rgba(\u0024{tone}, 0.5)`;')).toEqual([
      [expect.stringContaining('put together'), false],
    ]);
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

  it('may be small boxes turned to a point', () => {
    const css = '.b { width: 40px }\n.a::after { width: 8px; content: ""; transform: rotate(45deg) }';
    expect(checkSigns([file('a.css', css)])).toMatchObject([
      { where: 'a.css:2', what: expect.stringContaining('.a::after'), certain: false },
    ]);
    expect(checkSigns([file('a.css', '.sheet { width: 300px; transform: rotate(1deg) }')])).toEqual([]);
  });
});

/** All files under a folder, as paths from the root. */
const under = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? under(`${folder}/${e.name}`) : [`${folder}/${e.name}`],
  );

describe('the game as it is read', () => {
  it('leaves out no table of texts, wherever it lies', () => {
    const tables = under('src')
      .filter((path) => path.endsWith('.ts') && !path.endsWith('.test.ts'))
      .filter((path) => /^export const TEXT\b/m.test(readFileSync(path, 'utf8')));
    expect(tables).toContain('src/ui/game/text.ts');
    const checked = checkGame();
    expect(checked.tables).toBe(tables.length);
    expect(checked.texts).toBeGreaterThan(1000);
  });

  it('leaves out no file that a player meets', () => {
    const paths = sourceFiles().map((f) => f.path);
    const met = under('src')
      .filter((path) => /\.(tsx?|css)$/.test(path) && !/\.test\.ts$|\/text(\.ts|\/)/.test(path))
      .filter((path) => !/^src\/(dev|bots)\//.test(path) && path !== 'src/art/palette.ts');
    expect(met.length).toBeGreaterThan(100);
    expect(met.filter((path) => !paths.includes(path))).toEqual([]);
    for (const path of ['index.html', 'desktop/src/main.mjs', 'android/app/src/main/res/values/strings.xml'])
      expect(paths).toContain(path);
    expect(paths.filter((path) => path.endsWith('.kt'))).not.toEqual([]);
    expect(paths.filter((path) => /^src\/(dev|bots)\/|\.test\.ts$/.test(path))).toEqual([]);
  });

  it('reads what stands outside the tables, too', () => {
    const texts = gameTexts([
      file('res/values/strings.xml', '<string name="app_name">A town</string>'),
      file('index.html', '<title>The river</title>'),
      file('save.ts', "// Not this one, a comment.\nthrow new Error('This is not a saved game.');"),
      file('a.ts', "const id = 'Not a sentence'; const s = `The \u0024{name} is gone.`;"),
    ]);
    expect(texts.map((e) => e.text)).toEqual(
      expect.arrayContaining(['A town', 'The river', 'This is not a saved game.', 'The ... is gone.']),
    );
    expect(texts.filter((e) => e.where.startsWith('save.ts'))).toMatchObject([{ where: 'save.ts:2' }]);
    expect(texts.filter((e) => e.where.startsWith('a.ts'))).toHaveLength(1);
  });

  it('holds every rule against it', () => {
    const files = [
      file('a.css', '.a { color: #ff00ff; font-family: Roboto }'),
      file('a.tsx', 'function Tick() { return <svg width="16" />; }\nconst b = <Tick />;'),
    ];
    const texts = [
      { where: 'b.title', text: 'A bustling quay' },
      { where: 'b.text', text: 'The bustling quay. ✓' },
    ];
    const found = checkAll(files, texts, () => true).map((f) => `${f.where} ${f.rule}`);
    expect(found.sort()).toEqual([
      'a.css:1 colours that are not ours',
      'a.css:1 letters that are not ours',
      'a.tsx:2 signs instead of pictures of things',
      'b.text signs instead of pictures of things',
      'b.text words the note names',
      'b.title a heading that says the same as its text',
      'b.title words the note names',
    ]);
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
