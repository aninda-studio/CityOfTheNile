// SPDX-License-Identifier: GPL-3.0-or-later
//
// Weighs a finished build (the last step of `npm run build`) and refuses one that has grown beyond what was decided. A
// player on a slow line fetches all of it, and the Android package that holds it stays under 25 MB
// (scripts/ci/check-apk.sh). Whoever needs more room makes something else lighter first, or changes the decision in the
// open: docs/design/notes/pictures.md, decision 7.
//
//   node scripts/check-weight.mjs [folder]      the folder of the build; dist unless told otherwise
import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const build = resolve(process.argv[2] ?? join(root, 'dist'));
/** What is weighed, which files those are, and what they may weigh together, in millions of bytes. */
const PARTS = [
  { name: 'pictures and letters', files: /^(ui|icons|art\/(?!live\/|voices\/))/, most: 20 },
  { name: 'bodies of people, beasts and boats', files: /^art\/live\//, most: 3 },
  { name: 'voices', files: /^art\/voices\//, most: 1 },
  { name: 'scripts', files: /^assets\/.*\.js$/, most: 2.5 },
];

const files = readdirSync(build, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
for (const { name, files: which, most } of PARTS) {
  const weight = files
    .filter((file) => which.test(relative(build, file).split(sep).join('/')))
    .reduce((sum, file) => sum + statSync(file).size, 0);
  const says = `${name}: ${(weight / 1e6).toFixed(2)} of ${most} MB`;
  if (weight <= most * 1e6) console.log(says);
  else {
    console.error(`Too heavy: ${says}`);
    process.exitCode = 1;
  }
}
