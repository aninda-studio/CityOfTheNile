// SPDX-License-Identifier: GPL-3.0-or-later
//
// Geese, tame cranes and pigs, against their cards and part 4 of docs/research/life/animals-kept.md: who has
// them in which age, that geese go out in file before a man, that cranes stay by the house, that a sow finds
// her way to the heap with her piglets behind her, and that all are indoors at night.
import { describe, expect, it } from 'vitest';
import { K } from '../../../src/core/constants';
import { fromTemples, isGreat } from '../../../src/life/beasts/keeps';
import { YARD_FLOCKS, YardFlock } from '../../../src/life/beasts/yardflock';
import type { Being } from '../../../src/life/being';
import { G } from '../../../src/life/land';
import type { Spot } from '../../../src/life/places';
import { type InTownWish, inTown } from './in-town';
import { AtHerBelly } from './litter';
import { runTo } from './report';
import type { TestTown, TownName } from './towns';

const APRIL = 280;
const AUGUST = 40;
const DECEMBER = 170;

function flocksOf(name: TownName, wish: InTownWish = { day: APRIL }) {
  const w = inTown(name, YARD_FLOCKS, wish);
  const flocks = w.town.companies.filter((c): c is YardFlock => c instanceof YardFlock);
  return { ...w, flocks, of: (kind: string): YardFlock[] => flocks.filter((f) => f.sort.name === kind) };
}

/** The first town of so many of the same plan that has a flock of a sort to a wish. */
function findFlock(name: TownName, sort: string, day: number, fits: (f: YardFlock) => boolean = () => true) {
  for (let seed = 1; seed < 40; seed++) {
    const w = flocksOf(name, { day, seed });
    const flock = w.of(sort).find(fits);
    if (flock) return { ...w, flock };
  }
  throw new Error(`no ${sort} in ${name}`);
}

/** Tiles from the door of its home to a place. */
function fromDoor(w: ReturnType<typeof flocksOf>, f: YardFlock, at: { x: number; y: number }): number {
  if (!f.building) return 0;
  const { outX, outY } = w.town.places.door(f.building);
  return Math.hypot(at.x - outX, at.y - outY);
}

const young = (f: YardFlock): Being[] =>
  f.members.filter((m) => m.role === 'young').sort((a, b) => a.n - b.n);
const grown = (f: YardFlock): Being[] => f.members.filter((m) => m.role === 'grown' && !m.leaving);

