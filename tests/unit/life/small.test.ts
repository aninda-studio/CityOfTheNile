// SPDX-License-Identifier: GPL-3.0-or-later
//
// The small creatures and the signs of life in the water, against their cards in docs/research/life/animals-wild.md
// and small-life.md: who is about at which hour and time of the year; that a lizard dashes and stops dead; that
// each of them is down its hole when somebody comes; that the cobra rears first and then slips away; that a mullet
// leaps on still water only, as high and as far as the pull of the earth lets it; and that nothing shows itself
// where there is no water.
import { describe, expect, it } from 'vitest';
import { on } from '../../../src/life/beasts/presence';
import { PROWLERS } from '../../../src/life/beasts/prowl';
import { SKY } from '../../../src/life/beasts/sky';
import { SMALL } from '../../../src/life/beasts/small';
import { type Shoal, WATERS } from '../../../src/life/beasts/waters';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import type { LifeView } from '../../../src/life/index';
import { go, type Point, type Row, stay } from '../../../src/life/steps';
import { type InTown, inTown, riverAt } from './in-town';
import { watch } from './one-company';
import type { TestTown, TownName } from './towns';
import { Checks } from './watch';

/** Metres in tiles. */
const m = (metres: number): number => metres / 4.6;

/** One looks from near by at the houses of a town, opened at an hour; the window can be moved. */
function closeUp(name: TownName, sorts: readonly CompanyKind[], day: number, hour?: number) {
  const at = { x0: 0, y0: 0, x1: 16, y1: 11, tile: 200 };
  const w = inTown(name, sorts, { day, hour, view: () => at });
  const lookAt = (x: number, y: number): LifeView =>
    Object.assign(at, { x0: x - 8, x1: x + 8, y0: y - 5.5, y1: y + 5.5 });
  const houses = w.town.buildings('house');
  const home = houses[Math.floor(houses.length / 2)];
  if (home) lookAt(home.x + 1, home.y + 1);
  w.pass(2);
  return { ...w, window: at, lookAt };
}

const sortOf = (list: readonly CompanyKind[], name: string): CompanyKind => {
  const sort = list.find((s) => s.name === name);
  if (!sort) throw new Error(`no ${name}`);
  return sort;
};

/** Somebody who stands wherever the test puts him. */
class Passer extends Company {
  override muster(): void {
    this.keep('man', 'man', 1);
  }
  override arrive(me: Being): void {
    me.x = -5;
    me.y = -5;
  }
  override *live(): Row {
    yield stay('stand', 1000, 'stand');
  }
}
const PASSER: CompanyKind = {
  name: 'passer',
  sites: () => [1],
  found: (town, site, sort) => new Passer(town, site, sort),
};
const passer = (w: Pick<InTown, 'town'>): Being =>
  w.town.beings.find((b) => b.company.sort === PASSER) as Being;

/** How far from somebody a man has to stand who only stands about, for them to look up (0), to go (1), to flee (2). */
function near(one: Being, how: 0 | 1 | 2): number {
  const { shy } = one.kind;
  const least = shy[how + 1] ?? 0;
  return (least + (shy[how] - least) * 0.6) * 0.5 * (1.4 - 0.8 * one.temper.bold);
}

const kindsOf = (w: Pick<InTown, 'town'>, kind: string): Being[] =>
  w.town.beings.filter((b) => b.kind.name === kind);

/** The hours at which somebody of a kind shows itself. */
function hoursOf(w: InTown, kind: string, hours: readonly number[]): number[] {
  return hours.filter((hour) => {
    w.at(hour, 15);
    let seen = 0;
    w.pass(40, () => {
      seen += kindsOf(w, kind).filter((b) => !b.holed).length;
    });
    return seen > 0;
  });
}

const SPRING = on(5, 10);
const MIDWINTER = on(1, 5);

