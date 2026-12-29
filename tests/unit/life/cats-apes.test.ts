// SPDX-License-Identifier: GPL-3.0-or-later
//
// The cats of the granaries and the apes of the great, against their cards in
// docs/research/life/animals-kept.md: in which age and at whose door they are found, that a cat sleeps by day
// and creeps and springs by night, that it flees from a dog, and that two baboons keep to their keeper.
import { describe, expect, it } from 'vitest';
import { BABOONS, MONKEYS } from '../../../src/life/beasts/apes';
import { CATS } from '../../../src/life/beasts/cats';
import { DOGS } from '../../../src/life/beasts/dogs';
import { homes, isGreat, KEEPS } from '../../../src/life/beasts/keeps';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { Alarm } from '../../../src/life/needs';
import { inTown } from './in-town';
import type { TownName } from './towns';

const SORTS = [CATS, MONKEYS, BABOONS];
const NAMES = ['m1', 'm5', 'm8'] as const;

/** The first town of so many of the same plan that has a company of a sort. */
function findIn(name: TownName, sort: CompanyKind, more: readonly CompanyKind[] = []) {
  for (let seed = 1; seed < 40; seed++) {
    const w = inTown(name, [...more, sort], { seed });
    const company = w.town.companies.find((c) => c.sort === sort);
    if (company) return { ...w, company };
  }
  throw new Error(`no ${sort.name} in ${name}`);
}

describe('who has a cat, a monkey, a pair of baboons', () => {
  it('no cat about the houses before the seventh mission, some in the eighth', () => {
    for (const name of NAMES) {
      const w = inTown(name, [CATS]);
      const n = w.town.companies.length;
      if (name !== 'm8') expect(n).toBe(0);
      else {
        const all = homes(w.town).length + w.town.buildings('granary').length;
        expect(n).toBeGreaterThan(all * 0.03);
        expect(n).toBeLessThan(all * 0.3);
      }
    }
  });

  it('monkeys only at the doors of the great, baboons once in a town at most, and neither in an age without them', () => {
    let monkeys = 0;
    let pairs = 0;
    for (const [name, age] of [
      ['m1', 1],
      ['m5', 5],
      ['m8', 8],
    ] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const w = inTown(name, SORTS, { seed });
        const at = w.town.companies.filter((c) => c.sort === MONKEYS);
        const walks = w.town.companies.filter((c) => c.sort === BABOONS);
        if (KEEPS.monkey[age - 1] === '-') expect(at).toEqual([]);
        if (KEEPS.baboon[age - 1] === '-') expect(walks).toEqual([]);
        for (const c of at) expect(isGreat(w.town, c.building)).toBe(true);
        expect(walks.length).toBeLessThanOrEqual(1);
        monkeys += at.length;
        pairs += walks.length;
      }
    }
    expect(monkeys).toBeGreaterThan(2);
    expect(pairs).toBeGreaterThan(1);
    // Rare: far from every second town.
    expect(pairs).toBeLessThan(12);
  });
});

describe('a cat', () => {
  it('sleeps by day at the wall or indoors, and washes in between', () => {
    const w = findIn('m8', CATS);
    const acts = new Set<string>();
    let far = 0;
    let asleep = 0;
    let all = 0;
    w.at(12, 60);
    w.pass(300, () => {
      const cat = w.company.member('cat');
      if (!cat) return;
      all++;
      if (cat.hidden || cat.actName === 'curl') asleep++;
      if (cat.hidden) return;
      acts.add(cat.actName);
      far = Math.max(far, w.fromDoor(cat));
    });
    expect(asleep / all).toBeGreaterThan(0.6);
    expect(far).toBeLessThan(2.5);
    expect(acts).toContain('curl');
    expect(acts).toContain('sit');
  });

  it('hunts by night near its house: creeps, waits still as a stone, and springs', () => {
    const w = findIn('m8', CATS);
    const acts = new Set<string>();
    let far = 0;
    let wet = 0;
    w.at(21, 20);
    w.pass(420, () => {
      const cat = w.company.member('cat');
      if (!cat || cat.hidden) return;
      acts.add(cat.actName);
      far = Math.max(far, w.fromDoor(cat));
      if (cat.sunk > cat.kind.wades) wet++;
    });
    for (const act of ['creep', 'crouch', 'pounce', 'listen', 'walk']) expect(acts).toContain(act);
    expect(far).toBeGreaterThan(1.5);
    expect(far).toBeLessThan(18);
    // It does not swim.
    expect(wet).toBe(0);
  });

  it('is in at its door when a dog comes at it', () => {
    const w = findIn('m8', CATS);
    w.at(21, 60);
    const cat = w.company.member('cat') as Being;
    w.pass(200, () => {});
    let k = 0;
    while (cat.hidden && k++ < 60) w.pass(1);
    expect(cat.hidden).toBe(false);
    const dog = {
      ...cat,
      kind: { ...cat.kind, name: 'dog' },
      x: cat.x + 0.5,
      y: cat.y,
      company: {},
    } as unknown as Being;
    w.town.frighten(cat, dog, Alarm.Flee);
    let ran = false;
    let s = 0;
    for (; s < 40 && !cat.hidden; s++) {
      w.pass(1, () => {
        if (cat.actName === 'run') ran = true;
      });
    }
    expect(cat.hidden).toBe(true);
    expect(ran || s <= 1).toBe(true);
  });
});

