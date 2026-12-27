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
  expect(w.herds.every((h) => h.laid.length === 0)).toBe(true);
  return w;
}

describe('the fodder of a herd', () => {
  it('is laid out by the herdsman, heap after heap', () => {
    const w = fed();
    const before = new Map<Herd, number>();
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