describe('who lives in the walls and in the grass', () => {
  it('nobody tells them when one looks from afar, and from near by they are where one looks', () => {
    const far = inTown('m5', SMALL, { day: SPRING });
    far.at(9, 5);
    expect(far.town.beings.length).toBe(0);

    const w = closeUp('m5', SMALL, SPRING);
    w.at(9, 20);
    expect(kindsOf(w, 'lizard').length).toBeGreaterThan(4);
    expect(kindsOf(w, 'lizard').length).toBeLessThanOrEqual(9);
    const inWindow = (b: Being): boolean =>
      b.x > w.window.x0 - 3 && b.x < w.window.x1 + 3 && b.y > w.window.y0 - 3 && b.y < w.window.y1 + 3;
    for (const b of w.town.beings) expect(inWindow(b)).toBe(true);
    // One turns to the other end of the town: soon there are others there, and nobody has run after the eye.
    const { w: width, h: height } = w.town.land;
    w.lookAt(width - 10, height - 8);
    let moved = 0;
    const were = new Map(w.town.beings.map((b) => [b, { x: b.x, y: b.y, holed: b.holed }]));
    w.pass(6, () => {
      for (const b of w.town.beings) {
        const was = were.get(b);
        if (was && !b.holed && !was.holed && Math.hypot(b.x - was.x, b.y - was.y) > 0.3) moved++;
        were.set(b, { x: b.x, y: b.y, holed: b.holed });
      }
    });
    expect(moved).toBe(0);
    for (const b of w.town.beings) expect(inWindow(b)).toBe(true);
  });

  it('lizards in the cool hours of summer and at noon in winter, field rats all day, mice only by night', () => {
    const hours = [1, 5.5, 9, 13, 17, 20, 22];
    const summer = closeUp('m5', SMALL, SPRING);
    expect(hoursOf(summer, 'lizard', hours)).toEqual([9, 17]);
    expect(hoursOf(summer, 'rat', hours)).toEqual([5.5, 9, 13, 17, 20]);
    expect(hoursOf(summer, 'mouse', hours)).toEqual([1, 20, 22]);
    const winter = closeUp('m5', SMALL, MIDWINTER);
    expect(hoursOf(winter, 'lizard', hours)).toEqual([13]);
    expect(kindsOf(winter, 'lizard').length).toBeLessThan(kindsOf(summer, 'lizard').length / 2);
  });

  it('a lizard dashes one to three metres and stops dead, and is never far from its hole', () => {
    const w = closeUp('m8', [sortOf(SMALL, 'lizards-near')], SPRING);
    w.at(9, 5);
    const runs: number[] = [];
    const still: number[] = [];
    const since = new Map<Being, { runs: boolean; far: number; time: number; x: number; y: number }>();
    const homes = new Map<Being, Point[]>();
    w.pass(120, () => {
      for (const b of w.town.beings) {
        const was = since.get(b) ?? { runs: false, far: 0, time: 0, x: b.x, y: b.y };
        const now = b.speed > 0.03;
        if (now !== was.runs) {
          if (was.runs) runs.push(was.far);
          else still.push(was.time);
          Object.assign(was, { runs: now, far: 0, time: 0 });
        }
        was.far += Math.hypot(b.x - was.x, b.y - was.y);
        was.time += 1 / 30;
        Object.assign(was, { x: b.x, y: b.y });
        since.set(b, was);
        if (b.holed) homes.set(b, [...(homes.get(b) ?? []), { x: b.x, y: b.y }]);
        for (const at of homes.get(b)?.slice(-1) ?? []) expect(b.distanceTo(at.x, at.y)).toBeLessThan(2.4);
      }
    });
    expect(runs.length).toBeGreaterThan(30);
    expect(Math.max(...runs)).toBeLessThan(m(3) + 0.12);
    const middle = [...still].sort((a, b) => a - b)[Math.floor(still.length / 2)] ?? 0;
    expect(middle).toBeGreaterThan(0.4);
  });

  it('whoever comes sees each of them vanish down its hole, and not come up again at once', () => {
    for (const [kind, hour] of [
      ['lizard', 9],
      ['rat', 17],
      ['mouse', 23],
    ] as const) {
      const w = closeUp('m5', [sortOf(SMALL, `${kind}s-near`), PASSER], SPRING);
      w.at(hour, 5);
      let tried = 0;
      for (let k = 0; k < 200 && tried < 6; k++) {
        w.pass(1);
        const one = kindsOf(w, kind).find((b) => b.seen && !b.holed && b.step?.do === 'stay');
        const man = passer(w);
        if (!one) continue;
        tried++;
        man.x = one.x + near(one, 2);
        man.y = one.y;
        w.pass(3.5);
        expect(one.holed, `${kind} ${one.actName} ${one.step?.why}`).toBe(true);
        man.x = -5;
        w.pass(4);
        expect(one.holed).toBe(true);
        w.pass(20);
      }
      expect(tried).toBe(6);
    }
  });

  it('a lizard takes another crack when he who comes stands before its own', () => {
    const w = closeUp('m5', [sortOf(SMALL, 'lizards-near'), PASSER], SPRING);
    w.at(9, 5);
    const man = passer(w);
    /** Where each of them went in last. */
    const holes = new Map<Being, { x: number; y: number }>();
    let tried = 0;
    let elsewhere = 0;
    for (let k = 0; k < 6000 && tried < 6; k++) {
      w.pass(1, () => {
        for (const one of kindsOf(w, 'lizard')) if (one.holed) holes.set(one, { x: one.x, y: one.y });
      });
      const one = kindsOf(w, 'lizard').find((b) => {
        const hole = holes.get(b);
        if (!hole || !b.seen || b.holed || b.step?.do !== 'stay') return false;
        // So far from its hole that somebody fits between, and near enough to him to be frightened.
        const far = b.distanceTo(hole.x, hole.y);
        return far > 0.25 && far - 0.12 < near(b, 2);
      });
      const hole = one && holes.get(one);
      if (!one || !hole) continue;
      tried++;
      // Between it and its hole, a step before that.
      const far = one.distanceTo(hole.x, hole.y);
      man.x = hole.x + ((one.x - hole.x) / far) * 0.12;
      man.y = hole.y + ((one.y - hole.y) / far) * 0.12;
      let nearest = 9;
      w.pass(3, () => {
        if (!one.holed) nearest = Math.min(nearest, one.distanceTo(man.x, man.y));
      });
      expect(one.holed, `${one.step?.why}`).toBe(true);
      if (one.distanceTo(hole.x, hole.y) > 0.15 && nearest > 0.06) elsewhere++;
      man.x = -5;
      w.pass(20);
    }
    expect(tried).toBe(6);
    expect(elsewhere).toBeGreaterThanOrEqual(4);
  });

  it('a rat goes to and fro between two holes of its own', () => {
    const w = closeUp('m8', [sortOf(SMALL, 'rats-near')], SPRING);
    w.at(6, 5);
    const holes = new Map<Being, Set<string>>();
    w.pass(240, () => {
      for (const b of w.town.beings) {
        if (!b.holed || b.speed > 0) continue;
        const at = `${Math.round(b.x * 4)}/${Math.round(b.y * 4)}`;
        holes.set(b, (holes.get(b) ?? new Set()).add(at));
      }
    });
    expect(holes.size).toBeGreaterThan(1);
    const two = [...holes.values()].filter((set) => set.size === 2 || set.size === 3).length;
    expect(two / holes.size).toBeGreaterThan(0.6);
  });

  it('nothing about them is absurd', () => {
    for (const name of ['m1', 'm5', 'm8'] as const) {
      // At noon in summer: the lizards shun the heat, the mice wait for the night, the rats are in no hurry.
      const w = closeUp(name, SMALL, SPRING, 12.5);
      const checks = new Checks(w.life);
      for (const b of w.town.beings) expect(b.holed).toBe(true);
      for (const hour of [7.5, 17.5, 22]) {
        w.at(hour, 0);
        w.pass(60, () => checks.look(1 / 30));
      }
      expect(checks.watched).toBeGreaterThan(1000);
      expect(checks.examples).toEqual([]);
    }
  });
});

