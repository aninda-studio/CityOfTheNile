// SPDX-License-Identifier: GPL-3.0-or-later
//
// Whom the scene is given to draw when more are in sight than there may be: never so many beasts and birds
// that they crowd out the town, always the same ones left out first, and nobody on the back of nothing.
import { describe, expect, it } from 'vitest';
import type { TownLife } from '../../../src/life';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { type Row, ride, stay } from '../../../src/life/steps';
import type { Crowd, LifeView } from '../../../src/life/types';
import { lifeOf, openTown, type TestTown, wholeMap } from './towns';

/** As near as a player comes, so that no sparrow is left out for being too small. */
const near = (t: TestTown): LifeView => ({ ...wholeMap(t.state), tile: 96 });

/** Who is drawn, how many of them are beasts and birds, and how many places all take up: four things lie on one. */
function drawn(life: TownLife, t: TestTown, crowd: Crowd) {
  life.crowd = crowd;
  life.update(t.state, t.ctx, near(t), 0);
  const figures = life.figures.slice(0, life.count);
  const things = figures.filter((f) => f.body.set === 'things').length;
  return {
    who: new Set(figures.map((f) => f.who)),
    beasts: figures.filter((f) => f.body.set === 'beasts').length,
    all: figures.length,
    places: figures.length - things + Math.ceil(things / 4),
  };
}

const LIMITS = [
  ['all', 600, 220],
  ['fewer', 350, 128],
  ['few', 150, 55],
] as const;

describe('who is seen in a full town', () => {
  const t = openTown('m8');
  const life = lifeOf();
  life.update(t.state, t.ctx, near(t), 0);
  for (let k = 0; k < 300; k++) life.update(t.state, t.ctx, near(t), 1 / 30);
  const beasts = life.town.beings.filter((m) => !m.hidden && m.body?.set === 'beasts').length;

  it.each(LIMITS)('crowd "%s": at most %i figures, at most %i of them animals', (crowd, most, mostBeasts) => {
    expect(beasts).toBeGreaterThan(mostBeasts);
    const seen = drawn(life, t, crowd);
    expect(seen.places).toBeLessThanOrEqual(most);
    expect(seen.beasts).toBeLessThanOrEqual(mostBeasts);
    // Nor are they thinned out more than need be: a class of rank is a sixty-fourth of all.
    expect(seen.beasts).toBeGreaterThan(mostBeasts * 0.8);
  });

  it('is every second beast the mirror image of its model, but nobody else', () => {
    drawn(life, t, 'all');
    const share = (of: string) => {
      const some = life.figures.slice(0, life.count).filter((f) => f.body.set === of);
      expect(some.length, of).toBeGreaterThan(5);
      return some.filter((f) => f.mirrored).length / some.length;
    };
    // Two hundred throws of a coin.
    expect(share('beasts')).toBeGreaterThan(0.38);
    expect(share('beasts')).toBeLessThan(0.62);
    // Tools are made for the right hand, and what lies on the ground was never thrown for.
    expect(share('people')).toBe(0);
    for (const f of life.figures.slice(0, life.count)) if (!f.who) expect(f.mirrored).toBe(false);
  });

  it('leaves out the same ones first, however many there may be', () => {
    const all = drawn(life, t, 'all').who;
    const fewer = drawn(life, t, 'fewer').who;
    const few = drawn(life, t, 'few').who;
    expect([...fewer].filter((who) => !all.has(who))).toEqual([]);
    expect([...few].filter((who) => !fewer.has(who))).toEqual([]);
  });

  it('shows nobody at all when the player wants an empty town', () => {
    const empty = lifeOf();
    expect(drawn(empty, t, 'none').all).toBe(0);
  });
});

