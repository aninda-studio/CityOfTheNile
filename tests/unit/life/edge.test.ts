// SPDX-License-Identifier: GPL-3.0-or-later
//
// How one comes into the valley and leaves it again: out of the haze beyond the edge of the map, and into it. Nobody
// appears or vanishes in full view, and nobody is taken away whom the flood or a wall keeps from leaving.
import { describe, expect, it } from 'vitest';
import { stepDay } from '../../../src/core/sim';
import type { TownLife } from '../../../src/life';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { go, type Row, stay } from '../../../src/life/steps';
import { OUTSKIRTS } from '../../../src/render/land/water-glsl';
import { lifeOf, NOTHING, openTown, setBuilding, type TestTown, wholeMap } from './towns';

/** How far beyond the edge of the map somebody is, in tiles; below 0 so far before it. */
function beyond(life: TownLife, me: Being): number {
  const { w, h } = life.town.land;
  return Math.max(-me.x, -me.y, me.x - w, me.y - h);
}

/** Whether one could see somebody who is there: not in a house or a hole, and not swallowed by the haze. */
const isPlain = (life: TownLife, me: Being): boolean =>
  !me.hidden && me.actName !== 'under' && beyond(life, me) < OUTSKIRTS;

describe('who comes and who goes', () => {
  const t = openTown('m1');
  const life = lifeOf(undefined, 9);
  const { town } = life;
  const all = wholeMap(t.state);
  life.update(t.state, t.ctx, all, 0);
  const before = new Map<Being, boolean>();
  const sprung: string[] = [];
  const vanished: string[] = [];
  const [came, went] = [new Set<Being>(), new Set<Being>()];
  const name = (me: Being): string => `${me.kind.name} at ${me.x.toFixed(1)}, ${me.y.toFixed(1)}`;
  let days = 0;
  for (let k = 0; k < 1500; k++) {
    // The calendar goes on too: fields and water change the ground under those who are on their way.
    days += 0.1 / 0.9;
    if (days >= 1) {
      days -= 1;
      stepDay(t.state, t.ctx);
      t.state.fx.length = 0;
    }
    // So that some leave on their own feet, whatever the year brings.
    if (k === 100)
      for (const me of town.beings)
        if (!me.air && /^(gazelle|hare|hound)$/.test(me.kind.name)) town.dismiss(me);
    life.update(t.state, t.ctx, all, 0.1);
    const now = new Set(town.beings);
    for (const [me, plain] of before) {
      if (now.has(me)) continue;
      before.delete(me);
      went.add(me);
      if (plain && isPlain(life, me)) vanished.push(name(me));
    }
    for (const me of now) {
      if (k > 0 && !before.has(me)) {
        came.add(me);
        if (isPlain(life, me) && !me.door) sprung.push(name(me));
      }
      before.set(me, isPlain(life, me));
    }
  }

  it('is never there all at once, nor gone, before one’s eyes', () => {
    expect(sprung).toEqual([]);
    expect(vanished).toEqual([]);
  });

  it('comes and goes on foot as well as on the wing', () => {
    const onFoot = (some: Set<Being>): number => [...some].filter((me) => !me.kind.flight).length;
    expect(came.size).toBeGreaterThan(30);
    expect(went.size).toBeGreaterThan(30);
    expect(onFoot(came)).toBeGreaterThan(3);
    expect(onFoot(went)).toBeGreaterThan(8);
  });
});

interface Watched {
  t: TestTown;
  life: TownLife;
  me: Being;
  /** Lets seconds pass, seen or not, and calls `look` ten times in each. */
  pass(seconds: number, look?: () => void, seen?: boolean): void;
}

/** A gazelle that comes to one place in the eastern desert of the test town and grazes there. */
function visitor(to: { x: number; y: number }): Watched {
  class Visitor extends Company {
    wanted = 0;
    override muster(): void {
      this.keep('only', 'gazelle', this.wanted);
    }
    override arrive(me: Being): void {
      this.town.putAtEdge(me, to.x, to.y);
    }
    override *live(): Row {
      yield go(to, 'graze', { near: 0.1 });
      yield stay('graze', 1000, 'graze');
    }
  }
  const sort: CompanyKind = {
    name: 'visitor',
    sites: () => [1],
    found: (town, site, own) => new Visitor(town, site, own),
  };
  const t = openTown('test');
  const life = lifeOf([sort]);
  const all = wholeMap(t.state);
  life.update(t.state, t.ctx, all, 0);
  (life.town.companies[0] as Visitor).wanted = 1;
  const pass: Watched['pass'] = (seconds, look, seen = true) => {
    for (let k = 0; k < seconds * 10; k++) {
      life.update(t.state, t.ctx, seen ? all : NOTHING, 0.1);
      look?.();
    }
  };
  for (let k = 0; k < 40 && life.town.beings.length === 0; k++) pass(0.1);
  return { t, life, me: life.town.beings[0] as Being, pass };
}

describe('over the edge of the map', () => {
  it('one comes in out of the haze and goes out into it without a halt, though the land changes meanwhile', () => {
    const { t, life, me, pass } = visitor({ x: 47, y: 15 });
    expect(beyond(life, me)).toBeGreaterThan(OUTSKIRTS);
    pass(60);
    expect(me.distanceTo(47, 15)).toBeLessThan(0.3);

    life.town.dismiss(me);
    let slowest = Number.POSITIVE_INFINITY;
    let built = false;
    let last = 0;
    pass(60, () => {
      const far = beyond(life, me);
      if (me.gone) return;
      last = far;
      if (far > -2 && far < 1) slowest = Math.min(slowest, me.speed);
      // Something is built elsewhere while it has one foot over the edge: ways are looked at anew then.
      if (far > 0 && !built) {
        built = true;
        setBuilding(t, 'well', 3, 14);
      }
    });
    expect([me.gone, built]).toEqual([true, true]);
    expect(last).toBeGreaterThan(OUTSKIRTS);
    expect(slowest).toBeGreaterThan(me.pace * 0.5);
  });

  it('one does not go when nobody looks, but is gone as soon as one has come to it', () => {
    const { life, me, pass } = visitor({ x: 47, y: 15 });
    pass(60);
    life.town.dismiss(me);
    let last = 0;
    pass(
      60,
      () => {
        if (!me.gone) last = beyond(life, me);
      },
      false,
    );
    expect(me.gone).toBe(true);
    expect(last).toBeLessThan(0);
  });

  it('nobody gets who is walled in: it waits where it is, and is gone when nobody looks', () => {
    const { t, life, me, pass } = visitor({ x: 47.5, y: 15.5 });
    pass(60);
    const [x, y] = [Math.floor(me.x), Math.floor(me.y)];
    for (const [dx, dy] of [
      [-1, -1],
      [0, -1],
      [1, -1],
      [-1, 0],
      [1, 0],
      [-1, 1],
      [0, 1],
      [1, 1],
    ])
      setBuilding(t, 'well', x + dx, y + dy);
    life.town.dismiss(me);
    pass(100);
    expect(me.gone).toBe(false);
    expect([Math.floor(me.x), Math.floor(me.y)]).toEqual([x, y]);
    pass(40, undefined, false);
    expect(me.gone).toBe(true);
  });
});
