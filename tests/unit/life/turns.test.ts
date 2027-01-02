// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the living town does not do anew at every look at the map, so that it is light enough for a telephone: the
// prices of the ground, its counts, the hours and thoughts of a company, whoever is out of sight. That it takes turns
// may not be seen anywhere: all of it has to come to the same as if it had been done at once.
import { describe, expect, it } from 'vitest';
import { stepDay } from '../../../src/core/sim';
import type { TownLife } from '../../../src/life';
import { tilesOf } from '../../../src/life/beasts/grounds';
import { COMPANIES } from '../../../src/life/companies';
import { Company, type CompanyKind, THINKS_EVERY } from '../../../src/life/company';
import { Land } from '../../../src/life/land';
import { type Row, stay } from '../../../src/life/steps';
import type { LifeView } from '../../../src/life/types';
import { type WayOf, Ways } from '../../../src/life/ways';
import { inTown } from './in-town';
import { lifeOf, openTown, setBuilding, type TestTown, type TownName, wholeMap } from './towns';

const WALKERS: readonly WayOf[] = ['person', 'herd', 'ford', 'dog', 'wild', 'swimmer', 'boat'];
const LOOK = 1 / 30;

/** What every tile costs a walker, and the number of the piece of land that it belongs to. */
function pricesOf(ways: Ways, by: WayOf, { w, h }: Land): number[] {
  const out: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const cost = ways.cost(by, x + 0.5, y + 0.5);
      out.push(cost, cost > 0 ? ways.near(by, x + 0.5, y + 0.5).region : 0);
    }
  return out;
}

describe('the prices of the ground', () => {
  it.each<TownName>(['m1', 'm5', 'm8'])(
    'are after every day of a year what they would be anew (%s)',
    (name) => {
      const { state, ctx } = openTown(name);
      const land = new Land();
      land.look(state, 1);
      const ways = new Ways(land);
      for (const by of WALKERS) ways.cost(by, 1, 1);
      // Looks at which only those tiles were priced on which it had become something else to walk.
      let few = 0;
      let under = 0;
      const wrong: string[] = [];
      for (let day = 0; day < 365; day++) {
        stepDay(state, ctx);
        state.fx.length = 0;
        for (let k = 0; k < 27; k++) {
          if (!land.look(state, LOOK)) continue;
          if (land.turned && land.turned.length > 0) few++;
          ways.refresh(true);
        }
        if (day % 9 !== 0) continue;
        let wet = 0;
        for (const depth of land.depth) if (depth > 0) wet++;
        under = Math.max(under, wet / land.depth.length);
        const anew = new Ways(land);
        for (const by of WALKERS) {
          const [a, b] = [pricesOf(ways, by, land), pricesOf(anew, by, land)];
          const other = a.filter((v, i) => v !== b[i]).length;
          if (other > 0) wrong.push(`${by} on day ${state.day % 365}: ${other}`);
        }
      }
      expect(wrong).toEqual([]);
      expect(few).toBeGreaterThan(100);
      expect(under).toBeGreaterThan(0.3);
    },
  );
});

describe('a count of the ground', () => {
  it('belongs to one map, and does not outlast it when another town is opened', () => {
    const life = lifeOf([]);
    const look = (of: TownLife, t: TestTown): void => of.update(t.state, t.ctx, wholeMap(t.state), 0);
    const [m8, m1] = [openTown('m8'), openTown('m1')];
    look(life, m8);
    const first = tilesOf(life.town, 'marsh');
    look(life, m1);
    const fresh = lifeOf([]);
    look(fresh, m1);
    expect(tilesOf(life.town, 'marsh')).toBe(tilesOf(fresh.town, 'marsh'));
    expect(tilesOf(life.town, 'marsh')).not.toBe(first);
  });
});

/** Somebody who only stands about, one to a site; it writes down what the engine tells it. */
class Standing extends Company {
  thoughts: number[] = [];
  override muster(): void {
    this.keep('one', 'man', 1);
  }
  override think(seconds: number): void {
    this.thoughts.push(seconds);
  }
  override arrive(): void {}
  override *live(): Row {
    yield stay('stand', 60, 'wait');
  }
}

describe('the hours of a company', () => {
  it('go on as fast as the time, and it thinks about twice a second, not all in one moment', () => {
    const sort: CompanyKind = {
      name: 'standing',
      sites: () => Array.from({ length: 40 }, (_, k) => k + 1),
      found: (town, site, own) => new Standing(town, site, own),
    };
    const w = inTown('m5', [sort], { hour: 8 });
    const them = w.town.companies as Standing[];
    expect(them).toHaveLength(40);
    for (const one of them) one.thoughts = [];
    let most = 0;
    let before = 0;
    w.pass(20, () => {
      const all = them.reduce((sum, one) => sum + one.thoughts.length, 0);
      most = Math.max(most, all - before);
      before = all;
    });
    const hours = them.map((one) => one.clock.hour);
    // 8.5 seconds are an hour of the day; nobody is more than four looks behind.
    expect(Math.max(...hours) - Math.min(...hours)).toBeLessThan(0.03);
    expect(Math.min(...hours)).toBeGreaterThan(8 + 2);
    for (const { thoughts } of them) {
      const sum = thoughts.reduce((a, b) => a + b, 0);
      expect(sum).toBeGreaterThan(20 - THINKS_EVERY - 0.2);
      expect(sum).toBeLessThan(20 + THINKS_EVERY + 0.2);
      expect(Math.max(...thoughts)).toBeLessThan(THINKS_EVERY + 5 * LOOK);
      expect(Math.min(...thoughts)).toBeGreaterThanOrEqual(THINKS_EVERY - 1e-9);
    }
    // Forty that think twice a second come to not quite three at each look.
    expect(most).toBeLessThan(14);
  });
});

