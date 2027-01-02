// SPDX-License-Identifier: GPL-3.0-or-later
//
// The wild beasts of the river, the reeds and the sand: that they are where the sheets of evidence put them, at
// the hours that these give, and that each kind takes fright in its own way.
import { describe, expect, it, vi } from 'vitest';
import { ageOf, climateOf } from '../../../src/life/ages';
import { bandsOf } from '../../../src/life/beasts/band';
import { flocksOf } from '../../../src/life/beasts/flock';
import { HABITS } from '../../../src/life/beasts/habits';
import { PROWLERS } from '../../../src/life/beasts/prowl';
import { RIVER } from '../../../src/life/beasts/river';
import { ROAMS } from '../../../src/life/beasts/roams';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { G } from '../../../src/life/land';
import { Alarm } from '../../../src/life/needs';
import { Dice } from '../../../src/life/scatter';
import { type Row, stay } from '../../../src/life/steps';
import { mildWeather, weatherOf } from '../../../src/life/weather';
import { inTown } from './in-town';
import { type Watched, watch } from './one-company';
import { lifeOf, openTown } from './towns';
import { watch as watchTown } from './watch';

const river = (name: string): CompanyKind => RIVER.find((k) => k.name === `river-${name}`) as CompanyKind;
const band = (kind: string): CompanyKind =>
  bandsOf(ROAMS.find((r) => r.kind === kind) as (typeof ROAMS)[number]);
const prowler = (kind: string): CompanyKind =>
  PROWLERS.find((k) => k.name === `prowl-${kind}`) as CompanyKind;
const JANUARY = 200;

/** Counts the rings as wide as the beast is long: the water that closes over one of them, or opens again. */
function ringsOfItsSize(w: Watched): { look(): void; seen(): number } {
  let n = 0;
  return {
    look: () => {
      const { traces, traceCount } = w.life;
      for (let k = 0; k < traceCount; k++) {
        const { kind, size } = traces[k];
        if (kind === 'ring' && w.beasts.some((me) => size === me.length)) n++;
      }
    },
    seen: () => n,
  };
}

describe('a pod of hippos', () => {
  it('lies in the water by day, close together and in nobody', () => {
    const w = watch(river('hippo'), 'm1', JANUARY, 12);
    w.at(12, 40);
    expect(w.beasts.length).toBeGreaterThanOrEqual(3);
    for (const me of w.beasts) {
      expect(w.life.town.land.depthAt(me.x, me.y)).toBeGreaterThan(0.05);
      for (const other of w.beasts)
        if (other.role !== 'calf' && me.role !== 'calf')
          expect(me.distanceTo(other.x, other.y)).toBeLessThan(6);
    }
  });

  it('sinks as one when a man comes, is not seen, and comes up again', () => {
    const w = watch(river('hippo'), 'm1', JANUARY, 12);
    w.at(12, 20);
    for (const me of w.beasts) w.life.town.frighten(me, w.man, Alarm.Flee);
    w.pass(3.5);
    expect(w.beasts.every((me) => me.actName === 'under')).toBe(true);
    // Only the man is still to be seen.
    expect(w.life.count).toBe(1);
    const rings = ringsOfItsSize(w);
    w.pass(26, rings.look);
    expect(w.beasts.some((me) => me.actName !== 'under')).toBe(true);
    // The water shows where one of them has come up.
    expect(rings.seen()).toBeGreaterThan(0);
  });

  it('shows little more than its back and its head while it floats', () => {
    const w = watch(river('hippo'), 'm1', JANUARY, 12);
    w.at(12, 20);
    let floats = 0;
    const before = new Map<Being, number>();
    w.pass(40, () => {
      for (const me of w.beasts) {
        // Not while it sinks or comes up.
        const still = Math.abs(me.sunk - (before.get(me) ?? 0)) < 1e-4;
        before.set(me, me.sunk);
        if (me.actName !== 'float' || !still || !me.body) continue;
        floats++;
        const out = 1 - me.sunk / (me.body.box[2] * me.scale);
        // Where it is deep enough only that; in a shallower pool it lies on the ground, its legs under it.
        const deep = w.life.town.land.depthAt(me.x, me.y) > 0.3;
        expect(out).toBeGreaterThan(0.02);
        expect(out).toBeLessThan(deep ? 0.3 : 0.55);
      }
    });
    expect(floats).toBeGreaterThan(300);
  });

  it('grazes on land at dusk', () => {
    const w = watch(river('hippo'), 'm1', JANUARY, 12);
    w.at(12, 5);
    w.at(18.5);
    let ashore = 0;
    w.pass(60, () => {
      const n = w.beasts.filter((me) => me.actName === 'graze' && me.sunk < 0.02).length;
      ashore = Math.max(ashore, n);
    });
    expect(ashore).toBeGreaterThanOrEqual(1);
  });
});

