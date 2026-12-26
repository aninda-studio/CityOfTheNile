// SPDX-License-Identifier: GPL-3.0-or-later
//
// Lets a town live for some minutes without drawing it, prints the diary of somebody in words, and looks at
// everybody for things that cannot be: in a wall, in deep water, two in one place, a foot that slides.
//
//   node scripts/dev/life-diary.mjs                          a herdsman, a cow, an ibis and a family of the town of m5
//   node scripts/dev/life-diary.mjs --town m8                another town: m1, m5, m8 (saved games), or a scene of
//                                                            the renderer's test map: test, growing, harvest, dry, flood
//   node scripts/dev/life-diary.mjs --of herds               the first company of a sort (herds, ibis, households ...)
//   node scripts/dev/life-diary.mjs --of herds/12 --role cow only those of a role; the number is that of the site
//   node scripts/dev/life-diary.mjs --seconds 600            how long (default 400; a shown day has about 180 and more)
//   node scripts/dev/life-diary.mjs --day 20                 start on this day of the year (the town lives up to it)
//   node scripts/dev/life-diary.mjs --still                  the calendar stands still: always the same day of the year
//   node scripts/dev/life-diary.mjs --check                  no diaries, only the search for absurdities
//   node scripts/dev/life-diary.mjs --who                    how many of each kind are there, on the average and at most
//   node scripts/dev/life-diary.mjs --time                   how long a look at the map takes in time of this thread; with
//                                                            --pastures 9 there are so many more herds
//
// Bodies are stand-ins (src/life/stand-in.ts), so it says nothing about how anybody looks.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const option = (name, otherwise) => (has(name) ? args[args.indexOf(name) + 1] : otherwise);

const { module } = await runnerImport(resolve(ROOT, 'tests/unit/life/report.ts'), {
  root: ROOT,
  configFile: false,
  logLevel: 'error',
});
const town = option('--town', 'm5');
const seconds = Number(option('--seconds', 400));

if (has('--time')) console.log(module.times(town, seconds, Number(option('--pastures', 0))));
else {
  console.log(
    module.report({
      town,
      seconds,
      of: option('--of', ''),
      role: option('--role', ''),
      day: Number(option('--day', -1)),
      still: has('--still'),
      check: has('--check'),
      who: has('--who'),
    }),
  );
}
