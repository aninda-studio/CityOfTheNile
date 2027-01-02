// SPDX-License-Identifier: GPL-3.0-or-later
//
// Those that live with a herd: the cattle egrets, against the card "egret" of docs/research/life/birds.md.
import { describe, expect, it } from 'vitest';
import { Egrets, FOLLOWERS } from '../../../src/life/beasts/followers';
import { HERDS, Herd } from '../../../src/life/beasts/herd';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { Alarm } from '../../../src/life/needs';
import { addHerds } from './report';
import { lifeOf, openTown, type TownName, wholeMap } from './towns';

const JANUARY = 200;
const MAY = 320;

/** With every herd of cattle, whatever the table of who is met when says. */
const ALWAYS: CompanyKind = {
  ...(FOLLOWERS[0] as CompanyKind),
  sites: (town) =>
    town.companies.filter((c) => c instanceof Herd && c.ofCattle && c.members.length > 3).map((c) => c.site),
};

/** A town with herds and egrets, opened before the day begins, and one herd of cattle with the egrets that belong to it. */
function egretsOf(name: TownName, day: number, pastures = 6) {
  const t = openTown(name);
  t.state.day += day - (t.state.day % 365);
  addHerds(t, pastures);
  const life = lifeOf([HERDS, ALWAYS], 4);
  const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
  look(0);
  const flocks = life.town.companies.filter((c): c is Egrets => c instanceof Egrets);
  const herds = life.town.companies.filter((c): c is Herd => c instanceof Herd);
  const flock = flocks[0] as Egrets;
  const herd = herds.find((h) => h.site === flock.site) as Herd;
  let hour = -1;
  const pass = (seconds: number, seen?: () => void): void => {
    for (let s = 0; s < seconds; s += 1 / 30) {
      if (hour >= 0) for (const h of herds) h.clock.hour = hour;
      look(1 / 30);
      seen?.();
    }
  };
  const cattle = (): Being[] => herd.members.filter((m) => ['cow', 'ox', 'calf'].includes(m.role));
  return {
    life,
    flocks,
    herds,
    flock,
    herd,
    cattle,
    egrets: flock.members,
    pass,
    at(h: number, seconds = 1): void {
      hour = h;
      pass(seconds);
    },
    /** Lets the herd come to where it is going at this hour, which may take a minute, and the birds after it. */
    settles(h: number): void {
      hour = h;
      pass(1);
      for (let k = 0; k < 120 && !herd.settled; k++) pass(1);
      expect(herd.settled).toBe(true);
      pass(30);
    },
    /** Tiles from one egret to the nearest beast of the herd. */
    off: (me: Being): number => Math.min(...cattle().map((m) => me.distanceTo(m.x, m.y))),
  };
}

