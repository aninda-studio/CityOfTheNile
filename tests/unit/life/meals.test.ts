// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the herds have under their mouths, how long they eat, who chews the cud, and how calmly they give way to
// the river. The keepers' year is in docs/research/life/animals-kept.md.
import { describe, expect, it } from 'vitest';
import { stepDay } from '../../../src/core/sim';
import { HERDS, Herd } from '../../../src/life/beasts/herd';
import { AT_HOME_SORTS } from '../../../src/life/beasts/stalls';
import type { Being } from '../../../src/life/being';
import { G } from '../../../src/life/land';
import { herdOf, STARTS } from './herd-of';
import { inTown } from './in-town';
import { addHerds, runTo } from './report';
import { lifeOf, openTown, type TownName, wholeMap } from './towns';

const EATS: ReadonlySet<string> = new Set(['graze', 'browse', 'feed']);
const GRAZERS: ReadonlySet<string> = new Set(['cow', 'ox', 'donkey', 'sheep', 'ram', 'goat']);

/** What cattle and sheep eat grows there. */
const GROWS: readonly number[] = [G.Grass, G.Marsh, G.Stubble];
/** A hand's breadth, in tiles: so near to the edge of the grass a mouth may be. */
const HAND = 0.03;
/** Tiles from the middle of its ground to the rim of a herd that has spread out there. */
const GROUND = 3.4;
const AROUND = [
  [HAND, 0],
  [-HAND, 0],
  [0, HAND],
  [0, -HAND],
] as const;

const eating = (m: Being): boolean => m.step?.do === 'stay' && EATS.has(m.actName);
const mouthOf = (m: Being): { x: number; y: number } => ({
  x: m.x + Math.cos(m.heading) * m.length * 0.5,
  y: m.y + Math.sin(m.heading) * m.length * 0.5,
});

/** What each kind of beast was seen doing while its herd was on its ground, in looks. */
interface Spent {
  eats: number;
  walks: number;
  all: number;
}

describe('a beast that grazes', () => {
  const towns: readonly [TownName, day: number][] = [
    ['m1', 195],
    ['m5', 295],
    ['m8', 200],
  ];
  for (const [name, day, start] of towns.flatMap((town) => STARTS.map((k) => [...town, k] as const))) {
    it(`has its mouth where something grows, and on its ground eats more than it walks (${name}, ${start})`, () => {
      const w = herdOf(name, true, day, start);
      for (const h of w.herds) h.clock.hour = 5;
      const beside = new Map<string, number>();
      const spent = new Map<string, Spent>();
      let looks = 0;
      // The hours of a herd that grazes are long ones: this is about half a day.
      w.pass(300, () => {
        for (const herd of w.herds) {
          const { place, settled, stage } = herd;
          for (const m of herd.members) {
            if (!GRAZERS.has(m.role) || m.door !== null) continue;
            const eats = eating(m);
            if (settled && stage === 'graze' && place && m.distanceTo(place.x, place.y) < GROUND) {
              const s = spent.get(m.role) ?? { eats: 0, walks: 0, all: 0 };
              spent.set(m.role, s);
              s.all++;
              if (eats) s.eats++;
              // With its head down from bite to bite it still eats.
              else if (m.step?.do !== 'stay' && !(m.step?.do === 'go' && m.step.gait === 'forage')) s.walks++;
            }
            if (!eats) continue;
            looks++;
            const { x, y } = mouthOf(m);
            if (herd.laid.some((heap) => Math.hypot(heap.x - x, heap.y - y) < 0.25)) continue;
            // Goats nibble at the bushes that stand here and there in the sand.
            const food = m.role === 'goat' ? [...GROWS, G.Sand] : GROWS;
            const { land } = herd.town;
            if (AROUND.some(([dx, dy]) => food.includes(land.groundAt(x + dx, y + dy)))) continue;
            const where = `${m.role} ${m.who} at ${x.toFixed(2)},${y.toFixed(2)} on ${land.groundAt(x, y)}`;
            beside.set(where, (beside.get(where) ?? 0) + 1 / 30);
          }
        }
      });
      expect(looks).toBeGreaterThan(20000);
      // Whoever is startled or pushed lifts its head within half a second.
      expect([...beside].filter(([, seconds]) => seconds > 0.5)).toEqual([]);
      for (const [role, s] of spent) {
        const [eats, walks] = [s.eats / s.all, s.walks / s.all];
        // Goats are on the move all day: a herd in the hills comes to 0.4 metres a second, its stops included.
        if (role === 'goat') expect(eats, `${role} eats`).toBeGreaterThan(0.25);
        else {
          expect(eats, `${role} eats`).toBeGreaterThan(0.33);
          expect(eats, `${role} walks ${walks}`).toBeGreaterThan(walks);
        }
        expect(walks, `${role} walks`).toBeLessThan(0.4);
      }
      expect(spent.size).toBeGreaterThan(3);
    });
  }
});

