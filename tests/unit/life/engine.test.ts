// SPDX-License-Identifier: GPL-3.0-or-later
//
// The engine of lives: that the steps of which a life is made do what they say, on the ground and in the air.
import { describe, expect, it } from 'vitest';
import type { TownLife } from '../../../src/life';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { fly, go, type Row, type Step, soar, stay } from '../../../src/life/steps';
import { turnBetween } from '../../../src/life/walk';
import { lifeOf, NOTHING, openTown, type TestTown, wholeMap } from './towns';

interface Lived {
  life: TownLife;
  town: TestTown;
  me: Being;
  /** Steps that have ended, by their word, in order. */
  done: string[];
  /** Lets so many seconds pass and calls `look` thirty times in each. */
  pass(seconds: number, look?: () => void, seen?: boolean): void;
}

/** A town in which one ibis, or whoever is asked for, does a row of steps and then stands about; and perhaps a man with it. */
function one(steps: (me: Being) => Step[], kind = 'ibis', from = { x: 30, y: 20 }, man = false): Lived {
  class Only extends Company {
    override muster(): void {
      this.keep('only', kind, 1);
      if (man) this.keep('man', 'man', 1);
    }
    override arrive(me: Being): void {
      me.x = from.x;
      me.y = from.y;
    }
    override *live(me: Being): Row {
      if (told || me.role === 'man') {
        yield stay('stand', 5, 'rest');
        return;
      }
      told = true;
      for (const step of steps(me)) yield step;
    }
  }
  let told = false;
  const sort: CompanyKind = {
    name: 'only',
    sites: () => [1],
    found: (town, site, own) => new Only(town, site, own),
  };
  const life = lifeOf([sort]);
  const town = openTown('test');
  // The town is opened with nothing told, so that no step is skipped.
  told = true;
  life.update(town.state, town.ctx, wholeMap(town.state), 0);
  const me = life.town.beings[0] as Being;
  me.skips = 0;
  me.rows.length = 0;
  me.step = null;
  me.x = from.x;
  me.y = from.y;
  told = false;
  const done: string[] = [];
  life.town.diary = (_, step, ended) => {
    if (ended) done.push(step.why);
  };
  return {
    life,
    town,
    me,
    done,
    pass(seconds, look, seen = true) {
      const view = seen ? wholeMap(town.state) : NOTHING;
      for (let t = 0; t < seconds - 1e-9; t += 1 / 30) {
        life.update(town.state, town.ctx, view, 1 / 30);
        look?.();
      }
    },
  };
}

describe('a bird that settles', () => {
  it('flies to the spot, comes down on it and stands there', () => {
    const l = one(() => [fly({ x: 38, y: 24 }, 'sit')]);
    let highest = 0;
    l.pass(12, () => {
      highest = Math.max(highest, l.me.z);
    });
    expect(l.done[0]).toBe('sit');
    expect(highest).toBeGreaterThan(1);
    expect(l.me.air).toBe(false);
    expect(l.me.z).toBe(0);
    expect(l.me.distanceTo(38, 24)).toBeLessThan(0.02);
    expect(l.me.body?.name).toBe('ibis');
  });

  it('wears its spread body on the wing and never on the ground', () => {
    const l = one(() => [fly({ x: 38, y: 24 }, 'sit')]);
    l.pass(12, () => {
      expect(l.me.body?.name).toBe(l.me.air ? 'ibis-wing' : 'ibis');
    });
  });

  it('comes to the same place when nobody looks', () => {
    const l = one(() => [fly({ x: 38, y: 24, z: 0.7 }, 'roost')]);
    l.pass(12, undefined, false);
    expect(l.done[0]).toBe('roost');
    expect(l.me.air).toBe(false);
    expect(l.me.z).toBe(0.7);
    expect(l.me.distanceTo(38, 24)).toBeLessThan(0.02);
  });
});

/** Metres a second at which a bird lets itself down at most; and what the watcher lets pass beside it. */
const SINKS = 6;

