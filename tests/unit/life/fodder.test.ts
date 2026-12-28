// SPDX-License-Identifier: GPL-3.0-or-later
//
// Fodder on the ground: from July to October the herds stand on high ground and are fed chaff, straw and cut reeds
// (docs/research/life/animals-kept.md, "Cattle", its year). Who lays it, where, who eats from it, and that a heap is
// nobody.
import { describe, expect, it } from 'vitest';
import type { Herd } from '../../../src/life/beasts/herd';
import type { Being } from '../../../src/life/being';
import { G } from '../../../src/life/land';
import { type HerdOf, herdOf } from './herd-of';

const SEPTEMBER = 80;
const EATS: ReadonlySet<string> = new Set(['cow', 'ox', 'donkey', 'sheep', 'goat', 'ram']);

/** Half the breadth of a middling heap, in tiles (art/blender/live/laid.py). */
const HALF_WIDE = 0.17;

const beasts = (h: Herd): Being[] => h.members.filter((m) => EATS.has(m.role) && !m.leaving);
/** Where its mouth is when its head is down, in tiles. */
const mouth = (m: Being): { x: number; y: number } => ({
  x: m.x + Math.cos(m.heading) * (m.length / 2 + 0.075),
  y: m.y + Math.sin(m.heading) * (m.length / 2 + 0.075),
});

/** The herds of the town by the Great Pyramid while the river is up, at eight in the morning on their ground. */
function fed(): HerdOf {
  const w = herdOf('m5', true, SEPTEMBER);
  w.at(4, 2);
  // Only one whose pen stands in the water has spent the night up there, beside what it was given the day before.
  expect(w.herds.filter((h) => h.stage === 'pen').length).toBeGreaterThan(6);
  expect(w.herds.every((h) => h.laid.length === 0 || h.stage === 'high')).toBe(true);
  return w;
}

describe('the fodder of a herd', () => {
  it('is laid out by the herdsman, heap after heap', () => {
    const w = fed();
    const before = new Map(w.herds.map((h) => [h, h.laid.length]));
    let laid = 0;
    let his = 0;
    w.at(8, 0);
    w.pass(240, () => {
      for (const h of w.herds) {
        const n = h.laid.length;
        if (n > (before.get(h) ?? 0)) {
          const heap = h.laid[n - 1];
          const man = h.members.find((m) => m.role === 'herdsman');
          laid++;
          if (heap && man && man.distanceTo(heap.x, heap.y) < 0.4) his++;
        }
        before.set(h, n);
      }
    });
    expect(laid).toBeGreaterThan(15);
    expect(his).toBe(laid);
  });

  it('lies on dry ground, not in the corn, on a road or in a ditch, and never heap on heap', () => {
    const w = fed();
    w.at(8, 240);
    const { land } = w.life.town;
    const bad: string[] = [];
    let heaps = 0;
    for (const h of w.herds) {
      for (const [k, a] of h.laid.entries()) {
        heaps++;
        const ground = land.groundAt(a.x, a.y);
        const never = [G.Closed, G.Road, G.Canal, G.Sown, G.Growing, G.Ripe, G.Deep, G.Shallow];
        if ((never as number[]).includes(ground)) bad.push(`ground ${ground}`);
        if (land.depthAt(a.x, a.y) > 0) bad.push('wet');
        for (const b of h.laid.slice(k + 1))
          if (Math.hypot(a.x - b.x, a.y - b.y) < 0.79) bad.push(`${Math.hypot(a.x - b.x, a.y - b.y)} apart`);
      }
    }
    expect(heaps).toBeGreaterThan(15);
    expect(bad).toEqual([]);
  });

  it('is eaten with the mouth over it, by all of them in turn', () => {
    const w = fed();
    w.at(9, 200);
    const ate = new Set<Being>();
    let looks = 0;
    let over = 0;
    let eating = 0;
    let all = 0;
    w.pass(150, () => {
      for (const h of w.herds) {
        if (h.laid.length === 0) continue;
        for (const m of beasts(h)) {
          all++;
          if (m.step?.do !== 'stay' || m.step.act !== 'feed') continue;
          eating++;
          ate.add(m);
          if (m.actName !== 'feed' || m.mix > 0) continue;
          looks++;
          const { x, y } = mouth(m);
          if (h.laid.some((heap) => Math.hypot(heap.x - x, heap.y - y) < HALF_WIDE * heap.size)) over++;
        }
      }
    });
    expect(looks).toBeGreaterThan(5000);
    expect(over / looks).toBeGreaterThan(0.95);
    // They eat for seven hours of a day of twelve; here it has to be a quarter of the time at the least.
    expect(eating / all).toBeGreaterThan(0.25);
    const those = w.herds.filter((h) => h.laid.length > 0).flatMap(beasts);
    expect(those.length).toBeGreaterThan(40);
    expect(ate.size / those.length).toBeGreaterThan(0.9);
  });

  it('is gone when the herd goes home', () => {
    const w = fed();
    w.at(8, 240);
    const those = w.herds.filter((h) => h.laid.length > 0);
    expect(those.length).toBeGreaterThan(5);
    w.at(17.5, 2);
    // One whose pen the river will take stays up there for the night.
    const home = those.filter((h) => h.stage === 'pen');
    expect(home.length).toBeGreaterThan(3);
    expect(home.every((h) => h.laid.length === 0)).toBe(true);
    for (const h of those) if (h.stage !== 'pen') expect(h.stage).toBe('high');
  });

  it('is nobody: it is drawn, but whoever taps it finds the beast that eats there or no one', () => {
    const w = fed();
    w.at(9, 200);
    const { life, herds } = w;
    const things = life.figures.slice(0, life.count).filter((f) => f.body.set === 'things');
    const heaps = herds.reduce((sum, h) => sum + h.laid.length, 0);
    expect(things).toHaveLength(heaps);
    expect(things.every((f) => f.who === 0 && f.load === null && f.tool === null)).toBe(true);
    let found = 0;
    for (const h of herds) {
      for (const heap of h.laid) {
        const at = life.at(heap.x, heap.y, 0.4);
        const near = life.town.beings.some((m) => !m.hidden && m.distanceTo(heap.x, heap.y) < 0.3);
        if (near) expect(at).toBeGreaterThan(0);
        if (at > 0) found++;
      }
    }
    expect(found).toBeGreaterThan(5);
  });
});