describe('a crocodile', () => {
  it('lies on a quiet bank in the noon sun of January, and is in the water at night', () => {
    const w = watch(river('crocodile'), 'm1', JANUARY, 11);
    w.at(11, 60);
    const { land } = w.life.town;
    const basks = w.beasts.filter((me) => me.step?.why === 'sun' && me.step.do === 'stay');
    expect(basks.length).toBeGreaterThanOrEqual(1);
    for (const me of basks) expect(land.quiet[land.tile(me.x, me.y)]).toBeGreaterThanOrEqual(4);
    w.at(21, 60);
    for (const me of w.beasts) expect(land.depthAt(me.x, me.y)).toBeGreaterThan(0);
  });

  it.each([
    ['m1', JANUARY, 11],
    ['m5', JANUARY, 11],
    ['m8', JANUARY, 11],
    ['m1', 290, 7],
    ['m5', 290, 7],
    ['m8', 290, 7],
  ] as const)('lies with the whole of it on dry ground, snout and tail: %s, day %i', (name, day, hour) => {
    const w = watch(river('crocodile'), name, day, hour);
    const { land } = w.life.town;
    const inTheSun = (): Being[] =>
      w.beasts.filter((me) => me.step?.why === 'sun' && me.step.do === 'stay' && me.speed === 0);
    /** Tiles of water under the wettest part of it. */
    const wettest = (me: Being): number => {
      let deep = 0;
      for (let k = -10; k <= 10; k++) {
        const along = (k / 20) * me.length;
        const at = [me.x + Math.cos(me.heading) * along, me.y + Math.sin(me.heading) * along] as const;
        deep = Math.max(deep, land.depthAt(...at));
      }
      return deep;
    };
    let lay = 0;
    let worst = 0;
    w.at(hour, 0.1);
    w.pass(60, () => {
      for (const me of inTheSun()) {
        lay++;
        worst = Math.max(worst, wettest(me));
      }
    });
    expect(lay).toBeGreaterThan(300);
    // A finger of water at the edge is wet sand.
    expect(worst).toBeLessThan(0.02);
    // The river comes up: before it reaches more than their snouts they are gone.
    const nile = w.town.state.flood;
    let wet = 0;
    w.pass(40, () => {
      nile.level += 0.002;
      for (const me of inTheSun()) wet = Math.max(wet, wettest(me));
    });
    expect(wet).toBeLessThan(0.04);
  });

  it.each(['m1', 'm5', 'm8'] as const)(
    'comes out where no tree of the bank keeps the sun off: %s',
    (name) => {
      let lay = 0;
      let shaded = 0;
      for (const seed of [1, 2]) {
        const w = inTown(name, [river('crocodile')], { day: JANUARY, hour: 11, seed });
        const { land } = w.town;
        /** A crown reaches some two paces beyond its tile to either side, and hides on the map what lies to the north. */
        const under = (x: number, y: number): boolean =>
          [-0.4, 0, 0.4].some((dx) => [0, 0.6, 1.2].some((dy) => land.groundAt(x + dx, y + dy) === G.Trees));
        w.at(11, 0.1);
        w.pass(60);
        for (const me of w.town.beings) {
          if (me.step?.why !== 'sun' || me.step.do !== 'stay') continue;
          lay++;
          const [c, s] = [Math.cos(me.heading) * me.length * 0.4, Math.sin(me.heading) * me.length * 0.4];
          if (under(me.x, me.y) || under(me.x + c, me.y + s) || under(me.x - c, me.y - s)) shaded++;
        }
      }
      expect(lay).toBeGreaterThanOrEqual(2);
      expect(shaded).toBe(0);
    },
  );

  it('keeps its stretch of the shore while the river rises and falls by a hand', () => {
    const w = watch(river('crocodile'), 'm1', JANUARY, 11);
    const { flood: nile } = w.town.state;
    const { level } = nile;
    const own = w.company as unknown as { beach: { x: number; y: number } };
    const { x, y } = own.beach;
    let moves = 0;
    let k = 0;
    w.at(11, 0.1);
    w.pass(60, () => {
      nile.level = level + Math.sin(k++ / 200) * 0.3;
      if (Math.hypot(own.beach.x - x, own.beach.y - y) > 0.01) moves++;
    });
    nile.level = level;
    expect(moves).toBe(0);
    // And so it has little to swim for.
    let swims = 0;
    let all = 0;
    w.pass(120, () => {
      for (const me of w.beasts) {
        all++;
        if (me.actName === 'swim') swims++;
      }
    });
    expect(swims / all).toBeLessThan(0.25);
  });

  it('is in the river within a few seconds when somebody comes', () => {
    const w = watch(river('crocodile'), 'm1', JANUARY, 11);
    w.at(11, 60);
    const me = w.beasts.find((m) => m.step?.why === 'sun' && m.step.do === 'stay') as Being;
    w.life.town.frighten(me, w.man, Alarm.Flee);
    const rings = ringsOfItsSize(w);
    w.pass(6, rings.look);
    expect(me.actName).toBe('under');
    // Not where the water only wets its belly: off a flat shelf of sand it runs on until it can go down.
    expect(w.life.town.land.depthAt(me.x, me.y)).toBeGreaterThan(0.1);
    // "It sinks backwards without a ripple", and comes up as quietly.
    w.pass(60, rings.look);
    expect(rings.seen()).toBe(0);
  });

  it.each(['m1', 'm5', 'm8'] as const)('lies down nowhere near one who camps on its bank: %s', (name) => {
    const w = watch(river('crocodile'), name, JANUARY, 11);
    w.at(11, 60);
    const inTheSun = (): Being[] => w.beasts.filter((m) => m.step?.why === 'sun' && m.step.do === 'stay');
    const [me] = inTheSun();
    // Ships' crews moor at the very banks that it likes: one of them stands where it lay, and does nothing.
    [w.man.x, w.man.y] = [me.x, me.y];
    w.pass(8);
    expect(inTheSun()).not.toContain(me);
    let [lay, wet] = [0, 0];
    let nearest = 99;
    w.pass(200, () => {
      for (const m of inTheSun()) {
        if (m.sunk > 0.02) wet++;
        else {
          lay++;
          nearest = Math.min(nearest, m.distanceTo(w.man.x, w.man.y));
        }
      }
    });
    // Farther along its stretch of the shore there is sand enough; and nobody "lies in the sun" in the water.
    expect(lay / 30).toBeGreaterThan(20);
    expect(wet).toBeLessThan(5);
    expect(nearest).toBeGreaterThan(me.kind.shy[1] - 0.05);
  });

  it.each(['m1', 'm5', 'm8'] as const)(
    'slides away before the last who comes by as before the first: %s',
    (name) => {
      const w = watch(river('crocodile'), name, JANUARY, 11);
      w.at(11, 60);
      const me = w.beasts.find((m) => m.step?.why === 'sun' && m.step.do === 'stay') as Being;
      // A whole season of people who went by and did nothing; and one more, who stands at his work near its tail.
      w.company.used = 1;
      const [c, s] = [Math.cos(me.heading), Math.sin(me.heading)];
      [w.man.x, w.man.y] = [me.x - c * 0.9, me.y - s * 0.9];
      w.pass(6);
      expect(me.step?.why).not.toBe('sun');
      expect(me.sunk).toBeGreaterThan(0.05);
    },
  );
});

