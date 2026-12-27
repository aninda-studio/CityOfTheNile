// SPDX-License-Identifier: GPL-3.0-or-later
//
// The herds of the pastures against docs/research/life/animals-kept.md: which beasts in which age, how each
// kind walks, when they rest and drink, and that all are home before dark.
import { describe, expect, it } from 'vitest';
import { HERDS, Herd, STOCK } from '../../../src/life/beasts/herd';
import type { Being } from '../../../src/life/being';
import { addHerds } from './report';
import { lifeOf, openTown, type TownName, wholeMap } from './towns';

const JANUARY = 200;
const MARCH = 262;
const MAY = 320;
const SEPTEMBER = 80;

/** A town with eight pastures, opened before the day begins, and the first herd of cattle in it, or the first flock. */
function herdOf(name: TownName, cattle: boolean, day: number) {
  const t = openTown(name);
  t.state.day += day - (t.state.day % 365);
  addHerds(t, 8);
  const life = lifeOf([HERDS], 4);
  const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
  look(0);
  const herds = life.town.companies.filter((c): c is Herd => c instanceof Herd);
  const herd = herds.find((h) => h.ofCattle === cattle && h.members.length > 4) as Herd;
  let hour = -1;
  const pass = (seconds: number, seen?: () => void): void => {
    for (let s = 0; s < seconds; s += 1 / 30) {
      if (hour >= 0) for (const h of herds) h.clock.hour = hour;
      look(1 / 30);
      seen?.();
    }
  };
  return {
    life,
    herd,
    herds,
    pass,
    at(h: number, seconds = 1): void {
      hour = h;
      pass(seconds);
    },
    of: (...roles: string[]): Being[] => herd.members.filter((m) => roles.includes(m.role) && !m.leaving),
  };
}

const middle = (list: readonly Being[]): { x: number; y: number } => ({
  x: list.reduce((sum, m) => sum + m.x, 0) / list.length,
  y: list.reduce((sum, m) => sum + m.y, 0) / list.length,
});

describe('what the pastures keep', () => {
  it('follows the sheet of evidence: sheep lead in the first villages, goats at Nekhen and later', () => {
    expect(STOCK).toHaveLength(8);
    const [first, second] = STOCK as unknown as [(typeof STOCK)[0], (typeof STOCK)[0]];
    expect((first.flock.sheep ?? 0) / (first.flock.goat ?? 1)).toBeGreaterThanOrEqual(12);
    expect(second.flock.goat).toBe(2 * (second.flock.sheep ?? 0));
    // Nobody keeps donkeys in the first age, and hardly anybody in the second.
    expect(first.herd.donkey ?? 0).toBe(0);
    expect(second.herd.donkey ?? 0).toBe(0);
    for (const { herd, flock } of STOCK) {
      const cattle = (herd.cow ?? 0) + (herd.ox ?? 0);
      expect(cattle).toBeGreaterThanOrEqual(3);
      expect(cattle).toBeLessThanOrEqual(20);
      expect((flock.sheep ?? 0) + (flock.goat ?? 0)).toBeGreaterThanOrEqual(5);
    }
  });

  it('has lambs and kids from January to May only', () => {
    const spring = herdOf('m5', false, MARCH);
    expect(spring.of('lamb').length).toBeGreaterThan(1);
    expect(spring.of('kid').length).toBeGreaterThan(1);
    const autumn = herdOf('m5', false, 140);
    expect(autumn.of('lamb', 'kid')).toHaveLength(0);
  });

  it('keeps cattle in some, sheep and goats in others, and never both in one', () => {
    const { herds } = herdOf('m5', true, MARCH);
    expect(herds.some((h) => h.ofCattle)).toBe(true);
    expect(herds.some((h) => !h.ofCattle)).toBe(true);
    for (const h of herds) {
      const roles = new Set(h.members.map((m) => m.role));
      expect(roles.has('cow') && roles.has('sheep')).toBe(false);
    }
  });
});

