// SPDX-License-Identifier: GPL-3.0-or-later
//
// How one walks who has a gate, a wall or the river before it: out by the gate and not in again, on to dry ground
// and not only up to the edge of the water, beside a wall and not into it, and away from danger over dry land. How
// one comes to a stand, what one does behind somebody who stands in the way, how a file goes round a corner, and
// that whoever flees never runs past the one from whom it flees.
import { describe, expect, it } from 'vitest';
import type { Building } from '../../../src/core/types';
import type { Being } from '../../../src/life/being';
import { Company, type CompanyKind } from '../../../src/life/company';
import { Ids } from '../../../src/life/ids';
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
  return told(name, [kinds]);
}

/** The same, but none of them belongs to another: only strangers frighten one another. */
function strangers(name: TownName, ...kinds: string[]): Obedient {
  return told(
    name,
    kinds.map((kind) => [kind]),
  );
}

function told(name: TownName, companies: string[][]): Obedient {
  const kinds = companies.flat();
  class Told extends Company {
    override muster(): void {
      for (const kind of companies[this.site - 1] as string[]) this.keep(kind, kind, 1);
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
    sites: () => companies.map((_, i) => i + 1),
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

describe('whoever gets on', () => {
  it('moves the feet: every body of the game has a gait for each pace at which it goes', () => {
    const glides = new Map<Being, number>();
    const amiss = new Set<string>();
    let old = 0;
    for (const name of ['m1', 'm8'] as const) {
      const w = inTown(name, undefined, { ids: new Ids(), hour: 7 });
      const look = (): void => {
        for (const me of w.town.beings) {
          const { body, kind } = me;
          const unseen = me.hidden || me.holed || !body || kind.set === 'boats';
          const carried = me.bearer || me.air || me.afloat || me.step?.do === 'leap';
          const goes = !unseen && !carried && me.speed > 0.05;
          if (goes && body.rig === 'old') old++;
          const seconds = goes && !(me.act.stride > 0) ? (glides.get(me) ?? 0) + 1 / 30 : 0;
          glides.set(me, seconds);
          if (seconds > 0.3) amiss.add(`${kind.name} is asked to ${me.actName} and shown to ${me.act.name}`);
        }
      };
      for (const hour of [7, 12, 17]) {
        w.at(hour);
        w.pass(12, look);
      }
    }
    expect(old).toBeGreaterThan(200);
    expect([...amiss]).toEqual([]);
  });
});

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
        // Under a roof it may go, through a wall or a jar never.
        if (!floor.bears(dog.x - yard.x, dog.y - yard.y, dog.heading, 0.04, 0.02)) off += 1 / 30;
      });
      const at: { x: number; y: number } = first ?? { x: -9, y: -9 };
      expect(Math.hypot(at.x - door.x, at.y - door.y), `comes out at the gate of ${home.id}`).toBeLessThan(
        0.2,
      );
      // It cuts no corner; only the last of the gate, just before the yard begins, may be narrower than it is.
      expect(off, `off the floor of ${home.id}`).toBeLessThan(0.35);
      expect(dog.distanceTo(best.x, best.y), `comes to its place at ${home.id}`).toBeLessThan(0.15);
      if (++tried >= 12) break;
    }
    expect(tried).toBeGreaterThan(5);
  });
});

/** A point with open ground on all sides of it, for one of the walkers. */
function openGround(w: InTown, me: Being, dice: Dice, round = 2.5): { x: number; y: number } {
  const { w: wide, h: high } = w.t.state.map;
  for (let k = 0; k < 5000; k++) {
    const at = { x: 4 + dice.roll() * (wide - 8), y: 4 + dice.roll() * (high - 8) };
    const free = Array.from({ length: 12 }, (_, n) => (n * Math.PI) / 6).every((a) =>
      w.town.ways.line(
        me.kind.walker,
        at.x,
        at.y,
        at.x + Math.cos(a) * round,
        at.y + Math.sin(a) * round,
        24 * round,
      ),
    );
    if (free && w.town.dry(at.x, at.y)) return at;
  }
  throw new Error('no open ground');
}