describe('the hot wind of spring with its dust', () => {
  it('keeps the crocodile in the water; when it is over, it lies in the sun again', () => {
    const { state, ctx } = openTown('m1');
    const climate = climateOf(ageOf(ctx.mission.yearBC));
    const sky = mildWeather();
    const dustOf = (seed: number, day: number): number => {
      weatherOf(state.day - (state.day % 365) + day, climate, seed, sky);
      return sky.dust;
    };
    // A town of the same plan in whose second spring it blows, and the last day of it.
    let [seed, last] = [1, 0];
    for (; last === 0; seed++)
      for (let day = 340; day > 235 && last === 0; day--) if (dustOf(seed, day) > 0) last = day;
    seed--;
    const w = inTown('m1', [river('crocodile')], { day: last - 6, seed, hour: 8 });
    const basks = (): number =>
      w.town.beings.filter((me) => me.step?.why === 'sun' && me.step.do === 'stay').length;
    w.at(8, 5);
    expect(w.town.weather.dust).toBeGreaterThan(0.1);
    expect(w.town.beings.length).toBeGreaterThan(0);
    let lay = 0;
    const look = (): void => {
      // Each of them has hours of its own.
      for (const me of w.town.beings) me.clock.hour = 8;
      lay = Math.max(lay, basks());
    };
    w.pass(40, look);
    expect(lay).toBe(0);
    w.t.state.day += 9;
    w.pass(90, look);
    expect(w.town.weather.dust).toBe(0);
    expect(lay).toBeGreaterThan(0);
  });
});

