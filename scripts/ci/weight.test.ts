// SPDX-License-Identifier: GPL-3.0-or-later
// A build that has grown too heavy for a slow line or for the Android package is refused (scripts/check-weight.mjs).
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
let build: string;
beforeEach(() => {
  build = mkdtempSync(join(tmpdir(), 'nile-weight-'));
});
afterEach(() => rmSync(build, { recursive: true, force: true }));

/** Weighs a build with files of so many bytes: whether it is refused, and what is said against it. */
function weigh(files: Record<string, number>): { refused: boolean; against: string } {
  for (const [path, bytes] of Object.entries(files)) {
    mkdirSync(dirname(join(build, path)), { recursive: true });
    writeFileSync(join(build, path), '');
    truncateSync(join(build, path), bytes);
  }
  const run = spawnSync(process.execPath, [join(ROOT, 'scripts/check-weight.mjs'), build], {
    encoding: 'utf8',
  });
  return { refused: run.status !== 0, against: run.stderr };
}

const FULL = {
  'art/b/house-v0.webp': 18_000_000,
  'art/land/mud.webp': 1_500_000,
  'ui/paper.webp': 500_000,
  'art/live/beasts.bin': 3_000_000,
  'art/voices/cow.mp3': 1_000_000,
  'assets/index.js': 1_500_000,
  'assets/scene.js': 1_000_000,
  'licences/MIT.txt': 9_000_000,
};

it('lets a build pass that weighs just what was decided', () => {
  expect(weigh(FULL)).toEqual({ refused: false, against: '' });
});

it.each([
  ['art/b/one-more.webp', 'pictures and letters: 20.10 of 20 MB'],
  ['art/live/people.bin', 'bodies of people, beasts and boats: 3.10 of 3 MB'],
  ['art/voices/goose.mp3', 'voices: 1.10 of 1 MB'],
  ['assets/more.js', 'scripts: 2.60 of 2.5 MB'],
])('refuses one that is heavier: %s', (path, says) => {
  expect(weigh({ ...FULL, [path]: 100_000 })).toEqual({ refused: true, against: `Too heavy: ${says}\n` });
});
