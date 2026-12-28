// SPDX-License-Identifier: GPL-3.0-or-later
//
// The dogs of the place, against the cards of hound and dog in docs/research/life/animals-kept.md: who has
// one, that it sleeps at its door, goes its round over dry ground, runs at what is wild and is answered by
// the others, and barks at people who live elsewhere; puppies in winter; and the herdsman's dog at his heel.
import { describe, expect, it } from 'vitest';
import { DOGS, Dogs } from '../../../src/life/beasts/dogs';
import { HERDS, Herd } from '../../../src/life/beasts/herd';
import { PROWLERS } from '../../../src/life/beasts/prowl';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { HOUSEHOLDS } from '../../../src/life/errands';
import { inTown } from './in-town';
import { AtHerBelly } from './litter';
import { addHerds } from './report';
import { lifeOf, openTown, type TownName, wholeMap } from './towns';

const JANUARY = 200;
const JULY = 15;

function dogsOf(name: TownName, more: readonly CompanyKind[] = [], day?: number, hour?: number) {
  const w = inTown(name, [HERDS, HOUSEHOLDS, DOGS, ...more], { day, hour });
  const packs = w.town.companies.filter((c): c is Dogs => c instanceof Dogs);
  const ofAll = (which: (m: Being) => boolean): Being[] =>
    packs.flatMap((c) => c.members.filter((m) => which(m) && !m.leaving));
  return {
    ...w,
    packs,
    dogs: (): Being[] => ofAll((m) => m.role !== 'puppy'),
    puppies: (): Being[] => ofAll((m) => m.role === 'puppy'),
  };
}