describe('those of the river, through a whole year of floods and low water', () => {
  it.each(['m1', 'm5', 'm8'] as const)(
    'come and go with the water, and none of them lies in the desert: %s',
    (name) => {
      const { checks, life } = watchTown(name, { seconds: 335, dt: 0.1 }, lifeOf(RIVER));
      expect(checks.examples.filter((told) => told.startsWith('far from the water'))).toEqual([]);
      expect(checks.found.get('out of nothing') ?? 0).toBe(0);
      expect(life.town.seconds).toBeGreaterThan(330);
      // That somebody was there at all to be looked at.
      expect(checks.watched).toBeGreaterThan(500);
    },
  );
});

describe('a band of the desert', () => {
  it('keeps to ground of its own, away from the houses', () => {
    const w = watch(band('gazelle'), 'm1', JANUARY, 9);
    w.at(9, 60);
    const { land } = w.life.town;
    expect(w.beasts.length).toBeGreaterThanOrEqual(3);
    for (const me of w.beasts) expect(land.quiet[land.tile(me.x, me.y)]).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ['wildass', 'm1'],
    ['wildass', 'm5'],
    ['gazelle', 'm8'],
    ['oryx', 'm1'],
    ['ostrich', 'm5'],
  ] as const)(
    'stands on sand, dry grass and stubble, never in the reeds or on a road: %s in %s',
    (kind, town) => {
      let stands = 0;
      let wrong = 0;
      for (const hour of [6, 12, 17.5]) {
        const w = watch(band(kind), town, JANUARY, hour);
        const { land } = w.life.town;
        w.at(hour, 5);
        w.pass(60, () => {
          for (const me of w.beasts) {
            if (me.step?.do !== 'stay' || me.step.why === 'look') continue;
            stands++;
            const ground = land.groundAt(me.x, me.y);
            if (ground === G.Marsh || ground === G.Road || ground === G.Parched) wrong++;
          }
        });
      }
      expect(stands).toBeGreaterThan(5000);
      expect(wrong / stands).toBeLessThan(0.01);
    },
  );

  it('the shyest feed at dusk and before the day is warm, in the coolest month too', () => {
    const eats = (kind: string, town: 'm1' | 'm5', hour: number): number => {
      const w = watch(band(kind), town, JANUARY, hour);
      w.at(hour, 10);
      let eaten = 0;
      let all = 0;
      w.pass(60, () => {
        for (const me of w.beasts) {
          all++;
          if (me.actName === 'graze' || me.actName === 'browse' || me.actName === 'forage') eaten++;
        }
      });
      return eaten / all;
    };
    expect(eats('wildass', 'm5', 17.5)).toBeGreaterThan(0.25);
    expect(eats('wildass', 'm5', 7)).toBeGreaterThan(0.25);
    expect(eats('wildass', 'm5', 12)).toBe(0);
    expect(eats('barbarysheep', 'm1', 12)).toBe(0);
    // "Winter all day": the gazelle.
    expect(eats('gazelle', 'm1', 12)).toBeGreaterThan(0.25);
  });

  it('has one with its head up while the others eat', () => {
    const w = watch(band('gazelle'), 'm1', JANUARY, 9);
    w.at(9, 40);
    let watched = 0;
    let looks = 0;
    w.pass(80, () => {
      if (!w.beasts.some((me) => me.actName === 'browse')) return;
      looks++;
      if (w.beasts.some((me) => me.actName === 'alert')) watched++;
    });
    expect(looks).toBeGreaterThan(600);
    expect(watched / looks).toBeGreaterThan(0.8);
  });

  it('is gone, all of it, when one has seen a man too near', () => {
    const w = watch(band('gazelle'), 'm1', JANUARY, 9);
    w.at(9, 40);
    const first = w.beasts[0] as Being;
    w.man.x = first.x + 1;
    w.man.y = first.y;
    const before = w.beasts.map((me) => ({ me, d: me.distanceTo(w.man.x, w.man.y) }));
    w.life.town.frighten(first, w.man, Alarm.Flee);
    w.pass(9);
    for (const { me, d } of before)
      if (!me.gone) expect(me.distanceTo(w.man.x, w.man.y)).toBeGreaterThan(d + 3);
  });

  it('leaves this ground for good when he comes a second time', () => {
    const w = watch(band('gazelle'), 'm1', JANUARY, 9);
    w.at(9, 60);
    const { town } = w.life;
    const comes = (): void => {
      const me = w.beasts.find((m) => m.role === 'grown' && !m.leaving) as Being;
      w.man.x = me.x + 1;
      w.man.y = me.y;
      town.frighten(me, w.man, Alarm.Flee);
    };
    comes();
    w.pass(8);
    expect(w.beasts.some((me) => me.leaving)).toBe(false);
    comes();
    w.pass(1);
    expect(w.beasts.every((me) => me.leaving)).toBe(true);
    // They run over the edge of the map, and for most of a day nobody of them is seen again.
    w.pass(70);
    expect(w.beasts.filter((me) => !me.leaving)).toEqual([]);
    expect(town.beings.filter((me) => me.kind.name === 'gazelle').length).toBe(0);
  });

  it('is not put to flight by one much smaller than itself', () => {
    const there = { sites: () => [1] };
    const w = inTown(
      'm1',
      [
        { ...band('aurochs'), ...there },
        { ...prowler('junglecat'), ...there },
      ],
      {
        day: JANUARY,
        hour: 8,
      },
    );
    w.at(8, 40);
    const bull = w.town.beings.find((me) => me.kind.name === 'aurochs' && me.role === 'grown') as Being;
    const cat = w.town.beings.find((me) => me.kind.name === 'junglecat') as Being;
    let worst = 0;
    w.pass(8, () => {
      Object.assign(cat, { x: bull.x + 0.8, y: bull.y, hidden: false });
      worst = Math.max(worst, bull.alarm);
    });
    expect(worst).toBe(Alarm.None);
  });

  it('walks off together, without running, when he only comes nearer', () => {
    const w = watch(band('gazelle'), 'm1', JANUARY, 9);
    w.at(9, 40);
    // He comes along the edge of the desert, with the cliff on one side and the fields on the other.
    const first = w.beasts[0] as Being;
    w.man.x = first.x;
    w.man.y = first.y - first.kind.shy[1];
    const nearest = (): number => Math.min(...w.beasts.map((me) => me.distanceTo(w.man.x, w.man.y)));
    const before = nearest();
    w.life.town.frighten(first, w.man, Alarm.Go);
    let fastest = 0;
    w.pass(4, () => {
      for (const me of w.beasts) fastest = Math.max(fastest, me.speed / me.kind.pace);
    });
    // Each goes for itself or behind another; nobody stands.
    for (const me of w.beasts) expect(['go', 'follow'], me.kind.name).toContain(me.step?.do);
    w.pass(12, () => {
      for (const me of w.beasts) fastest = Math.max(fastest, me.speed / me.kind.pace);
    });
    expect(fastest).toBeLessThan(2);
    expect(nearest()).toBeGreaterThan(before + 2);
  });

  it.each([
    ['hartebeest', 'm1'],
    ['gazelle', 'm5'],
  ] as const)('goes to other ground in a loose file, not side by side: %s', (kind, town) => {
    const w = watch(band(kind), town, JANUARY, 7);
    w.at(7, 5);
    const grown = w.beasts.filter((me) => me.role === 'grown');
    const goesOn = (me: Being): boolean =>
      (me.step?.do === 'go' || me.step?.do === 'follow') && ['feed', 'rest', 'water'].includes(me.step.why);
    let long = 0;
    let broad = 0;
    let shots = 0;
    let widest = 0;
    let looksBack = 0;
    let k = 0;
    w.pass(500, () => {
      if (k++ % 15 !== 0) return;
      const file = grown.filter(goesOn);
      if (file.length < Math.max(3, grown.length * 0.6)) return;
      const mean = (f: (me: Being) => number): number =>
        file.reduce((sum, me) => sum + f(me), 0) / file.length;
      const way = Math.atan2(
        mean((me) => Math.sin(me.heading)),
        mean((me) => Math.cos(me.heading)),
      );
      const [x, y] = [mean((me) => me.x), mean((me) => me.y)];
      const along = file.map((me) => (me.x - x) * Math.cos(way) + (me.y - y) * Math.sin(way));
      const across = file.map((me) => (me.y - y) * Math.cos(way) - (me.x - x) * Math.sin(way));
      const spread = (list: number[]): number => Math.sqrt(list.reduce((s, v) => s + v * v, 0) / list.length);
      long += spread(along);
      broad += spread(across);
      shots++;
      along.sort((a, b) => a - b);
      along.forEach((at, n) => {
        if (n > 0) widest = Math.max(widest, at - (along[n - 1] as number));
      });
      for (const me of grown)
        if (me.step?.why === 'look' && Math.cos(me.heading - way) < 0 && !file.includes(me)) looksBack++;
    });
    expect(shots).toBeGreaterThan(60);
    expect(long / broad).toBeGreaterThan(2);
    // One hangs back, and now and then one has stopped to look behind.
    expect(widest).toBeGreaterThan(1.5);
    expect(looksBack).toBeGreaterThan(0);
  });

  it('wild cattle stand and stare before they go', () => {
    const w = watch(band('aurochs'), 'm1', JANUARY, 8);
    w.at(8, 40);
    const me = w.beasts[0] as Being;
    const { x, y } = me;
    w.man.x = x + 7;
    w.man.y = y;
    w.life.town.frighten(me, w.man, Alarm.Go);
    w.pass(4);
    expect(me.step?.why).toBe('face');
    expect(Math.abs(me.heading)).toBeLessThan(0.25);
    expect(me.distanceTo(x, y)).toBeLessThan(0.3);
  });
});

