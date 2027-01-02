// SPDX-License-Identifier: GPL-3.0-or-later
//
// The water of the house. Whoever fetches it goes down the bank where a way is trodden, waits above while there is no
// room at the foot, fills the jar at the brink and carries it home on the shoulder. In the flood the river comes to meet
// them.
import { describe, expect, it } from 'vitest';
import type { Being } from '../../../src/life/being';
import { HOUSEHOLDS } from '../../../src/life/errands';
import { type Landing, theLandings } from '../../../src/render/land/landings';
import { type InTown, inTown, riverAt } from './in-town';
import type { TownName } from './towns';

/** The morning of a town with the river so high, in cubits, just before its people go for water. */
const morning = (name: TownName, cubits: number): InTown =>
  inTown(name, [HOUSEHOLDS], { hour: 5.2, before: riverAt(cubits) });

const commonWays = ({ t }: InTown): Landing[] =>
  theLandings(t.state.map, t.state.buildings).filter((l) => l.common);
/** Tiles from the nearest bend of the nearest way. */
const offTheWays = (ways: readonly Landing[], { x, y }: Being): number =>
  Math.min(...ways.flatMap((l) => l.way.map((p) => Math.hypot(p.x - x, p.y - y))));
const atWell = (w: InTown, { x, y }: Being): boolean =>
  w.town.buildings('well').some((b) => Math.hypot(b.x + 0.5 - x, b.y + 0.5 - y) < 1.5);
const fillsNow = (w: InTown): Being[] =>
  w.town.beings.filter((b) => !b.hidden && b.step?.do === 'stay' && b.step.why === 'scoop');

describe('whoever fetches water', () => {
  it.each([
    ['m1', 3],
    ['m5', 8],
    ['m8', 3],
  ] as const)(
    '%s, the river at %d cubits: goes down a trodden way and fills the jar at the brink',
    (name, cubits) => {
      const w = morning(name, cubits);
      const { land } = w.town;
      const ways = commonWays(w);
      const trips = new Set<object>();
      let onAWay = 0;
      let deepest = 0;
      let farthest = 0;
      let nearest = 9;
      let off = 0;
      let held = 0;
      w.pass(60, () => {
        const here = fillsNow(w);
        for (const me of here) {
          if (atWell(w, me)) continue;
          deepest = Math.max(deepest, land.depthAt(me.x, me.y));
          for (const other of here)
            if (other !== me) nearest = Math.min(nearest, me.distanceTo(other.x, other.y));
          const step = me.step as object & { face?: number };
          if (trips.has(step)) continue;
          trips.add(step);
          if (offTheWays(ways, me) < 0.6) onAWay++;
          let ahead = 0;
          const face = step.face as number;
          while (ahead < 2 && land.depthAt(me.x + Math.cos(face) * ahead, me.y + Math.sin(face) * ahead) <= 0)
            ahead += 0.02;
          farthest = Math.max(farthest, ahead);
        }
        for (const me of w.town.beings) {
          if (me.hidden || me.step?.do !== 'go' || !me.step.trodden) continue;
          off = Math.max(off, offTheWays(ways, me));
          if (me.speed < 0.01) held += 1 / 30;
        }
      });
      expect(trips.size).toBeGreaterThan(name === 'm1' ? 7 : 25);
      // The others live where the river is nearer than any of the ways, or behind a side arm.
      expect(onAWay / trips.size).toBeGreaterThan(0.8);
      expect(farthest, 'tiles from the brink').toBeLessThan(0.3);
      expect(deepest, 'over the ankles').toBeLessThan(0.035);
      expect(nearest).toBeGreaterThan(0.15);
      // Between top and foot they keep to it. Whoever waited beside the top comes in from there.
      expect(off).toBeLessThan(0.95);
      // Those with full jars and those with empty ones get past each other.
      expect(held / trips.size, 'seconds held up a trip').toBeLessThan(3);
    },
  );

  it('carries the jar before the body on the way out, and full on the shoulder on the way home', () => {
    const w = morning('m5', 3);
    const out = new Set<string>();
    const home = new Set<string>();
    w.pass(40, () => {
      for (const me of w.town.beings) {
        if (me.hidden || me.step?.do !== 'go') continue;
        if (me.step.why === 'water') out.add(me.bearing);
        else if (me.step.why === 'waterHome') home.add(`${me.role}: ${me.bearing}`);
      }
    });
    expect([...out]).toEqual(['hands']);
    // Boys and girls bear it before them all the way.
    expect([...home].sort()).toEqual(['woman: shoulder', 'young: hands']);
  });

  it('waits above while there is no room at the foot', () => {
    // All go at once when the town is opened at that hour: more of them than find room at some of the ways.
    const w = morning('m5', 3);
    const tops = commonWays(w).map((l) => l.way.find((p) => p.wide > 0) as { x: number; y: number });
    const waited = new Set<Being>();
    const filled = new Set<Being>();
    let far = 0;
    w.pass(60, () => {
      for (const me of w.town.beings) {
        if (me.hidden || me.step?.do !== 'stay') continue;
        if (me.step.why === 'water') {
          waited.add(me);
          far = Math.max(far, Math.min(...tops.map((p) => me.distanceTo(p.x, p.y))));
        } else if (me.step.why === 'scoop') filled.add(me);
      }
    });
    expect(waited.size).toBeGreaterThan(0);
    expect(far).toBeLessThan(1.2);
    expect([...waited].filter((me) => !filled.has(me))).toEqual([]);
  });

  it('finds the way itself also when its foot is crowded, and no place there', () => {
    const w = morning('m5', 3);
    const { places } = w.town;
    const [l] = commonWays(w) as [Landing];
    const top = l.way.find((p) => p.wide > 0) as { x: number; y: number };
    w.pass(120);
    const down = places.wayDown(top.x, top.y, 'person', 1);
    expect(down?.foot.way.length).toBeGreaterThan(2);
    expect(places.landingNear(top.x, top.y, 'person', 1)).toMatchObject({ x: top.x, y: top.y });
    w.town.taken = () => true;
    expect(places.wayDown(top.x, top.y, 'person', 1)).toBeNull();
    expect(places.landingNear(top.x, top.y, 'person', 1)).toMatchObject({ x: top.x, y: top.y });
  });

  it.each([16, 16.5, 17.5])('goes to the edge of the flood where that is nearer: %d cubits', (cubits) => {
    const w = morning('m5', cubits);
    const { land } = w.town;
    let deepest = 0;
    const trips = new Set<object>();
    w.pass(40, () => {
      for (const me of fillsNow(w)) {
        trips.add(me.step as object);
        deepest = Math.max(deepest, land.depthAt(me.x, me.y));
      }
    });
    expect(trips.size).toBeGreaterThan(20);
    expect(deepest).toBeLessThan(0.035);
  });

  it('goes down no way that lies under the flood', () => {
    const w = morning('m5', 18.5);
    const { land, places } = w.town;
    const drowned = commonWays(w)
      .map((l) => l.way.find((p) => p.wide > 0) as { x: number; y: number })
      .filter((p) => land.depthAt(p.x, p.y) > 0);
    expect(drowned.length).toBeGreaterThan(2);
    for (const p of drowned) expect(places.landingNear(p.x, p.y, 'person', 0.5)).toBeNull();
  });
});
