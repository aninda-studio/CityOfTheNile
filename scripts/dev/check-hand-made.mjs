// SPDX-License-Identifier: GPL-3.0-or-later
//
// The first check of docs/design/notes/hand-made.md: lists banned words and phrases in the game's texts, letters
// and colours that are not ours, and signs that are not pictures of things, each with its place.
//
//   npm run check:hand-made              everything against the rules, and the first few of what a person must judge
//   npm run check:hand-made -- --all     all of what a person must judge, too
//
// It ends with an error while anything is against the rules. GitHub does not run it: the game of today would fail.
// The rules are in scripts/dev/hand-made/ (words.ts, looks.ts), their tests in tests/unit/text/.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { module } = await runnerImport(resolve(ROOT, 'scripts/dev/hand-made/game.ts'), {
  root: ROOT,
  configFile: false,
  logLevel: 'error',
});

const checked = module.checkGame();
console.log(module.report(checked, process.argv.includes('--all')));
if (checked.findings.some((f) => f.certain)) process.exitCode = 1;
