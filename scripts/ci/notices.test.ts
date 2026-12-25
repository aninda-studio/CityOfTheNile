// SPDX-License-Identifier: GPL-3.0-or-later
// The work of others that is written down in the lists of parts (web, Android, desktop) and of recordings is
// named in the notices and on the About screen, and the text of each licence is in the repository. That the finished
// build holds nothing beyond that is checked in tests/e2e/menus.spec.ts.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TEXT_EN } from '../../src/content/text';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

const NOTICES = read('THIRD-PARTY-NOTICES.md');
const ABOUT = Object.entries(TEXT_EN)
  .filter(([key]) => key.startsWith('ui.about.others.'))
  .map(([, text]) => text)
  .join('\n');

interface Recording {
  animal: string;
  by: string;
  year: number;
  land: string;
  licence: string;
  page: string;
}

describe('the notices for the work of others', () => {
  it('name every part the game is built from', () => {
    const web = Object.keys(JSON.parse(read('package.json')).dependencies);
    // AndroidX is one work of many parts; any other library has to be named by its own name.
    const android = [
      ...read('android/gradle/libs.versions.toml').matchAll(/group = "([^"]+)", name = "([^"]+)"/g),
    ].map(([, group, name]) => (group?.startsWith('androidx.') ? 'androidx' : name));
    expect(web).toContain('preact');
    expect(android).toContain('androidx');
    for (const part of [...web, ...android, 'electron']) {
      expect(plain(NOTICES), 'THIRD-PARTY-NOTICES.md').toContain(plain(part));
      expect(plain(ABOUT), 'the About screen').toContain(plain(part));
    }
  });

  it('name everybody whose recording of an animal is in the game, with licence and place', () => {
    const recordings = JSON.parse(read('src/content/recordings.json')) as Recording[];
    // Whoever is in the list of the workshop is in the credits, and nobody else.
    const list = JSON.parse(read('art/voices/voices.json')) as {
      recordings: Record<string, { page: string }>;
    };
    const pages = new Set(Object.values(list.recordings).map((r) => r.page.replace('https://www.', '')));
    expect(new Set(recordings.map((r) => r.page))).toEqual(pages);
    expect(pages.size).toBeGreaterThan(40);
    for (const { animal, by, year, land, licence, page } of recordings) {
      const row = NOTICES.split('\n').find((line) => line.includes(`](https://www.${page})`)) ?? '';
      for (const part of [animal, by, String(year), land.slice(1), licence])
        expect(row, page).toContain(part);
      // Only what may be used, changed and passed on by anybody.
      expect(['CC0 1.0', 'CC BY 4.0', 'CC BY-SA 4.0']).toContain(licence);
      expect(existsSync(join(ROOT, 'LICENSES', `${licence.split(' ').join('-')}.txt`)), licence).toBe(true);
    }
  });

  it('come with the text of each licence', () => {
    const others = {
      MIT: 'MIT',
      'Apache 2.0': 'Apache-2.0',
      'zlib/libpng': 'Zlib',
      'LGPL 2.1 or later': 'LGPL-2.1-or-later',
      'OFL 1.1': 'OFL-1.1',
    };
    for (const name of Object.keys(others)) expect(NOTICES).toContain(`| ${name}`);
    for (const licence of ['GPL-3.0-or-later', 'CC-BY-SA-4.0', ...Object.values(others)]) {
      expect(existsSync(join(ROOT, 'LICENSES', `${licence}.txt`)), licence).toBe(true);
    }
    // A row with a licence that is not among them needs its text here first.
    const licences = NOTICES.split('\n')
      .filter((line) => line.startsWith('| ['))
      .map((line) => line.split('|').at(-2)?.trim() ?? '');
    expect(licences.length).toBeGreaterThan(10);
    const known = [...Object.keys(others), 'Several, all listed'];
    for (const licence of licences) {
      expect(
        known.some((name) => licence.startsWith(name)),
        licence,
      ).toBe(true);
    }
  });
});