describe('cattle egrets', () => {
  it('go with herds of cattle, and with no flock of sheep', () => {
    const w = egretsOf('m5', JANUARY, 10);
    expect(w.flocks.length).toBeGreaterThanOrEqual(1);
    for (const f of w.flocks) expect(w.herds.find((h) => h.site === f.site)?.ofCattle).toBe(true);
    expect(w.egrets.length).toBeGreaterThanOrEqual(4);
    expect(w.egrets.length).toBeLessThanOrEqual(9);
  });

  it('keep at the feet of the beasts while these graze', () => {
    const w = egretsOf('m5', JANUARY);
    w.settles(8);
    let near = 0;
    let looks = 0;
    w.pass(60, () => {
      for (const me of w.egrets) {
        looks++;
        if (w.off(me) < 1) near++;
      }
    });
    expect(near / looks).toBeGreaterThan(0.8);
  });

  it('dart, stab and stand with the neck stretched, each at another moment', () => {
    const w = egretsOf('m5', JANUARY);
    w.settles(8);
    const did = new Set<string>();
    let alike = 0;
    let looks = 0;
    w.pass(90, () => {
      for (const me of w.egrets) did.add(me.step?.why ?? '');
      looks++;
      if (w.egrets.every((me) => me.actName === 'peck')) alike++;
    });
    for (const why of ['dart', 'stab', 'look', 'strut']) expect([...did]).toContain(why);
    expect(alike / looks).toBeLessThan(0.05);
  });

  it('are borne along on a back, never more than two of them, and are down before the cow walks off', () => {
    let rode = 0;
    for (const name of ['m5', 'm8'] as const) {
      const w = egretsOf(name, JANUARY);
      w.settles(8);
      w.pass(200, () => {
        const up = w.egrets.filter((me) => me.bearer !== null);
        expect(up.length).toBeLessThanOrEqual(2);
        for (const me of up) {
          const cow = me.bearer as Being;
          rode++;
          if (me.stepTime < 0.5) continue;
          // On the back, not beside it or in the air above.
          expect(me.distanceTo(cow.x, cow.y)).toBeLessThan(cow.length * 0.3);
          expect(me.z).toBeGreaterThan(0.1);
          expect(me.z).toBeLessThan(0.36);
          expect(cow.speed).toBeLessThan(0.35);
        }
      });
    }
    expect(rode).toBeGreaterThan(60);
  });

  it('come after the herd when it has gone to other ground', () => {
    const w = egretsOf('m5', JANUARY);
    w.settles(8);
    const before = w.herds.map((h) => ({ x: h.place?.x ?? 0, y: h.place?.y ?? 0 }));
    // Towards noon every herd that has water in reach goes to it, one of them twenty tiles.
    w.at(11.8, 120);
    let went = 0;
    for (const flock of w.flocks) {
      const k = w.herds.findIndex((h) => h.site === flock.site);
      const [herd, was] = [w.herds[k] as Herd, before[k] as { x: number; y: number }];
      if (Math.hypot((herd.place?.x ?? 0) - was.x, (herd.place?.y ?? 0) - was.y) < 4) continue;
      went++;
      expect(herd.settled).toBe(true);
      const cattle = herd.members.filter((m) => ['cow', 'ox', 'calf'].includes(m.role));
      const company = flock.members.filter((me) => cattle.some((m) => me.distanceTo(m.x, m.y) < 2.5));
      expect(company.length).toBeGreaterThanOrEqual(flock.members.length * 0.7);
    }
    expect(went).toBeGreaterThanOrEqual(2);
  });

  it('keep their feet out of deep water while the cattle go to drink', () => {
    for (const name of ['m5', 'm8'] as const) {
      const w = egretsOf(name, JANUARY);
      w.settles(8);
      let [onFoot, tooDeep] = [0, 0];
      for (const hour of [10, 11, 12, 13, 14]) {
        w.at(hour, 0.1);
        w.pass(30, () => {
          for (const me of w.flocks.flatMap((f) => f.members)) {
            if (me.air || me.hidden || me.z > 0 || me.bearer) continue;
            onFoot++;
            if (w.life.town.land.depthAt(me.x, me.y) > me.kind.wades + 0.06) tooDeep++;
          }
        });
      }
      expect(onFoot).toBeGreaterThan(50000);
      expect(tooDeep / onFoot).toBeLessThan(0.0005);
    }
  });

  it('sleep in the trees when the herd is in its pen', () => {
    const w = egretsOf('m5', JANUARY);
    w.at(9, 30);
    w.at(19, 70);
    expect(w.egrets.every((me) => me.actName === 'sleep' && !me.air)).toBe(true);
    expect(w.egrets.filter((me) => me.z > 0.3).length).toBeGreaterThanOrEqual(w.egrets.length * 0.7);
  });

  it('pick the flies off a cow that lies at noon', () => {
    const w = egretsOf('m5', MAY);
    w.settles(12.6);
    expect(w.herd.stage).toBe('rest');
    // All the herds of the town: a small flock may find no fly for minutes.
    const flies = w.flocks.map(() => 0);
    w.pass(150, () => {
      for (const [k, flock] of w.flocks.entries()) {
        const herd = w.herds.find((h) => h.site === flock.site) as Herd;
        for (const me of flock.members) {
          // On its way there it may still be bringing its head up from the last stab.
          if (me.step?.do !== 'stay' || me.step.why !== 'flies' || me.actName !== 'peck') continue;
          flies[k] = (flies[k] as number) + 1;
          expect(Math.min(...herd.members.map((m) => me.distanceTo(m.x, m.y)))).toBeLessThan(0.36);
        }
      }
    });
    expect(w.flocks.length).toBeGreaterThanOrEqual(4);
    expect(flies.filter((n) => n > 20).length).toBeGreaterThanOrEqual(3);
  });

  it('let a man come near among cattle, and then only the one flits to another beast', () => {
    const w = egretsOf('m5', JANUARY);
    w.settles(8);
    const man = w.herd.member('herdsman') as Being;
    const me = w.egrets.find((m) => !m.air && m.bearer === null) as Being;
    const { moves } = w.flock;
    w.life.town.frighten(me, man, Alarm.Go);
    w.pass(6);
    expect(w.flock.moves).toBe(moves);
    expect(w.off(me)).toBeLessThan(1.6);
  });
});