describe('a bird that comes down from high up', () => {
  // Before, it kept its height until it was over the spot and then dropped by up to 260 metres a second.
  it.each(['kite', 'vulture', 'crane', 'duck', 'ibis'])('goes round until it is low: %s', (kind) => {
    const l = one(() => [fly({ x: 38, y: 24 }, 'sit')], kind, { x: 37, y: 23 });
    l.me.air = true;
    l.me.z = 6;
    l.me.speed = l.me.kind.flight?.speed ?? 1;
    let { z, heading } = l.me;
    let took = 0;
    let turned = 0;
    let fastest = 0;
    let lands = 0;
    while (!l.done.includes('sit') && took < 30) {
      l.pass(1 / 30);
      took += 1 / 30;
      fastest = Math.max(fastest, (z - l.me.z) * 30 * 4.6);
      turned += Math.abs(turnBetween(heading, l.me.heading));
      if (l.me.air) lands = l.me.heading;
      ({ z, heading } = l.me);
    }
    expect(l.me.distanceTo(38, 24)).toBeLessThan(0.02);
    expect(l.me.z).toBe(0);
    expect(fastest).toBeLessThan(SINKS + 0.1);
    // Once round and a little more, not for ever; and it comes in against the wind.
    expect(took).toBeGreaterThan(7);
    expect(took).toBeLessThan(15);
    expect(turned / (Math.PI * 2)).toBeGreaterThan(0.8);
    expect(turned / (Math.PI * 2)).toBeLessThan(2);
    expect(Math.cos(lands - l.life.weather.heading)).toBeLessThan(-0.5);
  });

  it('lets itself down no faster in a whole town', () => {
    for (const name of ['m1', 'm5', 'm8'] as const) {
      const { state, ctx } = openTown(name);
      const life = lifeOf(undefined, 9);
      const heights = new Map<Being, number>();
      let settled = 0;
      for (let t = 0; t < 40; t += 1 / 30) {
        life.update(state, ctx, wholeMap(state), 1 / 30);
        for (const me of life.town.beings) {
          const { step } = me;
          const before = heights.get(me);
          heights.delete(me);
          // Beyond the edge of the map nobody sees it, and it goes the short way.
          const flies = me.air && me.seen && step?.do === 'fly' && !step.plunge;
          if (flies) heights.set(me, me.z);
          if (before === undefined) continue;
          if (!me.air) settled++;
          const falls = flies ? (before - me.z) * 30 * 4.6 : 0;
          expect(falls, `${me.kind.name} in ${name} at ${t.toFixed(1)}`).toBeLessThan(SINKS + 0.1);
        }
      }
      expect(settled, name).toBeGreaterThan(20);
    }
  });
});