describe('a herd that is fed', () => {
  /** Where it stands on the ground to which it is driven, from the morning on; asked at every look. */
  const inTheMorning = (seconds: number, look: (h: Herd, seconds: number) => void): Herd[] => {
    const w = herdOf('m5', true, SEPTEMBER);
    for (const h of w.herds) h.clock.hour = 5;
    let time = 0;
    w.pass(seconds, () => {
      time += 1 / 30;
      for (const h of w.herds) if (h.stage === 'high') look(h, time);
    });
    return w.herds.filter((h) => h.stage === 'high' && h.laid.length > 0);
  };

  it('finds the first heaps there when it comes, and does not stop at the rim of its ground', () => {
    const there = new Map<Herd, number>();
    const first = new Map<Herd, number>();
    const rim = new Map<Being, number>();
    const fed = inTheMorning(260, (h, time) => {
      if (h.settled && !there.has(h)) there.set(h, time);
      if (h.laid.length > 0 && !first.has(h)) first.set(h, time);
      const { place } = h;
      if (!place) return;
      const far = (m: Being): number => (m.door ? 9 : m.distanceTo(place.x, place.y));
      // As long as some are still on the road: later one may lie there and chew.
      if (!beasts(h).some((m) => far(m) > 3.6)) return;
      for (const m of beasts(h)) {
        // Before the gate they wait for one another, and on the road for the one before them.
        const onItsRoad = m.step?.do !== 'stay' || m.step.why === 'gather' || m.step.why === 'wait';
        if (!onItsRoad && far(m) > 3.1 && far(m) < 9) rim.set(m, (rim.get(m) ?? 0) + 1 / 30);
      }
    });
    expect(fed.length).toBeGreaterThan(4);
    // The man with the fodder has gone ahead.
    for (const h of fed) expect(first.get(h), `herd ${h.site}`).toBeLessThanOrEqual(there.get(h) as number);
    expect([...rim].filter(([, seconds]) => seconds > 30).map(([m]) => `${m.role} ${m.who}`)).toEqual([]);
  });

  it('goes straight up to a heap where there is room, and does not push its way through the others', () => {
    let walks = 0;
    let time = 0;
    let way = 0;
    let longest = 0;
    let came = 0;
    const now = new Map<Being, { step: unknown; seconds: number; far: number }>();
    inTheMorning(300, (h) => {
      for (const m of beasts(h)) {
        const { step } = m;
        const was = now.get(m);
        if (was && was.step !== step) {
          now.delete(m);
          walks++;
          time += was.seconds;
          way += was.far / (m.kind.pace * 0.7);
          longest = Math.max(longest, was.seconds);
          if (step?.do === 'stay' && step.act === 'feed') came++;
        }
        if (step?.do !== 'go' || step.why !== 'feed') continue;
        const one = now.get(m) ?? { step, seconds: 0, far: m.distanceTo(step.x, step.y) };
        now.set(m, one);
        one.seconds += 1 / 30;
      }
    });
    expect(walks).toBeGreaterThan(300);
    // With the turning before and after it takes about one and a half times as long as the bare way.
    expect(time / way).toBeLessThan(2);
    expect(longest).toBeLessThan(45);
    expect(came / walks).toBeGreaterThan(0.6);
  });
});

describe('a pen that the river takes', () => {
  it('is left before the water comes, and nobody sleeps in it while it stands there', () => {
    // In this town the river is up, and some of the pastures lie where it stands.
    const w = herdOf('flood', true, SEPTEMBER);
    const { town } = w.life;
    const awash = w.herds.filter((h) => {
      const b = h.building;
      return b !== undefined && !town.dry(town.places.door(b).x, town.places.door(b).y);
    });
    expect(awash.length).toBeGreaterThan(0);
    w.at(9, 90);
    for (const hour of [9, 23]) {
      w.at(hour, 60);
      const under = w.herds
        .flatMap(beasts)
        .filter((m) => !m.hidden && m.step?.do === 'stay' && town.land.depthAt(m.x, m.y) > 0.05)
        .map((m) => `${m.role} at ${m.x.toFixed(1)}, ${m.y.toFixed(1)}`);
      expect(under, `at ${hour} o’clock`).toEqual([]);
    }
  });
});
