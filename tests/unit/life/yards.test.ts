// SPDX-License-Identifier: GPL-3.0-or-later
//
// The beasts at home, against parts 2 to 5 of docs/research/life/animals-kept.md: which are kept in which
// age, that they stay where they are tied or shut in, and what they do there by day and by night.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEEPS, type KeptKind } from '../../../src/life/beasts/keeps';
import { AT_HOME_SORTS } from '../../../src/life/beasts/stalls';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { gapBetween } from '../../../src/life/crowd';
import { TownLife } from '../../../src/life/index';
import { standIns } from '../../../src/life/stand-in';
import { fabricOf } from '../../../src/render/scenery';
import { openTown, setBuilding, type TestTown, type TownName, wholeMap } from './towns';

const MARCH = 260;

/** A saved town with its pens and posts between the houses, and only these companies. */
function yardsOf(name: TownName, companies: readonly CompanyKind[], day?: number) {
  const t: TestTown = openTown(name);
  if (day !== undefined) t.state.day += day - (t.state.day % 365);
  const life = new TownLife({ ids: standIns(), fabric: fabricOf, companies });
  let hour = -1;
  const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
  look(0);
  return {
    t,
    town: life.town,
    beasts: (): readonly Being[] => life.town.beings,
    pass(seconds: number, seen?: () => void): void {
      for (let s = 0; s < seconds; s += 1 / 30) {
        if (hour >= 0) for (const c of life.town.companies) c.clock.hour = hour;
        look(1 / 30);
        seen?.();
      }
    },
    at(h: number, seconds = 1): void {
      hour = h;
      this.pass(seconds);
    },
  };
}

/** The kinds of the game by the letter that the table of the ages has for them. */
const LETTER_OF: Readonly<Record<string, KeptKind>> = {
  calf: 'ox',
  lamb: 'sheep',
  kid: 'goat',
  piglet: 'pig',
  foal: 'donkey',
  cur: 'dog',
  puppy: 'dog',
  'pen-oryx': 'oryx',
  'pen-ibex': 'ibex',
  'pen-gazelle': 'gazelle',
};
const AGE: Readonly<Record<string, number>> = { m1: 1, m5: 5, m8: 8 };

describe('which beasts are kept in which age', () => {
  const sheet = readFileSync(new URL('../../../docs/research/life/animals-kept.md', import.meta.url), 'utf8');
  const part = sheet.slice(sheet.indexOf('## 2. Which kinds'), sheet.indexOf('## 3. Cards'));
  const letters: Readonly<Record<string, string>> = {
    everywhere: 'e',
    common: 'c',
    some: 's',
    great: 'g',
    rare: 'r',
    absent: '-',
  };
  /** How common a kind is in the eight missions, as the sheet's table has it. */
  const said = (row: string): string => {
    const cells = part
      .split('\n')
      .find((line) => line.startsWith(`| ${row} |`))
      ?.split('|')
      .slice(2, 10);
    return (cells ?? []).map((cell) => letters[/[a-z]+/.exec(cell)?.[0] ?? ''] ?? '?').join('');
  };
  const rows: readonly (readonly [row: string, kinds: readonly KeptKind[]])[] = [
    ['ox, cow, calf', ['ox', 'cow']],
    ['donkey, foal', ['donkey']],
    ['sheep, lamb', ['sheep']],
    ['goat, kid', ['goat']],
    ['pig, piglet', ['pig']],
    ['hound', ['hound']],
    ['dog, puppy', ['dog']],
    ['cat, kitten', ['cat']],
    ['goose, duck in pens', ['goose']],
    ['gosling', ['gosling']],
    ['tamecrane', ['tamecrane']],
    ['oryx, ibex, gazelle', ['oryx', 'ibex', 'gazelle']],
    ['monkey', ['monkey']],
    ['baboon', ['baboon']],
  ];
  it.each(rows)('%s: the game says what the evidence sheet says', (row, kinds) => {
    for (const kind of kinds) expect([kind, KEEPS[kind]]).toEqual([kind, said(row)]);
  });
  it('and no kind is in the game that the sheet does not know', () => {
    expect(rows.flatMap(([, kinds]) => kinds).sort()).toEqual(Object.keys(KEEPS).sort());
  });
});

