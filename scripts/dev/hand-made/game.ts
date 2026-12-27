// SPDX-License-Identifier: GPL-3.0-or-later
//
// Reads the game as it stands in the repository, for the check of its words, letters, colours and signs
// (scripts/dev/check-hand-made.mjs), and puts what was found into lines for a person to read.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAL } from '../../../src/art/palette';
import { checkColours, checkLetters, checkSigns, type SourceFile } from './looks';
import { checkWords, type Entry, type Finding } from './words';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));

/** Every text table there is, so that a new one is read without being named here. */
const TABLES = import.meta.glob<{ TEXT: Readonly<Record<string, string>> }>('/src/content/text/*.en.ts', {
  eager: true,
});

/** Lists of works by others: their titles are not our words. */
const BY_OTHERS = /\.sources$/;

/** Folders and single files with something a player sees, and those among them that no player meets. */
const PLACES = ['src', 'public', 'index.html', 'android/app/src/main/res'];
const KINDS = /\.(tsx?|css|html|svg|webmanifest|xml)$/;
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
    .filter((path) => !NOT_SEEN.test(path))
    .map((path) => ({ path, text: readFileSync(join(ROOT, path), 'utf8') }));
}

/** The texts of the tables, and the few that a player reads before the game or outside it. */
export function gameTexts(files: readonly SourceFile[]): Entry[] {
  const entries = Object.values(TABLES).flatMap((table) =>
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
  return entries;
}

export interface Checked {
  texts: number;
  tables: number;
  files: number;
  findings: Finding[];
}

export function checkGame(): Checked {
  const files = sourceFiles();
  const texts = gameTexts(files);
  const exists = (address: string, from: string): boolean =>
    existsSync(join(ROOT, 'public', address)) || existsSync(resolve(ROOT, dirname(from), address));
  const linked = (path: string): boolean => {
    const name = path.slice(path.lastIndexOf('/'));
    return files.some((f) => f.path !== path && (f.text.includes(`${name}'`) || f.text.includes(`${name}"`)));
  };
  return {
    texts: texts.length,
    tables: Object.keys(TABLES).length,
    files: files.length,
    findings: [
      ...checkWords(texts),
      ...checkLetters(files, exists, linked),
      ...checkColours(files, PAL),
      ...checkSigns(files, texts),
    ],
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
