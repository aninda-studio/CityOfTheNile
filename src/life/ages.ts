// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ages that bodies, herds, trees and customs go by: the years of the eight missions. A valley of free
// building belongs to the age that is nearest to its year.
import type { Climate } from './weather';

const YEARS = [4500, 3500, 3100, 2650, 2570, 2150, 1875, 1470] as const;
/** Missions whose place lies in Upper Egypt. */
const SOUTHERN: ReadonlySet<number> = new Set([2, 6, 8]);

/** 1 to 8, for a year BC. */
export function ageOf(yearBC: number): number {
  let nearest = 0;
  YEARS.forEach((y, k) => {
    if (Math.abs(y - yearBC) < Math.abs((YEARS[nearest] ?? 0) - yearBC)) nearest = k;
  });
  return nearest + 1;
}

/** The climate of the place where an age is played, which is also that of its trees. */
export const climateOf = (age: number): Climate => (SOUTHERN.has(age) ? 'south' : 'north');