describe('a step from bite to bite', () => {
  it('is over soon: nobody treads to and fro beside a neighbour that stands in its way', () => {
    const slow: string[] = [];
    let steps = 0;
    let time = 0;
    for (const [name, day] of [
      ['m1', 195],
      ['m5', 295],
    ] as const) {
      const w = herdOf(name, true, day);
      for (const h of w.herds) h.clock.hour = 6;
      const since = new Map<Being, { step: unknown; seconds: number; turned: number }>();
      w.pass(150, () => {
        for (const m of w.herds.flatMap((h) => h.members)) {
          const { step } = m;
          const was = since.get(m);
          if (was && was.step !== step) {
            since.delete(m);
            steps++;
            time += was.seconds;
            // A quarter of a tile at a third of its pace, and a turn before it of half a circle at the most.
            if (was.seconds > 7 || was.turned > 5)
              slow.push(`${m.role} ${m.who}: ${was.seconds.toFixed(1)} s, ${was.turned.toFixed(1)} rad`);
          }
          if (step?.do !== 'go' || step.gait !== 'forage') continue;
          const now = since.get(m) ?? { step, seconds: 0, turned: 0 };
          since.set(m, now);
          now.seconds += 1 / 30;
          now.turned += Math.abs(m.turning) / 30;
        }
      });
    }
    expect(steps).toBeGreaterThan(600);
    expect(slow).toEqual([]);
    expect(time / steps).toBeLessThan(2.6);
  });
});

describe('the cud', () => {
  it('is chewed by cattle, sheep, goats and antelopes, and by no donkey, foal or pig', () => {
    const CHEWS = /^(cow|ox|calf|sheep|ram|goat|lamb|kid|pen-)/;
    const who = new Set<string>();
    for (const hour of [2, 12, 21]) {
      const w = inTown('m8', [HERDS, ...AT_HOME_SORTS], { hour, before: (t) => addHerds(t, 8) });
      w.at(hour, 0);
      w.pass(60, () => {
        for (const m of w.town.beings) if (m.actName === 'chew') who.add(m.kind.name);
      });
    }
    expect(who.size).toBeGreaterThan(3);
    expect([...who].filter((kind) => !CHEWS.test(kind))).toEqual([]);
  });
});

describe('a herd before the river', () => {
  for (const name of ['m5', 'm8'] as const) {
    it(`goes up once before it comes and down once when it has gone (${name})`, () => {
      const t = openTown(name);
      addHerds(t, 8);
      runTo(t, 340);
      const life = lifeOf([HERDS], 9);
      const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
      look(0);
      const herds = life.town.companies.filter((c): c is Herd => c instanceof Herd);
      const changes = new Map(herds.map((h) => [h, [] as number[]]));
      const places = new Map(herds.map((h) => [h, h.place]));
      let days = 0;
      // From the end of May until the first week of November, always at nine in the morning.
      for (let s = 0; s < 145; s += 1 / 20) {
        days += 1 / 20 / 0.9;
        if (days >= 1) {
          days--;
          stepDay(t.state, t.ctx);
          t.state.fx.length = 0;
        }
        for (const h of herds) h.clock.hour = 9;
        look(1 / 20);
        for (const h of herds) {
          if (h.place === places.get(h)) continue;
          places.set(h, h.place);
          changes.get(h)?.push(s);
        }
      }
      let moved = 0;
      for (const [h, times] of changes) {
        if (times.length > 0) moved++;
        expect(times.length, `herd ${h.site} at ${times.map((s) => s.toFixed(0)).join(', ')}`).toBeLessThan(
          4,
        );
        for (const [k, s] of times.entries())
          if (k > 0) expect(s - (times[k - 1] as number), `herd ${h.site}`).toBeGreaterThan(5);
      }
      expect(moved).toBeGreaterThan(4);
    });
  }
});
