// SPDX-License-Identifier: GPL-3.0-or-later
//
// The beasts at home, against parts 2 to 5 of docs/research/life/animals-kept.md: which are kept in which
// age, that each has a place of its own on open floor, that they stay where they are tied or shut in, and what they
// do there by day and by night.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATS } from '../../../src/life/beasts/cats';
import { DOGS } from '../../../src/life/beasts/dogs';
import { KEEPS, type KeptKind } from '../../../src/life/beasts/keeps';
import { AT_HOME_SORTS, type Trough, troughOf } from '../../../src/life/beasts/stalls';
import type { Being } from '../../../src/life/being';
import { gapBetween } from '../../../src/life/crowd';
import type { Yard } from '../../../src/life/floors';
import { G } from '../../../src/life/land';
import { acrossTheYard } from '../../../src/life/leeway';
import { PICTURES } from '../../../src/render/pictures';
import { type InTown, inTown } from './in-town';
import { setBuilding, type TestTown, wholeMap } from './towns';
import { onItsFloor } from './watch';

const MARCH = 260;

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

/** Those that go about in the yard of a house; the others are tied. */
const LOOSE: ReadonlySet<string> = new Set(['goat', 'sheep', 'pig']);

/** The floor on which one of them lives. */
function yardOf(y: InTown, b: Being): Yard | null {
  const { places } = y.town;
  if (b.company.building) return places.yard(b.company.building);
  const piece = y.town.between.find((p) => y.town.siteOf(p) === b.company.site);
  return piece ? places.yardIn(piece) : null;
}

/** It has come to its place and turned as it wants to stand there. */
const settled = (b: Being): boolean =>
  b.step?.do === 'stay' && !b.hidden && b.door !== null && b.speed === 0 && Math.abs(b.turning) < 0.05;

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

describe('how many there are of a kind', () => {
  /** Of the kinds that a home of small people may have: how many the letters of the sheet mean, for each home of the map. */
  const HEADS: Readonly<Record<string, readonly [least: number, most: number]>> = {
    // Two or three together in most yards.
    e: [1.2, 3],
    c: [0.15, 0.8],
    // "A few on the map."
    s: [0.02, 0.25],
    r: [0, 0.05],
    '-': [0, 0],
  };
  const OLD: Readonly<Record<string, KeptKind>> = {
    sheep: 'sheep',
    ram: 'sheep',
    goat: 'goat',
    dog: 'dog',
    cur: 'dog',
    hound: 'hound',
    cat: 'cat',
    donkey: 'donkey',
  };
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

  it.each(['m1', 'm5', 'm8'] as const)('%s: as many as the word of the evidence sheet says', (name) => {
    const all = new Map<KeptKind, number>();
    let [homes, yards] = [0, 0];
    for (const seed of SEEDS) {
      const { t, town } = inTown(name, [...AT_HOME_SORTS, DOGS, CATS], { seed });
      homes += t.state.buildings.filter((b) => b.type === 'house').length;
      const at = new Set<number>();
      for (const me of town.beings) {
        const kind = OLD[me.kind.name];
        if (!kind) continue;
        all.set(kind, (all.get(kind) ?? 0) + 1);
        if (kind === 'sheep' && me.company.building) at.add(me.company.building.id);
      }
      yards += at.size;
    }
    for (const kind of new Set(Object.values(OLD))) {
      const letter = KEEPS[kind][(AGE[name] ?? 0) - 1] ?? '-';
      const [least, most] = HEADS[letter] ?? [0, 0];
      const each = (all.get(kind) ?? 0) / homes;
      expect(each, `${kind}, which is "${letter}"`).toBeGreaterThanOrEqual(least);
      expect(each, `${kind}, which is "${letter}"`).toBeLessThanOrEqual(most);
    }
    // "Sheep everywhere" are not many in one place, but some in most yards.
    if (name === 'm1') expect(yards / homes).toBeGreaterThan(0.67);
    else expect(yards / homes).toBeLessThan(0.4);
  });
});

