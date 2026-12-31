// SPDX-License-Identifier: GPL-3.0-or-later
//
// Who lives in the town: every sort of company, in the order in which they are founded.
import { BABOONS, MONKEYS } from './beasts/apes';
import { bandsOf } from './beasts/band';
import { CATS } from './beasts/cats';
import { DOGS } from './beasts/dogs';
import { flocksOf } from './beasts/flock';
import { FOLLOWERS } from './beasts/followers';
import { HABITS } from './beasts/habits';
import { HERDS } from './beasts/herd';
import { PROWLERS } from './beasts/prowl';
import { RIVER } from './beasts/river';
import { ROAMS } from './beasts/roams';
import { SKY } from './beasts/sky';
import { SMALL } from './beasts/small';
import { AT_HOME_SORTS } from './beasts/stalls';
import { WATERS } from './beasts/waters';
import { YARD_FLOCKS } from './beasts/yardflock';
import { FERRIES } from './boats/ferry';
import { FISHERS } from './boats/fishers';
import { TRADERS, VOYAGES } from './boats/voyages';
import type { CompanyKind } from './company';
import { HOUSEHOLDS } from './errands';
import { PORTERS } from './porters';

export const COMPANIES: readonly CompanyKind[] = [
  HERDS,
  HOUSEHOLDS,
  FERRIES,
  FISHERS,
  TRADERS,
  VOYAGES,
  ...AT_HOME_SORTS,
  DOGS,
  ...YARD_FLOCKS,
  CATS,
  MONKEYS,
  BABOONS,
  ...FOLLOWERS,
  ...RIVER,
  ...ROAMS.map(bandsOf),
  ...PROWLERS,
  ...HABITS.map(flocksOf),
  ...SKY,
  ...SMALL,
  ...WATERS,
  PORTERS,
];