describe('a herd on its way', () => {
  it('leaves at first light with the herdsman behind the last', () => {
    const w = herdOf('m5', true, JANUARY);
    w.at(4, 5);
    expect(w.of('cow', 'ox').every((m) => m.door !== null)).toBe(true);
    w.at(6);
    let behind = 0;
    let looks = 0;
    // The gate is wide enough for one: the last of them is out after half a minute.
    w.pass(75, () => {
      const man = w.of('herdsman')[0] as Being;
      const { place } = w.herd;
      if (!place || man.step?.why !== 'drive') return;
      const under = w.of('cow', 'ox').filter((m) => m.step?.why === 'graze' && m.step.do !== 'stay');
      if (under.length < 3) return;
      looks++;
      const far = man.distanceTo(place.x, place.y);
      const ahead = under.filter((m) => m.distanceTo(place.x, place.y) < far + 0.3).length;
      if (ahead >= under.length - 1) behind++;
    });
    expect(looks).toBeGreaterThan(60);
    expect(behind / looks).toBeGreaterThan(0.8);
  });

  it('goes two and two in file, not in a heap', () => {
    const w = herdOf('m5', true, JANUARY);
    w.at(4, 2);
    w.at(6);
    let long = 0;
    // Half a minute until all are out before the gate, and then the road.
    w.pass(75, () => {
      const under = w
        .of('cow', 'ox')
        .filter((m) => m.step?.why === 'graze' && m.step.do !== 'stay' && !m.door);
      if (under.length < 5) return;
      const c = middle(under);
      long = Math.max(long, ...under.map((m) => m.distanceTo(c.x, c.y)));
    });
    // Eight or nine beasts in pairs are four or five lengths of 0.6 tiles.
    expect(long).toBeGreaterThan(0.9);
    expect(long).toBeLessThan(6);
  });

  it('has each calf at its mother’s side', () => {
    const w = herdOf('m5', true, MARCH);
    w.at(4, 2);
    // Out of the gate they come one after another; on the road the calf has caught up.
    w.at(6, 45);
    let near = 0;
    let looks = 0;
    w.pass(20, () => {
      for (const calf of w.of('calf')) {
        const cow = w.herd.member('cow', calf.n) ?? w.herd.member('cow');
        if (!cow || calf.door || cow.door || cow.speed < 0.1) continue;
        looks++;
        if (calf.distanceTo(cow.x, cow.y) < 1.3) near++;
      }
    });
    expect(looks).toBeGreaterThan(100);
    expect(near / looks).toBeGreaterThan(0.75);
  });

  it('is one lump when it is of sheep', () => {
    const w = herdOf('m1', false, JANUARY);
    w.at(4, 2);
    // They come out two and two, and set out when all are there.
    w.at(6, 30);
    let close = 0;
    let looks = 0;
    w.pass(25, () => {
      const under = w.of('sheep').filter((m) => m.step?.do === 'follow' && !m.door && m.speed > 0.05);
      if (under.length < 6) return;
      const c = middle(under);
      const mean = under.reduce((sum, m) => sum + m.distanceTo(c.x, c.y), 0) / under.length;
      looks++;
      if (mean < 1.1) close++;
    });
    expect(looks).toBeGreaterThan(30);
    expect(close / looks).toBeGreaterThan(0.7);
  });
});

describe('the day of a herd', () => {
  it('grazes almost on the spot', () => {
    const w = herdOf('m5', true, JANUARY);
    w.at(8, 150);
    const them = w.herds
      .filter((h) => h.settled)
      .flatMap((h) => h.members.filter((m) => ['cow', 'ox', 'sheep'].includes(m.role)));
    expect(them.length).toBeGreaterThan(60);
    let way = 0;
    let last = them.map(({ x, y }) => ({ x, y }));
    w.pass(120, () => {
      for (const [k, m] of them.entries()) way += m.distanceTo(last[k]?.x ?? m.x, last[k]?.y ?? m.y);
      last = them.map(({ x, y }) => ({ x, y }));
    });
    // 0.1 m/s by the sheet: a tile and a third in a minute, on the average of them all.
    const each = way / them.length / 2;
    expect(each).toBeGreaterThan(0.8);
    expect(each).toBeLessThan(1.9);
  });

  it('lies chewing at noon in the hot months, most of it', () => {
    const w = herdOf('m5', true, MAY);
    w.at(12.6, 90);
    expect(w.herd.stage).toBe('rest');
    const lies = w.of('cow', 'ox').filter((m) => m.actName === 'chew' || m.actName === 'lie');
    expect(lies.length).toBeGreaterThanOrEqual(w.of('cow', 'ox').length / 2);
  });

  it('is in its pen before sunset, and the herdsman with it', () => {
    const w = herdOf('m5', true, JANUARY);
    w.at(10, 40);
    w.at(17.5, 90);
    expect(w.of('cow', 'ox', 'calf', 'donkey').every((m) => m.door !== null || m.hidden)).toBe(true);
    expect((w.of('herdsman')[0] as Being).hidden).toBe(true);
  });

  it('leaves none outside at night, in no herd of the town', () => {
    const w = herdOf('m5', true, MARCH);
    const out = (h: Herd): string[] =>
      h.members.filter((m) => m.role !== 'dog' && !m.leaving && !m.door && !m.hidden).map((m) => m.role);
    w.at(10, 60);
    expect(w.herds.filter((h) => out(h).length > 4).length).toBeGreaterThan(6);
    w.at(17.5, 200);
    expect(w.herds.map(out)).toEqual(w.herds.map(() => []));
  });

  it('comes to its place with all its beasts, also where the ways round the village are equally long', () => {
    const w = herdOf('m5', true, SEPTEMBER);
    w.at(4, 2);
    w.at(8, 170);
    let late = 0;
    let all = 0;
    for (const { place, members, stage } of w.herds) {
      expect(stage).toBe('high');
      for (const m of members) {
        if (m.role === 'dog' || m.leaving || !place) continue;
        all++;
        if (m.door || m.distanceTo(place.x, place.y) > 5) late++;
      }
    }
    expect(all).toBeGreaterThan(80);
    expect(late).toBe(0);
  });

  it('stands on high ground while the river is up', () => {
    const w = herdOf('flood', true, SEPTEMBER);
    w.at(9, 60);
    expect(w.herd.stage).toBe('high');
    const { land } = w.life.town;
    for (const m of w.of('cow', 'ox')) expect(land.depthAt(m.x, m.y)).toBeLessThan(0.05);
  });
});
