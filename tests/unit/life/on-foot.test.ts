// SPDX-License-Identifier: GPL-3.0-or-later
//
// How one walks who has a gate, a wall or the river before it: out by the gate and not in again, on to dry ground
// and not only up to the edge of the water, beside a wall and not into it, and away from danger over dry land.
import { describe, expect, it } from 'vitest';
import type { Building } from '../../../src/core/types';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { Alarm } from '../../../src/life/needs';
import { Dice } from '../../../src/life/scatter';
import { follow, go, type Row, type Step, stay } from '../../../src/life/steps';
import { type InTown, inTown } from './in-town';
import type { TownName } from './towns';

interface Obedient extends InTown {
  readonly them: readonly Being[];
  /** From now on it does these steps one after the other, and nothing else. */
  tell(me: Being, ...steps: Step[]): void;
}

/** A town as it was saved with nobody in it but these, who do only what they are told. */
function obedient(name: TownName, ...kinds: string[]): Obedient {
  class Told extends Company {
    override muster(): void {
      for (const kind of kinds) this.keep(kind, kind, 1);
    }
    override arrive(me: Being): void {
      const { edge } = this;
      me.x = edge.x;
      me.y = edge.y;
    }
    override *live(_me: Being): Row {
      yield stay('stand', 1000, 'wait');
    }
    override startled(): null {
      return null;
    }
    private get edge(): { x: number; y: number } {
      return { x: 1, y: 1 };
    }
  }
  const sort: CompanyKind = {
    name: 'told',
    sites: () => [1],
    found: (town, site, own) => new Told(town, site, own),
  };
  const w = inTown(name, [sort]);
  for (const me of w.town.beings) me.skips = 0;
  return {
    ...w,
    them: kinds.map((kind) => w.town.beings.find((me) => me.role === kind) as Being),
    tell(me, ...steps) {
      me.rows.length = 0;
      w.town.interrupt(
        me,
        (function* (): Row {
          for (const step of steps) yield step;
          yield stay('stand', 1000, 'wait');
        })(),
      );
    },
  };
}

function putAt(me: Being, x: number, y: number, heading = 0): void {
  Object.assign(me, { x, y, heading, hidden: false, door: null, doorOf: null, speed: 0 });
}

/** Tiles through the door of a building, out of it; below 0 one is still inside. */
function out(w: InTown, b: Building, me: Being): number {
  const { x, y, face } = w.town.places.door(b);
  return -((me.x - x) * Math.cos(face) + (me.y - y) * Math.sin(face));
}