describe('the hedgehog and the cobra', () => {
  const sortFor = (kind: string): CompanyKind => sortOf(PROWLERS, `prowl-${kind}`);

  it('are about in the warm part of the year only', () => {
    for (const [kind, there, gone] of [
      ['hedgehog', on(5, 1), on(1, 15)],
      ['cobra', on(4, 1), on(12, 1)],
    ] as const) {
      const found = (day: number): number => {
        let n = 0;
        for (let seed = 1; seed < 25; seed++)
          n += inTown('m5', [sortFor(kind)], { seed, day }).town.companies.length;
        return n;
      };
      expect(found(there)).toBeGreaterThan(0);
      expect(found(gone)).toBe(0);
    }
  });

  it('a hedgehog trots by night with its nose down', () => {
    const w = watch(sortFor('hedgehog'), 'm5', on(5, 1));
    w.at(12, 200);
    const one = w.beasts[0] as Being;
    expect(one.holed).toBe(true);
    const acts = new Set<string>();
    let way = 0;
    let last = { x: one.x, y: one.y };
    w.at(22, 5);
    w.pass(90, () => {
      acts.add(one.actName);
      way += Math.hypot(one.x - last.x, one.y - last.y);
      last = { x: one.x, y: one.y };
    });
    expect(acts).toContain('walk');
    expect(acts.has('sniff') || acts.has('eat')).toBe(true);
    expect(way).toBeGreaterThan(4);
  });

  it('and rolls up before somebody who walks up to it can tread on it, whatever it was about', () => {
    for (let k = 0; k < 6; k++) {
      const w = watch(sortFor('hedgehog'), 'm5', on(5, 1 + k * 6));
      w.at(22, 8 + k * 5);
      const one = w.beasts[0] as Being;
      expect(one.holed).toBe(false);
      const { man } = w;
      man.x = one.x + 1.2 * Math.cos(k);
      man.y = one.y + 1.2 * Math.sin(k);
      let nearest = 9;
      for (let s = 0; s < 60 && one.actName !== 'curl'; s++) {
        // To where it is now: it trots on as long as it has not noticed him.
        const to = go({ x: one.x, y: one.y }, 'stroll', { near: 0.05 });
        w.life.town.interrupt(man, [to][Symbol.iterator]() as unknown as Row);
        w.pass(0.25);
        nearest = Math.min(nearest, one.distanceTo(man.x, man.y));
      }
      expect(one.actName).toBe('curl');
      expect(nearest).toBeGreaterThan(0.06);
      const at = { x: one.x, y: one.y };
      w.pass(4);
      expect(one.distanceTo(at.x, at.y)).toBeLessThan(0.05);
    }
  });

  it('a cobra rears and faces whoever comes, and slips away when he comes nearer still', () => {
    let reared = 0;
    for (let k = 0; k < 4; k++) {
      const w = watch(sortFor('cobra'), 'm5', on(4, 10 + k * 5));
      w.at(8, 40);
      const one = w.beasts[0] as Being;
      expect(one.holed).toBe(false);
      const { man } = w;
      man.x = one.x - near(one, 0);
      man.y = one.y;
      w.pass(2.5);
      if (one.actName === 'alert') reared++;
      const face = Math.atan2(man.y - one.y, man.x - one.x);
      expect(Math.cos(one.heading - face)).toBeGreaterThan(0.6);
      const flee = near(one, 2);
      man.x = one.x - flee;
      man.y = one.y;
      const from = { x: man.x, y: man.y };
      w.pass(12);
      expect(one.distanceTo(from.x, from.y)).toBeGreaterThan(flee * 3);
    }
    expect(reared).toBeGreaterThan(2);
  });
});