describe('who keeps geese, cranes and pigs', () => {
  it('no goose and no crane in the first villages; before the eighth mission only at the great houses', () => {
    let geese = 0;
    let cranes = 0;
    for (let seed = 1; seed <= 8; seed++) {
      expect(flocksOf('m1', { seed }).flocks.filter((f) => f.sort.name !== 'pigs')).toEqual([]);
      const w = flocksOf('m5', { seed });
      for (const f of [...w.of('geese'), ...w.of('cranes')]) expect(isGreat(w.town, f.building)).toBe(true);
      geese += w.of('geese').length;
      cranes += w.of('cranes').length;
    }
    expect(geese).toBeGreaterThan(2);
    expect(cranes).toBeGreaterThan(2);
  });

  it('in the eighth, homes above the lowest rank have geese too, in small flocks', () => {
    let plain = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const w = flocksOf('m8', { seed });
      expect(w.of('geese').length).toBeLessThanOrEqual(3);
      for (const f of w.of('geese')) {
        const b = f.building;
        if (!isGreat(w.town, b)) {
          plain++;
          expect(b?.level).toBeGreaterThanOrEqual(2);
        }
        expect(grown(f).length).toBeGreaterThanOrEqual(6);
        expect(grown(f).length).toBeLessThanOrEqual(11);
        expect(f.count((m) => m.role === 'keeper')).toBe(1);
      }
    }
    expect(plain).toBeGreaterThan(4);
  });

  it('pigs run at the edge of the place, few of them, far from the temples and never with a keeper', () => {
    let all = 0;
    for (const name of ['m1', 'm5', 'm8'] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const w = flocksOf(name, { seed });
        const pigs = w.of('pigs');
        all += pigs.length;
        expect(pigs.length).toBeLessThanOrEqual(4);
        for (const f of pigs) {
          expect(f.building?.level ?? 1).toBeLessThan(4);
          expect(fromTemples(w.town, f.building as NonNullable<typeof f.building>)).toBeGreaterThan(8);
          expect(f.member('keeper')).toBeUndefined();
          expect(grown(f).length).toBeLessThanOrEqual(3);
        }
      }
    }
    expect(all).toBeGreaterThan(8);
  });

  it('beside the pyramid, where of a hundred bones one to three are of pigs, one house at most has a single one', () => {
    let some = 0;
    for (let seed = 1; seed <= 14; seed++) {
      const pigs = flocksOf('m5', { day: APRIL, seed }).of('pigs');
      expect(pigs.length).toBeLessThanOrEqual(1);
      for (const f of pigs) expect(f.members.map((m) => m.role)).toEqual(['grown']);
      some += pigs.length;
    }
    expect(some).toBeGreaterThan(0);
  });

  it('goslings in spring, piglets in spring and in autumn, and fewer cranes in summer', () => {
    const has = (name: TownName, sort: string, day: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 6; seed++)
        for (const f of flocksOf(name, { day, seed }).of(sort)) n += young(f).length;
      return n;
    };
    expect(has('m8', 'geese', APRIL)).toBeGreaterThan(5);
    expect(has('m8', 'geese', DECEMBER)).toBe(0);
    expect(has('m1', 'pigs', APRIL)).toBeGreaterThan(5);
    expect(has('m1', 'pigs', DECEMBER)).toBeGreaterThan(5);
    expect(has('m1', 'pigs', AUGUST)).toBe(0);
    const cranes = (day: number): number => {
      let n = 0;
      for (let seed = 1; seed <= 8; seed++)
        for (const f of flocksOf('m5', { day, seed }).of('cranes')) n += grown(f).length;
      return n;
    };
    expect(cranes(AUGUST)).toBeLessThan(cranes(DECEMBER) * 0.75);
  });
});

