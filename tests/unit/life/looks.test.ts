// SPDX-License-Identifier: GPL-3.0-or-later
//
// The ways in which one of a kind may be made: horns and fleeces by age, after the painted herds that
// docs/research/visual/people-animals.md and docs/research/life/animals-kept.md count.
import { describe, expect, it } from 'vitest';
import { HERDS } from '../../../src/life/beasts/herd';
import { Ids } from '../../../src/life/ids';
import { TownLife } from '../../../src/life/index';
import { KEPT } from '../../../src/life/kinds/kept';
import { type Kind, lookOf } from '../../../src/life/kinds/kind';
import { drawn } from '../../../src/life/scatter';
import { addHerds } from './report';
import { openTown, wholeMap } from './towns';

const AGES = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const kind = (name: string): Kind => KEPT.find((k) => k.name === name) as Kind;

/** How large a share of a kind has which horns in an age, and which body. */
function shares(name: string, age: number): Record<string, number> {
  const out: Record<string, number> = {};
  const N = 4000;
  for (let k = 0; k < N; k++) {
    const look = lookOf(kind(name), age, (k + 0.5) / N);
    for (const what of [look?.horns ?? 'no horns', look?.bodies?.[0] ?? name])
      out[what] = (out[what] ?? 0) + 1 / N;
  }
  return out;
}

describe('a draw by shares', () => {
  it('takes each as often as its share says, and nothing from an empty list', () => {
    const list = [
      { name: 'a', share: 1 },
      { name: 'b', share: 0 },
      { name: 'c', share: 3 },
    ];
    const names = Array.from({ length: 400 }, (_, k) => drawn(list, k / 400)?.name);
    expect(names.filter((n) => n === 'a')).toHaveLength(100);
    expect(names.filter((n) => n === 'b')).toHaveLength(0);
    expect(names.filter((n) => n === 'c')).toHaveLength(300);
    expect(drawn(list, 1)?.name).toBe('c');
    expect(drawn([], 0.5)).toBeNull();
  });
});

describe('the looks of the kept beasts', () => {
  it('follow the counted herds: of 150 cattle 125 long-horned, 5 short-horned and 20 without horns', () => {
    for (const name of ['cow', 'ox']) {
      for (const age of [1, 2, 3, 4, 5, 6, 7]) {
        const has = shares(name, age);
        expect(has['horns-lyre'], `${name} ${age}`).toBeCloseTo(125 / 150, 2);
        expect(has['horns-short'], `${name} ${age}`).toBeCloseTo(5 / 150, 2);
        expect(has['no horns'], `${name} ${age}`).toBeCloseTo(20 / 150, 2);
      }
      const last = shares(name, 8);
      expect(last['horns-lyre'] ?? 0).toBeLessThan(0.6);
      expect((last['horns-short'] ?? 0) + (last['no horns'] ?? 0)).toBeGreaterThan(0.4);
    }
  });

  it('give sheep a fleece and curled horns only from the seventh age on, and goats no plain horns after the sixth', () => {
    for (const age of AGES) {
      const ewe = shares('sheep', age);
      const ram = shares('ram', age);
      const goat = shares('goat', age);
      const label = `age ${age}`;
      expect(ewe['no horns'], label).toBeCloseTo(1);
      expect('fleece' in ewe, label).toBe(age >= 7);
      expect('sheep' in ewe, label).toBe(age <= 7);
      expect('horns-curled' in ram, label).toBe(age >= 7);
      expect('horns-level' in ram, label).toBe(age <= 7);
      // Curled horns only on the fleeced breed, level ones only on the haired.
      expect(ram['horns-curled'] ?? 0, label).toBeCloseTo(ram.fleece ?? 0);
      expect('no horns' in ram || 'no horns' in goat, label).toBe(false);
      expect('horns-sabre' in goat, label).toBe(age <= 6);
      expect(goat['horns-twist'], label).toBeGreaterThan(0.6);
    }
  });

  it('leave the young without horns', () => {
    for (const name of ['calf', 'lamb', 'kid', 'foal']) expect(kind(name).looks, name).toEqual([]);
  });

  it('name only bodies and horns that the game brings, and horns that sit on those bodies', () => {
    const ids = new Ids();
    for (const k of KEPT) {
      for (const look of k.looks) {
        const body = ids.bodyOf((look.bodies ?? k.bodies)[0] as string, 'stand');
        expect(body, k.name).not.toBeNull();
        if (look.horns)
          expect(ids.thingFor(look.horns, body)?.name, `${k.name} ${look.horns}`).toBe(look.horns);
      }
    }
  });
});

describe('a horned beast in the town', () => {
  it('keeps its horns and its breed whatever it does, and they are drawn with it', () => {
    const t = openTown('m8');
    addHerds(t, 8);
    const life = new TownLife({ ids: new Ids(), companies: [HERDS] });
    const step = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
    step(0);
    const first = new Map(life.town.beings.map((me) => [me, { look: me.look, horns: me.horns?.name }]));
    const acts = new Set<string>();
    for (let s = 0; s < 60; s += 1 / 10) {
      step(1 / 10);
      for (const [me, was] of first) {
        if (me.gone || !me.body) continue;
        acts.add(me.actName);
        expect(me.look).toBe(was.look);
        expect(me.horns?.name).toBe(was.look?.horns);
        if (me.horns) expect(me.horns.rig).toBe(me.body.rig);
      }
    }
    expect(acts.size).toBeGreaterThan(4);
    const horned = life.figures.slice(0, life.count).filter((f) => f.load?.name.startsWith('horns-'));
    expect(horned.length).toBeGreaterThan(20);
    const kinds = new Set(horned.map((f) => f.load?.name));
    for (const name of ['horns-lyre', 'horns-short', 'horns-twist', 'horns-curled'])
      expect(kinds).toContain(name);
    expect(kinds).not.toContain('horns-level');
    expect(kinds).not.toContain('horns-sabre');
    // Two of one herd need not be made alike.
    const herd = life.town.companies.find((c) => c.members.filter((m) => m.role === 'cow').length > 4);
    expect(
      new Set(herd?.members.filter((m) => m.role === 'cow').map((m) => m.horns?.name)).size,
    ).toBeGreaterThan(1);
  });
});