describe('beasts tied at home and shut in pens', () => {
  it.each(['m1', 'm5', 'm8'] as const)('%s: there are some, and all of kinds that its age knew', (name) => {
    const y = inTown(name, AT_HOME_SORTS);
    expect(y.town.beings.length).toBeGreaterThan(name === 'm1' ? 6 : 40);
    for (const b of y.town.beings) {
      if (b.kind.name === 'driver') continue;
      const kind = LETTER_OF[b.kind.name] ?? (b.kind.name as KeptKind);
      expect([b.kind.name, KEEPS[kind][(AGE[name] ?? 0) - 1]]).not.toEqual([b.kind.name, '-']);
    }
  });

  it('stay at home: whoever is tied by its place, the others inside their yard or pen, and none in another', () => {
    // In the forenoon: later the donkeys are led home from their work.
    const y = inTown('m8', AT_HOME_SORTS, { day: MARCH, hour: 9 });
    y.at(10, 1);
    const first = new Map(y.town.beings.map((b) => [b, { x: b.x, y: b.y }]));
    const moved = new Set<Being>();
    let least = 0;
    y.pass(150, () => {
      for (const b of y.town.beings) {
        const from = first.get(b);
        if (!from) continue;
        const far = b.distanceTo(from.x, from.y);
        if (far > 0.1) moved.add(b);
        if (b.company.sort.name === 'pens') {
          const piece = y.town.between.find((p) => y.town.siteOf(p) === b.company.site);
          expect(piece).toBeDefined();
          if (!piece) continue;
          expect(b.x).toBeGreaterThan(piece.x + 0.2);
          expect(b.x).toBeLessThan(piece.x + piece.w - 0.2);
          expect(b.y).toBeGreaterThan(piece.y + 0.2);
          expect(b.y).toBeLessThan(piece.y + piece.h - 0.15);
        } else if (b.company.sort.name === 'stalls' && LOOSE.has(b.kind.name)) {
          const house = b.company.building;
          expect(house?.type).toBe('house');
          if (!house) continue;
          expect(b.x).toBeGreaterThan(house.x);
          expect(b.x).toBeLessThan(house.x + house.w);
          expect(b.y).toBeGreaterThan(house.y);
          expect(b.y).toBeLessThan(house.y + house.h);
        } else expect(far).toBeLessThan(0.05);
        for (const c of b.company.members) if (c !== b) least = Math.min(least, gapBetween(b, c));
      }
    });
    expect(moved.size).toBeGreaterThan(3);
    expect(least).toBeGreaterThan(-0.08);
  });

  it.each(['m1', 'm5', 'm8'] as const)(
    '%s: stand and lie on open floor, never under a roof, and walk where all of them has room',
    (name) => {
      const off = new Set<Being>();
      let [seen, all] = [0, 0];
      let [walks, through] = [0, 0];
      for (const seed of [undefined, 2, 4]) {
        const y = inTown(name, AT_HOME_SORTS, { day: MARCH, ...(seed ? { seed } : {}) });
        y.pass(80, () => {
          for (const b of y.town.beings) {
            if (b.kind.set === 'beasts' && b.door?.yard) {
              if (b.speed > 0.02) walks++;
              if (!onItsFloor(b)) through++;
            }
            const yard = yardOf(y, b);
            if (!yard || !settled(b)) continue;
            seen++;
            // From the shoulders to the tail; the neck of whoever stands at a trough may reach over its rim.
            const [c, s] = [Math.cos(b.heading), Math.sin(b.heading)];
            const reaches =
              b.company.sort.name === 'posts' ||
              (b.step?.do === 'stay' && ['eat', 'drink'].includes(b.step.why));
            for (const at of reaches ? [-0.1, -0.35] : [0.1, -0.1, -0.35]) {
              const [x, z] = [b.x + c * at * b.length - yard.x, b.y + s * at * b.length - yard.y];
              if (!yard.floor.open(x, z)) off.add(b);
            }
          }
        });
        all += y.town.beings.length;
      }
      expect(seen).toBeGreaterThan(name === 'm1' ? 20_000 : 150_000);
      // One in fifty has been pushed aside, or still has its head over the trough at which it has drunk.
      expect(off.size).toBeLessThanOrEqual(all / 50);
      // With ways for its middle only, a third of the steps went through walls, posts and jars.
      expect(walks).toBeGreaterThan(name === 'm1' ? 500 : 2000);
      expect(through / walks).toBeLessThan(0.01);
    },
  );

  it('have places of their own: the same house next door does not show the same beast at the same spot', () => {
    let [pairs, alike] = [0, 0];
    for (const name of ['m5', 'm8'] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const y = inTown(name, AT_HOME_SORTS, { seed });
        const at = y.town.beings.flatMap((b) => {
          const yard = yardOf(y, b);
          return yard ? [{ kind: b.kind.name, floor: yard.floor, x: b.x - yard.x, y: b.y - yard.y, b }] : [];
        });
        at.forEach((one, k) => {
          for (const other of at.slice(k + 1)) {
            // The same floor is the same look of the same house, granary or post.
            if (one.floor !== other.floor || one.kind !== other.kind) continue;
            pairs++;
            const turn = Math.cos(one.b.heading - other.b.heading);
            if (Math.hypot(one.x - other.x, one.y - other.y) < 0.1 && turn > 0.9) alike++;
          }
        });
      }
    }
    expect(pairs).toBeGreaterThan(100);
    expect(alike / pairs).toBeLessThan(0.06);
  });

  it('keep a metre from every open fire, they and their straw', () => {
    let beside = 0;
    for (const name of ['m1', 'm5', 'm8'] as const) {
      const y = inTown(name, AT_HOME_SORTS, { hour: 10 });
      y.pass(60, () => {
        for (const b of y.town.beings) {
          const house = b.company.building;
          if (!house || !settled(b) || b.kind.set !== 'beasts') continue;
          for (const { x, y: at } of y.town.places.fires(house)) {
            const fire = { x, y: at, heading: 0, length: 0, breadth: 0 };
            expect(gapBetween(b, fire), `${b.kind.name} in ${house.type} ${house.id}`).toBeGreaterThan(0.2);
            beside++;
          }
        }
      });
      for (const { x, y: at, size } of y.town.companies.flatMap((c) => c.laid)) {
        for (const house of y.t.state.buildings) {
          if (house.type !== 'house') continue;
          for (const fire of y.town.places.fires(house))
            expect(Math.hypot(fire.x - x, fire.y - at)).toBeGreaterThan(0.2 + 0.1 * size);
        }
      }
    }
    expect(beside).toBeGreaterThan(5000);
  });

  it('lie in other corners in another year, and nobody sees how they come there', () => {
    let away = false;
    const y = inTown('m5', AT_HOME_SORTS, {
      hour: 10,
      view: (t) => (away ? { ...wholeMap(t.state), x1: 0.1, y1: 0.1 } : wholeMap(t.state)),
    });
    const loose = (): Being[] =>
      y.town.beings.filter((b) => b.company.sort.name === 'stalls' && LOOSE.has(b.kind.name));
    const were = new Map(loose().map((b) => [b, { x: b.x, y: b.y }]));
    const last = new Map<Being, { x: number; y: number }>();
    let hops = 0;
    y.t.state.day += 365;
    y.pass(20, () => {
      for (const b of loose()) {
        const from = last.get(b);
        if (from && b.distanceTo(from.x, from.y) > 0.05) hops++;
        last.set(b, { x: b.x, y: b.y });
      }
    });
    expect(hops).toBe(0);
    away = true;
    y.pass(8);
    const elsewhere = loose().filter((b) => {
      const from = were.get(b);
      return !from || b.distanceTo(from.x, from.y) > 0.15;
    });
    expect(elsewhere.length).toBeGreaterThan(loose().length * 0.7);
  });

  it('walk to their new places when somebody looks on while their house is rebuilt: only a new wall pushes them', () => {
    let [walked, pushed] = [0, 0];
    for (const seed of [1, 2, 3]) {
      const y = inTown('m5', AT_HOME_SORTS, { hour: 9, seed });
      y.pass(2);
      const stalls = y.town.beings.filter((b) => b.company.sort.name === 'stalls' && LOOSE.has(b.kind.name));
      const stood = (b: Being) => ({ x: b.x, y: b.y, face: b.heading });
      const last = new Map(stalls.map((b) => [b, stood(b)]));
      for (const house of new Set(stalls.map((b) => b.company.building)))
        if (house && (house.level ?? 1) < 3) house.level = (house.level ?? 1) + 1;
      const ways = new Map<Being, number>();
      y.pass(60, () => {
        for (const b of stalls) {
          const from = last.get(b);
          if (!from || b.leaving || b.gone) continue;
          const far = b.distanceTo(from.x, from.y);
          last.set(b, stood(b));
          if (far < 0.05) ways.set(b, (ways.get(b) ?? 0) + far);
          else {
            const yard = yardOf(y, b) as Yard;
            const holds = yard.floor.holds(from.x - yard.x, from.y - yard.y, from.face, b.length, b.breadth);
            expect(holds && acrossTheYard(yard, b, from, stood(b))).toBeFalsy();
            pushed++;
          }
        }
      });
      walked += [...ways.values()].filter((far) => far > 0.1).length;
    }
    expect(walked).toBeGreaterThan(pushed);
    expect(walked).toBeGreaterThan(20);
  });

  it('eat with their mouths over what is put down for them, and drink over the water', () => {
    const y = inTown('m5', AT_HOME_SORTS);
    y.at(8, 1);
    let [eats, drinks] = [0, 0];
    y.pass(150, () => {
      for (const b of y.town.beings) {
        // Turned to it, with the head down.
        if (!settled(b) || (b.actName !== 'feed' && b.actName !== 'drink')) continue;
        const [mx, mz] = [b.x + Math.cos(b.heading) * b.mouth, b.y + Math.sin(b.heading) * b.mouth];
        const far = (x: number, z: number): number => Math.hypot(mx - x, mz - z);
        const laid = Math.min(9, ...b.company.laid.map((l) => far(l.x, l.y)));
        if (b.actName === 'feed' && (laid < 0.14 || b.company.sort.name !== 'posts')) {
          eats++;
          expect(laid).toBeLessThan(0.14);
        } else {
          drinks++;
          const piece = y.town.between.find((p) => y.town.siteOf(p) === b.company.site);
          const trough = piece && troughOf(piece);
          expect(trough).toBeDefined();
          if (!piece || !trough) continue;
          // The muzzle is over what holds it: 0 in the middle, 1 at the rim.
          const [x, z, rx, rz] = trough;
          const out = Math.hypot((mx - piece.x - x) / rx, (mz - piece.y - z) / rz);
          expect([b.kind.name, piece.name, piece.look, out < 1.1]).toEqual([
            b.kind.name,
            piece.name,
            piece.look,
            true,
          ]);
        }
      }
    });
    expect(eats).toBeGreaterThan(2000);
    expect(drinks).toBeGreaterThan(200);
  });

  it('find water and fodder where the models of the pictures have them', () => {
    const models = readFileSync('art/blender/models/fabric.py', 'utf8').split("@model('");
    /** What stands on the ground there: a box is told by its corner and its size, the others by their middle. */
    const standing = (name: string): Trough[] => {
      const text = models.find((m) => m.startsWith(`${name}'`)) ?? '';
      const told = [...text.matchAll(/\b(trough|bowl|lathe|box)\(([\d., ]+)(\[\([\d.]+)?/g)];
      return told.map(([, what, numbers = '', ring]) => {
        const [x = 0, y = 0, w = 0, d = 0] = numbers.split(',').map(Number);
        if (what === 'trough') return [x, y, w / 2, d / 2];
        if (what === 'box') return [x + w / 2, y + d / 2, w / 2, d / 2];
        const r = what === 'lathe' ? Number(ring?.slice(2)) : w;
        return [x, y, r, r];
      });
    };
    for (const name of ['fab-post', 'fab-pen', 'fab-penSmall', 'fab-penEarly', 'fab-penSmallEarly']) {
      const there = standing(name);
      const { w, variants } = PICTURES[name] ?? { w: 0, variants: 0 };
      expect(variants).toBeGreaterThan(1);
      for (let look = 0; look < variants; look++) {
        const [x, y, rx, ry] = troughOf({ name, look }) ?? [9, 9, 9, 9];
        // The second of the old pens is the first the other way round.
        const as = name === 'fab-penEarly' && look === 1 ? w - x : x;
        const off = there.map((t) => Math.max(...[as, y, rx, ry].map((n, k) => Math.abs(n - (t[k] ?? 9)))));
        expect([name, look, Math.min(9, ...off) < 0.01]).toEqual([name, look, true]);
      }
    }
  });

  it('are tied where they stand, unless they go about, and nobody takes rope and peg along on a walk', () => {
    const y = inTown('m8', AT_HOME_SORTS, { hour: 15 });
    y.at(16, 1);
    const [tied, loose] = [new Set<string>(), new Set<string>()];
    const see = (): void => {
      for (const b of y.town.beings) {
        const walks = b.step?.do !== 'stay';
        const roped = b.tool?.name.startsWith('tether') ?? false;
        expect([b.kind.name, b.tied, roped]).toEqual([b.kind.name, b.tied, b.tied]);
        if (walks) expect([b.kind.name, b.tied]).toEqual([b.kind.name, false]);
        else if (b.kind.set === 'beasts' && b.door) {
          const goesAbout = LOOSE.has(b.kind.name) || b.company.sort.name === 'pens';
          expect([b.kind.name, b.company.sort.name, b.tied]).toEqual([
            b.kind.name,
            b.company.sort.name,
            !goesAbout,
          ]);
          (goesAbout ? loose : tied).add(b.kind.name);
        } else expect([b.kind.name, b.tied]).toEqual([b.kind.name, false]);
      }
    };
    y.pass(60, see);
    // And those that are led home from their work.
    const led = y.town.beings.filter((b) => b.tied && b.doorOf?.type === 'granary');
    expect(led.length).toBeGreaterThan(1);
    y.at(18, 5);
    y.pass(60, see);
    expect(led.filter((b) => b.tied && b.doorOf?.type === 'granary')).toEqual([]);
    expect([...tied]).toEqual(expect.arrayContaining(['ox', 'donkey']));
    expect(loose.size).toBeGreaterThan(1);
  });

  it('wait at the granary by day, and are led home in the evening', () => {
    const y = inTown('m5', AT_HOME_SORTS, { hour: 9 });
    const all = (kind: string): Being[] =>
      y.town.beings.filter((b) => b.kind.name === kind && b.company.building?.type === 'granary');
    const waiting = (kind: string): number =>
      all(kind).filter((b) => b.doorOf?.type === 'granary' && !b.hidden).length;
    const [donkeys, men] = [waiting('donkey'), waiting('driver')];
    expect(donkeys).toBeGreaterThan(3);
    // One donkey at each granary, and with each a man.
    expect(men).toBe(donkeys);
    y.at(18, 20);
    // The man walks close behind his donkey.
    let [seen, near] = [0, 0];
    y.pass(60, () => {
      for (const man of all('driver')) {
        const donkey = man.company.members.find((m) => m.kind.name === 'donkey' && !m.gone && !m.hidden);
        if (!donkey || man.hidden || man.door || donkey.door) continue;
        seen++;
        if (man.distanceTo(donkey.x, donkey.y) < 1.2) near++;
      }
    });
    expect(seen).toBeGreaterThan(1000);
    expect(near / seen).toBeGreaterThan(0.9);
    y.pass(120);
    expect([waiting('donkey'), waiting('driver')]).toEqual([0, 0]);
    y.at(23, 5);
    expect([waiting('donkey'), waiting('driver')]).toEqual([0, 0]);
    // The same ones again, from the houses round about.
    y.at(8, 200);
    expect([waiting('donkey'), waiting('driver')]).toEqual([donkeys, men]);
  });

  it('are nearly all sheep in the first villages: one goat to twenty of them', () => {
    let [goats, sheep] = [0, 0];
    for (let seed = 1; seed <= 40; seed++) {
      const { town } = inTown('m1', AT_HOME_SORTS, { seed, day: 100 });
      goats += town.beings.filter((b) => b.kind.name === 'goat').length;
      sheep += town.beings.filter((b) => b.kind.name === 'sheep').length;
    }
    expect(sheep).toBeGreaterThan(150);
    expect(goats).toBeGreaterThan(0);
    expect(goats / sheep).toBeLessThan(0.12);
  });

  it('chew, feed and look about by day, and lie at night', () => {
    const y = inTown('m5', AT_HOME_SORTS);
    const acts = (): Set<string> => new Set(y.town.beings.map((b) => b.actName));
    y.at(8, 40);
    const day = new Set<string>();
    y.pass(60, () => {
      for (const act of acts()) day.add(act);
    });
    for (const act of ['chew', 'feed', 'stand', 'alert', 'shake']) expect(day).toContain(act);
    // They drink seldom, but in four minutes several of them do, each for a few seconds.
    const drinks = new Map<number, number>();
    y.pass(240, () => {
      for (const b of y.town.beings)
        if (b.actName === 'drink') drinks.set(b.who, (drinks.get(b.who) ?? 0) + 1 / 30);
    });
    expect([...drinks.values()].filter((seconds) => seconds > 2).length).toBeGreaterThan(3);
    y.at(1, 60);
    const lying = y.town.beings.filter((b) => ['chew', 'sleep', 'lie', 'down'].includes(b.actName));
    // Donkeys sleep on their feet, and some are still on the way home, with their man behind them.
    const others = y.town.beings.filter((b) => b.kind.name !== 'donkey' && b.kind.name !== 'driver');
    expect(lying.length).toBeGreaterThan(others.length * 0.95);
  });

  it('keeps no pig near a temple, and pigs in a village without one', () => {
    const beside = (t: TestTown): void => {
      for (const b of t.state.buildings.filter((h) => h.type === 'house'))
        setBuilding(t, 'shrine', b.x + b.w, b.y, { w: 1, h: 1 });
    };
    const pigs = (temple: boolean): number => {
      let all = 0;
      // One village has few yards: several villages of the same plan.
      for (let seed = 1; seed <= 12; seed++) {
        const y = inTown('m1', AT_HOME_SORTS, temple ? { seed, before: beside } : { seed });
        all += y.town.beings.filter((b) => b.kind.name === 'pig').length;
      }
      return all;
    };
    expect(pigs(false)).toBeGreaterThan(3);
    expect(pigs(true)).toBe(0);
  });

  it('grow fewer in a hungry year, those of the small people first, and are many again when the next has gone by', () => {
    const sorts = [...AT_HOME_SORTS, DOGS];
    /** Who is at home where, after so many days without food in this year and in the one before. */
    const yardsAfter = (hungry: number, before: number, day = MARCH): Map<string, number> => {
      const y = inTown('m5', sorts, {
        day,
        hour: 6,
        before: ({ state }) => {
          state.stats.hungerDaysThisYear = hungry;
          for (const year of state.stats.years) year.hungerDays = before;
        },
      });
      const out = new Map<string, number>();
      for (const { company, kind } of y.town.beings) {
        const key = `${company.sort.name} ${company.site} ${kind.name}`;
        out.set(key, (out.get(key) ?? 0) + 1);
      }
      return out;
    };
    const all = (of: Map<string, number>): number => [...of.values()].reduce((a, b) => a + b, 0);
    const [full, thin, bare] = [yardsAfter(0, 0), yardsAfter(15, 0), yardsAfter(60, 0)];
    expect(all(full)).toBeGreaterThan(60);
    expect(all(thin)).toBeLessThan(all(full));
    expect(all(bare)).toBeLessThan(all(full) * 0.6);
    expect(all(bare)).toBeGreaterThan(all(full) * 0.15);
    // The same ones as before, only not all of them; and the hounds of the great have lost nothing.
    for (const [key, n] of bare) expect([key, n <= (full.get(key) ?? 0)]).toEqual([key, true]);
    for (const [key, n] of full) if (key.endsWith(' hound')) expect([key, bare.get(key)]).toEqual([key, n]);
    // A lean year is felt into the next one, less and less.
    expect(all(yardsAfter(0, 60, 20))).toBeLessThan(all(full) * 0.6);
    expect(all(yardsAfter(0, 60, 355))).toBeGreaterThan(all(full) * 0.8);
  });

  it('have the shade of the trees between the houses and along the river, and walk under them', () => {
    const y = inTown('m8', []);
    const { land, places, between } = y.town;
    const trees = between.filter((p) => p.name.startsWith('tree-'));
    expect(trees.filter((p) => p.of === 0).length).toBeGreaterThan(20);
    expect(trees.filter((p) => p.of !== 0).length).toBeGreaterThan(0);
    for (const { x, y: row, name } of trees) {
      const i = row * land.w + x;
      expect(land.ground[i], `${name} at ${x},${row}`).toBe(G.Trees);
      expect(places.fits('shade', i), `${name} at ${x},${row}`).toBe(true);
    }
  });

  it('are taken in when a house is built over their pen', () => {
    const y = inTown('m5', AT_HOME_SORTS);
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
