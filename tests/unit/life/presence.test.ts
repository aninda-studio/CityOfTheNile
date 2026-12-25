// SPDX-License-Identifier: GPL-3.0-or-later
//
// The evidence and the game must say the same: which wild kind is met in which mission, and how often, is read
// out of the sheets in docs/research/life and compared with the table that the game goes by.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { from, inSeason, MET, on, shareOf } from '../../../src/life/beasts/presence';

const LETTER: Readonly<Record<string, string>> = {
  everywhere: 'e',
  every: 'e',
  common: 'c',
  some: 's',
  rare: 'r',
};

/** The table of part 2 of a sheet: for each kind its eight letters. What is only kept by people is not met in the wild. */
function tableOf(sheet: string): Record<string, string> {
  const text = readFileSync(
    resolve(import.meta.dirname, '../../../docs/research/life', `${sheet}.md`),
    'utf8',
  );
  const part = text.split('\n## 2')[1]?.split('\n## 3')[0] ?? '';
  const out: Record<string, string> = {};
  const rows = part.split('\n').filter((l) => l.startsWith('| '));
  const start = rows.findIndex((l) => l.startsWith('| id |'));
  for (const row of rows.slice(start + 1)) {
    const cells = row.split('|').map((c) => c.trim());
    if (cells.length < 11) break;
    const letters = cells.slice(2, 10).map((c) => LETTER[c.split(/[ ,;]/)[0] ?? ''] ?? '-');
    for (const name of (cells[1] ?? '').split(', ')) out[name.split(' ')[0] ?? ''] = letters.join('');
  }
  return out;
}

describe('which wild kind is met in which mission', () => {
  // For scorpions the sheet on small life has the better sources, as that on wild beasts says.
  const sheets = { ...tableOf('birds'), ...tableOf('animals-wild'), ...tableOf('small-life') };

  it('is read from the sheets as a whole', () => {
    expect(Object.keys(sheets).length).toBeGreaterThan(105);
  });

  it('is the same in the evidence and in the game', () => {
    expect(MET).toEqual(sheets);
  });

  it('gives nobody to a mission in which the kind was not there', () => {
    for (const [kind, letters] of Object.entries(MET))
      for (let age = 1; age <= 8; age++) expect(shareOf(kind, age) > 0).toBe(letters[age - 1] !== '-');
  });
});

describe('the times of the year', () => {
  it('count from the 25th of June, the first day of the flood', () => {
    expect(on(6, 25)).toBe(0);
    expect(on(6, 24)).toBe(364);
    expect(on(10, 1)).toBe(98);
    expect(on(1, 1)).toBe(190);
  });

  it('go over the turn of the year when they have to', () => {
    const summer = from(3, 5, 8, 1);
    expect(inSeason(on(4, 1), [summer])).toBe(true);
    expect(inSeason(on(7, 1), [summer])).toBe(true);
    expect(inSeason(on(8, 2), [summer])).toBe(false);
    expect(inSeason(on(2, 1), [summer])).toBe(false);
    expect(inSeason(on(2, 1), undefined)).toBe(true);
  });
});
