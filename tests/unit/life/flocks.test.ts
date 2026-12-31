// SPDX-License-Identifier: GPL-3.0-or-later
//
// Wild birds on the ground and on the water, against docs/research/life/birds.md: how they mind a man, and the
// falcon; where a duck sits; who feeds by night; and who of them is there in which weeks.
import { describe, expect, it, vi } from 'vitest';
import { stepDay } from '../../../src/core/sim';
import { Flock, flocksOf } from '../../../src/life/beasts/flock';
import { HABITS } from '../../../src/life/beasts/habits';
import { SKY } from '../../../src/life/beasts/sky';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { G } from '../../../src/life/land';
import { Alarm } from '../../../src/life/needs';
import { go, type Row, stay } from '../../../src/life/steps';
import { atHomeOnWater } from '../../../src/life/walk';
import { inTown } from './in-town';
import { type Watched, watch } from './one-company';
import { lifeOf, openTown, type TownName, wholeMap } from './towns';

const JANUARY = 205;

/** The flocks of one kind, or of a way to live that has a name of its own. */
function flocks(name: string): CompanyKind {
  const habit = HABITS.find((h) => (h.name ?? h.kind) === name);
  if (!habit) throw new Error(`no flock ${name}`);
  return flocksOf(habit);
}

const middle = (beasts: readonly Being[]): { x: number; y: number } => ({
  x: beasts.reduce((sum, me) => sum + me.x, 0) / beasts.length,
  y: beasts.reduce((sum, me) => sum + me.y, 0) / beasts.length,
});

/** All of them down and at their business. */
function settled(w: Watched, hour: number): void {
  w.at(hour, 30);
  for (let k = 0; k < 20 && w.beasts.some((me) => me.air); k++) w.pass(5);
  expect(w.beasts.every((me) => !me.air)).toBe(true);
}

const nearest = (w: Watched): number => Math.min(...w.beasts.map((me) => me.distanceTo(w.man.x, w.man.y)));

/** Somebody who goes to a spot and stops there. */
function* walksTo(x: number, y: number): Row {
  yield go({ x, y }, 'stroll', { near: 0.05 });
  yield stay('stand', 1000, 'stand');
}

/** The man walks straight at them until he is so near, or they are gone; `look` is called on the way. */
function comes(w: Watched, near: number, look?: () => void): void {
  for (let s = 0; s < 90 && nearest(w) > near && !w.beasts.some((me) => me.air); s++) {
    const first = w.beasts.reduce((a, b) =>
      b.distanceTo(w.man.x, w.man.y) < a.distanceTo(w.man.x, w.man.y) ? b : a,
    );
    w.life.town.interrupt(w.man, walksTo(first.x, first.y));
    w.pass(1, look);
  }
}

describe('a flock that somebody comes near', () => {
  it.each([
    ['m5', 'northlapwing'],
    ['m8', 'northlapwing'],
    ['m8', 'crane'],
  ] as const)('looks up, gives way on foot, and flies only from one who is near: %s, %s', (town, name) => {
    const w = watch(flocks(name), town, JANUARY, 9);
    settled(w, 9);
    expect(w.beasts.length).toBeGreaterThan(2);
    const at = middle(w.beasts);
    const from = w.life.town.places.near('open', at.x, at.y, w.man.dice, {
      reach: 14,
      least: 9,
      by: 'person',
    });
    expect(from).not.toBeNull();
    w.man.x = from?.x ?? 0;
    w.man.y = from?.y ?? 0;
    // Tiles between him and the nearest of them when one first looks up, gives way, goes up.
    let [looked, gave, flew] = [0, 0, 0];
    comes(w, 0.3, () => {
      const far = nearest(w);
      const most = Math.max(...w.beasts.map((me) => me.alarm));
      if (!looked && most >= Alarm.Look) looked = far;
      if (!gave && most >= Alarm.Go) gave = far;
      if (!flew && w.beasts.some((me) => me.air)) flew = far;
    });
    expect(looked).toBeGreaterThan(gave + 0.5);
    expect(gave).toBeGreaterThan(flew + 0.5);
    expect(flew).toBeGreaterThan(0.5);
    // A round over the water or the field, and down again a little way off.
    w.pass(45);
    expect(w.beasts.filter((me) => me.air)).toEqual([]);
    const now = middle(w.beasts);
    expect(Math.hypot(now.x - at.x, now.y - at.y)).toBeLessThan(18);
    expect(nearest(w)).toBeGreaterThan(1);
  });
});