describe('whoever is out of sight', () => {
  /** A window of the size of a telephone's screen, with the given tile in its north-west corner. */
  const window = (x: number, y: number): LifeView => ({ x0: x, y0: y, x1: x + 13, y1: y + 28, tile: 40 });

  it('is seen in the very look in which the window jumps there, and is no moment behind', () => {
    let at = window(0, 0);
    const w = inTown('m5', COMPANIES, { view: () => at });
    const { map } = w.t.state;
    let seen = 0;
    let jumps = 0;
    for (let y = 0; y + 28 <= map.h; y += 22)
      for (let x = 0; x + 13 <= map.w; x += 13) {
        w.pass(0.4);
        at = window(x, y);
        w.pass(LOOK / 2);
        jumps++;
        for (const me of w.town.beings) {
          if (me.hidden || me.x < at.x0 || me.x > at.x1 || me.y < at.y0 || me.y > at.y1) continue;
          seen++;
          expect(me.seen, `${me.kind.name} ${me.who}`).toBe(true);
          expect(me.lived).toBe(w.town.seconds);
        }
      }
    expect(jumps).toBeGreaterThan(10);
    expect(seen).toBeGreaterThan(150);
  });

  it('comes out of a door or into the window before anybody could miss it, and lives on as fast as the others', () => {
    const at = window(24, 40);
    const w = inTown('m5', COMPANIES, { view: () => at, hour: 6 });
    let came = 0;
    let latest = 0;
    const before = new Set<number>();
    w.pass(60, () => {
      for (const me of w.town.beings) {
        latest = Math.max(latest, w.town.seconds - me.lived);
        const here = !me.hidden && me.x > at.x0 && me.x < at.x1 && me.y > at.y0 && me.y < at.y1;
        if (!here) before.delete(me.who);
        else if (!before.has(me.who)) {
          before.add(me.who);
          came++;
        }
        if (here) expect(me.seen, `${me.kind.name} ${me.who} doing ${me.actName}`).toBe(true);
      }
    });
    expect(came).toBeGreaterThan(30);
    expect(latest).toBeLessThan(8 * LOOK);
  });
});

describe('when something has been built', () => {
  /** A sort of company that has a member at every place of a kind, as many as there are houses. */
  const like = (name: string, ofBuildings: boolean): CompanyKind => ({
    name,
    ofBuildings,
    sites: (town) => town.buildings('house').map((b) => b.id),
    found: (town, site, own) => new Standing(town, site, own),
  });

  it('those of the houses know it at once; all others hear of it one sort after another, within a few seconds', () => {
    const asked: string[] = [];
    const listed = COMPANIES.map((sort) => ({
      ...sort,
      sites: (town: Parameters<CompanyKind['sites']>[0]) => {
        if (!sort.ofBuildings) asked.push(sort.name);
        return sort.sites(town);
      },
    }));
    const [home, first, last] = [like('home', true), like('first', false), like('last', false)];
    const w = inTown('m8', [first, ...listed, home, last]);
    w.pass(5);
    const id = setBuilding(w.t, 'house', 2, 2).id;
    const heard = new Map<string, number>();
    let most = 0;
    let time = 0;
    asked.length = 0;
    w.pass(6, () => {
      time += LOOK;
      most = Math.max(most, asked.length);
      asked.length = 0;
      for (const { name } of [home, first, last])
        if (!heard.has(name) && w.town.company(name, id)) heard.set(name, time);
    });
    expect(heard.get('home')).toBeCloseTo(LOOK, 5);
    expect(Math.max(heard.get('first') ?? 99, heard.get('last') ?? 99)).toBeLessThan(4);
    expect(most).toBe(1);
  });

  it('places are looked for only in the yard that is new: at home all others lie where they lay', () => {
    const w = inTown('m8', COMPANIES);
    w.pass(1);
    // What each yard has found: who is kept there, and where they lie and eat.
    const found = (c: Company): unknown => (c as unknown as { filled?: unknown }).filled;
    const before = new Map(w.town.companies.filter(found).map((c) => [c, found(c)]));
    expect(before.size).toBeGreaterThan(40);
    const house = setBuilding(w.t, 'house', 2, 2);
    w.pass(6);
    const anew = [...before].filter(([c, was]) => found(c) !== was).map(([c]) => `${c.sort.name} ${c.site}`);
    expect(anew).toEqual([]);
    expect(w.town.companies.some((c) => c.building?.id === house.id && found(c))).toBe(true);
  });
});