/** A hound that lies before the governor's house: a tail for the monkey. */
class Lies extends Company {
  override muster(): void {
    this.keep('hound', 'hound', 1);
  }
  override *live(): ReturnType<Company['live']> {
    yield { do: 'stay', act: 'lie', seconds: 400, hour: -1, until: null, face: null, why: 'home' };
  }
}

describe('a monkey', () => {
  it('sits on the doorstep in the morning, eats, looks about, never goes far, and is indoors at night', () => {
    const w = findIn('m5', MONKEYS, [DOGS]);
    const seen = new Set<string>();
    let far = 0;
    w.at(9, 30);
    w.pass(300, () => {
      for (const m of w.company.members) {
        if (m.hidden) continue;
        seen.add(m.actName);
        far = Math.max(far, w.fromDoor(m));
      }
    });
    for (const act of ['sit', 'eat', 'alert', 'scratch']) expect(seen).toContain(act);
    expect(far).toBeLessThan(6);
    w.at(22, 40);
    expect(w.company.members.every((m) => m.hidden)).toBe(true);
  });

  it('pulls the tail of a hound, and the hound turns round', () => {
    const LIES: CompanyKind = {
      name: 'lies',
      sites: (town) => MONKEYS.sites(town),
      found: (town, site, sort) => new Lies(town, site, sort),
    };
    const w = findIn('m5', MONKEYS, [LIES]);
    const hound = w.town.beings.find((b) => b.kind.name === 'hound') as Being;
    const { x, y } = w.town.places.door(w.company.building as NonNullable<typeof w.company.building>);
    let teased = 0;
    let turned = 0;
    w.at(9, 5);
    // It lies a step before the door.
    hound.hidden = false;
    hound.door = null;
    hound.x = x;
    hound.y = y + 0.8;
    w.pass(600, () => {
      const [m] = w.company.members;
      if (m?.step?.why === 'tease') teased++;
      if (hound.actName === 'call') turned++;
    });
    expect(teased).toBeGreaterThan(0);
    expect(turned).toBeGreaterThan(0);
  });
});

describe('the man with two baboons', () => {
  it('walks through the market in the morning; they keep to him, and sit when he stands', () => {
    const w = findIn('m5', BABOONS);
    const [man, ...apes] = ['keeper', 'male', 'female'].map((role) => w.company.member(role) as Being);
    const seen = new Set<string>();
    let near = 0;
    let all = 0;
    let sits = 0;
    let least = 99;
    w.at(9, 60);
    w.pass(300, () => {
      if (!man || man.hidden) return;
      const b = w.company.building;
      if (b) least = Math.min(least, man.distanceTo(b.x + b.w / 2, b.y + b.h / 2));
      for (const ape of apes) {
        if (ape.hidden) continue;
        all++;
        seen.add(ape.actName);
        if (['sit', 'yawn', 'scratch'].includes(ape.actName)) sits++;
        if (ape.distanceTo(man.x, man.y) < 0.75) near++;
      }
    });
    expect(all).toBeGreaterThan(5000);
    expect(near / all).toBeGreaterThan(0.85);
    expect(least).toBeLessThan(3);
    for (const act of ['sit', 'yawn', 'scratch']) expect(seen).toContain(act);
    // They stop often.
    expect(sits / all).toBeGreaterThan(0.35);
    w.at(13, 200);
    expect(w.company.members.every((m) => m.hidden)).toBe(true);
  });

  it('comes out of the gate and goes in by it before them, and they one behind the other', () => {
    const w = findIn('m5', BABOONS);
    const inTheGate = new Set<string>();
    const order: string[] = [];
    let abreast = 0;
    const look = (): void => {
      const those = w.company.members.filter((m) => m.door && !m.hidden);
      if (those.length > 1) abreast++;
      for (const { role } of those) {
        if (!inTheGate.has(role)) order.push(role);
        inTheGate.add(role);
      }
      for (const m of w.company.members) if (!m.door || m.hidden) inTheGate.delete(m.role);
    };
    for (const m of w.company.members) expect(m.hidden).toBe(true);
    w.at(9, 0);
    w.pass(60, look);
    w.at(12, 0);
    w.pass(200, look);
    expect(order).toEqual(['keeper', 'male', 'female', 'keeper', 'male', 'female']);
    expect(abreast).toBe(0);
  });
});