describe('whoever cannot be drawn', () => {
  it('is not in sight: neither tapped nor described, and its place goes to nobody', () => {
    const t = openTown('m5');
    const life = lifeOf();
    drawn(life, t, 'all');
    for (let k = 0; k < 90; k++) life.update(t.state, t.ctx, near(t), 1 / 30);
    const beasts = life.figures.slice(0, life.count).filter((f) => f.who > 0 && f.body.set === 'beasts');
    const at = beasts.map((f) => [f.who, f.x, f.y - 0.39 * f.body.box[2] * f.size - 0.78 * f.z] as const);
    const tapped = () => at.map(([, x, y]) => life.at(x, y, 0.05)).filter((who) => who > 0);
    const before = drawn(life, t, 'all');
    expect(beasts.length).toBeGreaterThan(50);
    expect(tapped().length).toBeGreaterThan(50);
    for (const [who] of at) expect(life.describe(who)?.who).toBe(who);

    // The bodies of the beasts and the things on the ground are still on their way, those of the people are here.
    life.drawable = (set) => set === 'people';
    const without = drawn(life, t, 'all');
    expect([before.beasts > 50, without.beasts]).toEqual([true, 0]);
    expect(life.figures.slice(0, life.count).every((f) => f.body.set === 'people')).toBe(true);
    expect(without.all).toBeGreaterThan(50);
    for (const who of tapped()) expect(life.town.being(who)?.body?.set).toBe('people');
    for (const [who] of at) expect(life.describe(who)).toBeNull();

    // And as soon as they are here everybody is where they would have been all the time.
    life.drawable = () => true;
    expect(drawn(life, t, 'all').who).toEqual(before.who);
    expect(life.describe(at[0][0])?.who).toBe(at[0][0]);
  });
});

/** Ninety cows that stand about, each with an egret on its back. */
class Laden extends Company {
  override muster(): void {
    this.keep('cow', 'cow', 90);
    this.keep('egret', 'egret', 90);
  }
  override arrive(me: Being): void {
    me.x = 6 + (me.n % 15) * 3;
    me.y = 6 + Math.floor(me.n / 15) * 3;
  }
  override *live(me: Being): Row {
    const cow = me.role === 'egret' ? this.member('cow', me.n) : null;
    yield cow
      ? ride(cow, 'stand', 60, 'back', { ahead: 0, side: 0, height: () => 0.28 })
      : stay('stand', 60, 'graze');
  }
}

describe('a bird on the back of a beast', () => {
  it('is never drawn without the beast that carries it', () => {
    const sort: CompanyKind = {
      name: 'laden',
      sites: () => [1],
      found: (town, site, own) => new Laden(town, site, own),
    };
    const t = openTown('test');
    const life = lifeOf([sort]);
    life.update(t.state, t.ctx, near(t), 0);
    for (let k = 0; k < 30; k++) life.update(t.state, t.ctx, near(t), 1 / 30);
    for (const [crowd, , most] of LIMITS) {
      const { who, beasts } = drawn(life, t, crowd);
      expect(beasts).toBeLessThanOrEqual(most);
      let riders = 0;
      for (const me of life.town.beings) {
        if (me.step?.do !== 'ride' || !who.has(me.who)) continue;
        riders++;
        expect(who.has(me.step.whom.who)).toBe(true);
      }
      expect(riders).toBeGreaterThan(most * 0.3);
    }
  });
});

/** Rows of twelve heaps of fodder, four beside each other, and sixty cows between them. */
class AtHeaps extends Company {
  override muster(): void {
    this.keep('cow', 'cow', 60);
    if (this.laid.length > 0) return;
    for (let k = 0; k < 480; k++)
      this.lay('fodder', 5 + (k % 12) * 3 + (k % 4) * 0.2, 5 + (Math.floor(k / 12) % 10) * 3);
  }
  override arrive(me: Being): void {
    me.x = 6.5 + (me.n % 12) * 3;
    me.y = 6.5 + Math.floor(me.n / 12) * 3;
  }
  override *live(): Row {
    yield stay('stand', 60, 'graze');
  }
}

describe('what lies on the ground', () => {
  it('is drawn as well, and four things take the place of one of the living, but not of the beasts alone', () => {
    const sort: CompanyKind = {
      name: 'heaps',
      sites: () => [1],
      found: (town, site, own) => new AtHeaps(town, site, own),
    };
    const t = openTown('test');
    const life = lifeOf([sort]);
    life.update(t.state, t.ctx, near(t), 0);
    for (let k = 0; k < 30; k++) life.update(t.state, t.ctx, near(t), 1 / 30);
    for (const [crowd, most, mostBeasts] of LIMITS) {
      const { all, beasts, places } = drawn(life, t, crowd);
      expect(all).toBe(480 + beasts);
      expect(places).toBe(120 + beasts);
      expect(places).toBeLessThanOrEqual(most);
      expect(beasts).toBeLessThanOrEqual(mostBeasts);
      // With few figures there is little room left beside the heaps, with many there is room for all of them.
      if (crowd === 'few') expect(beasts).toBeLessThanOrEqual(30);
      else expect(beasts).toBe(60);
      expect(beasts).toBeGreaterThan(0);
    }
  });
});
