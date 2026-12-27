// SPDX-License-Identifier: GPL-3.0-or-later
//
// The second check of docs/design/notes/hand-made.md: how often two neighbours on a test town's streets show the
// same look, and how even the gaps between them are.
//
//   npm run check:streets                       the towns of all eight missions after four years, in half a minute
//   npm run check:streets -- m1 m5              only these
//   npm run check:streets -- --years 8          older towns; every year takes longer
//
// The test player lays each town out under today's rules, one program per town, as many at once as there are
// processors. It ends with an error when a limit is passed. GitHub does not run it: the game of today would fail.
// The measure and its limits are in scripts/dev/hand-made/streets.ts, tested in tests/unit/render/streets.test.ts.
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { runnerImport } from 'vite';

const HERE = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(HERE), '../..');
const load = async (file) => {
  const options = { root: ROOT, configFile: false, logLevel: 'error' };
  return (await runnerImport(resolve(ROOT, 'scripts/dev/hand-made', file), options)).module;
};

const args = process.argv.slice(2);
if (args[0] === '--measure') {
  const { measureTown } = await load('towns.ts');
  console.log(JSON.stringify(await measureTown(args[1], Number(args[2]))));
} else {
  const { MISSIONS, YEARS, judge, report } = await load('town-report.ts');
  const at = args.indexOf('--years');
  const years = at < 0 ? YEARS : Number(args.splice(at, 2)[1]);
  const strange = args.filter((a) => !MISSIONS.includes(a));
  if (strange.length || !Number.isInteger(years) || years < 1) {
    console.error(
      `Not understood: ${strange.join(' ') || '--years'}. Towns: ${MISSIONS.join(' ')}. --years 4`,
    );
    process.exit(2);
  }
  const wanted = MISSIONS.filter((m) => args.length === 0 || args.includes(m));
  const towns = [];
  // The later towns are the larger ones and take longest: they go first, so that none is left over at the end.
  const waiting = [...wanted].reverse();
  const worker = async () => {
    for (let m = waiting.shift(); m; m = waiting.shift()) {
      const { stdout } = await promisify(execFile)(process.execPath, [HERE, '--measure', m, String(years)]);
      towns.push(JSON.parse(stdout.trim().split('\n').at(-1)));
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, worker));
  towns.sort((a, b) => MISSIONS.indexOf(a.mission) - MISSIONS.indexOf(b.mission));
  console.log(report(towns));
  const verdict = judge(towns);
  if (verdict.alike || verdict.even.length) process.exitCode = 1;
}