describe('coming to a stand', () => {
  const KINDS = [
    'man',
    'woman',
    'driver',
    'cow',
    'ox',
    'donkey',
    'sheep',
    'goat',
    'hound',
    'goose',
    'gazelle',
  ];

  it.each(KINDS)('is done where one was going, neither before it nor beyond (%s)', (kind) => {
    const w = obedient('m5', kind);
    const [me] = w.them as [Being];
    const dice = new Dice(11);
    for (let k = 0; k < 6; k++) {
      const from = openGround(w, me, dice);
      const a = dice.roll() * Math.PI * 2;
      const far = 1 + dice.roll() * 1.4;
      const to = { x: from.x + Math.cos(a) * far, y: from.y + Math.sin(a) * far };
      putAt(me, from.x, from.y, a + (dice.roll() - 0.5) * 2);
      w.tell(me, go(to, 'graze', { near: 0.03 }));
      let seconds = 0;
      let beyond = 0;
      w.pass(far / me.kind.pace + 6, () => {
        beyond = Math.max(beyond, (me.x - to.x) * Math.cos(a) + (me.y - to.y) * Math.sin(a));
        if (me.step?.why === 'graze') seconds += 1 / 30;
      });
      const which = `${far.toFixed(1)} tiles`;
      expect(me.speed, which).toBe(0);
      expect(me.distanceTo(to.x, to.y), which).toBeLessThan(0.06);
      expect(beyond, which).toBeLessThan(0.05);
      // It turns, gets under way and slows down, and does not creep up to the place.
      expect(seconds, which).toBeLessThan(far / me.kind.pace + 4);
    }
  });
});

