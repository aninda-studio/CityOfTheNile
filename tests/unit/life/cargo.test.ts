// SPDX-License-Identifier: GPL-3.0-or-later
//
// What ships and boats carry: it stands in the room that each of them has for it, goes with her as she turns and rocks,
// belongs to its age and its season, and her card counts it. That nobody treads on it or sees it change is asked in the
// year of boats.test.ts.
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../../src/content';
import { TEXT_EN } from '../../../src/content/text';
import type { Being } from '../../../src/life/being';
import { Cargo, type Good, planned } from '../../../src/life/boats/cargo';
import { deckAt, type Hold, holdOf, pointOf, seatsOf, wayOver } from '../../../src/life/boats/crew';
import { Crew } from '../../../src/life/boats/duties';
import { TRADERS, VOYAGES } from '../../../src/life/boats/voyages';
import { Company, type CompanyKind } from '../../../src/life/company';
import { hullOf } from '../../../src/life/kinds/boats';
import type { Laid } from '../../../src/life/laid';
import { type Row, stay } from '../../../src/life/steps';
import type { Seat } from '../../../src/life/types';
import { isBoat, isLarge, river, within } from './river';
import { lifeOf, openTown, wholeMap } from './towns';

const BOATS = ['boat', 'boat-m7', 'boat-m8'] as const;
const SHIPS = ['crescent', 'ship', 'ship-m3', 'ship-m7', 'ship-m8'] as const;
const GOODS: readonly Good[] = ['jar', 'sack', 'bale', 'basket', 'beam', 'stone-block'];
const ROUND: ReadonlySet<Good> = new Set(['jar', 'basket']);

class Afloat extends Company {
  override muster(): void {
    this.keep('boat', this.sort.name, 1);
  }
  override *live(): Row {
    yield stay('stand', 1000, 'moor');
  }
}

/** A boat by herself, in the middle of a town that is of that age and stands at that day of its year. */
function hull(name: string, age = 5, day = 200) {
  const t = openTown('test');
  const found: CompanyKind['found'] = (town, site, sort) => new Afloat(town, site, sort);
  const life = lifeOf([{ name, sites: () => [1], found }]);
  const look = (): void => {
    Object.assign(life.town, { age });
    life.update(t.state, t.ctx, wholeMap(t.state), 0);
  };
  t.state.day = day;
  look();
  const [company] = life.town.companies;
  const [boat] = company.members;
  Object.assign(boat, { x: 27, y: 30, heading: 0.7, skips: 0, pitch: 0, roll: 0 });
  Object.assign(life.town, { age });
  return { boat, laid: company.laid, life, look };
}

/** The corners of a thing where it lies now, on the map. */
function corners({ x, y, heading, body, size }: Laid): [number, number][] {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const [long, broad] = [(body.box[0] / 2) * size, (body.box[1] / 2) * size];
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => [x + a * long * c - b * broad * s, y + a * long * s + b * broad * c]);
}

/** The room for goods on a deck. */
const roomOf = (boat: Being): Hold => holdOf(boat) ?? { from: 0, to: 0, left: 0, right: 0 };

/** By how much two things are in each other's way, seen from above, in tiles: 0 where they only touch. */
function inEachOther(a: Laid, b: Laid, areRound: boolean): number {
  if (areRound) {
    const [r, q] = [a, b].map(({ body }) => (body.box[0] + body.box[1]) / 4);
    return Math.max(0, r + q - Math.hypot(a.x - b.x, a.y - b.y));
  }
  let least = Number.POSITIVE_INFINITY;
  for (const turn of [a.heading, a.heading + Math.PI / 2, b.heading, b.heading + Math.PI / 2]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [p, q] = [a, b].map((thing) => corners(thing).map(([x, y]) => x * c + y * s));
    least = Math.min(least, Math.min(Math.max(...p) - Math.min(...q), Math.max(...q) - Math.min(...p)));
  }
  return Math.max(0, least);
}

/** What a boat has on board on so many voyages, one after another. */
function* voyages(name: string, most: number, age?: number, day?: number) {
  const ship = hull(name, age, day);
  const cargo = new Cargo(ship.boat, ship.laid, 1);
  for (let k = 0; k < most; k++) {
    const bound = k % 2 ? 1 : -1;
    cargo.changes(bound);
    for (const thing of ship.laid) thing.moves?.(thing);
    yield { ...ship, cargo, bound };
  }
}