describe('a day of geese', () => {
  /** A flock of some size that has a way to go this morning, just before the first of them is out of the door. */
  function settingOut() {
    for (let seed = 1; seed < 40; seed++) {
      const w = flocksOf('m8', { day: DECEMBER, seed, hour: 5 });
      const flocks = w.of('geese').filter((f) => grown(f).length >= 7);
      if (flocks.length === 0) continue;
      w.at(5, 5);
      for (const f of flocks) expect(f.members.every((m) => m.hidden)).toBe(true);
      w.at(6.5, 0.5);
      const goesFar = (f: YardFlock): boolean =>
        f.stage === 'feed' && f.place !== null && fromDoor(w, f, f.place) >= 6;
      const flock = flocks.find(goesFar);
      if (flock) return { ...w, flock };
    }
    throw new Error('no flock goes far');
  }

  it('they come out one by one, go in file, and the man goes behind the last', () => {
    const w = settingOut();
    const { flock } = w;
    let out = 0;
    let most = 0;
    /** Seconds in which they were on their way, and in which nearly all kept near another. */
    const way = { all: 0, close: 0, behind: 0 };
    // The last is out after a quarter of a minute, then they wait for the man; and the way takes them half a minute and more.
    w.pass(110, () => {
      const seen = grown(flock).filter((m) => !m.hidden);
      most = Math.max(most, seen.length - out);
      out = seen.length;
      const { place } = flock;
      const man = flock.member('keeper');
      const walking = seen.filter((m) => m.step?.why === 'feed' && m.speed > 0.02);
      if (!place || !man || man.hidden || walking.length < 6) return;
      way.all++;
      const alone = walking.filter((m) => !walking.some((o) => o !== m && o.distanceTo(m.x, m.y) < 0.55));
      if (alone.length <= 1) way.close++;
      // Whoever goes first is farther from him than whoever goes last.
      const far = walking.map((m) => m.distanceTo(man.x, man.y)).sort((a, b) => a - b);
      if ((far[0] ?? 0) > 0.2 && (far[0] ?? 9) < 2) way.behind++;
    });
    expect(most).toBe(1);
    expect(out).toBe(grown(flock).length);
    expect(way.all).toBeGreaterThan(300);
    expect(way.close / way.all).toBeGreaterThan(0.85);
    expect(way.behind / way.all).toBeGreaterThan(0.75);
  });

  it('they set out as they stand, nobody in the way of another, and their file is not as even as a string of beads', () => {
    let flocks = 0;
    let abreast = 0;
    let latest = 0;
    for (let seed = 1; seed <= 9; seed++) {
      const w = flocksOf('m8', { day: DECEMBER, seed, hour: 5 });
      w.at(5, 5);
      w.at(6.5, 0.5);
      const f = w.of('geese').find((one) => one.place && fromDoor(w, one, one.place) >= 5);
      if (!f) continue;
      flocks++;
      const all = grown(f);
      // From when the last is out of the door until half of them are halfway.
      let [gone, seconds] = [0, 0];
      /** How far each went from the next one, whoever that was. */
      const gaps: number[] = [];
      let beside = false;
      w.pass(100, () => {
        const { place } = f;
        if (!place || all.some((m) => m.hidden || m.door)) return;
        const half = fromDoor(w, f, place) / 2;
        const there = all.filter((m) => m.distanceTo(place.x, place.y) < half).length;
        if (there * 2 < all.length) seconds += 1 / 30;
        const walk = all.filter((m) => m.speed > 0.05 && m.step?.why === 'feed');
        if (walk.length < all.length - 1 || gone++ % 90 !== 0) return;
        for (const m of walk) {
          const others = walk.filter((o) => o !== m).map((o) => o.distanceTo(m.x, m.y));
          gaps.push(Math.min(...others));
          const [c, s] = [Math.cos(m.heading), Math.sin(m.heading)];
          beside ||= walk.some((o) => {
            const [dx, dy] = [o.x - m.x, o.y - m.y];
            const side = Math.abs(dy * c - dx * s);
            return o !== m && Math.abs(dx * c + dy * s) < m.length * 0.5 && side > m.breadth && side < 0.25;
          });
        }
      });
      if (beside) abreast++;
      const walk = fromDoor(w, f, f.place as Spot) / 2 / (all[0] as Being).kind.pace;
      latest = Math.max(latest, seconds - walk);
      gaps.sort((a, b) => a - b);
      const at = (share: number): number => gaps[Math.floor(gaps.length * share)] ?? 0;
      expect(at(0.9) / at(0.1), `the gaps in town ${seed}`).toBeGreaterThan(1.4);
    }
    expect(flocks).toBeGreaterThan(4);
    expect(abreast).toBeGreaterThan(flocks / 2);
    // Seconds that they need more than for the way itself. Before they lined up as they stood it was up to a minute.
    expect(latest).toBeLessThan(30);
  });

  it('they feed, sleep through the heat, come running when he claps, and are indoors at night', () => {
    const w = findFlock('m8', 'geese', DECEMBER);
    const { flock } = w;
    const acts = (): Set<string> => new Set(grown(flock).map((m) => m.actName));
    const seenAt = (hour: number, settle: number): Set<string> => {
      w.at(hour, settle);
      const seen = new Set<string>();
      w.pass(30, () => {
        for (const act of acts()) seen.add(act);
      });
      return seen;
    };
    const feeding = seenAt(8, 120);
    expect(feeding).toContain('graze');
    expect(feeding).toContain('peck');
    w.at(12.5, 90);
    expect(grown(flock).filter((m) => m.actName === 'sleep').length).toBeGreaterThan(
      grown(flock).length * 0.3,
    );
    w.at(15.5, 60);
    let claps = false;
    w.at(16.3, 0);
    w.pass(15, () => {
      if (flock.member('keeper')?.actName === 'clap') claps = true;
    });
    expect(claps).toBe(true);
    const man = flock.member('keeper') as Being;
    const near = grown(flock).filter((m) => m.distanceTo(man.x, man.y) < 1.3);
    expect(near.length).toBeGreaterThanOrEqual(grown(flock).length * 0.8);
    // Home in file, however far they went: at a goose's walk, and a minute to gather and to go in one after another.
    w.at(20, 4);
    const first = grown(flock).find((m) => m.step?.do === 'go' && m.route.state === 'ready') as Being;
    expect(first.route.length).toBeLessThan(30);
    w.pass(first.route.length / (first.pace * 0.9) + 60);
    expect(flock.members.every((m) => m.hidden)).toBe(true);
  });

  it('goslings go in a string behind their mother, who walks last', () => {
    const w = findFlock('m8', 'geese', APRIL, (f) => young(f).length >= 5);
    const { flock } = w;
    w.at(5, 60);
    w.at(6.5, 60);
    const mother = flock.member('grown') as Being;
    const near = { all: 0, close: 0 };
    w.pass(60, () => {
      if (mother.hidden || mother.speed < 0.02) return;
      for (const g of young(flock)) {
        if (g.hidden) continue;
        near.all++;
        if (g.distanceTo(mother.x, mother.y) < 1.4) near.close++;
      }
    });
    expect(near.all).toBeGreaterThan(200);
    expect(near.close / near.all).toBeGreaterThan(0.85);
  });
});

