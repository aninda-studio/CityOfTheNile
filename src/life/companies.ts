// SPDX-License-Identifier: GPL-3.0-or-later
//
// Every sort of company that lives in the town. Whoever writes a new one adds it here and nowhere else.
import { HERDS } from './beasts/herd';
import { IBISES } from './beasts/ibises';
import type { CompanyKind } from './company';
import { HOUSEHOLDS } from './errands';

export const COMPANIES: readonly CompanyKind[] = [HERDS, IBISES, HOUSEHOLDS];
