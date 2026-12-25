// SPDX-License-Identifier: GPL-3.0-or-later
//
// Puts the licences and the notices for the work of others into a finished build (run by
// `npm run build`), so that they are in every copy of the game: on the website, in the Android app and
// in the programs for Windows, macOS and Linux.
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const to = resolve(root, 'dist', 'licences');

mkdirSync(to, { recursive: true });
cpSync(resolve(root, 'LICENSES'), to, { recursive: true });
cpSync(resolve(root, 'THIRD-PARTY-NOTICES.md'), resolve(to, 'THIRD-PARTY-NOTICES.md'));
console.log('Copied the licences into dist/licences.');