describe('the falcon', () => {
  const falcons = SKY.find((sort) => sort.name === 'falcons-air') as CompanyKind;

  it.each([1, 2, 3, 4, 5, 6])(
    'puts up what is small enough to be taken when it falls among them, and leaves the storks in peace: %i',
    (site) => {
      const t = openTown('m8');
      t.state.day += 270 - (t.state.day % 365);
      const life = lifeOf(
        [falcons, flocks('lark'), flocks('stork')].map((sort) => ({ ...sort, sites: () => [site] })),
        10,
      );
      const pass = (seconds: number): void => {
        for (let s = 0; s < seconds; s += 1 / 30) {
          for (const c of life.town.companies) c.clock.hour = 10;
          life.update(t.state, t.ctx, wholeMap(t.state), 1 / 30);
        }
      };
      life.update(t.state, t.ctx, wholeMap(t.state), 0);
      const of = (kind: string): Being[] => life.town.beings.filter((me) => me.kind.name === kind);
      pass(40);
      for (let k = 0; k < 20 && [...of('lark'), ...of('stork')].some((me) => me.air); k++) pass(4);
      const [falcon] = of('falcon');
      for (const kind of ['lark', 'stork']) {
        const all = of(kind);
        expect([kind, all.length]).not.toEqual([kind, 0]);
        expect(all.some((me) => me.air)).toBe(false);
        const { x, y } = all[0];
        life.town.fallsOn(falcon, x, y);
        pass(1.6);
        expect([kind, all.some((me) => me.air)]).toEqual([kind, kind === 'lark']);
      }
    },
  );

  it('falls now and then of its own accord, on the fields', () => {
    const w = watch(falcons, 'm8', JANUARY, 9);
    const falls = vi.spyOn(w.life.town, 'fallsOn');
    w.at(10, 240);
    expect(falls.mock.calls.length).toBeGreaterThan(2);
    for (const [by, x, y] of falls.mock.calls) {
      expect(by.kind.name).toBe('falcon');
      expect(w.life.town.dry(x, y)).toBe(true);
    }
  });

  it.each(['m1', 'm5', 'm8'] as const)(
    'eats on a bough or at the edge of the desert, never in the corn: %s',
    (name) => {
      const corn: readonly number[] = [G.Sown, G.Growing, G.Ripe, G.Stubble];
      const seats = new Map<string, number>();
      let falls = 0;
      for (const seed of [1, 2]) {
        const w = inTown(name, [{ ...falcons, sites: () => [1, 2] }], { day: JANUARY, hour: 9, seed });
        const { town } = w;
        const spy = vi.spyOn(town, 'fallsOn');
        w.pass(180, () => {
          for (const me of town.beings) {
            if (me.air) continue;
            const ground = town.land.groundAt(me.x, me.y);
            const seat = corn.includes(ground)
              ? 'corn'
              : ground === G.Trees && me.z > 0.3
                ? 'bough'
                : 'ground';
            seats.set(seat, (seats.get(seat) ?? 0) + 1);
          }
        });
        falls += spy.mock.calls.length;
      }
      expect(falls).toBeGreaterThan(3);
      expect(seats.get('bough') ?? 0).toBeGreaterThan(100);
      expect(seats.get('corn')).toBeUndefined();
    },
  );
});

