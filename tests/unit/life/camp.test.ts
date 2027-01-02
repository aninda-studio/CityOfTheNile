// SPDX-License-Identifier: GPL-3.0-or-later
//
// Those of a crew for whom there is no room to lie on board sleep on the bank beside their ship
// (src/life/boats/camp.ts); and by day those who have nothing to do on deck do not all do the same (leisure.ts).
import { describe, expect, it } from 'vitest';
import { removeBuilding } from '../../../src/core/construction';
import { outOf } from '../../../src/life/afloat';
import type { Being } from '../../../src/life/being';
import { onTheBank, seatsOf } from '../../../src/life/boats/crew';
import { TRADERS, VOYAGES } from '../../../src/life/boats/voyages';
import type { Company } from '../../../src/life/company';
import { G } from '../../../src/life/land';
import { turnBetween } from '../../../src/life/walk';
import { Crews, isCrew, isLarge, type River, river } from './river';

/** A large ship that lies at the bank, and her crew. */
interface Tied {
  readonly company: Company;
  readonly ship: Being;
  readonly crew: Being[];
}

const tiedUp = ({ life }: River): Tied[] =>
  life.town.companies.flatMap((company) => {
    const ship = company.members.find(isLarge);
    const lies =
      ship && !ship.hidden && !ship.underWay && /moor|dock/.test(life.describe(ship.who)?.why ?? '');
    return lies ? [{ company, ship, crew: company.members.filter(isCrew) }] : [];
  });

const hourOf = ({ company }: Tied): number => company.clock.hour;
const matsOf = ({ company }: Tied): number => company.laid.filter(({ body }) => body.name === 'mat').length;
const isAsleep = (me: Being): boolean => me.actName === 'sleep';
const isBack = (me: Being): boolean => !me.ashore && !me.bearing;

describe('a camp on the bank', () => {
  it('takes in all for whom there is no room on board, and is gone in the morning', () => {
    const r = river('m8', 16.5, [VOYAGES]);
    r.day = 150;
    const crews = new Crews(r.life);
    let awake = 0;
    let nights = 0;
    let mornings = 0;
    const left: string[] = [];
    r.pass(122, (dt) => {
      crews.look(dt);
      for (const tied of tiedUp(r)) {
        const hour = hourOf(tied);
        if (hour > 21 || hour < 4) {
          nights += dt;
          for (const me of tied.crew) if (!isAsleep(me)) awake += dt;
          // As many mats as there are sleepers on the bank, and nobody has brought one for nothing.
          if (matsOf(tied) !== tied.crew.filter((me) => me.ashore).length) left.push(`mats ${hour}`);
        } else if (hour > 9 && hour < 10) {
          mornings += dt;
          if (matsOf(tied) > 0 || !tied.crew.every(isBack)) left.push(`left behind ${hour}`);
        }
      }
    });
    expect([nights, mornings].every((seconds) => seconds > 15)).toBe(true);
    expect(crews.camped).toBeGreaterThan(150);
    expect([awake, crews.astray, crews.trodden]).toEqual([0, 0, 0]);
    expect(left).toEqual([]);
    expect([...crews.untrue]).toEqual([]);
  });

  it('lies behind a belt of corn if need be, and nobody goes through the corn', () => {
    const r = river('m5', 15.6, [VOYAGES]);
    r.day = 150;
    r.pass(10);
    const { land } = r.life.town;
    const [tied] = tiedUp(r);
    if (!tied) throw new Error('no ship at the bank');
    // It grows round her hull, too near for a mat before it, and leaves one narrow way through, straight ahead of her
    // bow; and a second field lies across that way. She moves a little as the river falls, and the corn does not.
    const { x, y, heading, length, breadth } = tied.ship;
    const lay = { x, y, heading, length, breadth } as Being;
    const isCorn = (at: { x: number; y: number }, inside = 0): boolean => {
      const { ahead, side } = onTheBank(lay, at);
      const off = outOf(lay, ahead, side);
      const isWay = ahead > 1 && Math.abs(side) < 0.15 + inside;
      if (ahead > 2.1 + inside && ahead < 3.2 - inside && Math.abs(side) < 1.3 - inside) return true;
      return !isWay && off > 0.1 + inside && off < 0.5 - inside;
    };
    const { groundAt } = land;
    land.groundAt = (x, y) => (isCorn({ x, y }) ? G.Ripe : groundAt.call(land, x, y));
    const crews = new Crews(r.life);
    let trampled = 0;
    let behind = 0;
    r.pass(100, (dt) => {
      crews.look(dt);
      for (const me of tied.crew) {
        if (!me.ashore) continue;
        if (isCorn(me, 0.06)) trampled += dt;
        const { ahead, side } = onTheBank(lay, me);
        if (isAsleep(me) && outOf(lay, ahead, side) > 0.5) behind += dt;
      }
    });
    expect(behind).toBeGreaterThan(30);
    expect([trampled, crews.astray, crews.trodden]).toEqual([0, 0, 0]);
  });

  it('is there at once when the town is opened by night', () => {
    const r = river('m8', 23, [VOYAGES]);
    r.pass(0.1);
    const ships = tiedUp(r);
    expect(ships.length).toBeGreaterThan(1);
    for (const { ship, crew, company } of ships) {
      const beds = seatsOf(ship, 'lie', 'cabin', 'roof').length;
      const out = crew.filter((me) => me.ashore);
      expect(crew.map((me) => me.actName)).toEqual(crew.map(() => 'sleep'));
      // Goods on deck may cover one of the places.
      expect(out.length).toBeGreaterThanOrEqual(Math.max(0, crew.length - beds));
      expect(out.length).toBeGreaterThan(0);
      expect(company.laid.filter(({ body }) => body.name === 'mat').length).toBe(out.length);
    }
  });

  it('is broken up when the river comes, and nobody stays behind or lies down in the wet', () => {
    const r = river('m5', 21.5, [VOYAGES]);
    r.day = 150;
    r.pass(1);
    const out = tiedUp(r).flatMap(({ crew }) => crew.filter((me) => me.ashore));
    expect(out.length).toBeGreaterThan(4);
    // Overnight the river does not come as fast as that. Whoever lies there gets up all the same.
    r.day = 62;
    r.pass(1);
    const wet = out.filter((me) => r.life.town.land.depthAt(me.x, me.y) > 0);
    expect(wet.length).toBeGreaterThan(2);
    expect(wet.map(isAsleep)).toEqual(wet.map(() => false));
    const crews = new Crews(r.life);
    const back = new Set<Being>();
    r.pass(22, (dt) => {
      crews.look(dt);
      for (const me of wet) if (isBack(me)) back.add(me);
    });
    expect(back.size).toBe(wet.length);
    expect(crews.astray).toBe(0);
  });

  it('is set up on dry ground in the flood too', () => {
    const r = river('m5', 16, [VOYAGES]);
    r.day = 62;
    const { land } = r.life.town;
    const crews = new Crews(r.life);
    let soaked = 0;
    r.pass(65, (dt) => {
      crews.look(dt);
      for (const tied of tiedUp(r))
        for (const { body, x, y } of tied.company.laid)
          if (body.name === 'mat' && land.depthAt(x, y) > 0) soaked += dt;
    });
    expect([crews.astray, crews.trodden, soaked]).toEqual([0, 0, 0]);
    expect(crews.camped).toBeGreaterThan(50);
  });

  it('is not set up where no dry place is left: they sit it out on board, and the card says that they keep watch', () => {
    const r = river('m5', 16, [VOYAGES]);
    r.life.town.dry = () => false;
    let watches = 0;
    let ashore = 0;
    r.pass(60, (dt) => {
      for (const tied of tiedUp(r)) {
        ashore += tied.crew.filter((me) => me.ashore).length * dt;
        if (hourOf(tied) < 22 && hourOf(tied) > 4) continue;
        const awake = tied.crew.filter((me) => !isAsleep(me));
        watches += awake.length * dt;
        for (const me of awake) expect(r.life.describe(me.who)?.act).toBe('watch');
      }
    });
    expect(ashore).toBe(0);
    expect(watches).toBeGreaterThan(50);
  });

  it('is broken up in the night when her dock is pulled down, and she takes everybody along', () => {
    const r = river('m5', 22, [TRADERS]);
    r.day = 150;
    r.pass(1);
    const [tied] = tiedUp(r);
    if (!tied) throw new Error('no ship at the dock');
    const { ship, crew } = tied;
    expect(crew.filter((me) => me.ashore).length).toBeGreaterThan(1);
    const { state, ctx } = r.t;
    for (const b of state.buildings.filter(({ type }) => type === 'dock')) removeBuilding(state, ctx, b);
    let alone = 0;
    r.pass(60, (dt) => {
      if (ship.underWay && crew.some((me) => me.ashore)) alone += dt;
    });
    expect(crew.map(isBack)).toEqual(crew.map(() => true));
    expect([matsOf(tied), alone, ship.underWay]).toEqual([0, 0, true]);
  });
});

