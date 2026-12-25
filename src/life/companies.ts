// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who lives in the town: every sort of company, in the order in which they are founded.
import { bandsOf } from './beasts/band';
import { flocksOf } from './beasts/flock';
import { HABITS } from './beasts/habits';
import { HERDS } from './beasts/herd';
import { PROWLERS } from './beasts/prowl';
import { RIVER } from './beasts/river';
import { ROAMS } from './beasts/roams';
import { SKY } from './beasts/sky';
import type { CompanyKind } from './company';
import { HOUSEHOLDS } from './errands';

export const COMPANIES: readonly CompanyKind[] = [
  HERDS,
  HOUSEHOLDS,
  ...RIVER,
  ...ROAMS.map(bandsOf),
  ...PROWLERS,
  ...HABITS.map(flocksOf),
  ...SKY,
];