describe('goods on deck', () => {
  it.each([...BOATS, ...SHIPS])(
    'stand on the deck of a %s, inside her rails, and not in one another',
    (name) => {
      const seen = new Set<Good>();
      for (const { boat, laid, cargo } of voyages(name, 60)) {
        expect(laid.length).toBe(cargo.pieces.length);
        expect(laid.length).toBeGreaterThan(0);
        expect(laid.length).toBeLessThanOrEqual(20);
        const { from, to, left, right } = roomOf(boat);
        for (const [k, { good, thing, ahead, side, height }] of cargo.pieces.entries()) {
          seen.add(good);
          for (const [x, y] of corners(thing)) {
            expect(within(boat, x, y), `${good} ${k}`).toBeGreaterThan(0.015);
            // Whoever goes past the place for goods keeps farther from it than that.
            const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
            const [on, off] = [(x - boat.x) * c + (y - boat.y) * s, (y - boat.y) * c - (x - boat.x) * s];
            expect(Math.max(from - on, on - to, left - off, off - right), `${good} ${k}`).toBeLessThan(0.04);
          }
          const up = height - deckAt(boat, ahead);
          expect(up).toBeGreaterThanOrEqual(0);
          // The lowest stand on the boards, and every other on at least one of those that lie lower.
          if (up < 1e-6) continue;
          const lower = cargo.pieces
            .slice(0, k)
            .filter((other) => other.good === good && other.height < height - 0.01);
          const carries = lower.some(({ ahead: x, side: y, thing: { body } }) => {
            const reach = Math.max(body.box[0], body.box[1]);
            return Math.abs(x - ahead) < reach / 2 + 0.01 && Math.abs(y - side) < reach / 2 + 0.01;
          });
          expect(carries, `${good} ${k}`).toBe(true);
        }
        // Soft sacks press each other flat where they touch, by a quarter of their breadth; nothing else gives way.
        for (const [k, a] of cargo.pieces.entries())
          for (const b of cargo.pieces.slice(k + 1)) {
            const higher = a.height - deckAt(boat, a.ahead) - (b.height - deckAt(boat, b.ahead));
            if (Math.abs(higher) > 0.01) continue;
            const gives = a.good === 'sack' && b.good === 'sack' ? 0.032 : 0.009;
            const off = inEachOther(a.thing, b.thing, ROUND.has(a.good) && ROUND.has(b.good));
            if (off > gives) expect([a.good, b.good, off]).toEqual([]);
          }
      }
      expect(seen.size).toBeGreaterThan(3);
    },
  );

  it('go with the ship as she turns, rocks and leans, and are drawn as long as she is seen', () => {
    const { boat, laid, life, look } = hull('ship');
    const cargo = new Cargo(boat, laid, 3);
    cargo.changes(-1);
    const drawn = () =>
      life.figures.slice(0, life.count).filter((f) => f.body.set === 'things' && f.who === 0).length;
    for (const [x, y, heading, pitch, roll] of [
      [27, 30, 0.7, 0, 0],
      [31, 22, 4.1, 0.03, 0.05],
      [12, 41, 2.6, -0.04, -0.06],
    ]) {
      Object.assign(boat, { x, y, heading, pitch, roll });
      look();
      expect(drawn()).toBe(cargo.pieces.length);
      for (const { thing, ahead, side, height, turn } of cargo.pieces) {
        const at = pointOf(boat, { ahead, side, height });
        expect([thing.x, thing.y, thing.z]).toEqual([at.x, at.y, at.z]);
        expect(thing.heading).toBeCloseTo(boat.heading + turn);
        // A deck that rises to the bow lifts the end of a thing that points there, and tips one that lies across.
        const rises = thing.pitch * Math.cos(turn) + thing.roll * Math.sin(turn);
        const leans = thing.roll * Math.cos(turn) - thing.pitch * Math.sin(turn);
        const slope = Math.atan((deckAt(boat, ahead + 0.02) - deckAt(boat, ahead - 0.02)) / 0.04);
        expect(Math.abs(rises - boat.pitch - slope)).toBeLessThan(0.09);
        expect(leans).toBeCloseTo(boat.roll);
      }
    }
    boat.hidden = true;
    look();
    expect(drawn()).toBe(0);
  });

  it('leave a way past them on every ship, from each place on her deck to every other', () => {
    for (const name of SHIPS) {
      const { boat } = hull(name);
      const { from, to, left, right } = roomOf(boat);
      expect(to - from, name).toBeGreaterThan(0.2);
      const places = seatsOf(boat, 'row', 'paddle', 'steer', 'look', 'haul', 'over', 'door', 'plank');
      expect(places.length).toBeGreaterThan(8);
      const wrong: number[][] = [];
      for (const a of places)
        for (const b of places) {
          const way = [a, ...wayOver(boat, a, b), b];
          for (const [k, next] of way.entries()) {
            const last = way[k - 1] ?? next;
            for (let q = 0; q <= 1; q += 0.05) {
              const ahead = last.ahead + (next.ahead - last.ahead) * q;
              const side = last.side + (next.side - last.side) * q;
              const isIn =
                ahead > from - 0.02 && ahead < to + 0.02 && side > left - 0.02 && side < right + 0.02;
              // Nor does it lead over her rail.
              if (isIn || Math.abs(side) > boat.breadth / 2) wrong.push([a.ahead, a.side, b.ahead, b.side]);
            }
          }
        }
      expect(wrong, name).toEqual([]);
    }
  });

  it('leave out no bed but one under them', () => {
    const lost: Record<string, number> = {};
    for (const name of SHIPS) {
      const { boat } = hull(name);
      const { beds } = new Crew(boat, hullOf(boat.kind).by) as unknown as { beds: (Seat | undefined)[] };
      const { from, to, left, right } = roomOf(boat);
      const open = seatsOf(boat, 'lie');
      lost[name] = open.filter((bed) => !beds.includes(bed)).length;
      // Whoever sleeps there lies along her: from his feet to his head it is a third of a tile.
      for (const { ahead, side } of open.filter((bed) => beds.includes(bed))) {
        const isFree = ahead + 0.17 < from || ahead - 0.17 > to || side + 0.05 < left || side - 0.05 > right;
        expect(isFree, `${name} ${ahead} ${side}`).toBe(true);
      }
    }
    expect(lost).toEqual({ crescent: 0, ship: 0, 'ship-m3': 0, 'ship-m7': 1, 'ship-m8': 0 });
  });
});

