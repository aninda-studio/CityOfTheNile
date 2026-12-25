// SPDX-License-Identifier: GPL-3.0-or-later
//
// Every sort of company that lives in the town. Whoever writes a new one adds it here and nowhere else.
import { flocksOf } from './beasts/flock';
import { HABITS } from './beasts/habits';
import { HERDS } from './beasts/herd';
import { SKY } from './beasts/sky';
import type { CompanyKind } from './company';
import { HOUSEHOLDS } from './errands';

export const COMPANIES: readonly CompanyKind[] = [HERDS, HOUSEHOLDS, ...HABITS.map(flocksOf), ...SKY];