describe('those that go about alone', () => {
  it('the jackal is in its hole at noon, and out at dusk', () => {
    const w = watch(prowler('jackal'), 'm5', JANUARY, 12);
    w.at(12, 60);
    expect(w.life.count).toBe(1);
    w.at(17, 40);
    expect(w.beasts.some((me) => me.actName !== 'under' && !me.hidden)).toBe(true);
  });

  it('a pair of jackals has its hole on one bank of the river, and by day both of them are in it', () => {
    for (const name of ['m5', 'm8'] as const) {
      const pairs = { ...prowler('jackal'), sites: () => [1, 2, 3, 4, 5, 6, 7, 8] };
      const w = inTown(name, [pairs], { hour: 11, day: JANUARY });
      w.at(11, 150);
      let two = 0;
      for (const { members } of w.town.companies) {
        for (const me of members)
          expect(me.actName, `${name} ${me.x.toFixed(1)},${me.y.toFixed(1)}`).toBe('under');
        const [a, b] = members;
        if (!b) continue;
        two++;
        expect(a.distanceTo(b.x, b.y)).toBeLessThan(1);
      }
      expect(two).toBeGreaterThan(1);
    }
  });

  it('a hare cut off by the flood swims for it and is gone', () => {
    const w = watch(prowler('hare'), 'flood', undefined, 18);
    w.at(18, 10);
    const hare = w.beasts[0] as Being;
    expect(hare).toBeDefined();
    const { land, places } = w.life.town;
    const dice = new Dice(3);
    const at = { x: 0, y: 0 };
    for (let k = 0; k < 4000 && land.depthAt(at.x, at.y) < 0.1; k++) {
      at.x = dice.between(1, land.w - 1);
      at.y = dice.between(1, land.h - 1);
    }
    expect(land.depthAt(at.x, at.y)).toBeGreaterThan(0.1);
    // No high ground in reach.
    const none = vi.spyOn(places, 'near').mockReturnValue(null);
    Object.assign(hare, { ...at, hidden: false, calmIn: 0, z: 0 });
    const looks = (function* (): Row {
      yield stay('stand', 30, 'look');
    })();
    w.life.town.interrupt(hare, looks);
    w.pass(4);
    none.mockRestore();
    expect(hare.leaving || hare.gone).toBe(true);
  });

  it('the hare lies flat while a man goes by, and bolts when he nearly treads on it', () => {
    const w = watch(prowler('hare'), 'm5', JANUARY, 12);
    w.at(12, 60);
    const me = w.beasts[0] as Being;
    const { x, y } = me;
    w.life.town.frighten(me, w.man, Alarm.Go);
    w.pass(3);
    expect(me.distanceTo(x, y)).toBeLessThan(0.05);
    me.alarm = Alarm.None;
    w.man.x = x + 0.5;
    w.man.y = y;
    w.life.town.frighten(me, w.man, Alarm.Flee);
    let fastest = 0;
    w.pass(6, () => {
      fastest = Math.max(fastest, me.speed);
    });
    expect(me.distanceTo(x, y)).toBeGreaterThan(3);
    // Faster than any man.
    expect(fastest).toBeGreaterThan(1.5);
  });
});