describe('goods on the mats of a dock', () => {
  it('lie with their long side to the men who carry them, however many would have room the other way round', () => {
    const { ids } = river('m5', 8, []).life.town;
    const mats = { from: -0.33, to: 0.33, left: -0.28, right: 0.28 };
    for (const n of [3, 7, 12]) {
      const beams = planned(ids, mats, [['beam', 1]], (_, all) => Math.min(all, n), 5);
      expect(beams).toHaveLength(n);
      expect(beams.filter(({ turn }) => Math.abs(Math.sin(turn)) > 0.1)).toEqual([]);
    }
  });
});

describe('what a ship carries', () => {
  /** The goods on board on many voyages up the river (1) or down it (-1). */
  const carried = (name: string, bound: 1 | -1, age?: number, day?: number): Set<Good> => {
    const goods = new Set<Good>();
    for (const voyage of voyages(name, 160, age, day))
      if (voyage.bound === bound) for (const { good } of voyage.cargo.pieces) goods.add(good);
    return goods;
  };

  it('is another load each time, now and then hardly anything', () => {
    const loads = new Set<string>();
    const numbers: number[] = [];
    for (const { cargo } of voyages('ship', 80)) {
      numbers.push(cargo.pieces.length);
      loads.add([...new Set(cargo.pieces.map(({ good }) => good))].join(' and '));
    }
    expect([...loads].sort()).toEqual([
      'bale and jar',
      'basket and bale',
      'basket and jar',
      'beam',
      'jar',
      'sack',
    ]);
    expect(numbers.filter((n) => n < 5).length).toBeGreaterThan(2);
    expect(numbers.filter((n) => n < 5).length).toBeLessThan(25);
    expect(Math.max(...numbers)).toBeGreaterThan(15);
  });

  it('is stone for the pyramid only in the age of the pyramids, down the river, from July to November', () => {
    const stone = (bound: 1 | -1, age: number, day: number, name = 'ship') =>
      carried(name, bound, age, day).has('stone-block');
    expect([stone(-1, 5, 6), stone(-1, 5, 157), stone(-1, 5, 365 + 60)]).toEqual([true, true, true]);
    expect([stone(-1, 5, 5), stone(-1, 5, 158), stone(-1, 5, 300)]).toEqual([false, false, false]);
    expect([stone(1, 5, 60), stone(-1, 4, 60), stone(-1, 6, 60)]).toEqual([false, false, false]);
    // A small boat has no room for one.
    expect(stone(-1, 5, 60, 'boat')).toBe(false);
  });

  it('is beams only on the way up, and only where her deck is long enough for them', () => {
    expect(SHIPS.filter((name) => carried(name, 1).has('beam'))).toEqual(['ship', 'ship-m3', 'ship-m8']);
    expect([...BOATS, ...SHIPS].filter((name) => carried(name, -1).has('beam'))).toEqual([]);
    expect(BOATS.filter((name) => carried(name, 1).has('beam'))).toEqual([]);
  });

  it('changes nothing on a raft of papyrus and in a canoe: there is room for people only', () => {
    for (const name of ['skiff', 'canoe']) {
      const { boat, laid } = hull(name);
      const cargo = new Cargo(boat, laid, 1);
      cargo.changes(1);
      expect([laid.length, cargo.told()]).toEqual([0, []]);
    }
  });
});

