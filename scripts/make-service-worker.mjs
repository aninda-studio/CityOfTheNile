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
/** What can name another file of the build. */
const TEXTS = ['.html', '.js', '.css', '.json', '.webmanifest'];
/**
 * In which order the files are kept that the game can start without. A first visit may be short, and what has not
 * arrived by then is missing where there is no internet: so first the ground and the bodies of people and beasts, which
 * every town shows, then the finished buildings, trees and plants, then the voices. Building sites, damaged buildings
 * and their shadows can wait; an old drawing stands in for them meanwhile.
 */
const WAVES = [
  /^art\/(land|live)\//,
  /^art\/b\/(?!.*-(site\d|hurt|low2)\.webp$)/,
  /^art\/voices\//,
  /^art\//,
];
/** Half of a SHA-256 tells any two files apart, and the browser fetches this list at every start. */
const MARK_LENGTH = 32;

const files = readdirSync(build, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => relative(build, join(entry.parentPath, entry.name)).split(sep).join('/'))
  // The licences are for reading on the website, and the worker is not its own business.
  .filter((path) => path !== 'sw.js' && extname(path) !== '.md' && !path.startsWith('licences/'))
  .sort();
if (!files.includes('index.html')) throw new Error(`No finished build in ${build}: run "npm run build".`);

const texts = files
  .filter((path) => TEXTS.includes(extname(path)))
  .map((path) => readFileSync(join(build, path), 'utf8'));
/** Without these the game does not start: the page, its scripts and styles, and every file that one of them names. */
const isCore = (path) =>
  path === 'index.html' || path.startsWith('assets/') || texts.some((text) => text.includes(path));
/** The number of its wave; what belongs to none, such as a picture of the interface that nothing names, comes last. */
const waveOf = (path) => {
  const wave = WAVES.findIndex((names) => names.test(path));
  return wave < 0 ? WAVES.length : wave;
};
const marked = (paths) =>
  Object.fromEntries(
    paths.map((path) => {
      const contents = readFileSync(join(build, path));
      return [path, createHash('sha256').update(contents).digest('hex').slice(0, MARK_LENGTH)];
    }),
  );

const art = (path) => path.startsWith('art/');
/** Kept at once, or the version is not set up. */
const core = marked(files.filter((path) => !art(path) && isCore(path)));
/** Kept after the first start, a few at a time. */
const later = marked(
  files.filter((path) => !(path in core)).sort((one, other) => waveOf(one) - waveOf(other)),
);
const worker = readFileSync(join(root, 'scripts/service-worker/sw.js'), 'utf8');
writeFileSync(join(build, 'sw.js'), `const FILES = ${JSON.stringify({ core, later })};\n${worker}`);
console.log(`sw.js keeps ${Object.keys(core).length} files at once and ${Object.keys(later).length} later.`);