describe('beasts tied at home and shut in pens', () => {
  it.each(['m1', 'm5', 'm8'] as const)('%s: there are some, and all of kinds that its age knew', (name) => {
    const y = yardsOf(name, AT_HOME_SORTS);
    expect(y.beasts().length).toBeGreaterThan(name === 'm1' ? 6 : 40);
    for (const b of y.beasts()) {
      const kind = LETTER_OF[b.kind.name] ?? (b.kind.name as KeptKind);
      expect([b.kind.name, KEEPS[kind][(AGE[name] ?? 0) - 1]]).not.toEqual([b.kind.name, '-']);
    }
  });

  it('stay at home: whoever is tied by its place, whoever is in a pen inside it, and none in another', () => {
    const y = yardsOf('m8', AT_HOME_SORTS, MARCH);
    const first = new Map(y.beasts().map((b) => [b, { x: b.x, y: b.y }]));
    const moved = new Set<Being>();
    let least = 0;
    y.pass(150, () => {
      for (const b of y.beasts()) {
        const from = first.get(b);
        if (!from) continue;
        const far = b.distanceTo(from.x, from.y);
        if (far > 0.1) moved.add(b);
        if (b.company.sort.name !== 'pens') expect(far).toBeLessThan(0.05);
        else {
          const piece = y.town.between.find((p) => y.town.siteOf(p) === b.company.site);
          expect(piece).toBeDefined();
          if (!piece) continue;
          expect(b.x).toBeGreaterThan(piece.x + 0.2);
          expect(b.x).toBeLessThan(piece.x + piece.w - 0.2);
          expect(b.y).toBeGreaterThan(piece.y + 0.2);
          expect(b.y).toBeLessThan(piece.y + piece.h - 0.15);
        }
        for (const c of b.company.members) if (c !== b) least = Math.min(least, gapBetween(b, c));
      }
    });
    expect(moved.size).toBeGreaterThan(3);
    expect(least).toBeGreaterThan(-0.08);
  });

  it('chew, feed and look about by day, and lie at night', () => {
    const y = yardsOf('m5', AT_HOME_SORTS);
    const acts = (): Set<string> => new Set(y.beasts().map((b) => b.actName));
    y.at(8, 40);
    const day = new Set<string>();
    y.pass(60, () => {
      for (const act of acts()) day.add(act);
    });
    for (const act of ['chew', 'graze', 'stand', 'alert', 'shake', 'drink']) expect(day).toContain(act);
    y.at(1, 60);
    const lying = y.beasts().filter((b) => ['chew', 'sleep', 'lie', 'down'].includes(b.actName));
    const others = y.beasts().filter((b) => b.kind.name !== 'donkey');
    expect(lying.length).toBeGreaterThan(others.length * 0.95);
  });

  it('keeps no pig near a temple, and pigs in a village without one', () => {
    const pigs = (temple: boolean): number => {
      const y = yardsOf('m1', []);
      if (temple) {
        const { state } = y.t;
        for (const b of state.buildings.filter((h) => h.type === 'house'))
          setBuilding(y.t, 'shrine', b.x + b.w, b.y, { w: 1, h: 1 });
      }
      let all = 0;
      // One village has few yards: several villages of the same plan.
      for (let seed = 1; seed <= 12; seed++) {
        y.t.state.seed = seed;
        const life = new TownLife({ ids: standIns(), fabric: fabricOf, companies: AT_HOME_SORTS });
        life.update(y.t.state, y.t.ctx, wholeMap(y.t.state), 0);
        all += life.town.beings.filter((b) => b.kind.name === 'pig').length;
      }
      return all;
    };
    expect(pigs(false)).toBeGreaterThan(3);
    expect(pigs(true)).toBe(0);
  });

  it('are taken in when a house is built over their pen', () => {
    const y = yardsOf('m5', AT_HOME_SORTS);
    const pen = y.town.companies.find((c) => c.sort.name === 'pens' && c.members.length > 1);
    const piece = y.town.between.find((p) => y.town.siteOf(p) === pen?.site);
    expect(pen && piece).toBeDefined();
    if (!pen || !piece) return;
    const beasts = [...pen.members];
    setBuilding(y.t, 'granary', piece.x, piece.y, { w: piece.w, h: piece.h });
    y.pass(4);
    expect(pen.closing).toBe(true);
    // Out by the gate, round the house and in at its door: that takes them a while.
    y.pass(120);
    expect(beasts.every((b) => b.gone)).toBe(true);
  });
});