describe('the card of a ship', () => {
  it('counts what she carries', () => {
    const r = river('m8', 9, [VOYAGES, TRADERS]);
    r.pass(5);
    const ships = r.life.town.beings.filter((me) => isBoat(me) && me.kind.name !== 'skiff');
    expect(ships.length).toBeGreaterThan(3);
    for (const ship of ships) {
      const { cargo } = ship.company as unknown as { cargo: Cargo };
      const counts = new Map<string, number>();
      for (const { good } of cargo.pieces) counts.set(good, (counts.get(good) ?? 0) + 1);
      const lines = r.life.describe(ship.who)?.lines ?? [];
      const told = lines.filter(({ key }) => key.startsWith('life.line.load.'));
      // A trader whose goods have just gone ashore has nothing to count.
      if (counts.size === 0) expect(told).toEqual([{ key: 'life.line.load.none' }]);
      else expect(told.length).toBe(counts.size);
      for (const [k, [good, n]] of [...counts].entries()) {
        const name = `life.line.load.${k > 0 ? 'also.' : ''}${good}`;
        expect(told[k].key).toBe(n === 1 ? `${name}.one` : name);
        if (n > 1) expect([n, `life.n.${n}`]).toContain(told[k].args?.n);
      }
    }
  });

  it('says that there is nothing on a deck that has been cleared', () => {
    const { boat, laid } = hull('ship');
    const cargo = new Cargo(boat, laid, 1);
    expect(cargo.told()).toEqual([{ key: 'life.line.load.none' }]);
  });

  it('has words for every good, and for the home of the traders of every mission with a dock', () => {
    const has = (key: string): boolean => key in TEXT_EN;
    // White stone is always the whole of a load.
    const names = GOODS.flatMap((good) => (good === 'stone-block' ? [good] : [good, `also.${good}`]));
    const words = names.flatMap((name) => [name, `${name}.one`]);
    expect([...words, 'none'].filter((name) => !has(`life.line.load.${name}`))).toEqual([]);
    const missions = CONTENT.missions.filter((m) => m.allowed.buildings.includes('dock'));
    expect(missions.length).toBeGreaterThan(8);
    for (const { id, partners } of missions) {
      const from = partners.map((p) => p.id.split('.').pop()).filter((name) => has(`life.line.from.${name}`));
      expect([id, from.length]).toEqual([id, 1]);
    }
  });

  it('says where a ship comes from that calls at the dock, and of no other', () => {
    const r = river('m8', 9, [VOYAGES, TRADERS]);
    r.pass(5);
    // In whichever order the partners stand.
    const { town } = r.life;
    const partners = [...town.mission.partners].reverse();
    Object.defineProperty(town, 'mission', { value: { ...town.mission, partners } });
    const said = r.life.town.beings.filter(isLarge).map((ship) => {
      const lines = r.life.describe(ship.who)?.lines ?? [];
      return [ship.company.sort.name, lines.filter(({ key }) => key === 'life.line.from.north').length];
    });
    expect(said.filter(([sort]) => sort === 'traders')).toEqual([['traders', 1]]);
    expect(said.filter(([sort]) => sort === 'voyages').every(([, n]) => n === 0)).toBe(true);
    expect(said.length).toBeGreaterThan(1);
  });
});
