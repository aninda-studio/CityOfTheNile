// SPDX-License-Identifier: GPL-3.0-or-later
//
// The young of the year: each has a birthday of its own and grows by the day; and it is seen for the first and for
// the last time among the others at home, never out of nothing in a field.
import { describe, expect, it } from 'vitest';
import type { Herd } from '../../../src/life/beasts/herd';
import { type Births, daysOld, from, inSeason, on } from '../../../src/life/beasts/presence';
import { YARD_FLOCKS, YardFlock } from '../../../src/life/beasts/yardflock';
import type { Being } from '../../../src/life/being';
import { herdOf } from './herd-of';
import { inTown } from './in-town';
import type { TownName } from './towns';

describe('how old one of the young is', () => {
  const winter: Births = { born: from(11, 1, 5, 31), stays: 240 };
  const midsummer: Births = { born: from(5, 1, 8, 1), stays: 100 };
  const always: Births = { born: from(3, 1, 9, 30), stays: 365 };

  it('is counted from its own birthday, over the turn of the year too', () => {
    expect(daysOld(on(10, 31), winter, 0)).toBe(-1);
    expect(daysOld(on(11, 1), winter, 0)).toBe(0);
    // The year of the game begins on the 25th of June.
    expect(daysOld(on(5, 1), midsummer, 0)).toBe(0);
    expect(daysOld(on(6, 24), midsummer, 0)).toBe(54);
    expect(daysOld(on(6, 25), midsummer, 0)).toBe(55);
    expect(daysOld(on(8, 8), midsummer, 0)).toBe(99);
    expect(daysOld(on(8, 9), midsummer, 0)).toBe(-1);
  });

  it('goes up by one a day, for as many days as it is young, from a day in the time of births', () => {
    for (const births of [winter, midsummer, always])
      for (const birthday of [0, 0.3, 0.77, 0.999]) {
        const ages = Array.from({ length: 365 }, (_, day) => daysOld(day, births, birthday));
        expect(ages.filter((age) => age >= 0)).toHaveLength(births.stays);
        expect(ages.filter((age) => age === 0)).toHaveLength(1);
        expect(inSeason(ages.indexOf(0), [births.born])).toBe(true);
        for (const [day, age] of ages.entries()) {
          const next = ages[(day + 1) % 365];
          if (age >= 0 && age < births.stays - 1) expect(next).toBe(age + 1);
          else expect(next).toBeLessThanOrEqual(0);
        }
      }
  });
});

describe('the young of a herd', () => {
  it('are first seen in the pen, go out with the others, and are grown one evening in the pen', () => {
    // Before the first calf of the winter is born.
    const w = herdOf('m5', true, on(10, 30));
    const { state } = w.life.town;
    const calves = (): Being[] =>
      w.herds.flatMap((h: Herd) => h.members.filter((m) => m.role === 'calf' && !m.leaving));
    const inPen = (m: Being): boolean => m.hidden || m.door !== null;
    w.at(10, 60);
    // Those of the last year have all grown up by now but the youngest of them.
    const old = new Set(calves());
    expect(
      w.herds.filter((h) => h.members.some((m) => m.role === 'cow' && !inPen(m))).length,
    ).toBeGreaterThan(3);

    state.day += on(2, 17) - on(10, 30);
    let news = 0;
    const seen = new Set(old);
    const look = (): void => {
      for (const m of calves()) {
        if (seen.has(m)) continue;
        seen.add(m);
        news++;
        expect(inPen(m), 'comes in the pen').toBe(true);
      }
    };
    w.pass(40, look);
    expect(news, 'nobody comes to a herd in the field').toBe(0);
    for (let s = 0; s < 4; s++) {
      w.at(19, 0.1);
      w.pass(30, look);
    }
    expect(news).toBeGreaterThan(5);
    w.at(9.5, 90);
    const out = calves().filter((m) => !inPen(m));
    expect(out.length).toBeGreaterThan(5);

    // In the autumn after it those born by the middle of February are calves no longer.
    state.day += on(10, 25) - on(2, 17) + 365;
    const grown = new Set(calves().filter((m) => !old.has(m)));
    w.pass(60);
    for (const m of grown) expect(m.leaving, 'nobody leaves a herd in the field').toBe(false);
    w.at(19, 160);
    const left = new Set(w.herds.flatMap((h) => h.members));
    expect([...grown].filter((m) => left.has(m) && !m.leaving)).toHaveLength(0);
  });
});

describe('goslings', () => {
  const yards = (name: TownName, day: number, seeds: number): YardFlock[] => {
    const all: YardFlock[] = [];
    for (let seed = 1; seed <= seeds; seed++)
      for (const c of inTown(name, YARD_FLOCKS, { day, seed }).town.companies)
        if (c instanceof YardFlock && c.habit.name === 'geese') all.push(c);
    return all;
  };
  const share = (all: readonly YardFlock[]): number =>
    all.filter((f) => f.members.some((m) => m.role === 'young')).length / all.length;

  it('are in most flocks of the eighth mission in April, and in few before it, where the sheet has them rarely', () => {
    const late = yards('m8', on(4, 25), 7);
    const early = yards('m5', on(4, 25), 20);
    expect(late.length).toBeGreaterThan(8);
    expect(early.length).toBeGreaterThan(8);
    expect(share(late)).toBeGreaterThan(0.5);
    expect(share(early)).toBeLessThan(0.3);
  });
});
