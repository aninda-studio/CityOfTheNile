// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reads the game as it stands in the repository, for the check of its words, letters, colours and signs
// (scripts/dev/check-hand-made.mjs), and puts what was found into lines for a person to read.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAL } from '../../../src/art/palette';
import { checkColours, checkLetters, checkSigns, type SourceFile, withoutComments } from './looks';
import { checkWords, type Entry, type Finding } from './words';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

/** Every text table there is, so that a new one of these folders is read without being named here. */
const TABLES = Object.entries(
  import.meta.glob<{ TEXT?: Readonly<Record<string, string>> }>(
    ['/src/content/text/*.en.ts', '/src/ui/**/text.ts'],
    { eager: true },
  ),
).flatMap(([path, { TEXT }]) => (TEXT ? [{ path: path.slice(1), TEXT }] : []));

/** Lists of works by others: their titles are not our words. */
const BY_OTHERS = /\.sources$/;

/** Folders and single files with something a player sees, and those among them that no player meets. */
const PLACES = ['src', 'public', 'index.html', 'android/app/src/main', 'desktop/src'];
const KINDS = /\.(tsx?|mjs|kt|css|html|svg|webmanifest|xml)$/;
/**
 * The development pages, the test player and the palette itself; the text tables, which are read as texts; and
 * Android's one-coloured icon, which the telephone paints in a colour of its own.
 */
const NOT_SEEN = /\.test\.ts$|^src\/(dev|bots|content\/text)\/|^src\/art\/palette\.ts$|_monochrome\.xml$/;

function filesIn(path: string): string[] {
  const full = join(ROOT, path);
  if (!existsSync(full)) return [];
  if (KINDS.test(path)) return [path];
  return readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const inner = `${path}/${entry.name}`;
    if (entry.isDirectory()) return filesIn(inner);
    return KINDS.test(inner) ? [inner] : [];
  });
}

export function sourceFiles(): SourceFile[] {
  return PLACES.flatMap(filesIn)
    .filter((path) => !NOT_SEEN.test(path) && !TABLES.some((table) => table.path === path))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), 'utf8') }));
}

/** A sentence in the code itself: three words or more, a capital first and a full stop last. */
const SENTENCE =
  /'([A-Z](?:\\.|[^'\\\n])*[.?!])'|"([A-Z](?:\\.|[^"\\\n])*[.?!])"|`([A-Z](?:\\.|[^`\\])*[.?!])`/g;

/** The texts of the tables, the few that a player reads before the game or outside it, and those in the code. */
export function gameTexts(files: readonly SourceFile[]): Entry[] {
  const entries = TABLES.flatMap((table) =>
    Object.entries(table.TEXT)
      .filter(([key]) => !BY_OTHERS.test(key))
      .map(([where, text]) => ({ where, text })),
  );
  const outside: [ending: string, words: RegExp][] = [
    ['strings.xml', /<string\b[^>]*>([^<]+)</g],
    ['.webmanifest', /"(?:name|description)": "([^"]+)"/g],
    ['index.html', /<(?:title|noscript)>([^<]+)</g],
  ];
  for (const file of files)
    for (const [ending, words] of outside)
      if (file.path.endsWith(ending))
        for (const m of file.text.matchAll(words)) entries.push({ where: file.path, text: m[1] ?? '' });
  for (const file of files) {
    if (!/\.(tsx?|mjs)$/.test(file.path)) continue;
    const code = withoutComments(file);
    for (const m of code.matchAll(SENTENCE)) {
      const text = (m[1] ?? m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, '...').replace(/\\(.)/g, '$1');
      if (text.split(/\s+/).length < 3) continue;
      entries.push({ where: `${file.path}:${code.slice(0, m.index).split('\n').length}`, text });
    }
  }
  return entries;
}

export interface Checked {
  texts: number;
  tables: number;
  files: number;
  findings: Finding[];
}

/** Every rule over these files and texts. `exists` says whether an address in a file has a file behind it. */
export function checkAll(
  files: readonly SourceFile[],
  texts: readonly Entry[],
  exists: (address: string, from: string) => boolean,
): Finding[] {
  const linked = (path: string): boolean => {
    const name = path.slice(path.lastIndexOf('/'));
    return files.some((f) => f.path !== path && (f.text.includes(`${name}'`) || f.text.includes(`${name}"`)));
  };
  return [
    ...checkWords(texts),
    ...checkLetters(files, exists, linked),
    ...checkColours(files, PAL),
    ...checkSigns(files, texts),
  ];
}

export function checkGame(): Checked {
  const files = sourceFiles();
  const texts = gameTexts(files);
  const exists = (address: string, from: string): boolean =>
    existsSync(join(ROOT, 'public', address)) || existsSync(resolve(ROOT, dirname(from), address));
  return {
    texts: texts.length,
    tables: TABLES.length,
    files: files.length,
    findings: checkAll(files, texts, exists),
  };
}

/** Lines shown of each kind of thing to look at, unless all are asked for. What is left out is counted. */
const SHOWN = 8;

/** One heading for each rule with its number, and a line for each place. */
function listed(findings: readonly Finding[], most: number): string[] {
  const rules = new Map<string, Finding[]>();
  for (const f of findings) rules.set(f.rule, [...(rules.get(f.rule) ?? []), f]);
  return [...rules].flatMap(([rule, all]) => {
    const lines = all.slice(0, most).map((f) => `    ${f.where}  ${f.what}`);
    if (all.length > most) lines.push(`    and ${all.length - most} more: --all shows them`);
    return ['', `  ${rule}: ${all.length}`, ...lines];
  });
}

export function report(checked: Checked, all: boolean): string {
  const broken = checked.findings.filter((f) => f.certain);
  const unsure = checked.findings.filter((f) => !f.certain);
  return [
    `Read ${checked.texts} texts in ${checked.tables} tables and ${checked.files} files of the game.`,
    '',
    `AGAINST THE RULES of docs/design/notes/hand-made.md: ${broken.length}`,
    ...listed(broken, Number.POSITIVE_INFINITY),
    '',
    `FOR A PERSON TO LOOK AT, because a program cannot tell: ${unsure.length}`,
    ...listed(unsure, all ? Number.POSITIVE_INFINITY : SHOWN),
    '',
    broken.length === 0
      ? 'Passed: nothing is against the rules.'
      : `Not passed: ${broken.length} against the rules.`,
  ].join('\n');
}