describe('water birds', () => {
  it.each(['m1', 'm5', 'm8', 'flood'] as const)('swim only where there is water: %s', (name) => {
    const t = openTown(name);
    // In the flood the teals are the first to come.
    if (name !== 'flood') t.state.day += JANUARY - (t.state.day % 365);
    const life = lifeOf(['duck', 'teal', 'coot'].map(flocks), 9);
    let swam = 0;
    let aground = new Set<Being>();
    const dry: string[] = [];
    life.update(t.state, t.ctx, wholeMap(t.state), 0);
    for (let s = 0; s < 90; s += 1 / 10) {
      life.update(t.state, t.ctx, wholeMap(t.state), 1 / 10);
      const now = new Set<Being>();
      for (const me of life.town.beings) {
        if (me.air || me.hidden || !['float', 'swim', 'dabble', 'dive'].includes(me.actName)) continue;
        swam++;
        if (life.town.land.depthAt(me.x, me.y) > 0) continue;
        now.add(me);
        // The point of a sand bank may be brushed in passing.
        if (aground.has(me)) dry.push(`${me.kind.name} ${me.actName}`);
      }
      aground = now;
    }
    expect(swam).toBeGreaterThan(200);
    expect(dry).toEqual([]);
  });

  // In April the river falls fast: what was deep enough for a bird in the morning is a puddle in the evening.
  it.each([
    ['m1', JANUARY],
    ['m5', JANUARY],
    ['m8', JANUARY],
    ['m5', 295],
  ] as const)('dive only where the water hides them: %s, day %i', (name, day) => {
    const t = openTown(name);
    t.state.day += day - (t.state.day % 365);
    const life = lifeOf(['coot', 'cormorant'].map(flocks), 9);
    const { town } = life;
    const were = new Map<Being, { x: number; y: number; under: boolean; dives: boolean }>();
    const faults: string[] = [];
    let dives = 0;
    life.update(t.state, t.ctx, wholeMap(t.state), 0);
    for (let k = 1; k <= 1200; k++) {
      if (k % 9 === 0) stepDay(t.state, t.ctx);
      life.update(t.state, t.ctx, wholeMap(t.state), 1 / 10);
      for (const me of town.beings) {
        const before = were.get(me);
        const under = me.actName === 'under';
        // The step has begun a look before the bird is seen to do it.
        const begins = me.step?.do === 'stay' && me.step.act === 'under';
        if (begins && before?.dives && !under) faults.push(`${me.kind.name} stands there instead of diving`);
        if (under && !before?.under) {
          dives++;
          if (town.land.depthAt(me.x, me.y) < 0.07) faults.push(`${me.kind.name} dives into a puddle`);
        }
        if (before && !before.under && !me.air && Math.hypot(me.x - before.x, me.y - before.y) > 0.2)
          faults.push(`${me.kind.name} is somewhere else at once`);
        were.set(me, { x: me.x, y: me.y, under, dives: begins });
      }
    }
    expect(faults).toEqual([]);
    expect(dives).toBeGreaterThan(5);
  });

  it.each([
    ['m5', 'wildgoose'],
    ['m8', 'nilegoose'],
  ] as const)('geese graze by night and sleep at noon: %s, %s', (town: TownName, name) => {
    const w = watch(flocks(name), town, JANUARY, 12);
    const share = (hour: number, acts: readonly string[]): number => {
      settled(w, hour);
      let n = 0;
      let all = 0;
      w.pass(60, () => {
        for (const me of w.beasts) {
          if (me.air) continue;
          all++;
          if (acts.includes(me.actName)) n++;
        }
      });
      return n / Math.max(1, all);
    };
    expect(share(12, ['sleep', 'doze', 'stand', 'preen'])).toBeGreaterThan(0.6);
    expect(share(22, ['graze', 'peck', 'walk'])).toBeGreaterThan(0.6);
    const { land } = w.life.town;
    for (const me of w.beasts) {
      if (me.actName !== 'graze') continue;
      expect([G.Grass, G.Growing, G.Sown, G.Stubble, G.Marsh]).toContain(land.groundAt(me.x, me.y));
    }
  });
});

describe('those who cannot swim', () => {
  // From the middle of July the river comes up by a hand's breadth in a day, and at last it goes over its banks.
  it.each(['m1', 'm5', 'm8'] as const)('are gone before the flood stands round them: %s', (name) => {
    const t = openTown(name);
    t.state.day += (20 - (t.state.day % 365) + 365) % 365;
    const sorts = HABITS.filter((h) => h.manner !== 'swim' && h.manner !== 'dive');
    const life = lifeOf(
      sorts.map((h) => ({ ...flocksOf(h), sites: () => [1, 2] })),
      8,
    );
    const { town } = life;
    const wet = new Map<Being, number>();
    let [onFoot, tooDeep, longest] = [0, 0, 0];
    life.update(t.state, t.ctx, wholeMap(t.state), 0);
    for (let k = 1; k <= 600; k++) {
      if (k % 9 === 0) stepDay(t.state, t.ctx);
      life.update(t.state, t.ctx, wholeMap(t.state), 1 / 10);
      for (const me of town.beings) {
        const stands = !me.air && !me.hidden && me.z === 0 && !atHomeOnWater(me.kind);
        const deep = stands && town.land.depthAt(me.x, me.y) > me.kind.wades + 0.12;
        const long = deep ? (wet.get(me) ?? 0) + 1 / 10 : 0;
        wet.set(me, long);
        longest = Math.max(longest, long);
        if (stands) onFoot++;
        if (deep) tooDeep++;
      }
    }
    expect(onFoot).toBeGreaterThan(100000);
    expect(tooDeep / onFoot).toBeLessThan(0.0015);
    // One waits a moment for its turn to go up.
    expect(longest).toBeLessThan(2);
    // Nor does the water chase them from one place to the next all day long.
    const flocks = town.companies.filter((c): c is Flock => c instanceof Flock);
    expect(flocks.reduce((sum, f) => sum + f.moves, 0) / flocks.length).toBeLessThan(2);
  });
});

describe('those who only pass', () => {
  it('come from beyond the edge of the map and leave over it again, never out of nothing', () => {
    const w = watch(flocks('stork'), 'm8', 270, 9);
    expect(w.company).toBeInstanceOf(Flock);
    w.at(9, 20);
    const { w: wide, h: high } = w.life.town.land;
    const all = [...w.beasts];
    for (const me of all) w.life.town.dismiss(me);
    const last = new Map<Being, { x: number; y: number }>();
    w.pass(90, () => {
      for (const me of all) if (!me.gone) last.set(me, { x: me.x, y: me.y });
    });
    for (const me of all) {
      expect(me.gone).toBe(true);
      const { x, y } = last.get(me) ?? { x: wide / 2, y: high / 2 };
      expect(Math.min(x, y, wide - x, high - y)).toBeLessThan(0.5);
    }
  });
});