describe('bats', () => {
  const sorts = ['bats-air', 'housebats-air'].map((name) => sortOf(SKY, name));

  it('fly by night and at dusk; by day nobody sees one', () => {
    const w = inTown('m5', sorts, { day: SPRING });
    w.at(12, 150);
    expect(w.town.beings.length).toBeGreaterThan(5);
    for (const b of w.town.beings) expect(b.air).toBe(false);
    for (const b of w.town.beings) expect(b.actName).toBe('under');
    w.at(19, 12);
    const flying = w.town.beings.filter((b) => b.air).length;
    expect(flying / w.town.beings.length).toBeGreaterThan(0.4);
    let low = 0;
    let all = 0;
    w.pass(60, () => {
      for (const b of w.town.beings) {
        if (!b.air || b.kind.name !== 'housebat') continue;
        all++;
        if (b.z < 2) low++;
      }
    });
    expect(low / all).toBeGreaterThan(0.9);
    w.at(7, 90);
    for (const b of w.town.beings) expect(b.air).toBe(false);
  });

  it('the fruit bats go to the trees', () => {
    const w = inTown('m8', [sorts[0] as CompanyKind], { day: SPRING });
    w.at(20, 40);
    let near = 0;
    let all = 0;
    const { town } = w;
    w.pass(120, () => {
      for (const b of town.beings) {
        if (b.step?.why !== 'eat' || b.air) continue;
        all++;
        if (town.places.near('tree', b.x, b.y, b.dice, { reach: 1.2 })) near++;
      }
    });
    expect(all).toBeGreaterThan(100);
    expect(near / all).toBeGreaterThan(0.95);
  });
});