describe('who has a dog', () => {
  it('some homes in every age; hounds only with the great, and none in the first villages', () => {
    for (const name of ['m1', 'm5', 'm8'] as const) {
      const w = dogsOf(name);
      const homes = w.town.buildings('house').length;
      const plain = w.packs.filter((c) => c.member('dog'));
      expect(plain.length).toBeGreaterThan(homes * 0.1);
      expect(plain.length).toBeLessThan(homes * 0.45);
      const hounds = w.dogs().filter((m) => m.role === 'hound');
      if (name === 'm1') expect(hounds.length).toBe(0);
      else expect(hounds.length).toBeGreaterThan(1);
      for (const h of hounds) {
        const b = h.company.building;
        expect(b?.type === 'house' ? (b.level ?? 1) >= 4 : true).toBe(true);
      }
      // The small short-legged dog is known only from the seventh mission on.
      if (name !== 'm8') expect(w.dogs().some((m) => m.kind.name === 'cur')).toBe(false);
    }
  });

  it('puppies are there from December to March, three to five in a litter', () => {
    const w = dogsOf('m8', [], JANUARY);
    const litters = w.packs.map((c) => c.count((m) => m.role === 'puppy')).filter((n) => n > 0);
    expect(litters.length).toBeGreaterThan(0);
    for (const n of litters) {
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
    expect(dogsOf('m8', [], JULY).puppies().length).toBe(0);
  });
});

describe('the day of a dog', () => {
  it('sleeps in the dust beside its door at night', () => {
    const w = dogsOf('m5');
    w.at(1, 90);
    const asleep = w.dogs().filter((m) => m.actName === 'sleep' && !m.hidden && w.fromDoor(m) < 1.8);
    expect(asleep.length).toBeGreaterThanOrEqual(w.dogs().length * 0.9);
  });

  it('goes about: to heaps and stores, into the shade, to others, after its people', () => {
    const w = dogsOf('m5');
    const did = new Set<string>();
    let looks = 0;
    let wet = 0;
    const seen = (): void => {
      for (const m of w.dogs()) {
        did.add(m.step?.why ?? '');
        looks++;
        if (m.actName === 'swim' && m.step?.why !== 'high' && m.step?.why !== 'heel') wet++;
      }
    };
    for (const h of [7, 13, 18]) {
      w.at(h, 5);
      w.pass(100, seen);
    }
    for (const why of ['round', 'shade', 'meet', 'heel', 'beg', 'watch']) expect([...did]).toContain(why);
    // Over roads and dikes, and not through the water to sniff at a heap.
    expect(wet / looks).toBeLessThan(0.01);
  });

  it('lies and dozes through the heat more than in the evening', () => {
    const lying = (hour: number): number => {
      const w = dogsOf('m5');
      w.at(hour, 40);
      let looks = 0;
      let lies = 0;
      w.pass(80, () => {
        for (const m of w.dogs()) {
          if (m.role !== 'dog') continue;
          looks++;
          if (['sleep', 'lie', 'down'].includes(m.actName)) lies++;
        }
      });
      return lies / looks;
    };
    expect(lying(13)).toBeGreaterThan(lying(19) * 1.5);
  });

  it('puppies lie in one heap at night, and tumble near the door by day', () => {
    const w = dogsOf('m8', [], JANUARY);
    w.at(2, 60);
    expect(w.puppies().length).toBeGreaterThan(2);
    // Now and then they crawl after their mother, when she has come home or rolled over; else they sleep.
    const sleeps = { looks: 0, asleep: 0 };
    w.pass(60, () => {
      for (const me of w.puppies()) {
        sleeps.looks++;
        if (me.actName === 'sleep') sleeps.asleep++;
        const others = me.company.members.filter((m) => m.role === 'puppy' && m !== me);
        expect(Math.min(...others.map((m) => me.distanceTo(m.x, m.y)))).toBeLessThan(0.3);
      }
    });
    expect(sleeps.asleep / sleeps.looks).toBeGreaterThan(0.85);
    w.at(9, 20);
    const did = new Set<string>();
    w.pass(60, () => {
      for (const me of w.puppies()) {
        did.add(me.actName);
        expect(w.fromDoor(me)).toBeLessThan(2.6);
      }
    });
    for (const act of ['run', 'pounce', 'sit', 'scratch']) expect([...did]).toContain(act);
  });
});

describe('a dog asleep at the wall of its house', () => {
  it('has the wall at its back and room for its legs', () => {
    let asleep = 0;
    const turned = new Set<boolean>();
    for (const name of ['m1', 'm5', 'm8'] as const) {
      const w = dogsOf(name, [], JANUARY);
      w.at(1, 90);
      for (const me of w.dogs()) {
        const at = me.sprawl();
        const bed = (me.company as Dogs).bedOf(me);
        if (!at || !bed || me.actName !== 'sleep' || me.mix > 0 || me.distanceTo(bed.x, bed.y) > 0.15)
          continue;
        asleep++;
        turned.add(me.mirrored);
        // The tips of its feet lie as far out as the ground that is kept for it.
        const far = (at.x - me.x) * -Math.sin(me.heading) + (at.y - me.y) * Math.cos(me.heading);
        const out = far + (Math.sign(far) * at.breadth) / 2;
        const feet = { x: me.x - Math.sin(me.heading) * out, y: me.y + Math.cos(me.heading) * out };
        expect(w.town.ways.open('dog', feet.x, feet.y), `${name}: dog of house ${me.company.site}`).toBe(
          true,
        );
      }
    }
    expect(asleep).toBeGreaterThan(20);
    expect(turned.size).toBe(2);
  });

  it('has her puppies in a row at her belly, and never under her', () => {
    let litters = 0;
    for (const [name, seed] of [
      ['m5', 1],
      ['m5', 4],
      ['m8', 1],
      ['m8', 4],
    ] as const) {
      const w = inTown(name, [HERDS, HOUSEHOLDS, DOGS], { day: JANUARY, seed });
      w.at(2, 60);
      const packs = w.town.companies.filter((c): c is Dogs => c instanceof Dogs);
      const homes = packs
        .filter((c) => c.count((m) => m.role === 'puppy') > 0)
        .map((c) => ({ at: new AtHerBelly(), mother: c.member('dog') as Being, c }));
      w.pass(90, () => {
        for (const { at, mother, c } of homes)
          at.look(
            mother,
            c.members.filter((m) => m.role === 'puppy'),
            1 / 30,
          );
      });
      for (const { at } of homes) {
        if (at.looks < 1000) continue;
        litters++;
        expect(at.well / at.looks, [...at.wrong].slice(0, 5).join('; ')).toBeGreaterThan(0.98);
      }
    }
    expect(litters).toBeGreaterThan(4);
  });
});

describe('somebody who lives elsewhere', () => {
  it('is barked at once in passing, from out of reach; the neighbours are not', () => {
    const w = dogsOf('m8');
    const { places } = w.town;
    /** Tiles from the door of a dog's house to the door that somebody belongs to. */
    const apart = (dog: Being, who: Being): number => {
      const [a, b] = [dog.company.building, who.company.building];
      if (!a || !b) return 99;
      const [p, q] = [places.door(a), places.door(b)];
      return Math.hypot(p.outX - q.outX, p.outY - q.outY);
    };
    const last = new Map<number, number>();
    const before = new Map<number, unknown>();
    let barks = 0;
    let hands = 0;
    const near: Being[] = new Array(32);
    for (const hour of [6, 8, 10, 17, 19]) {
      w.at(hour, 1);
      w.pass(80, () => {
        for (const dog of w.dogs()) {
          const { step } = dog;
          const begins = step !== before.get(dog.who) && step?.do === 'stay' && step.why === 'stranger';
          before.set(dog.who, step);
          if (!begins) continue;
          barks++;
          const far = (m: Being): boolean => m.kind.set === 'people' && apart(dog, m) >= 10;
          const strangers = near.slice(0, w.town.crowd.around(dog.x, dog.y, 5, near, near.length, far));
          expect(strangers.length, `${dog.who} at ${hour} o’clock`).toBeGreaterThan(0);
          if (strangers.some((m) => dog.distanceTo(m.x, m.y) < 0.5)) hands++;
          // Two barks belong to one stranger; then it lets people pass for a good while.
          const since = w.town.seconds - (last.get(dog.who) ?? -999);
          expect(since < 12 || since > 140, `${since} s`).toBe(true);
          last.set(dog.who, w.town.seconds);
        }
      });
    }
    expect(barks).toBeGreaterThan(4);
    expect(hands / barks).toBeLessThan(0.2);
  });
});

describe('a jackal near the houses', () => {
  const JACKAL = { ...(PROWLERS.find((p) => p.name === 'prowl-jackal') as CompanyKind), sites: () => [1] };

  it('is barked at and goes, and the barking spreads to other yards', () => {
    const w = dogsOf('m5', [JACKAL], undefined, 18);
    w.at(18, 30);
    const jackal = w.town.beings.find((b) => b.kind.name === 'jackal') as Being;
    // It comes out of the dark three tiles from a dog that has neighbours.
    const neighbours = (c: Dogs): number =>
      w.packs.filter((o) => {
        const [a, b] = [c.building, o.building];
        return o !== c && a && b && Math.hypot(a.x - b.x, a.y - b.y) < 10;
      }).length;
    const pack = w.packs.filter((c) => c.member('dog')).sort((a, b) => neighbours(b) - neighbours(a))[0];
    const dog = pack?.member('dog') as Being;
    for (let a = 0; a < 6.3; a += 0.4) {
      const [x, y] = [dog.x + Math.cos(a) * 3.2, dog.y + Math.sin(a) * 3.2];
      if (!w.town.ways.open('wild', x, y)) continue;
      jackal.x = x;
      jackal.y = y;
      break;
    }
    w.town.thinkAgain(jackal);
    const barked = new Set<unknown>();
    const said = new Set<string>();
    let nearest = 99;
    w.pass(30, () => {
      for (const c of w.packs) if (c.members.some((m) => m.actName === 'call')) barked.add(c);
      const { step } = dog;
      if (step?.do === 'stay' && step.act === 'call') said.add(step.why);
      nearest = Math.min(nearest, jackal.distanceTo(dog.x, dog.y));
    });
    expect(barked.has(pack)).toBe(true);
    // Its card says that it is a beast at which it barks, and not somebody from elsewhere.
    expect([...said]).toEqual(['guard']);
    expect(barked.size).toBeGreaterThan(1);
    expect(nearest).toBeGreaterThan(0.4);
    // It has had enough of dogs for a while.
    w.pass(25);
    expect(jackal.distanceTo(dog.x, dog.y)).toBeGreaterThan(5);
  });
});

describe('a jackal behind a wall', () => {
  const JACKAL = { ...(PROWLERS.find((p) => p.name === 'prowl-jackal') as CompanyKind), sites: () => [1] };

  it('is barked at all the same, from where the dog stands', () => {
    const w = dogsOf('m5', [JACKAL], undefined, 18);
    w.at(18, 30);
    const jackal = w.town.beings.find((b) => b.kind.name === 'jackal') as Being;
    const { ways } = w.town;
    let tried = 0;
    let answered = 0;
    for (const dog of w.dogs()) {
      if (dog.hidden || dog.role !== 'dog') continue;
      // Three tiles off, with a house between them.
      const at = Array.from({ length: 40 }, (_, k) => (k * Math.PI) / 20)
        .map((a) => ({ x: dog.x + Math.cos(a) * 2.8, y: dog.y + Math.sin(a) * 2.8 }))
        .find(({ x, y }) => ways.open('wild', x, y) && !ways.line('dog', dog.x, dog.y, x, y, 60));
      if (!at) continue;
      tried++;
      let calls = false;
      w.pass(9, () => {
        // It keeps standing there.
        jackal.x = at.x;
        jackal.y = at.y;
        calls ||= dog.actName === 'call' && dog.step?.why === 'guard';
      });
      if (calls) answered++;
      Object.assign(jackal, { x: 1, y: 1 });
      if (tried >= 6) break;
    }
    expect(tried).toBeGreaterThan(3);
    expect(answered / tried).toBeGreaterThan(0.6);
  });
});

describe('the herdsman’s dog', () => {
  it('goes at his heel, lies at his feet, and at night before the gate', () => {
    const t = openTown('m5');
    addHerds(t, 8);
    let hour = 5;
    const life = lifeOf([HERDS], hour);
    const pass = (seconds: number, seen?: () => void): void => {
      for (let s = 0; s < seconds; s += 1 / 30) {
        for (const c of life.town.companies) c.clock.hour = hour;
        life.update(t.state, t.ctx, wholeMap(t.state), 1 / 30);
        seen?.();
      }
    };
    pass(20);
    const herds = life.town.companies.filter((c): c is Herd => c instanceof Herd && !!c.member('dog'));
    expect(herds.length).toBeGreaterThan(1);
    expect(herds.length).toBeLessThan(life.town.companies.length);
    hour = 7;
    let looks = 0;
    let near = 0;
    pass(120, () => {
      for (const h of herds) {
        const [man, dog] = [h.member('herdsman') as Being, h.member('dog') as Being];
        if (man.hidden) continue;
        looks++;
        if (man.distanceTo(dog.x, dog.y) < 1.1) near++;
      }
    });
    expect(near / looks).toBeGreaterThan(0.85);
    hour = 20;
    pass(100);
    hour = 1;
    pass(40);
    for (const h of herds) {
      const dog = h.member('dog') as Being;
      const b = h.building;
      if (!b) continue;
      const { outX, outY } = life.town.places.door(b);
      expect(dog.actName).toBe('sleep');
      expect(dog.distanceTo(outX, outY)).toBeLessThan(1);
    }
  });
});
