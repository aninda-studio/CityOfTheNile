// SPDX-License-Identifier: GPL-3.0-or-later
//
// Whatever the game fetches while it runs can be had wherever it runs. The desktop program hands out only the
// kinds of file that it knows (desktop/src/pages.mjs), and a kind that it does not know would be missing there and
// nowhere else: the pictures would stand in an empty town, or the animals would be dumb.
import { readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import live from '../../../src/art/live.json';
import calls from '../../../src/audio/calls.json';

const PUBLIC = fileURLToPath(new URL('../../../public', import.meta.url));
const FILES = readdirSync(PUBLIC, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(PUBLIC, join(entry.parentPath, entry.name)).split(sep).join('/'));
/** Texts for whoever looks into the folder; the game does not fetch them. */
const TO_READ = ['.txt', '.md'];

/** desktop/src/pages.mjs, which is plain JavaScript. */
interface Pages {
  ORIGIN: string;
  fileFor(root: string, address: string): string | null;
  answer(root: string, request: { url: string; method: string }): Promise<Response>;
}

describe('the files of the game', () => {
  let pages: Pages;
  beforeAll(async () => {
    pages = (await import(new URL('../../../desktop/src/pages.mjs', import.meta.url).href)) as Pages;
  });

  it('are all of a kind that the desktop program hands out', () => {
    const kinds = new Set(FILES.map((path) => extname(path)));
    for (const kind of ['.bin', '.mp3', '.webp', '.woff2']) expect(kinds).toContain(kind);
    const refused = FILES.filter((path) => !TO_READ.includes(extname(path))).filter(
      (path) => pages.fileFor(PUBLIC, `${pages.ORIGIN}/${path}`) === null,
    );
    expect(refused).toEqual([]);
  });

  it('hold the bodies and the voices under the names by which the game asks for them', async () => {
    const bodies = Object.values(live.sets).map((set) => set.file);
    const voices = Object.keys(calls).map((voice) => `${voice}.mp3`);
    expect(bodies.length).toBeGreaterThan(0);
    for (const path of [...bodies, ...voices.map((file) => `art/voices/${file}`)]) {
      expect(FILES, path).toContain(path);
      const got = await pages.answer(PUBLIC, { url: `${pages.ORIGIN}/${path}`, method: 'GET' });
      expect(got.status, path).toBe(200);
      expect((await got.arrayBuffer()).byteLength, path).toBeGreaterThan(1000);
    }
    // And no voice lies there that nobody asks for.
    const there = FILES.filter((path) => path.startsWith('art/voices/') && !path.endsWith('.md'));
    expect(there.length).toBe(voices.length);
  });
});