describe('tame cranes', () => {
  it('never go far from the house, pick up grain and quarrel, and stand through the heat', () => {
    const w = findFlock('m5', 'cranes', DECEMBER);
    const { flock } = w;
    const seen = new Set<string>();
    let far = 0;
    w.at(8, 60);
    w.pass(240, () => {
      for (const m of grown(flock)) {
        if (m.hidden) continue;
        far = Math.max(far, w.fromDoor(m));
        seen.add(m.step?.why ?? '');
      }
    });
    expect(far).toBeLessThan(9);
    for (const why of ['peck', 'alert', 'preen', 'quarrel']) expect(seen).toContain(why);
    w.at(12, 60);
    const rest = grown(flock).filter((m) => ['stand', 'sleep', 'preen', 'alert'].includes(m.actName));
    expect(rest.length).toBeGreaterThanOrEqual(grown(flock).length * 0.6);
  });
});

describe('a sow and her piglets', () => {
  it('lie at noon, she flat on her side, and they in rows at her belly, on her left or on her right', () => {
    const sides = new Set<boolean>();
    for (const seed of [3, 5, 6, 7, 8]) {
      const w = flocksOf('m1', { day: APRIL, seed });
      for (const flock of w.of('pigs').filter((f) => young(f).length >= 5)) {
        const mother = flock.member('grown') as Being;
        const at = new AtHerBelly();
        w.at(12, 120);
        w.pass(90, () => at.look(mother, young(flock), 1 / 30));
        if (at.looks < 3000) continue;
        sides.add(mother.mirrored);
        expect(at.well / at.looks, [...at.wrong].slice(0, 5).join('; ')).toBeGreaterThan(0.98);
      }
    }
    expect([...sides].sort()).toEqual([false, true]);
  });

  it('go where they find something, to a heap of ash, a field or behind the houses, and root there', () => {
    let flocks = 0;
    for (const name of ['m1', 'm5', 'm8'] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const w = flocksOf(name, { day: APRIL, seed });
        const rooted = new Map(w.of('pigs').map((f) => [f, 0]));
        w.at(6.5, 60);
        w.pass(100, () => {
          for (const f of rooted.keys())
            if (grown(f).some((m) => m.actName === 'root')) rooted.set(f, (rooted.get(f) ?? 0) + 1 / 30);
        });
        for (const [f, seconds] of rooted) {
          flocks++;
          expect(seconds, `the pigs of ${f.site} in ${name}, town ${seed}`).toBeGreaterThan(25);
        }
      }
    expect(flocks).toBeGreaterThan(8);
  });

  it('go to root by themselves, the piglets close to her, and lie at her belly at noon', () => {
    const w = findFlock('m1', 'pigs', APRIL, (f) => young(f).length >= 5);
    const { flock } = w;
    w.at(5, 60);
    expect(flock.members.every((m) => m.hidden)).toBe(true);
    w.at(6.5, 110);
    const seen = new Set<string>();
    const near = { all: 0, close: 0 };
    const mother = flock.member('grown') as Being;
    w.pass(90, () => {
      seen.add(mother.actName);
      for (const p of young(flock)) {
        near.all++;
        if (p.distanceTo(mother.x, mother.y) < 1.2) near.close++;
      }
    });
    expect(seen).toContain('root');
    expect(near.close / near.all).toBeGreaterThan(0.9);
    w.at(12, 150);
    let sucks = 0;
    let lies = 0;
    // She lies flat for a quarter or half of a minute, then again up on her chest; they suck only while she lies flat.
    w.pass(120, () => {
      if (['lie', 'sleep'].includes(mother.actName)) lies++;
      sucks = Math.max(sucks, young(flock).filter((p) => p.actName === 'drink').length);
    });
    expect(lies).toBeGreaterThan(1800);
    expect(sucks).toBeGreaterThan(0);
    w.at(22, 150);
    expect(flock.members.every((m) => m.hidden)).toBe(true);
  });

  it('no sow keeps her litter waiting: each finds room on her side at noon, and more than half of them suck', () => {
    let sows = 0;
    for (const seed of [1, 5, 8]) {
      const w = flocksOf('m1', { day: APRIL, seed });
      w.at(6.5, 110);
      w.at(12, 150);
      const litters = w.of('pigs').filter((f) => young(f).length >= 5);
      const suck = litters.map(() => 0);
      w.pass(60, () => {
        litters.forEach((f, i) => {
          const now = young(f).filter((p) => p.actName === 'drink').length;
          suck[i] = Math.max(suck[i] ?? 0, now / young(f).length);
        });
      });
      sows += litters.length;
      litters.forEach((f, i) => {
        expect(suck[i], `the litter of ${f.site} in town ${seed}`).toBeGreaterThan(0.5);
      });
    }
    expect(sows).toBeGreaterThan(4);
  });
});

