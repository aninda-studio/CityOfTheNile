// SPDX-License-Identifier: GPL-3.0-or-later
//
// The pen of a pasture: who lies where in it, how a herd leaves it by the one gate, and how it comes home.
import { describe, expect, it } from 'vitest';
import type { Herd } from '../../../src/life/beasts/herd';
import type { Being } from '../../../src/life/being';
import { gapBetween, type Lying } from '../../../src/life/crowd';
import { foldOf, roomInFold } from '../../../src/life/folds';
import { herdOf, STARTS } from './herd-of';
import type { TownName } from './towns';

const JANUARY = 200;
const PEOPLE = new Set(['herdsman', 'boy', 'dog']);
const YOUNG = new Set(['calf', 'foal', 'lamb', 'kid']);

const beasts = (h: Herd): Being[] => h.members.filter((m) => !PEOPLE.has(m.role) && !m.leaving);
const inPen = (m: Being): boolean => m.door !== null && !m.hidden;
/** The body of somebody as it lies now; a copy of the being itself would lack its measures. */
const body = ({ x, y, heading, length, breadth }: Being): Lying => ({ x, y, heading, length, breadth });

/** Whether somebody holds its mouth over one of the trays, which are 34 by 11 hundredths of a tile. */
function overATray({ building: b }: Herd, m: Being): boolean {
  if (!b) return false;
  const x = m.x + Math.cos(m.heading) * m.mouth - b.x;
  const y = m.y + Math.sin(m.heading) * m.mouth - b.y;
  return foldOf(b).trays.some(([tx, ty, turn]) => {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    const [along, aside] = [c * (x - tx) + s * (y - ty), c * (y - ty) - s * (x - tx)];
    return Math.abs(along) < 0.17 && Math.abs(aside) < 0.055;
  });
}

/** How far somebody has come out through the gate of its pen; below 0 it is still inside. */
function through(h: Herd, m: Being): number {
  const b = h.building;
  if (!b) return 0;
  const { x, y, face } = h.town.places.door(b);
  return -((m.x - x) * Math.cos(face) + (m.y - y) * Math.sin(face));
}

describe('a pen for the night', () => {
  it.each<TownName>(['m5', 'm8'])('has a clear place for every beast in %s', (name) => {
    const { herds } = herdOf(name, true, JANUARY);
    let crowded = 0;
    let fed = 0;
    for (const h of herds) {
      const them = beasts(h).filter(inPen);
      const b = h.building;
      if (!b) continue;
      expect(them.length, 'all at home before the day begins').toBe(beasts(h).length);
      crowded = Math.max(crowded, them.length);
      for (const m of them) {
        const others = them.filter((one) => one !== m).map(body);
        expect(others.every(({ length, breadth }) => length > 0 && breadth > 0)).toBe(true);
        // Neither in the fence nor on a tray, and in nobody else. Whoever eats has its head over the tray, and no more.
        const eats = overATray(h, m);
        if (eats) fed++;
        const room = roomInFold(b, body(m), others, undefined, eats);
        expect(room, `${m.role} ${m.n} of ${h.site}`).toBeGreaterThan(-0.005);
      }
    }
    expect(crowded).toBeGreaterThan(14);
    expect(fed, 'at the two trays of each pen, side by side').toBeGreaterThan(herds.length);
    expect(fed).toBeLessThanOrEqual(herds.length * 4);
  });
});

describe('the donkeys of a herd', () => {
  it('lie deeper in the pen than most of the cattle, for they go out last', () => {
    let donkeys = 0;
    let deep = 0;
    for (const name of ['m5', 'm8'] as const)
      for (const h of herdOf(name, true, JANUARY).herds) {
        const depths = (role: (m: Being) => boolean): number[] =>
          beasts(h)
            .filter((m) => role(m) && !YOUNG.has(m.role))
            .map((m) => -through(h, m))
            .sort((a, b) => a - b);
        const others = depths((m) => m.role !== 'donkey');
        const middle = others[Math.floor(others.length / 2)] ?? 0;
        for (const depth of depths((m) => m.role === 'donkey')) {
          donkeys++;
          if (depth > middle) deep++;
        }
      }
    expect(donkeys).toBeGreaterThan(8);
    expect(deep / donkeys).toBeGreaterThan(0.8);
  });
});

describe('the gate of a pen', () => {
  /** Lets the herds of a town out in the morning and looks at every one of them at its gate. */
  function goingOut(name: TownName, cattle: boolean, start: number) {
    const w = herdOf(name, cattle, JANUARY, start);
    w.at(4, 2);
    const large = w.herds.filter((h) => h.ofCattle === cattle && beasts(h).length > 9);
    const seen = large.map((h) => ({
      h,
      beasts: beasts(h).length,
      // Seconds in which two bodies are in one another, seconds with two grown cattle in the gateway, and when the last came out.
      inEachOther: 0,
      abreast: 0,
      last: 0,
    }));
    let seconds = 0;
    w.at(6, 0.1);
    w.pass(100, () => {
      seconds += 1 / 30;
      for (const one of seen) {
        const near = beasts(one.h).filter((m) => !m.hidden && Math.abs(through(one.h, m)) < 1.4);
        for (const [k, a] of near.entries())
          for (const c of near.slice(k + 1)) {
            if (a.speed < 0.03 && c.speed < 0.03) continue;
            if (gapBetween(body(a), body(c)) < -0.04) one.inEachOther += 1 / 30;
          }
        const gateway = near.filter(
          (m) => !YOUNG.has(m.role) && inPen(m) && Math.abs(through(one.h, m)) < 0.12,
        );
        if (gateway.length > 1) one.abreast += 1 / 30;
        if (beasts(one.h).some((m) => inPen(m) && !YOUNG.has(m.role))) one.last = seconds;
      }
    });
    return seen;
  }

  const MORNINGS = (['m5', 'm8'] as const).flatMap((name) => STARTS.map((start) => [name, start] as const));

  it.each(MORNINGS)(
    'lets the cattle of %s out one after the other, and not through one another (start %i)',
    (name, start) => {
      const herds = goingOut(name, true, start);
      expect(herds.length).toBeGreaterThan(2);
      for (const { h, beasts: n, inEachOther, abreast, last } of herds) {
        const which = `herd ${h.site} of ${n}`;
        // Two large bodies brush each other now and then where they turn round, for a moment.
        expect(inEachOther, which).toBeLessThan(0.5 * n);
        expect(abreast, which).toBeLessThan(0.5);
        expect(last, which).toBeLessThan(20 + 3.2 * n);
      }
    },
  );

  it.each(STARTS)('lets sheep and goats through two and two (start %i)', (start) => {
    const [flock] = goingOut('m1', false, start);
    if (!flock) throw new Error('no flock');
    expect(flock.inEachOther).toBeLessThan(0.5 * flock.beasts);
    expect(flock.last).toBeLessThan(20 + 2 * flock.beasts);
  });

  it('has the whole herd inside again within two minutes in the evening', () => {
    const w = herdOf('m8', true, JANUARY);
    w.at(9, 100);
    expect(w.herds.filter((h) => !beasts(h).some(inPen)).length).toBeGreaterThan(5);
    w.at(17.5, 120);
    for (const h of w.herds)
      expect(
        beasts(h)
          .filter((m) => through(h, m) > 0)
          .map((m) => m.role),
        `herd ${h.site}`,
      ).toEqual([]);
  });
});