describe('a gate', () => {
  it('is not gone in at again by one who is sent elsewhere while it still stands in it', () => {
    const w = obedient('m5', 'cow');
    const [cow] = w.them as [Being];
    const pen = w.town.buildings('pasture')[0] as Building;
    const door = w.town.places.door(pen);
    const { inner } = door;
    if (!inner) throw new Error('the pasture has no way to its gate');
    putAt(cow, inner.x, inner.y, door.face + Math.PI);
    Object.assign(cow, { door, doorOf: pen });
    const far = w.town.spotAround(cow, door.outX, door.outY, 6);
    if (!far) throw new Error('no ground before the pasture');
    w.tell(cow, go(far, 'graze'));
    let sent = false;
    let least = 9;
    w.pass(25, () => {
      const through = out(w, pen, cow);
      if (sent) least = Math.min(least, through);
      // Its middle is through the gate, its hind feet are not.
      if (sent || through < 0.03 || cow.door === null) return;
      sent = true;
      w.tell(cow, go({ x: door.outX + 1.5, y: door.outY + 0.4 }, 'graze'));
    });
    expect(sent).toBe(true);
    expect(least).toBeGreaterThan(0);
    expect(cow.distanceTo(door.outX + 1.5, door.outY + 0.4)).toBeLessThan(0.3);
  });

  it('of a yard is where whoever was indoors comes out into it, and nobody walks through its walls', () => {
    const w = obedient('m5', 'cur');
    const [dog] = w.them as [Being];
    let tried = 0;
    for (const home of w.town.buildings('house')) {
      const yard = w.town.places.yard(home);
      const door = w.town.places.door(home);
      if (!yard || !door.yard) continue;
      // A place on the floor with room to turn and a way to it, as far from the gate as there is one.
      const { floor } = yard;
      const leads = (x: number, y: number): boolean =>
        floor.way(door.x - yard.x, door.y - yard.y, x, y) !== null;
      let best = { x: 0, y: 0, far: -1 };
      for (let k = 0; k < 200; k++) {
        const x = floor.w * ((k * 0.618) % 1);
        const y = (floor.h * (k + 0.5)) / 200;
        const far = Math.hypot(yard.x + x - door.x, yard.y + y - door.y);
        if (far > best.far && floor.holds(x, y, 0, 0.3, 0.3) && leads(x, y))
          best = { x: yard.x + x, y: yard.y + y, far };
      }
      if (best.far < 0.5) continue;
      w.town.putInside(dog, home);
      w.tell(dog, go(best, 'home', { into: home }));
      let first: { x: number; y: number } | null = null;
      let off = 0;
      w.pass(9, () => {
        if (dog.hidden) return;
        first ??= { x: dog.x, y: dog.y };
        // The threshold of the gate itself is no floor.
        if (out(w, home, dog) > -0.2) return;
        if (!floor.holds(dog.x - yard.x, dog.y - yard.y, dog.heading, 0.04, 0.02)) off += 1 / 30;
      });
      const at: { x: number; y: number } = first ?? { x: -9, y: -9 };
      expect(Math.hypot(at.x - door.x, at.y - door.y), `comes out at the gate of ${home.id}`).toBeLessThan(
        0.2,
      );
      // It cuts a corner now and then, for as long as the watcher of whole towns lets it (watch.ts).
      expect(off, `off the floor of ${home.id}`).toBeLessThan(0.5);
      expect(dog.distanceTo(best.x, best.y), `comes to its place at ${home.id}`).toBeLessThan(0.15);
      if (++tried >= 12) break;
    }
    expect(tried).toBeGreaterThan(5);
  });
});

describe('the river before one', () => {
  /** Pairs of points a few steps apart: one in shallow water, and one on dry ground. */
  function* overTheEdge(
    w: InTown,
    most: number,
  ): Generator<readonly [{ x: number; y: number }, { x: number; y: number }]> {
    const { map } = w.t.state;
    const dice = new Dice(7);
    let found = 0;
    for (let k = 0; k < 120_000 && found < most; k++) {
      const wet = { x: 2 + dice.roll() * (map.w - 4), y: 2 + dice.roll() * (map.h - 4) };
      const depth = w.town.land.depthAt(wet.x, wet.y);
      if (depth < 0.02 || depth > 0.1) continue;
      const a = dice.roll() * Math.PI * 2;
      const dry = { x: wet.x + Math.cos(a) * 0.9, y: wet.y + Math.sin(a) * 0.9 };
      if (w.town.land.depthAt(dry.x, dry.y) > 0 || !w.town.dry(dry.x, dry.y)) continue;
      if (!w.town.ways.hop('herd', wet.x, wet.y, dry.x, dry.y)) continue;
      found++;
      yield [wet, dry];
    }
  }

  it('is left altogether by whoever goes to dry ground, however near is near enough', () => {
    const w = obedient('m5', 'cow');
    const [cow] = w.them as [Being];
    let tried = 0;
    for (const [wet, dry] of overTheEdge(w, 12)) {
      putAt(cow, wet.x, wet.y, Math.atan2(dry.y - wet.y, dry.x - wet.x));
      w.tell(cow, go(dry, 'graze', { near: 0.8 }));
      w.pass(9);
      expect(w.town.land.depthAt(cow.x, cow.y), `to ${dry.x.toFixed(2)},${dry.y.toFixed(2)}`).toBe(0);
      tried++;
    }
    expect(tried).toBeGreaterThan(5);
  });

  it('is not run into by whoever flees, as long as there is dry land to run to', () => {
    const w = obedient('m5', 'gazelle', 'man');
    const [gazelle, man] = w.them as [Being, Being];
    let tried = 0;
    for (const [wet, dry] of overTheEdge(w, 90)) {
      // On the bank, and the man beside it: half of the ways lead into the river.
      putAt(gazelle, dry.x, dry.y);
      const along = Math.atan2(dry.y - wet.y, dry.x - wet.x) + Math.PI / 2;
      putAt(man, dry.x + Math.cos(along) * 2, dry.y + Math.sin(along) * 2);
      // Away from the man there is dry ground on most sides, or else this bank tells nothing.
      let open = 0;
      for (let a = along + Math.PI - 1.3; a < along + Math.PI + 1.3; a += 0.13) {
        const [x, y] = [dry.x + Math.cos(a) * 4, dry.y + Math.sin(a) * 4];
        if (w.town.land.depthAt(x, y) <= 0 && w.town.ways.open('wild', x, y)) open++;
      }
      if (open < 12) continue;
      const to = w.town.awayFrom(gazelle, man, 4);
      if (!to) continue;
      tried++;
      expect(w.town.land.depthAt(to.x, to.y), `from ${dry.x.toFixed(1)},${dry.y.toFixed(1)}`).toBe(0);
      expect(Math.hypot(to.x - man.x, to.y - man.y)).toBeGreaterThan(2);
    }
    expect(tried).toBeGreaterThan(20);
  });
});