describe('a crew that has nothing to do', () => {
  it('does not sit in two rows: some talk, some eat, some twist cord, each with his face to another side', () => {
    const r = river('m8', 7.5, [VOYAGES]);
    r.day = 150;
    r.pass(8);
    const seen = new Map<string, number>();
    let all = 0;
    let alike = 0;
    let looks = 0;
    r.pass(20, (dt) => {
      for (const { ship, crew } of tiedUp(r)) {
        const hands = crew.filter((me) => me.role === 'hand' && me.bearer === ship && !me.ashore);
        const acts = new Map<string, number>();
        for (const { actName } of hands) acts.set(actName, (acts.get(actName) ?? 0) + 1);
        for (const [act, n] of acts) seen.set(act, (seen.get(act) ?? 0) + n * dt);
        looks += dt;
        if (Math.max(...acts.values()) > hands.length * 0.7) alike += dt;
        all += hands.length * dt;
      }
    });
    for (const act of ['sit', 'squat', 'mend', 'talk'])
      expect([act, seen.get(act) ?? 0]).not.toEqual([act, 0]);
    expect(alike).toBeLessThan(looks * 0.15);
    // Nobody only walks about.
    expect(seen.get('walk') ?? 0).toBeLessThan(all * 0.1);
  });

  it('has two of one bench talk with each other, and not one of them with the air', () => {
    const r = river('m8', 7.5, [VOYAGES]);
    r.day = 150;
    r.pass(8);
    let talks = 0;
    let alone = 0;
    let askew = 0;
    r.pass(40, (dt) => {
      for (const { ship, crew } of tiedUp(r))
        for (const me of crew) {
          if (me.actName !== 'talk' || me.ashore || me.stepTime < 1) continue;
          talks += dt;
          const mate = crew.find((o) => o.role === me.role && o.n === (me.n ^ 1) && o.bearer === ship);
          if (mate?.actName !== 'talk') alone += dt;
          else if (Math.abs(turnBetween(me.heading, Math.atan2(mate.y - me.y, mate.x - me.x))) > 0.25)
            askew += dt;
        }
    });
    expect(talks).toBeGreaterThan(20);
    expect([alone < talks * 0.05, askew]).toEqual([true, 0]);
  });
});
