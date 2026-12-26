// SPDX-License-Identifier: GPL-3.0-or-later
//
// Adds the service worker of the web version to a finished build (run by `npm run build`): the list of
// the build's files, each with a mark of its contents, in front of scripts/service-worker/sw.js. Any
// change to any file changes the list, which is how a browser notices that there is a new version.
//
//   node scripts/make-service-worker.mjs [folder]      the folder of the build; dist unless told otherwise
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const build = resolve(process.argv[2] ?? join(root, 'dist'));
/** Pictures, the bodies of people and beasts, and the voices of the beasts: the game starts without them. */
const LATER = ['.webp', '.png', '.avif', '.jpg', '.bin', '.mp3'];
/** Half of a SHA-256 tells any two files apart, and the browser fetches this list at every start. */
const MARK_LENGTH = 32;

/** Kept at once: without these the game does not start. */
const core = {};
/** Kept after the first start, a few at a time. */
const pictures = {};

const files = readdirSync(build, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(build, join(entry.parentPath, entry.name)).split(sep).join('/'))
  // The licences are for reading on the website, and the worker is not its own business.
  .filter((path) => path !== 'sw.js' && extname(path) !== '.md' && !path.startsWith('licences/'))
  .sort();
if (!files.includes('index.html')) throw new Error(`No finished build in ${build}: run "npm run build".`);

for (const path of files) {
  const later = path.startsWith('art/') && LATER.includes(extname(path));
  const mark = createHash('sha256')
    .update(readFileSync(join(build, path)))
    .digest('hex')
    .slice(0, MARK_LENGTH);
  (later ? pictures : core)[path] = mark;
}
const worker = readFileSync(join(root, 'scripts/service-worker/sw.js'), 'utf8');
writeFileSync(join(build, 'sw.js'), `const FILES = ${JSON.stringify({ core, pictures })};\n${worker}`);
console.log(
  `sw.js keeps ${Object.keys(core).length} files at once and ${Object.keys(pictures).length} pictures and voices later.`,
);