describe('a bird that keeps to the air', () => {
  it('goes round in circles of about the width and height that were asked for', () => {
    const l = one(() => [soar({ x: 32, y: 24, z: 6 }, 60, 'round', { radius: 4 })]);
    // It climbs three metres a second at most, so it needs ten seconds and more to come up.
    l.pass(20);
    let nearest = 99;
    let farthest = 0;
    let turned = 0;
    let before = l.me.heading;
    l.pass(30, () => {
      const r = l.me.distanceTo(32, 24);
      nearest = Math.min(nearest, r);
      farthest = Math.max(farthest, r);
      expect(l.me.air).toBe(true);
      expect(l.me.z).toBeGreaterThan(6 * 0.8);
      expect(l.me.z).toBeLessThan(6 * 1.2);
      let d = l.me.heading - before;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      turned += d;
      before = l.me.heading;
    });
    expect(nearest).toBeGreaterThan(4 * 0.45);
    expect(farthest).toBeLessThan(4 * 1.7);
    // Always the same way round, and one round and a half and more in half a minute.
    expect(Math.abs(turned)).toBeGreaterThan(Math.PI * 3);
  });

  it('leans into its circles, and not farther than its speed asks', () => {
    const l = one(() => [soar({ x: 32, y: 24, z: 3 }, 60, 'round', { radius: 4 })]);
    l.pass(20);
    let most = 0;
    l.pass(10, () => {
      most = Math.max(most, Math.abs(l.me.roll));
      expect(Math.sign(l.me.roll)).toBe(Math.sign(l.me.turning));
    });
    expect(most).toBeGreaterThan(0.1);
    expect(most).toBeLessThan(1.1);
  });

  it('stays over somebody who walks on', () => {
    const start = { x: 13.5, y: 4.5 };
    const walker = (me: Being): Being => me.company.members.find((m) => m.role === 'man') as Being;
    const l = one(
      (me) => [soar({ ...start, z: 3 }, 90, 'soar', { radius: 2, over: walker(me) })],
      'kite',
      start,
      true,
    );
    const man = walker(l.me);
    // As far as he comes in a straight line, whichever way that is.
    const { ways } = l.life.town;
    let to = { ...start, far: 0 };
    for (let a = 0; a < Math.PI * 2; a += 0.1)
      for (let far = 5; far < 14; far += 0.5) {
        const at = { x: start.x + Math.cos(a) * far, y: start.y + Math.sin(a) * far, far };
        if (!ways.after('person', start.x, start.y, at.x, at.y)) break;
        if (far > to.far) to = at;
      }
    expect(to.far).toBeGreaterThan(6);
    l.pass(6);
    l.life.town.interrupt(
      man,
      (function* (): Row {
        yield go(to, 'stroll');
        yield stay('stand', 200, 'rest');
      })(),
    );
    let farthest = 0;
    l.pass(60, () => {
      farthest = Math.max(farthest, l.me.distanceTo(man.x, man.y));
    });
    expect(man.distanceTo(to.x, to.y)).toBeLessThan(0.3);
    expect(farthest).toBeLessThan(2 * 1.9);
    expect(l.me.distanceTo(start.x, start.y)).toBeGreaterThan(to.far - 2 * 1.9);
  });

  it('darts to and fro within its bounds, low and high', () => {
    const l = one(() => [soar({ x: 32, y: 24, z: 1.5 }, 60, 'flies', { radius: 3, way: 'dart' })]);
    l.pass(4);
    let low = 9;
    let high = 0;
    let turns = 0;
    let sign = 0;
    l.pass(25, () => {
      expect(l.me.distanceTo(32, 24)).toBeLessThan(3 + 3.5);
      low = Math.min(low, l.me.z);
      high = Math.max(high, l.me.z);
      const s = Math.sign(l.me.turning);
      if (s !== 0 && s !== sign) {
        turns++;
        sign = s;
      }
    });
    expect(low).toBeLessThan(0.6);
    expect(high).toBeGreaterThan(0.9);
    expect(turns).toBeGreaterThan(6);
  });

  it('hangs on one spot, head to the wind, and then falls straight onto the water', () => {
    const l = one(() => [
      soar({ x: 32, y: 24, z: 1.8 }, 8, 'hang', { way: 'hang' }),
      fly({ x: 32, y: 24 }, 'plunge', { plunge: true }),
    ]);
    while (l.me.step?.why !== 'hang') l.pass(0.1);
    l.pass(6);
    l.pass(1.5, () => {
      expect(l.me.distanceTo(32, 24)).toBeLessThan(0.4);
      expect(Math.abs(l.me.z - 1.8)).toBeLessThan(0.25);
    });
    const { heading } = l.life.weather;
    expect(Math.cos(l.me.heading - heading)).toBeLessThan(-0.9);
    let took = 0;
    while (!l.done.includes('plunge') && took < 6) {
      l.pass(1 / 30);
      took += 1 / 30;
    }
    expect(l.done).toContain('plunge');
    expect(l.me.z).toBe(0);
    expect(l.me.air).toBe(false);
  });

  it('flies on through a point without settling there', () => {
    const l = one(() => [
      fly({ x: 34, y: 20, z: 2 }, 'fly', { through: true }),
      fly({ x: 38, y: 20 }, 'peck'),
    ]);
    let was = false;
    l.pass(12, () => {
      if (l.done.includes('fly') && !was) {
        was = true;
        expect(l.me.air).toBe(true);
        expect(l.me.z).toBeGreaterThan(0.5);
      }
    });
    expect(l.done.slice(0, 2)).toEqual(['fly', 'peck']);
    expect(l.me.air).toBe(false);
  });

  it('is found on its round when it comes into sight, and nobody sees it jump there', () => {
    const l = one(() => [soar({ x: 32, y: 24, z: 5 }, 200, 'round', { radius: 4 })]);
    l.pass(30, undefined, false);
    expect(l.me.distanceTo(32, 24)).toBeLessThan(4 * 1.4);
    let x = l.me.x;
    let y = l.me.y;
    l.pass(1 / 30);
    l.pass(5, () => {
      expect(Math.hypot(l.me.x - x, l.me.y - y)).toBeLessThan(0.7);
      x = l.me.x;
      y = l.me.y;
    });
  });
});

describe('somebody who walks', () => {
  it('goes to the place, turns the way that was asked and stays as long as was asked', () => {
    const l = one(() => [go({ x: 33, y: 22, face: 1 }, 'sit'), stay('stand', 4, 'wait')], 'man');
    let at = 0;
    let time = 0;
    let waited = 0;
    l.pass(40, () => {
      time += 1 / 30;
      if (at === 0 && l.done.includes('sit')) at = time;
      if (waited === 0 && l.done.includes('wait')) waited = time;
    });
    expect(at).toBeGreaterThan(8);
    expect(waited - at).toBeGreaterThan(3.8);
    expect(waited - at).toBeLessThan(4.6);
  });
});
