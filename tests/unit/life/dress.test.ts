// SPDX-License-Identifier: GPL-3.0-or-later
//
// What people have on and how they hold themselves in it, asked of the bodies that the game shows and not of the
// stand-ins: the dress of their own age, changed indoors and over the same skin and hair, and nobody who stands there in
// the middle of a step.
import { describe, expect, it } from 'vitest';
import type { Being } from '../../../src/life/being';
import { Ids } from '../../../src/life/ids';
import { dressOf, wornIn } from '../../../src/life/wardrobe';
import { type InTown, inTown } from './in-town';
import type { TownName } from './towns';

const AGES = [1, 2, 3, 4, 5, 6, 7, 8];
/** The first age in which something is worn, and the last (docs/research/visual/people-animals.md, "menDress" and "womenDress"). */
const FROM: Readonly<Record<string, number>> = {
  banded: 3,
  cloaked: 3,
  worker: 4,
  herdsman: 4,
  shirt: 7,
  'official-long': 7,
  net: 8,
  'man-bob': 8,
  'woman-late': 8,
  'lady-late': 8,
  'noble-fine': 8,
  'official-fine': 8,
};
const UNTIL: Readonly<Record<string, number>> = {
  banded: 3,
  shirt: 7,
  'official-long': 7,
  woman: 7,
  lady: 7,
};

const TOWNS: readonly (readonly [TownName, number])[] = [
  ['m1', 1],
  ['m5', 5],
  ['m8', 8],
];
const people = (w: InTown): Being[] => w.town.beings.filter((me) => me.kind.set === 'people');

describe('the wardrobe', () => {
  it('has something for everybody in every age, and a body for each of it that can stand and walk', () => {
    const ids = new Ids();
    for (const age of AGES) {
      const names = [...wornIn(age)];
      expect(names.length, `age ${age}`).toBeGreaterThan(5);
      for (const name of names) {
        expect(ids.has(name), `${name} in age ${age}`).toBe(true);
        for (const act of ['stand', 'walk', 'sit']) {
          const goes = act === 'walk' && !ids.able(name, act) ? 'stroll' : act;
          if (!/^(cloaked|elder-cloaked)/.test(name))
            expect(ids.able(name, goes), `${name}: ${goes}`).toBe(true);
        }
      }
    }
  });

  it('keeps the dress of each age to that age', () => {
    for (const age of AGES)
      for (const name of wornIn(age)) {
        expect(/^(first|early)-/.test(name), `${name} in age ${age}`).toBe(age <= 2);
        expect(age, `${name} from`).toBeGreaterThanOrEqual(FROM[name] ?? 1);
        expect(age, `${name} until`).toBeLessThanOrEqual(UNTIL[name] ?? 8);
      }
  });

  it('gives everybody of a kind something else to choose from, but always the same to the same person', () => {
    const worn = new Set<string>();
    for (let k = 0; k < 50; k++) worn.add(dressOf('man', 'town', 8, k / 50));
    expect(worn.size).toBeGreaterThan(1);
    expect(dressOf('man', 'town', 8, 0.3)).toBe(dressOf('man', 'town', 8, 0.3));
    expect(dressOf('skiff', 'nets', 5, 0.3)).toBe('');
  });
});

describe.each(TOWNS)('the people of %s', (name, age) => {
  const w = inTown(name, undefined, { hour: 5.4, ids: new Ids() });

  it('wear what their own age wore, and change indoors and nowhere else', () => {
    const allowed = wornIn(age);
    const wrong = new Set<string>();
    const has = new Map<Being, { wears: string; skin: string; hidden: boolean }>();
    let changed = 0;
    w.pass(50, () => {
      for (const me of people(w)) {
        const { wears, hidden } = me;
        const skin = me.colours.slice(0, 2).join(' ');
        const before = has.get(me);
        if (before && before.wears !== wears) {
          changed++;
          if (!hidden && !before.hidden) wrong.add(`${me.role} changed before everybody's eyes`);
          if (before.skin !== skin) wrong.add(`${me.role} came out with another skin`);
        }
        has.set(me, { wears, skin, hidden });
        if (!allowed.has(wears))
          wrong.add(`${me.role}, a ${me.kind.name}, wears ${wears || 'nothing of the chest'}`);
      }
    });
    expect(has.size).toBeGreaterThan(20);
    expect([...wrong]).toEqual([]);
    // In the first ages one has the same on all day.
    if (age > 2) expect(changed).toBeGreaterThan(10);
  });

  it('never stand there in the middle of a step', () => {
    const since = new Map<Being, { x: number; y: number; phase: number; seconds: number }>();
    const held = new Map<string, number>();
    w.pass(60, () => {
      for (const me of people(w)) {
        const was = since.get(me);
        const strides = !me.hidden && (me.act?.stride ?? 0) > 0;
        const same =
          strides && was && Math.hypot(me.x - was.x, me.y - was.y) < 1e-4 && was.phase === me.phase;
        const seconds = same ? was.seconds + 1 / 30 : 0;
        since.set(me, { x: me.x, y: me.y, phase: me.phase, seconds });
        if (seconds < 1) continue;
        const what = `${me.role}: ${me.step?.do} ${me.step?.why}, ${me.actName}`;
        held.set(what, Math.max(held.get(what) ?? 0, seconds));
      }
    });
    expect([...held].map(([what, seconds]) => `${what} for ${seconds.toFixed(1)} s`)).toEqual([]);
  });

  it('give the old a stick to walk and lean on, and let nobody lean on nothing', () => {
    const doing = new Set<string>();
    const empty = new Map<Being, number>();
    const wrong = new Set<string>();
    // By now it is late in the afternoon, when the old sit before the doors.
    w.pass(45, () => {
      for (const me of people(w)) {
        const leans = !me.hidden && /^(staff|lean)/.test(me.actName);
        if (leans) doing.add(`${me.kind.name} ${me.actName}`);
        // For the moment in which one thing ends and the next begins the hand may be empty.
        const seconds = leans && !me.tool ? (empty.get(me) ?? 0) + 1 / 30 : 0;
        empty.set(me, seconds);
        if (seconds > 0.3) wrong.add(`${me.role}: ${me.actName} with an empty hand`);
      }
    });
    expect([...wrong]).toEqual([]);
    expect([...doing]).toEqual(expect.arrayContaining(['elder staff', 'elder lean']));
  });
});
