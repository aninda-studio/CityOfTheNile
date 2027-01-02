// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the card of a living being says, in whole towns: that there are words for everybody at every hour, and that
// what is told of somebody's ways is so. The words themselves are looked at in tests/unit/content/life.test.ts.
import { describe, expect, it } from 'vitest';
import { HERDS, Herd } from '../../../src/life/beasts/herd';
import { linesOf } from '../../../src/life/beasts/valley';
import type { Being } from '../../../src/life/being';
import { COMPANIES } from '../../../src/life/companies';
import { beingInWords, doingKey, noteOn } from '../../../src/ui/game/being-words';
import { hasText } from '../../../src/ui/game/text';
import { type InTown, inTown } from './in-town';
import { addHerds } from './report';

/** The roles of a herd that go through the gate by themselves; the young go beside their mothers. */
const GROWN: ReadonlySet<string> = new Set(['cow', 'ox', 'sheep', 'goat', 'donkey']);

/** What is wrong with the card of anybody in the town now. */
function wordless({ life, town }: InTown): Set<string> {
  const wrong = new Set<string>();
  for (const me of town.beings) {
    const card = life.describe(me.who);
    if (!card) {
      wrong.add(`${me.kind.name}: no card`);
      continue;
    }
    const keys = [card.title, ...card.lines].flatMap(({ key, args }) => [
      key,
      ...Object.values(args ?? {}).filter((arg): arg is string => typeof arg === 'string'),
    ]);
    for (const key of [...keys, doingKey(card)]) if (!hasText(key)) wrong.add(`${me.kind.name}: ${key}`);
    const { title, doing, lines } = beingInWords(card);
    for (const words of [title, doing, lines])
      if (words.includes('life.') || /[{}]|undefined|NaN/.test(words)) wrong.add(`${me.kind.name}: ${words}`);
    if (card.set === 'beasts' && !noteOn(card.kind)) wrong.add(`${me.kind.name}: nothing is known of it`);
  }
  return wrong;
}

describe('the card of a living being', () => {
  it.each([
    ['m1', 200],
    ['m5', 80],
    ['m8', 290],
  ] as const)('has words for everybody in %s, at every hour', (name, day) => {
    const w = inTown(name, COMPANIES, { day });
    const wrong = wordless(w);
    const beasts = new Set<string>();
    for (const hour of [2, 5.5, 8, 12, 17, 19]) {
      w.at(hour, 4);
      for (const line of wordless(w)) wrong.add(line);
      for (const me of w.town.beings) if (me.kind.set === 'beasts') beasts.add(me.kind.name);
    }
    expect([...wrong]).toEqual([]);
    expect(beasts.size).toBeGreaterThan(25);
    // Each of them has its line on the page "Beasts and birds" of this age.
    const page = linesOf(w.town.age, () => true).flatMap(({ lines }) => lines.map(({ kind }) => kind));
    expect([...beasts].filter((kind) => !page.includes(kind))).toEqual([]);
  });

  it('says who is always among the first through the gate, and so it is every morning', () => {
    const w = inTown('m5', [HERDS], { day: 200, before: (t) => addHerds(t, 8) });
    const herds = w.town.companies.filter((c): c is Herd => c instanceof Herd);
    const saysOf = (m: Being): string[] => (w.life.describe(m.who)?.lines ?? []).map((line) => line.key);
    // A town that has just been opened finds some of its herds outside: they come home first.
    const night = (): void => {
      for (const hour of [12, 16.5, 17.5, 19]) w.at(hour, 45);
      w.at(4, 5);
    };
    let told = 0;
    for (const morning of [1, 2]) {
      night();
      for (const [i, herd] of herds.entries()) {
        const grown = herd.members.filter((m) => GROWN.has(m.role));
        const firsts = grown.filter((m) => saysOf(m).includes('life.temper.gate.first'));
        expect(firsts, `herd ${i}`).toHaveLength(1);
      }
      const inside = herds.map((herd) => herd.members.filter((m) => GROWN.has(m.role)));
      const slept = inside.map((all) => all.every((m) => m.door !== null));
      const out: Being[][] = herds.map(() => []);
      w.at(6);
      w.pass(75, () => {
        for (const [i, all] of inside.entries())
          for (const m of all) if (!m.door && !out[i].includes(m)) out[i].push(m);
      });
      for (const [i, order] of out.entries()) {
        if (!slept[i] || order.length < inside[i].length) continue;
        told++;
        const at = order.findIndex((m) => saysOf(m).includes('life.temper.gate.first'));
        expect(at, `herd ${i}, morning ${morning}`).toBeLessThan(2);
      }
    }
    expect(told).toBeGreaterThan(10);
  });
});