describe('getting up', () => {
  it('takes a frightened beast a third of its time', () => {
    const w = obedient('m5', 'goat');
    const [goat] = w.them as [Being];
    const spot = w.town.spotAround(goat, 40, 30, 8);
    if (!spot) throw new Error('no ground');
    const rises = (alarm: number): number => {
      putAt(goat, spot.x, spot.y);
      w.tell(goat, stay('lie', 60, 'lie'));
      w.pass(6);
      expect(goat.actName).toBe('lie');
      w.tell(goat, go({ x: spot.x + 1, y: spot.y }, 'graze'));
      let seconds = 0;
      w.pass(6, () => {
        goat.alarm = alarm;
        if (goat.actName === 'up') seconds += 1 / 30;
      });
      expect(goat.distanceTo(spot.x + 1, spot.y)).toBeLessThan(0.3);
      return seconds;
    };
    const calm = rises(Alarm.None);
    const frightened = rises(Alarm.Flee);
    expect(calm).toBeGreaterThan(0.5);
    expect(frightened / calm).toBeGreaterThan(0.2);
    expect(frightened / calm).toBeLessThan(0.45);
  });
});

describe('whoever follows another', () => {
  it('keeps up beside a wall, and does not run against it', () => {
    const w = obedient('m5', 'cow', 'calf');
    const [cow, calf] = w.them as [Being, Being];
    let tried = 0;
    for (const b of w.town.buildings()) {
      // Along the north wall of a building, a hand's breadth from it.
      const y = b.y - 0.35;
      const [x0, x1] = [b.x + 0.1, b.x + b.w - 0.1];
      if (b.w < 3 || !w.town.ways.line('herd', x0 - 0.5, y, x1, y, 400)) continue;
      putAt(cow, x0, y);
      putAt(calf, x0 - 0.45, y);
      w.tell(cow, go({ x: x1, y }, 'graze'));
      w.tell(calf, follow(cow, 60, 'mother', { behind: 0.25, side: 0.2 }));
      let farthest = 0;
      let through = 0;
      w.pass(16, () => {
        farthest = Math.max(farthest, calf.distanceTo(cow.x, cow.y));
        if (!w.town.ways.open('herd', calf.x, calf.y)) through++;
      });
      expect(cow.distanceTo(x1, y)).toBeLessThan(0.3);
      expect(farthest, `beside ${b.type} ${b.id}`).toBeLessThan(0.8);
      expect(through).toBe(0);
      if (++tried >= 6) break;
    }
    expect(tried).toBeGreaterThan(2);
  });
});