describe('when the river stands on the fields', () => {
  /** The eighth town the next summer: the rules themselves have brought the water. */
  const inFlood = (seed: number, after?: (t: TestTown) => void) => {
    const before = (t: TestTown): void => {
      runTo(t, 75);
      after?.(t);
    };
    return flocksOf('m8', { day: undefined, seed, hour: 6.5, before });
  };

  it('the same homes keep pigs as if the river were low', () => {
    const homes = (w: ReturnType<typeof flocksOf>): number[] => w.of('pigs').map((f) => f.site);
    let all = 0;
    for (const seed of [5, 6, 7]) {
      const wet = homes(inFlood(seed));
      const dry = homes(
        inFlood(seed, (t) => {
          t.state.flood.level = K.lowWater;
        }),
      );
      expect(wet).toEqual(dry);
      all += wet.length;
    }
    expect(all).toBeGreaterThan(4);
  });

  it('the geese are driven to what grass is left, or the man strews grain for them', () => {
    let grass = 0;
    let barren = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const w = inFlood(seed);
      w.at(7.5, 60);
      const strews = new Set<YardFlock>();
      const wet: string[] = [];
      w.pass(60, () => {
        for (const f of w.of('geese')) {
          if (f.member('keeper')?.step?.why === 'feed') strews.add(f);
          for (const m of grown(f))
            if (m.step?.do === 'stay' && m.step.why === 'peck' && !w.town.dry(m.x, m.y)) wet.push(m.role);
        }
      });
      expect(wet).toEqual([]);
      for (const f of w.of('geese')) {
        const { place } = f;
        if (!place) continue;
        // Of the ground round the place, the share on which something grows that geese eat.
        let green = 0;
        for (let a = 0; a < 40; a++) {
          const r = 1.4 * Math.sqrt((a + 0.5) / 40);
          const [x, y] = [place.x + Math.cos(a * 2.4) * r, place.y + Math.sin(a * 2.4) * r];
          if (w.town.dry(x, y) && [G.Grass, G.Marsh, G.Stubble].includes(w.town.land.groundAt(x, y) as 4))
            green++;
        }
        if (green > 12) grass++;
        else if (green < 3) {
          barren++;
          expect(strews.has(f), `the geese of ${f.site} in town ${seed}`).toBe(true);
        }
      }
    }
    expect(grass).toBeGreaterThan(4);
    expect(barren).toBeGreaterThan(0);
  });
});