describe('signs of life in the water', () => {
  const [signs, mullets] = WATERS as [CompanyKind, CompanyKind];

  /** Every mark that is left on the water in so many seconds of an hour, with the depth there. */
  function marks(name: TownName, day: number, hour: number, seconds: number, before?: (t: TestTown) => void) {
    const w = inTown(name, [signs], { day, before });
    w.at(hour, 1);
    const out: { kind: string; depth: number; size: number }[] = [];
    const { traces, land } = w.town;
    const add = traces.add.bind(traces);
    traces.add = (kind, x, y, size, ...rest) => {
      out.push({ kind, size, depth: land.depthAt(x, y) });
      add(kind, x, y, size, ...rest);
    };
    w.pass(seconds);
    return out;
  }

  it('show themselves on water only, and not too often', () => {
    // On the first of September the river fills its bed, and stands on the lowest fields.
    for (const name of ['m1', 'm5', 'flood'] as const) {
      const all = marks(name, on(9, 1), 12, 60, name === 'flood' ? undefined : riverAt(15));
      expect(all.length).toBeGreaterThan(20);
      for (const mark of all) expect(mark.depth).toBeGreaterThan(0);
      expect(all.filter((mark) => mark.size > 0.06).length / 60).toBeLessThan(14);
    }
  });

  it('small mouths prick the warm pools of the flood, and those of no other season', () => {
    const pricks = (day: number, hour: number): number =>
      marks('flood', day, hour, 40).filter((mark) => mark.kind === 'ring' && mark.size < 0.04).length;
    expect(pricks(on(9, 1), 12)).toBeGreaterThan(30);
    expect(pricks(on(9, 1), 23)).toBe(0);
    expect(pricks(on(5, 1), 12)).toBe(0);
  });

  it('a mullet leaps early and late on a calm day, a metre high and three or four metres far', () => {
    const w = watch(mullets, 'm5', on(4, 10));
    const { town } = w.life;
    const shoal = w.company as Shoal;
    town.windMean = 0.5;
    const calm = (): void => {
      town.windMean = 0.5;
      town.weather.rain = 0;
    };
    w.at(12, 5);
    w.pass(40, calm);
    for (const b of w.beasts) expect(b.actName).toBe('under');

    interface Seen {
      from: { x: number; y: number };
      sunk: number;
      top: number;
      time: number;
      to: { x: number; y: number };
    }
    const leaps: Seen[] = [];
    const now = new Map<Being, Seen>();
    w.at(6, 1);
    w.pass(200, () => {
      calm();
      for (const b of w.beasts) {
        const { step } = b;
        if (step?.do === 'leap') {
          const { from } = step;
          const seen = now.get(b) ?? { from, sunk: from.sunk, top: 0, time: 0, to: step };
          seen.top = Math.max(seen.top, b.z);
          seen.time += 1 / 30;
          now.set(b, seen);
          expect(b.air).toBe(false);
        } else if (now.has(b)) {
          leaps.push(now.get(b) as Seen);
          now.delete(b);
        }
      }
    });
    expect(leaps.length).toBeGreaterThan(20);
    for (const { from, sunk, top, time, to } of leaps) {
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      expect(far).toBeGreaterThan(m(2.6));
      expect(far).toBeLessThan(m(4.1));
      expect(top).toBeGreaterThan(m(0.6));
      expect(top).toBeLessThan(m(1.25));
      // As long on its way as a stone that is thrown so high from so far under the water: 2 √(2h/g).
      expect(Math.abs(time - 2 * Math.sqrt((2 * (top + sunk)) / (9.81 / 4.6)))).toBeLessThan(0.08);
      expect(town.land.depthAt(from.x, from.y)).toBeGreaterThan(0.05);
      expect(town.land.depthAt(to.x, to.y)).toBeGreaterThan(0.05);
    }

    // The wind gets up: nobody leaps any more.
    w.pass(3, () => {
      town.windMean = 1.1;
    });
    let more = 0;
    w.pass(60, () => {
      town.windMean = 1.1;
      expect(shoal.leaps).toBe(false);
      more += w.beasts.filter((b) => b.step?.do === 'leap').length;
    });
    expect(more).toBe(0);
  });

  it('frogs go in before the feet of whoever walks along still water, and sit there again only later', () => {
    const plops = (day: number): number => {
      const w = inTown('flood', [signs, PASSER], { day });
      const { town } = w;
      const man = passer(w);
      // A man on the last dry ground beside water that is not the river: there where the painted water begins.
      const { land } = town;
      let edge: { x: number; y: number } | null = null;
      for (let i = 0; i < land.depth.length && !edge; i++) {
        const x = i % land.w;
        const y = Math.floor(i / land.w);
        if (x < 2 || y < 2 || x > land.w - 3 || land.depth[i] > 0 || land.ground[i] === 0) continue;
        if ((land.depth[i + 1] ?? 0) <= 0.02 || (land.shore[i + 1] ?? 0) === 0) continue;
        let sill = x + 0.5;
        while (sill < x + 1.5 && land.depthAt(sill + 0.05, y + 0.5) <= 0) sill += 0.05;
        // He is on his way: between two looks he comes a little farther, and is not to stand in the water then.
        if (sill > x + 0.5 && sill < x + 1.5) edge = { x: sill - 0.03, y: y + 0.5 };
      }
      if (!edge) throw new Error('no still water in the test town');
      let n = 0;
      const { traces } = town;
      const add = traces.add.bind(traces);
      traces.add = (kind, x, y, ...rest) => {
        if (kind === 'splash' && Math.hypot(x - (edge?.x ?? 0), y - (edge?.y ?? 0)) < 0.6) n++;
        add(kind, x, y, ...rest);
      };
      w.pass(60, () => {
        Object.assign(man, edge, { heading: 0, speed: 0.2 });
      });
      return n;
    };
    const spring = plops(on(4, 1));
    expect(spring).toBeGreaterThan(0);
    expect(spring).toBeLessThan(12);
  });
});
