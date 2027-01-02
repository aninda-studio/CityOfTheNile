// SPDX-License-Identifier: GPL-3.0-or-later
//
// The lines of the page "Beasts and birds": which kinds have one in which age, and that every one of them is
// there to be met.
import { describe, expect, it } from 'vitest';
import { KEEPS } from '../../../src/life/beasts/keeps';
import { MET } from '../../../src/life/beasts/presence';
import { linesOf } from '../../../src/life/beasts/valley';
import { BIRDS } from '../../../src/life/kinds/birds';
import { KEPT } from '../../../src/life/kinds/kept';
import { WILD } from '../../../src/life/kinds/wild';
import { noteOn } from '../../../src/ui/game/being-words';
import { hasText } from '../../../src/ui/game/text';

const AGES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const nobody = (): boolean => false;
const everybody = (): boolean => true;

const listed = (age: number, met = everybody): string[] =>
  linesOf(age, met).flatMap(({ lines }) => lines.map(({ kind }) => kind));

/** Kinds that have a body but that nobody brings into the town yet: they have no line either. */
const NOT_THERE_YET = ['horse', 'loft-dove', 'nightheron', 'owl', 'yardduck'];

describe('the page of beasts and birds', () => {
  it('knows every kind that comes into a town, and no other', () => {
    const kinds = [...BIRDS, ...KEPT, ...WILD].map(({ name }) => name);
    const onPage = new Set(AGES.flatMap((age) => listed(age)));
    expect(kinds.filter((name) => !onPage.has(name)).sort()).toEqual(NOT_THERE_YET);
    expect([...onPage].filter((name) => !kinds.includes(name))).toEqual([]);
  });

  it.each(AGES)('names a kind once, in age %i, with its name and what is known of it', (age) => {
    const all = listed(age);
    expect(new Set(all).size).toBe(all.length);
    for (const kind of all) {
      expect(hasText(`life.kind.${kind}`), kind).toBe(true);
      expect(noteOn(kind), kind).not.toBeNull();
    }
    for (const { place } of linesOf(age, nobody)) expect(hasText(`life.where.${place}`), place).toBe(true);
  });

  it('is empty at first: a line for what is met within a year, none for what is rare', () => {
    for (const { lines } of linesOf(5, nobody)) for (const { written } of lines) expect(written).toBe(false);
    // The oryx roams no more in the age of the great pyramids; the ostrich is seen once in years.
    const [atFirst, whenAllAreMet] = [listed(5, nobody), listed(5)];
    expect(atFirst).toContain('cow');
    expect(atFirst).toContain('gazelle');
    expect(atFirst).not.toContain('oryx');
    expect(whenAllAreMet).not.toContain('oryx');
    expect(atFirst).not.toContain('ostrich');
    expect(whenAllAreMet).toContain('ostrich');
    // The crane of a yard, the oryx in a pen: only the great have them.
    expect(atFirst).not.toContain('tamecrane');
    expect(whenAllAreMet).toContain('tamecrane');
    expect(whenAllAreMet).toContain('pen-oryx');
  });

  it('writes the line of a kind that has been met and moves no other', () => {
    const [before, after] = [linesOf(8, nobody), linesOf(8, (kind) => kind === 'goat' || kind === 'giraffe')];
    expect(after.map(({ place, lines }) => [place, lines.map(({ kind }) => kind)])).toEqual(
      before.map(({ place, lines }) => [place, lines.map(({ kind }) => kind)]),
    );
    expect(after.flatMap(({ lines }) => lines.filter(({ written }) => written))).toEqual([
      { kind: 'goat', written: true },
    ]);
  });

  it('shows a beast in no age in which the evidence has none', () => {
    const tables = { ...MET, ...Object.fromEntries(Object.entries(KEEPS).map(([k, v]) => [`kept ${k}`, v])) };
    for (const age of AGES) {
      const here = new Set(listed(age));
      for (const kind of ['oryx', 'aurochs', 'hermitibis', 'boar', 'saddlebill'])
        expect(here.has(kind), `${kind} in age ${age}`).toBe(tables[kind][age - 1] !== '-');
      for (const kind of ['cat', 'donkey', 'goose', 'gosling', 'monkey', 'baboon', 'tamecrane'])
        expect(here.has(kind), `${kind} in age ${age}`).toBe(tables[`kept ${kind}`][age - 1] !== '-');
      expect(here.has('cur'), `the straight-tailed dog in age ${age}`).toBe(age >= 7);
    }
  });
});