describe('a flock', () => {
  const ibises = flocksOf(HABITS.find((h) => h.kind === 'ibis') as (typeof HABITS)[number]);

  it('goes up as one and comes down elsewhere', () => {
    const w = watch(ibises, 'm1', JANUARY, 10);
    w.at(10, 40);
    // They may just be on their way to another ground.
    for (let k = 0; k < 60 && w.beasts.some((me) => me.air); k++) w.pass(1);
    expect(w.beasts.every((me) => !me.air)).toBe(true);
    const middle = { x: w.beasts[0]?.x ?? 0, y: w.beasts[0]?.y ?? 0 };
    w.man.x = middle.x + 1;
    w.man.y = middle.y;
    w.life.town.frighten(w.beasts[0] as Being, w.man, Alarm.Flee);
    let most = 0;
    w.pass(3, () => {
      most = Math.max(most, w.beasts.filter((me) => me.air).length);
    });
    expect(most).toBe(w.beasts.length);
    w.pass(40);
    for (const me of w.beasts) expect(me.distanceTo(middle.x, middle.y)).toBeGreaterThan(3);
  });
});

describe('the geese of the river', () => {
  const geese = (kind: string): CompanyKind =>
    flocksOf(HABITS.find((h) => h.kind === kind) as (typeof HABITS)[number]);
  const FIELD: ReadonlySet<number> = new Set([G.Grass, G.Marsh, G.Sown, G.Growing, G.Ripe, G.Stubble]);
  const ASLEEP: ReadonlySet<string> = new Set(['sleep', 'doze']);

  it('graze in the fields by night, and rest by the water through the day', () => {
    // birds.md: the Egyptian goose is "hunched on a sand bank" by day and "at night to the fields"; the wild geese
    // feed all night in the young wheat, and come back to the shallows at daybreak.
    for (const kind of ['nilegoose', 'wildgoose']) {
      const w = watch(geese(kind), 'm5', JANUARY, 22);
      const { land } = w.life.town;
      const share = (so: (me: Being) => boolean): number => {
        let looks = 0;
        let yes = 0;
        w.pass(60, () => {
          for (const me of w.beasts) {
            if (me.air) continue;
            looks++;
            if (so(me)) yes++;
          }
        });
        expect(looks, kind).toBeGreaterThan(0);
        return yes / looks;
      };
      w.at(22, 30);
      expect(share((me) => FIELD.has(land.groundAt(me.x, me.y)))).toBeGreaterThan(0.9);
      expect(share((me) => me.actName === 'graze')).toBeGreaterThan(0.6);
      w.at(12, 60);
      expect(share((me) => FIELD.has(land.groundAt(me.x, me.y)))).toBeLessThan(0.1);
      expect(share((me) => ASLEEP.has(me.actName))).toBeGreaterThan(0.5);
      // They do not all sleep at once.
      const acts = new Set<string>();
      w.pass(90, () => {
        for (const me of w.beasts) acts.add(me.actName);
      });
      expect(acts.has('alert') || acts.has('stand')).toBe(true);
      expect(acts.has('preen')).toBe(true);
    }
  });
});

describe('where they stand', () => {
  it('no hartebeest grazes on sown or growing corn', () => {
    const w = watch(band('hartebeest'), 'm5', JANUARY, 8);
    w.at(8, 30);
    const { land } = w.life.town;
    let bad = 0;
    w.pass(40, () => {
      for (const me of w.beasts) {
        const g = land.groundAt(me.x, me.y);
        if (me.step?.do === 'stay' && (g === G.Sown || g === G.Growing || g === G.Road)) bad++;
      }
    });
    expect(bad).toBe(0);
  });
});
