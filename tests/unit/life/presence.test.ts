// SPDX-License-Identifier: GPL-3.0-or-later
//
// The evidence and the game must say the same: which wild kind is met in which mission, and how often, is read
// out of the sheets in docs/research/life and compared with the table that the game goes by.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HABITS } from '../../../src/life/beasts/habits';
import {
  from,
  inSeason,
  inTheSouth,
  MET,
  on,
  shareOf,
  visits,
  worthComing,
} from '../../../src/life/beasts/presence';
import { SKY } from '../../../src/life/beasts/sky';
import type { Town } from '../../../src/life/town';
import { lifeOf, openTown, wholeMap } from './towns';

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

describe('who comes seldom', () => {
  /** The town of a saved game on another day, just opened. */
  const opened = (name: 'm1' | 'm5' | 'm8', day: number): Town => {
    const t = openTown(name);
    t.state.day = day;
    const life = lifeOf([]);
    life.update(t.state, t.ctx, wholeMap(t.state), 0);
    return life.town;
  };
  /** The same town after so many seconds. */
  const livedOn = (town: Town, seconds: number): Town =>
    Object.create(town, { seconds: { value: seconds } }) as Town;
  const rare = (age: number): string[] => Object.keys(MET).filter((kind) => MET[kind][age - 1] === 'r');

  it('is not there whenever the game is opened, but now and then: by the days of the saved game', () => {
    for (const name of ['m1', 'm5', 'm8'] as const) {
      const [early, late] = [opened(name, 400), opened(name, 2400)];
      // Two thousand days lie between them, as if the first had been played on at the calm pace.
      expect(late.stood - early.stood).toBeCloseTo(1800);
      const OPENINGS = 200;
      const met = new Map<string, number>();
      let all = 0;
      for (let k = 0; k < OPENINGS; k++) {
        const town = livedOn(early, k * 190);
        for (const kind of rare(town.age)) {
          if (!visits(town, kind, kind, 1)) continue;
          met.set(kind, (met.get(kind) ?? 0) + 1);
          all++;
        }
      }
      // Whoever is met "once in years" is there at a few of a hundred openings, and nobody at every other one.
      const share = all / OPENINGS / rare(early.age).length;
      expect(share, name).toBeGreaterThan(0.015);
      expect(share, name).toBeLessThan(0.05);
      for (const [kind, n] of met) expect(n / OPENINGS, `${kind} in ${name}`).toBeLessThan(0.15);
    }
  });

  it('comes and goes while the town lives on, and not in its first year', () => {
    const town = opened('m5', 0);
    let came = 0;
    for (let seconds = 0; seconds < 40_000; seconds += 100) {
      const later = livedOn(town, seconds);
      for (const kind of rare(later.age)) {
        if (!visits(later, kind, kind, 1)) continue;
        expect(seconds, kind).toBeGreaterThan(300);
        came++;
      }
    }
    expect(came).toBeGreaterThan(20);
  });

  it('finds the same guests in the same saved game', () => {
    const [one, other] = [opened('m8', 1000), opened('m8', 1000)];
    for (const kind of Object.keys(MET))
      for (let k = 1; k <= 3; k++) expect(visits(one, kind, kind, k)).toBe(visits(other, kind, kind, k));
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

  it('may hold for the towns of the south only', () => {
    const autumn = [inTheSouth(from(8, 18, 9, 12))];
    const [day, last] = [on(8, 20), on(9, 11)];
    for (let age = 1; age <= 8; age++) {
      const south = age === 2 || age === 6 || age === 8;
      expect(inSeason(day, autumn, age)).toBe(south);
      expect(worthComing(day, autumn, age)).toBe(south);
      expect(worthComing(last, autumn, age)).toBe(false);
    }
  });

  it('white storks pass in autumn over the south only, and in spring over every town', () => {
    // "In autumn only in the south (m2, m6, m8)": docs/research/life/birds.md, part 1.
    const stork = HABITS.find((h) => h.kind === 'stork');
    for (let age = 1; age <= 8; age++) {
      const south = age === 2 || age === 6 || age === 8;
      expect(inSeason(on(9, 1), stork?.year, age)).toBe(south);
      expect(inSeason(on(3, 20), stork?.year, age)).toBe(true);
      expect(inSeason(on(11, 1), stork?.year, age)).toBe(false);
    }
    // The towers of those that only pass over keep to the same rule.
    const towers = SKY.find((s) => s.name === 'storks-passing');
    const seen = (name: 'm5' | 'm8', day: number): number => {
      const t = openTown(name);
      t.state.day += day - (t.state.day % 365);
      const life = lifeOf([]);
      life.update(t.state, t.ctx, wholeMap(t.state), 0);
      let n = 0;
      // Over many days of waiting some come, where any come at all.
      for (let k = 0; k < 400; k++) {
        const town = Object.create(life.town, { seconds: { value: k * 97 } }) as Town;
        n += towers?.sites(town).length ?? 0;
      }
      return n;
    };
    expect(seen('m5', on(9, 1))).toBe(0);
    expect(seen('m8', on(9, 1))).toBeGreaterThan(0);
    expect(seen('m5', on(3, 20))).toBeGreaterThan(0);
  });
});