describe('somebody who stands in the way', () => {
  /**
   * A cow is to go to a point where an ox lies already, or to one so many tiles behind it; how long does she try, and
   * how far from it does it end?
   */
  const behindAnOther = (insists: boolean, behind = 0.05): { seconds: number; off: number } => {
    const w = obedient('m5', 'cow', 'ox');
    const [cow, ox] = w.them as [Being, Being];
    const at = openGround(w, cow, new Dice(5));
    putAt(cow, at.x - 0.75, at.y);
    putAt(ox, at.x, at.y, Math.PI / 2);
    w.tell(ox, stay('chew', 600, 'chew'));
    w.tell(cow, go({ x: at.x + behind, y: at.y }, 'graze', { near: 0.03, insists }));
    let seconds = 0;
    w.pass(30, () => {
      if (cow.step?.why === 'graze') seconds += 1 / 30;
    });
    return { seconds, off: cow.distanceTo(at.x + behind, at.y) };
  };

  it('holds up whoever does not insist for a moment only: it thinks of something else', () => {
    const { seconds, off } = behindAnOther(false);
    expect(seconds).toBeLessThan(5);
    expect(off).toBeGreaterThan(0.15);
  });

  it('is gone round by whoever insists', () => {
    // Not the place where the other lies: nobody can come there, however long it tries.
    const insists = behindAnOther(true, 0.75);
    const lets = behindAnOther(false, 0.75);
    expect(insists.off).toBeLessThan(0.08);
    expect(insists.seconds).toBeLessThan(20);
    expect(lets.off).toBeGreaterThan(0.3);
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

describe('whoever flees', () => {
  it('knows its way out, and that never leads past the one from whom it flees, unless out of a dead end', () => {
    let tried = 0;
    let round = 0;
    let deadEnds = 0;
    for (const name of ['m5', 'm8'] as const) {
      const w = obedient(name, 'jackal', 'hound');
      const [jackal, hound] = w.them as [Being, Being];
      const { town } = w;
      const dice = new Dice(3);
      const homes = town.buildings('house');
      for (let k = 0; k < 600; k++) {
        const { x, y } = homes[k % homes.length] as Building;
        const at = { x: x + (dice.roll() - 0.3) * 5, y: y + (dice.roll() - 0.3) * 5 };
        const a = dice.roll() * Math.PI * 2;
        const far = 0.8 + dice.roll() * 2;
        const by = { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far };
        if (!town.dry(at.x, at.y) || !town.ways.line('wild', at.x, at.y, by.x, by.y, 90)) continue;
        putAt(jackal, at.x, at.y);
        putAt(hound, by.x, by.y);
        w.pass(1 / 30);
        tried++;
        const to = town.awayFrom(jackal, hound, 4);
        if (!to?.way) {
          deadEnds++;
          continue;
        }
        if (to.way.length > 1) round++;
        // Along the whole of its way, from bend to bend.
        let least = 9;
        let from: { x: number; y: number } = at;
        for (const bend of to.way) {
          for (let t = 0; t <= 1; t += 0.05)
            least = Math.min(
              least,
              Math.hypot(from.x + (bend.x - from.x) * t - by.x, from.y + (bend.y - from.y) * t - by.y),
            );
          from = bend;
        }
        expect(least, `${name} ${at.x.toFixed(1)},${at.y.toFixed(1)}`).toBeGreaterThan(
          Math.min(2, far * 0.85) - 0.06,
        );
        expect(Math.hypot(from.x - by.x, from.y - by.y)).toBeGreaterThan(far);
      }
    }
    expect(tried).toBeGreaterThan(200);
    expect(round).toBeGreaterThan(20);
    expect(deadEnds / tried).toBeLessThan(0.1);
  });

  it('is frightened again as soon as the other comes on, also while it still looks back', () => {
    const w = strangers('m5', 'gazelle', 'man');
    const [gazelle, man] = w.them as [Being, Being];
    const dice = new Dice(9);
    /** Seconds until this holds; whoever waits longer than that waits in vain. */
    const till = (holds: () => boolean, most: number): number => {
      let t = 0;
      while (!holds() && t < most) {
        w.pass(1 / 30);
        t += 1 / 30;
      }
      return t;
    };
    const runs = (): boolean => gazelle.step?.do === 'go' && gazelle.step.why === 'aside';
    const comes = (far: number): void => {
      const a = dice.roll() * Math.PI * 2;
      const at = { x: gazelle.x + Math.cos(a) * far, y: gazelle.y + Math.sin(a) * far };
      putAt(man, at.x, at.y, a + Math.PI);
      w.tell(man, go({ x: gazelle.x, y: gazelle.y }, 'drive'));
    };
    for (let k = 0; k < 8; k++) {
      const at = openGround(w, gazelle, dice, 5);
      putAt(gazelle, at.x, at.y);
      w.tell(gazelle);
      gazelle.calmIn = 0;
      gazelle.alarm = Alarm.None;
      comes(1.5);
      expect(till(runs, 3), `the first time, ${at.x.toFixed(1)},${at.y.toFixed(1)}`).toBeLessThan(2);
      expect(till(() => !runs(), 20)).toBeLessThan(20);
      // It has turned round to look, and there he is already.
      comes(1.5);
      expect(till(runs, 10), 'the second time').toBeLessThan(1.5);
    }
  });

  it('forgets where it was running when somebody stands in its way, and does not turn back to it afterwards', () => {
    const w = strangers('m5', 'gazelle', 'man', 'hound');
    const [gazelle, man, hound] = w.them as [Being, Being, Being];
    const dice = new Dice(17);
    const goal = (): { x: number; y: number } | null =>
      gazelle.step?.do === 'go' ? { x: gazelle.step.x, y: gazelle.step.y } : null;
    let twice = 0;
    for (let k = 0; k < 12; k++) {
      const at = openGround(w, gazelle, dice, 7);
      putAt(gazelle, at.x, at.y);
      putAt(hound, 1, 1);
      w.tell(gazelle);
      Object.assign(gazelle, { calmIn: 0, alarm: Alarm.None });
      const a = dice.roll() * Math.PI * 2;
      // So near that it runs, and does not only step aside.
      putAt(man, at.x + Math.cos(a) * 0.5, at.y + Math.sin(a) * 0.5);
      w.tell(man, stay('stand', 60, 'wait'));
      w.pass(0.8);
      const first = goal();
      if (!first || gazelle.distanceTo(first.x, first.y) < 1.5) continue;
      // Between it and the place to which it runs.
      const ahead = Math.atan2(first.y - gazelle.y, first.x - gazelle.x);
      putAt(hound, gazelle.x + Math.cos(ahead) * 1.1, gazelle.y + Math.sin(ahead) * 1.1);
      Object.assign(gazelle, { calmIn: 0, alarm: Alarm.None });
      w.pass(1);
      const second = goal();
      if (!second || Math.hypot(second.x - first.x, second.y - first.y) < 0.5) continue;
      twice++;
      let turnsBack = false;
      w.pass(15, () => {
        const to = goal();
        turnsBack ||= !!to && Math.hypot(to.x - first.x, to.y - first.y) < 0.01;
      });
      expect(turnsBack, `${at.x.toFixed(1)},${at.y.toFixed(1)}`).toBe(false);
      expect(gazelle.rows.length).toBeLessThan(4);
    }
    expect(twice).toBeGreaterThan(6);
  });
});

describe('whoever follows one on the other bank', () => {
  it('goes as near as it can get, and does not look for a way again and again as long as the other stands there', () => {
    const w = obedient('m5', 'man', 'goat');
    const [man, goat] = w.them as [Being, Being];
    const { ways } = w.town;
    const region = (at: { x: number; y: number }): number => ways.near('person', at.x, at.y).region;
    const stands = (at: { x: number; y: number }): boolean =>
      ways.open('person', at.x, at.y) && w.town.dry(at.x, at.y);
    const dice = new Dice(5);
    let tried = 0;
    for (let k = 0; k < 20000 && tried < 4; k++) {
      const { w: wide, h: high } = w.t.state.map;
      const here = { x: 4 + dice.roll() * (wide - 8), y: 4 + dice.roll() * (high - 8) };
      const a = dice.roll() * Math.PI * 2;
      const there = { x: here.x + Math.cos(a) * 7, y: here.y + Math.sin(a) * 7 };
      if (!stands(here) || !stands(there) || region(there) === region(here)) continue;
      tried++;
      putAt(man, here.x, here.y);
      putAt(goat, there.x, there.y);
      w.tell(goat);
      w.tell(man, follow(goat, 300, 'drive', { behind: 0 }));
      const asked = ways.tally.asked;
      w.pass(40);
      expect(ways.tally.asked - asked).toBeLessThan(4);
      expect(man.speed).toBeLessThan(0.02);
      // Now it stands where he can get to.
      putAt(goat, here.x, here.y);
      w.pass(40);
      expect(man.distanceTo(goat.x, goat.y)).toBeLessThan(0.6);
    }
    expect(tried).toBe(4);
  });
});

describe('a file of two', () => {
  it('goes round a corner side by side, and does not swing', () => {
    const w = obedient('m5', 'cow', 'ox', 'donkey');
    const [first, left, right] = w.them as [Being, Being, Being];
    const dice = new Dice(21);
    for (const turn of [Math.PI / 2, -Math.PI / 2, 1.9]) {
      const at = openGround(w, first, dice, 4);
      const a = dice.roll() * Math.PI * 2;
      const start = { x: at.x - Math.cos(a) * 3, y: at.y - Math.sin(a) * 3 };
      const side = (m: Being, off: number): void =>
        putAt(
          m,
          start.x - Math.cos(a) * 0.5 - Math.sin(a) * off,
          start.y - Math.sin(a) * 0.5 + Math.cos(a) * off,
          a,
        );
      putAt(first, start.x, start.y, a);
      side(left, -0.3);
      side(right, 0.3);
      w.tell(
        first,
        go(at, 'graze', { near: 0.3 }),
        go({ x: at.x + Math.cos(a + turn) * 3, y: at.y + Math.sin(a + turn) * 3 }, 'graze'),
      );
      w.tell(left, follow(first, 60, 'graze', { behind: 0.5, side: -0.3 }));
      w.tell(right, follow(first, 60, 'graze', { behind: 0.5, side: 0.3 }));
      const turned = new Map<Being, number>([
        [first, 0],
        [left, 0],
        [right, 0],
      ]);
      let crossed = 0;
      let held = 0;
      w.pass(22, () => {
        if (first.step?.why !== 'graze') return;
        for (const [m, sum] of turned) turned.set(m, sum + Math.abs(m.turning) / 30);
        // As the two see it: the one to the right stays to the right.
        const way = Math.atan2(
          Math.sin(left.heading) + Math.sin(right.heading),
          Math.cos(left.heading) + Math.cos(right.heading),
        );
        if ((right.x - left.x) * -Math.sin(way) + (right.y - left.y) * Math.cos(way) < 0.1) crossed++;
        if (left.speed < 0.05 || right.speed < 0.05) held++;
      });
      expect(first.distanceTo(at.x + Math.cos(a + turn) * 3, at.y + Math.sin(a + turn) * 3)).toBeLessThan(
        0.3,
      );
      expect(crossed / 30, 'seconds on the wrong side').toBeLessThan(0.5);
      expect(held / 30, 'seconds held up').toBeLessThan(4);
      for (const m of [left, right])
        expect(turned.get(m), `${m.role} turns, the first ${turned.get(first)?.toFixed(1)}`).toBeLessThan(
          (turned.get(first) as number) * 1.5 + 1.5,
        );
    }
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
