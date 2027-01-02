// SPDX-License-Identifier: GPL-3.0-or-later
//
// Boats and whoever is on them: how a hull glides and answers, and what is seen on the river of a town in the course
// of a year, while the water rises under its boats and falls again. The first village has none.
// Numbers: docs/research/life/nature-in-numbers.md 6; what a boat and its crew do: docs/research/visual/town-boats.md.
import { beforeAll, describe, expect, it } from 'vitest';
import { removeBuilding } from '../../../src/core/construction';
import { stepDay } from '../../../src/core/sim';
import { Feature } from '../../../src/core/types';
import { glide, lies, putAfloat } from '../../../src/life/afloat';
import type { Being } from '../../../src/life/being';
import { driversOf, gangway, seatsOf, steersOf, stemOf } from '../../../src/life/boats/crew';
import { FERRIES } from '../../../src/life/boats/ferry';
import { FISHERS, HUTS } from '../../../src/life/boats/fishers';
import { against, trafficOf } from '../../../src/life/boats/traffic';
import { TRADERS, VOYAGES } from '../../../src/life/boats/voyages';
import { A_DAY } from '../../../src/life/clock';
import { COMPANIES } from '../../../src/life/companies';
import { Company, type CompanyKind } from '../../../src/life/company';
import { floorOf } from '../../../src/life/floors';
import { mps } from '../../../src/life/kinds/kind';
import type { Land } from '../../../src/life/land';
import { type Helm, type Row, sail, stay } from '../../../src/life/steps';
import { Traces } from '../../../src/life/traces';
import type { Trace } from '../../../src/life/types';
import { turnBetween } from '../../../src/life/walk';
import { PICTURES } from '../../../src/render/pictures';
import { Docks } from './docks';
import { Crews, isBoat, isCrew, isLarge, overlap, type River, river, within, Year } from './river';
import { lifeOf, NOTHING, openTown, wholeMap } from './towns';

// ---------------------------------------------------------------- a hull by itself

class Afloat extends Company {
  override muster(): void {
    this.keep('boat', this.sort.name, 1);
  }
  override *live(): Row {
    yield stay('stand', 1000, 'moor');
  }
}

/** A boat on water that has no banks. Metres are what the numbers of the evidence are in. */
function hull(name: string): Being {
  const t = openTown('test');
  const found: CompanyKind['found'] = (town, site, sort) => new Afloat(town, site, sort);
  const life = lifeOf([{ name, sites: () => [1], found }]);
  life.update(t.state, t.ctx, NOTHING, 0);
  const boat = life.town.companies[0].members[0];
  return Object.assign(boat, {
    x: 0,
    y: 0,
    heading: 0,
    through: 0,
    driftX: 0,
    driftY: 0,
    turning: 0,
    skips: 0,
  });
}

const helm = (more: Partial<Helm>): Helm => ({
  x: 1000,
  y: 0,
  through: 0,
  act: 'stand',
  driven: false,
  streamX: 0,
  streamY: 0,
  berth: null,
  points: null,
  ...more,
});

/** Lets a hull go on until something is so; tells after how many seconds. */
function until(boat: Being, at: Helm, so: () => boolean, most = 600): number {
  let seconds = 0;
  while (!so() && seconds < most) {
    glide(boat, at, 1 / 30);
    seconds += 1 / 30;
  }
  return seconds;
}

describe('a hull on the water', () => {
  /** Seconds and metres in which half of a pace of 1.5 metres a second is gone when nobody rows any more. */
  const coasts = (name: string, driven = false): [number, number] => {
    const boat = hull(name);
    boat.through = mps(1.5);
    const seconds = until(boat, helm({ driven }), () => boat.through < mps(0.75));
    return [seconds, boat.x / mps(1)];
  };

  it('has no brake: a boat of nine metres glides on for six lengths of a tile, a ship several times as far', () => {
    const [seconds, metres] = coasts('boat');
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(32);
    expect(metres).toBeGreaterThan(22);
    expect(metres).toBeLessThan(33);
    const [long, far] = coasts('ship');
    expect(long).toBeGreaterThan(2.5 * seconds);
    expect(far).toBeGreaterThan(2.5 * metres);
    // Oars and poles shorten that, but stop nobody at once.
    const [soon] = coasts('ship', true);
    expect(soon).toBeLessThan(long * 0.75);
    expect(soon).toBeGreaterThan(10);
  });

  it('gathers way slowly, and a ship more slowly than a small boat', () => {
    const takes = (name: string): number => {
      const boat = hull(name);
      const at = helm({ through: mps(1.2), driven: true });
      return until(boat, at, () => boat.through > mps(1));
    };
    expect(takes('boat')).toBeGreaterThan(5);
    expect(takes('ship')).toBeGreaterThan(1.5 * takes('boat'));
    expect(takes('ship')).toBeLessThan(60);
  });

  it('is taken along by the stream', () => {
    const boat = hull('boat');
    until(boat, helm({ x: 0, y: -1000, streamY: -0.2 }), () => false, 30);
    expect(boat.driftY).toBeCloseTo(-0.2, 3);
    expect(boat.y).toBeLessThan(-5);
    expect(boat.y).toBeGreaterThan(-6);
  });

  it.each([0.14, 0.3])(
    'points above her goal in a stream of %f and comes to it in a straight line',
    (stream) => {
      const boat = hull('boat');
      // Three tiles across, as wide as the river is for a boat.
      const at = helm({ x: 3, y: 0, through: mps(2), driven: true, streamY: -stream });
      putAfloat(boat, at);
      let aside = 0;
      const seconds = until(boat, at, () => {
        aside = Math.max(aside, Math.abs(boat.y));
        return boat.distanceTo(3, 0) < 0.25;
      });
      expect(seconds).toBeLessThan(15);
      expect(boat.heading).toBeGreaterThan(Math.asin(stream / mps(2)) * 0.8);
      expect(aside).toBeLessThan(0.1);
    },
  );

  it('parts the water by the pace at which she goes through it, whoever drives her', () => {
    const open = { depthAt: () => 1 } as unknown as Land;
    /** The first piece of her wake, and where along her it begins: 0.5 is her bow, -0.5 her stern. */
    const wakeOf = (way: Partial<Being>, at: Partial<Helm>): { strength: number; begins: number } => {
      const boat = Object.assign(hull('boat'), way, { since: 9 });
      const traces = new Traces();
      traces.wakes(boat, helm(at), 1 / 30, open);
      expect(traces.count).toBe(1);
      const { strength, x } = traces.list[0];
      return { strength, begins: x / boat.length };
    };
    // Rowed down the river, and pushed with poles so that as much water goes past her.
    const rowed = wakeOf({ through: 0.24, driftX: 0.1 }, { streamX: 0.1 });
    const poled = wakeOf({ driftX: 0.34 }, { streamX: 0.1, berth: 0 });
    expect(rowed.strength).toBeCloseTo(0.6, 2);
    expect(poled.strength).toBeCloseTo(rowed.strength, 5);
    expect(rowed.begins).toBeGreaterThan(0.4);
    expect(poled.begins).toBeCloseTo(rowed.begins, 5);
    // The faster she goes, the clearer it is; and of one who drifts there is nothing.
    expect(wakeOf({ through: 0.12 }, {}).strength).toBeCloseTo(0.3, 2);
    const drifts = new Traces();
    drifts.wakes(
      Object.assign(hull('boat'), { driftX: 0.2, since: 9 }),
      helm({ streamX: 0.2 }),
      1 / 30,
      open,
    );
    expect(drifts.count).toBe(0);
    // She who lies still has her small wake below her, on the side to which the river runs.
    const moored = wakeOf({}, { streamX: -0.24, berth: 0 });
    expect(moored.begins).toBeLessThan(-0.15);
    expect(moored.strength).toBeGreaterThan(rowed.strength);
  });

  it('is not carried off at once when she is let go with her bow to the stream', () => {
    const boat = hull('ship');
    boat.heading = Math.PI / 2;
    const stream = -0.2;
    const held = helm({ x: 0, y: 0, berth: Math.PI / 2 });
    until(boat, held, () => false, 5);
    expect([boat.speed, boat.through]).toEqual([0, 0]);
    // She is where she was: but the water has been running past her, and that is way that she has on.
    glide(boat, helm({ x: 0, y: 1000, streamY: stream }), 1 / 30);
    expect(boat.through).toBeCloseTo(-stream, 2);
    expect(boat.speed).toBeLessThan(0.01);
    // With a sail that draws she goes on from there, and never back.
    const under = helm({ x: 0, y: 1000, through: 0.32, streamY: stream });
    let back = 0;
    until(boat, under, () => {
      back = Math.min(back, boat.y);
      return boat.y > 0.5;
    });
    expect(back).toBeGreaterThan(-0.05);
    expect(boat.y).toBeGreaterThan(0.5);
  });

  it('comes round slowly, and a ship is turned on the spot by poles in less than a minute', () => {
    const quarter = (name: string): number => {
      const boat = hull(name);
      boat.through = mps(1.2);
      const at = helm({ x: 0, y: 1000, through: mps(1.2), driven: true });
      return until(boat, at, () => boat.heading > Math.PI / 2 - 0.2);
    };
    expect(quarter('skiff')).toBeGreaterThan(3);
    expect(quarter('boat')).toBeGreaterThan(quarter('skiff'));
    expect(quarter('ship')).toBeGreaterThan(1.3 * quarter('boat'));
    expect(quarter('ship')).toBeLessThan(40);

    const moored = hull('ship');
    const berth = helm({ x: 0, y: 0, berth: Math.PI });
    const seconds = until(moored, berth, () => lies(moored, berth));
    expect(seconds).toBeGreaterThan(20);
    expect(seconds).toBeLessThan(60);
    expect(moored.distanceTo(0, 0)).toBeLessThan(0.05);
  });
});

// ---------------------------------------------------------------- a town in which the days go by

describe.each([
  ['m5', ['boat', 'ship', 'skiff']],
  ['m8', ['boat-m8', 'ship-m8', 'skiff']],
] as const)('a year on the river of %s', (name, kinds) => {
  let year: Year;
  let crews: Crews;
  let docks: Docks;
  let r: River;
  beforeAll(() => {
    r = river(name, 8);
    year = new Year(r.life);
    crews = new Crews(r.life);
    docks = new Docks(r.life);
    // And a quarter: a ship that is laden takes her time, and lies at the bank the night after that.
    r.pass(1.25 * 365 * A_DAY, (dt) => {
      year.look(dt);
      crews.look(dt);
      docks.look(dt);
    });
  }, 60_000);

  it('shows the boats of its age and no others', () => {
    expect([...year.boats].sort()).toEqual(kinds);
  });

  it('keeps them out of each other, and off the banks', () => {
    // Where two have to rub along each other they are pushed off; that is a hand's breadth.
    expect(year.touch).toBeLessThan(0.12);
    expect(year.touching).toBeLessThan(5);
    expect(year.aground).toBe(0);
    // The water falls away under a papyrus skiff that lies at the bank, and her stem slides over the mud.
    expect(year.dry).toBeLessThan(10);
    expect(year.ends).toBeLessThan(3);
  });

  it('lets them glide: nobody jumps, spins, or lies in one place for a year', () => {
    expect(year.jump).toBeLessThan(0.7);
    expect(year.spin).toBeLessThan(0.6);
    expect([...year.idle.keys()].map((boat) => boat.company.sort.name + boat.company.site)).toEqual([]);
  });

  it('has ships sail to the south only, and go north with the mast laid down', () => {
    expect(year.southUnderSail).toBeGreaterThan(60);
    // A sail that has just been set, before she has way on.
    expect(year.northUnderSail).toBeLessThan(3);
    expect(year.northWithout).toBeGreaterThan(name === 'm8' ? 60 : -1);
  });

  it('has one lie at the dock, and say so there only', () => {
    expect(year.docked).toBeGreaterThan(60);
    expect(year.astray).toBe(0);
  });

  it('has the whole crew on board, in its place, and in time with the oars', () => {
    expect([year.empty, year.overboard, year.sunk]).toEqual([0, 0, 0]);
    expect(year.strokes).toBeGreaterThan(300);
    expect(year.outOfStep).toBe(0);
  });

  it('leaves the river to itself by night: whoever is on board sleeps or dozes', () => {
    expect(year.nightly).toBe(0);
    expect(year.toiling).toBeLessThan(2);
    // For whom there is no room on deck, he finds it on the bank: few sit it out, for want of dry ground.
    const all = year.asleep + year.dozing + year.beds;
    expect(year.asleep).toBeGreaterThan(all / 2);
    expect(year.beds).toBeLessThan(all / 10);
  });

  it('has the hands haul at the rope when the sail goes up or comes down, and only then', () => {
    expect(crews.moving).toBeGreaterThan(30);
    expect(crews.unmanned).toBeLessThan(1);
    expect(crews.idle).toBeLessThan(1);
    // The mast is laid down on the roof of the house on deck: whoever has his place up there comes down before that.
    expect(crews.beneath).toBe(0);
  });

  it('has a ship pushed in to the bank and off again with poles, away from the side where they are put down', () => {
    expect(crews.moved).toBeGreaterThan(5);
    expect(crews.unpoled).toBeLessThan(5);
    expect(crews.wrong).toBeLessThan(1);
  });

  it('lets nobody walk through a wall of the house on deck, or lie anywhere but at a place for it', () => {
    // How many nights fall into the year depends on how long her crew carry goods. A whole one is watched below.
    expect(crews.asleep).toBeGreaterThan(100);
    expect([crews.walled, crews.astray, crews.trodden]).toEqual([0, 0, 0]);
  });

  it('has goods on her deck to which nobody comes too near, and lets nobody see them change', () => {
    expect(crews.laden).toBeGreaterThan(500);
    expect([crews.trampled, crews.swapped]).toEqual([0, 0]);
  });

  it('has her crew carry them ashore, and others on board, with their own hands, and leaves nobody behind', () => {
    expect([docks.landed, docks.shipped].every((n) => n > 2)).toBe(true);
    expect([docks.swapped, docks.conjured, docks.trampled, docks.inAir, docks.soaked]).toEqual([
      0, 0, 0, 0, 0,
    ]);
    expect([docks.crossed, docks.leftBehind]).toEqual([0, 0]);
  });

  it('keeps the yard of a ship under sail out of the trees and off other ships', () => {
    expect(crews.sails).toBeGreaterThan(100);
    expect([crews.among, crews.fouls]).toEqual([0, 0]);
  });

  it('says on the card what is seen of a ship and of each of her crew', () => {
    expect([...crews.untrue]).toEqual([]);
  });

  it('takes people over the river, has men fish, and lets nobody wade in deep water', () => {
    expect(year.crossed).toBeGreaterThan(1);
    expect(year.fishing).toBeGreaterThan(20);
    expect(year.deep).toBeLessThan(0.2);
  });

  it('has the ferry go over with her bow in the stream, and come to the other bank with hardly any way on', () => {
    expect(year.over).toBeGreaterThan(40);
    expect(year.broadside).toBeLessThan(1.05);
    expect(year.lands).toBeLessThan(0.14);
  });

  it('lets those whom it takes over walk ashore through shallow water: nobody has to swim', () => {
    expect(year.swept).toBe(0);
    expect(year.wading).toBeLessThan(0.25);
  });

  it('ties up every boat that has a rope while she lies at the bank, and unties her before she goes', () => {
    expect(year.knots).toBeGreaterThan(2);
    expect(year.tied).toBeGreaterThan(300);
    expect([year.dragged, year.byNobody]).toEqual([0, 0]);
    // While a crew looks for a place, or the hand is on his way to it.
    expect(year.loose).toBeLessThan(10);
  });

  it('lays whoever sleeps on the open deck along it as it rises to the ends of the boat', () => {
    expect(year.steep).toBeGreaterThan(0.12);
    expect(year.crooked).toBeLessThan(0.1);
  });

  it('has a line in the water only from a skiff that lies still', () => {
    expect(year.casts).toBe(0);
  });
});

/** How a boat goes that a test steers: from which row, up the river or down it, and how fast she may go over the ground. */
interface Course {
  readonly name: string;
  readonly y: number;
  readonly bound: 1 | -1;
  most: number;
}

/** A boat without a crew, which keeps to her lane as all do. */
class Steered extends Company {
  course: Course | null = null;

  override muster(): void {
    this.keep('boat', (this.course as Course).name, 1);
  }

  override *live(boat: Being): Row {
    const { y, bound } = this.course as Course;
    const traffic = trafficOf(this.town);
    const v = traffic.join(boat);
    v.needs = boat.breadth / 2;
    traffic.putInLane(v, y, bound);
    const sails = (_: Being, dt: number): Helm => {
      const through = bound > 0 ? against(boat, traffic.fair.stream(boat.x, boat.y, traffic.level)) : 0;
      traffic.keepsOn(v, through, bound > 0, dt, (this.course as Course).most);
      return v.helm;
    };
    yield sail(sails, 1000, 'upriver');
  }
}

/** A river on which nobody goes but the boats that a test steers; it begins on that day of the second year. */
function steered(name: 'm5' | 'm8', day: number, courses: readonly Course[]): [River, readonly Being[]] {
  const t = openTown(name);
  t.state.day = 365 + day;
  stepDay(t.state, t.ctx);
  const found: CompanyKind['found'] = (town, site, sort) =>
    Object.assign(new Steered(town, site, sort), { course: courses[site - 1] });
  const r = river(t, 12, [{ name: 'steered', sites: () => courses.map((_, k) => k + 1), found }]);
  return [r, r.life.town.beings.filter(isBoat)];
}

/** The boats that are on the map, of all companies. */
const boatsOf = ({ life }: River): Being[] =>
  life.town.beings.filter((me) => isBoat(me) && !me.hidden && me.y > 0 && me.y < life.town.land.h);

describe('the river of a town', () => {
  it('has all boats at the bank when it is opened by night', () => {
    const boats = boatsOf(river('m8', 23));
    expect(boats.length).toBeGreaterThan(5);
    for (const boat of boats) expect([boat.kind.name, boat.underWay]).toEqual([boat.kind.name, false]);
  });

  it.each(['m5', 'm8'] as const)(
    'sends every crew of %s to bed for the night, each man to a place for it',
    (name) => {
      const r = river(name, 19);
      const crews = new Crews(r.life);
      r.pass(60, (dt) => crews.look(dt));
      expect(crews.asleep).toBeGreaterThan(500);
      expect(crews.camped).toBeGreaterThan(100);
      expect([crews.walled, crews.astray, crews.trodden]).toEqual([0, 0, 0]);
      expect([...crews.untrue]).toEqual([]);
    },
  );

  it('has every skiff go out fishing, and its men on board as long as their bank and hut stand in the water', () => {
    // At Giza one of the four lies close below a landing of boats. A year goes by, and a flood with it.
    const r = river('m5', 5, [FISHERS]);
    const out = new Map<number, number>();
    let afloat = 0;
    let deepest = 0;
    r.pass(500, (dt) => {
      const { town } = r.life;
      for (const me of town.beings) {
        const { site } = me.company;
        if (isBoat(me)) out.set(site, (out.get(site) ?? 0) + (me.underWay ? dt : 0));
        else if (me.bearer) afloat += me.step?.why === 'moor' ? dt : 0;
        else if (!me.hidden) deepest = Math.max(deepest, town.land.depthAt(me.x, me.y));
      }
    });
    expect(out.size).toBe(4);
    for (const [site, seconds] of out) expect(seconds, `skiff of ${site}`).toBeGreaterThan(60);
    expect(deepest).toBeLessThan(0.05);
    expect(afloat).toBeGreaterThan(20);
  });

  it('has nobody on the roof of the house on deck while the mast lies on it', () => {
    // In the winter there is water enough for ships, and at that start one of them is on her way down.
    const t = openTown('m5');
    t.state.day = 365 + 170;
    t.state.seed = 4;
    stepDay(t.state, t.ctx);
    const r = river(t, 9, [VOYAGES]);
    const crews = new Crews(r.life);
    const ropes = r.life.town.beings.filter(
      (me) => me.role === 'ropes' && me.bearer?.load?.name === 'ship-down',
    );
    expect(ropes.length).toBeGreaterThan(0);
    r.pass(60, (dt) => crews.look(dt));
    expect(crews.laid).toBeGreaterThan(50);
    expect(crews.beneath).toBe(0);
  });

  it('steers a ship with a wide yard round trees whose branches hang over the river', () => {
    const t = openTown('m8');
    t.state.seed = 1;
    const { map } = t.state;
    for (const [x, y] of [
      [30, 36],
      [29, 37],
      [29, 38],
    ])
      map.feature[y * map.w + x] = Feature.Trees;
    map.rev++;
    const r = river(t, 12.5, [VOYAGES]);
    const crews = new Crews(r.life);
    const ship = r.life.town.beings.find((me) => isLarge(me) && me.company.site === 1);
    r.pass(185, (dt) => crews.look(dt));
    // She has gone past them, under sail.
    expect(ship?.y).toBeGreaterThan(40);
    expect(crews.sails).toBeGreaterThan(150);
    expect(crews.among).toBe(0);
  });

  it('lets a ship that has to wait hold her place, and her lane, while the river rises round her', () => {
    const courses = [30, 60, 75].map((y): Course => ({ name: 'ship', y, bound: 1, most: 0 }));
    const [r, ships] = steered('m5', 0, courses);
    const traffic = trafficOf(r.life.town);
    const low = traffic.level;
    r.pass(45, () => {
      for (const [k, ship] of ships.entries()) {
        const { lane } = traffic.join(ship);
        expect(Math.abs(traffic.fair.beside(ship.x, ship.y, traffic.level) - lane)).toBeLessThan(0.35);
        expect(Math.abs(ship.y - courses[k].y)).toBeLessThan(0.5);
      }
    });
    expect(traffic.level - low).toBeGreaterThan(8);
  });

  it('never lets a ship that comes down lie across the river, not even where she has to change sides', () => {
    const course: Course = { name: 'ship', y: 100, bound: -1, most: Number.POSITIVE_INFINITY };
    const [r, [ship]] = steered('m5', 330, [course]);
    const traffic = trafficOf(r.life.town);
    const v = traffic.join(ship);
    let next = 90;
    r.pass(160, () => {
      const { fair, level } = traffic;
      if (ship.y < next) {
        next -= 14;
        ship.x = fair.point(ship.y, v.lane - 1.2, level).x;
      }
      expect(Math.abs(turnBetween(fair.at(ship.y, level).down, ship.heading))).toBeLessThan(0.7);
    });
    expect(ship.y).toBeLessThan(70);
  });

  it('has a ship that goes up wait below all rows down which the stream bears a ferry, and round the place where she will lie', () => {
    const [r, [ship, ferry]] = steered('m5', 95, [
      { name: 'ship', y: 40, bound: 1, most: Number.POSITIVE_INFINITY },
      { name: 'boat', y: 58, bound: 1, most: 0 },
    ]);
    const traffic = trafficOf(r.life.town);
    const [v, o] = [traffic.join(ship), traffic.join(ferry)];
    o.crosses = true;
    traffic.sweeps(o, 52, 58.3);
    r.pass(90);
    expect(ship.speed).toBeLessThan(0.02);
    expect(ship.y + ship.length / 2).toBeGreaterThan(50);
    expect(ship.y + ship.length / 2).toBeLessThan(52);
    const aside = traffic.laneAt(v, 58) + 0.5;
    const { x, y } = traffic.fair.point(58, aside, traffic.level);
    o.lands = { x, y, heading: ferry.heading };
    expect(Math.abs(traffic.laneAt(v, 58) - aside)).toBeGreaterThan((ship.breadth + ferry.breadth) / 2);
  });

  it('pushes two that have run into each other apart, without a leap', () => {
    const r = river('m8', 13);
    const [one, other] = boatsOf(r).filter((me) => me.underWay && !isLarge(me));
    Object.assign(other, { x: one.x + 0.12, y: one.y + 0.3, heading: one.heading });
    expect(overlap(one, other)).toBeGreaterThan(0.15);
    let fastest = 0;
    let was = { x: other.x, y: other.y };
    r.pass(20, (dt) => {
      fastest = Math.max(fastest, Math.hypot(other.x - was.x, other.y - was.y) / dt);
      was = { x: other.x, y: other.y };
    });
    expect(overlap(one, other)).toBeLessThan(0.04);
    expect(fastest).toBeLessThan(0.8);
  });

  it('hands people over the stem of the ferry, too, where the water under it is deeper than they can stand in', () => {
    const t = openTown('m8');
    t.state.day = 365 + 300;
    t.state.seed = 3;
    stepDay(t.state, t.ctx);
    const r = river(t, 8, [FERRIES]);
    const { beings, land } = r.life.town;
    let deep = 0;
    r.pass(90, (dt) => {
      for (const me of beings) {
        if (!me.ashore || isCrew(me)) continue;
        if (land.depthAt(me.x, me.y) > me.kind.wades) deep += dt;
        expect(me.afloat).toBe(false);
        expect(me.sunk).toBeLessThan(me.kind.wades + 0.01);
      }
    });
    expect(deep).toBeGreaterThan(1);
  });

  it('loses the boats of a ferry, a dock and a fishery that are pulled down', () => {
    const r = river('m8', 9);
    const { t, life } = r;
    const { town } = life;
    const [ferry, dock, fishery] = ['ferry', 'dock', 'fishery'].map(
      (type) => t.state.buildings.find((b) => b.type === type && b.built >= 1)?.id ?? 0,
    );
    const boatOf = (sort: string, site: number) => town.company(sort, site)?.members.find(isBoat);
    const [ship, skiff] = [boatOf('traders', dock), boatOf('fishers', fishery)] as [Being, Being];
    expect([ship, skiff, boatOf('ferries', ferry)].map((boat) => boat?.gone)).toEqual([false, false, false]);
    const from = ship.y;
    for (const id of [ferry, dock, fishery]) {
      const b = t.state.buildings.find((it) => it.id === id);
      if (b) removeBuilding(t.state, t.ctx, b);
    }
    const year = new Year(life);
    r.pass(240, (dt) => year.look(dt));
    // The ferry has gone off down the river, and the ship of the dock is far up it.
    expect(town.company('ferries', ferry)).toBeUndefined();
    expect(ship.y - from).toBeGreaterThan(20);
    expect([year.touch < 0.12, year.jump < 0.7, year.aground, year.overboard, year.empty]).toEqual([
      true,
      true,
      0,
      0,
      0,
    ]);
    // Nobody is left who could take away the skiff: she lies there until nobody looks.
    expect([skiff.gone, skiff.speed]).toEqual([false, 0]);
    for (let k = 0; k < 40; k++) life.update(t.state, t.ctx, NOTHING, 0.1);
    expect(skiff.gone).toBe(true);
    expect(town.company('fishers', fishery)).toBeUndefined();
  });

  describe('whose building is pulled down at a bad moment', () => {
    /** What a company of boats has in mind just now. */
    interface Mind {
      phase: string;
      seats?: ({ bearer: unknown } | null)[];
      place?: unknown;
    }

    /** Pulls down the building of a boat as soon as `now` holds; seconds until she is gone with all her crew. */
    const goneAfter = (r: River, sort: string, now: (it: Mind) => boolean): number => {
      const { town } = r.life;
      const company = town.companies.find((c) => c.sort.name === sort);
      const { building } = company ?? {};
      if (!company || !building) throw new Error(`no ${sort}`);
      const mind = company as unknown as Mind;
      for (let s = 0; !now(mind); s += 0.5) {
        if (s > 1500) throw new Error('the moment never came');
        r.pass(0.5);
      }
      removeBuilding(r.t.state, r.t.ctx, building);
      const year = new Year(r.life);
      let seconds = 0;
      for (; seconds < 400 && town.company(sort, building.id); seconds += 5) r.pass(5, (dt) => year.look(dt));
      expect([year.aground, year.overboard, year.jump < 0.7, year.spin < 0.6]).toEqual([0, 0, true, true]);
      return seconds;
    };

    it('takes away a ferry to which somebody is on the way', () => {
      const r = river('m5', 9, [FERRIES]);
      const late = ({ phase, seats = [] }: Mind): boolean =>
        phase === 'lies' && seats.some((me) => me && !me.bearer);
      expect(goneAfter(r, 'ferries', late)).toBeLessThan(300);
    });

    it('takes away a ferry that has no landing on the other bank', () => {
      const r = river('m5', 9, [FERRIES]);
      const { places } = r.life.town;
      const { landing } = places;
      places.landing = (of, over) => (over ? null : landing.call(places, of, over));
      r.life.reset();
      r.pass(5);
      expect(goneAfter(r, 'ferries', ({ phase }) => phase === 'lies')).toBeLessThan(300);
    });

    it('takes away a ship that is making for her dock', () => {
      const r = river('m8', 13, [TRADERS]);
      r.hour = 13;
      const near = ({ phase, place }: Mind): boolean => phase === 'up' && place !== null;
      expect(goneAfter(r, 'traders', near)).toBeLessThan(400);
    });
  });

  it('shows a wake behind whoever has way on, and below whom the stream runs past: it goes with the stream and ends at the banks', () => {
    const r = river('m8', 13);
    const { land } = r.life.town;
    const { fair } = trafficOf(r.life.town);
    const seen = new Map<Trace, { x: number; y: number; seconds: number }>();
    let [pieces, beside, looks, dry, drifts] = [0, 0, 0, 0, 0];
    r.pass(60, () => {
      for (const trace of r.life.traces.slice(0, r.life.traceCount)) {
        const { wake, x, y, heading } = trace;
        if (!wake || y < 0 || y > land.h) continue;
        const was = seen.get(trace);
        if (was && was.seconds <= wake.seconds) {
          drifts = Math.max(drifts, was.y - y);
          was.seconds = wake.seconds;
        } else {
          // A new piece: there is a boat whose it is, with way on as it tells, or held while the river runs.
          pieces++;
          const hers = boatsOf(r).some(
            (me) =>
              me.distanceTo(x, y) < me.length &&
              (me.through > 0
                ? me.through > 0.04 && Math.cos(me.heading - heading) > 0.99
                : fair.stream(me.x, me.y, land.cubits) > 0.04),
          );
          if (!hers) beside++;
          seen.set(trace, { x, y, seconds: wake.seconds });
        }
        for (const [far, way] of [
          [wake.left, -1],
          [wake.right, 1],
        ]) {
          const aside = (far - 0.25) * way;
          const at = { x: x - Math.sin(heading) * aside, y: y + Math.cos(heading) * aside };
          if (far <= 0.25) continue;
          looks++;
          if (land.depthAt(at.x, at.y) <= 0) dry++;
        }
      }
    });
    expect(pieces).toBeGreaterThan(80);
    expect(beside).toBe(0);
    // How far it is to the banks is felt five times in two seconds, while the stream takes the piece along.
    expect(dry).toBeLessThan(looks / 300);
    // The river runs to the north.
    expect(drifts).toBeGreaterThan(0.8);
  });

  it('lets the stream leave its trace below a boat that is held in it', () => {
    const r = river('m8', 13);
    const { land } = r.life.town;
    const { fair } = trafficOf(r.life.town);
    const seen = new Map<Trace, { x: number; y: number; seconds: number }>();
    const found = { pieces: 0, awry: 0, beside: 0, broad: 0, gone: 0 };
    r.pass(60, () => {
      for (const trace of r.life.traces.slice(0, r.life.traceCount)) {
        const { wake, x, y, heading } = trace;
        if (!wake) continue;
        const was = seen.get(trace);
        if (was && was.seconds <= wake.seconds) {
          // Five seconds later the river has taken it along, out from under her.
          if (was.seconds < 0 || wake.seconds - was.seconds < 5) continue;
          if (Math.hypot(x - was.x, y - was.y) > 0.25 && y < was.y) found.gone++;
          was.seconds = -1;
          continue;
        }
        const hers = boatsOf(r).find((me) => me.through === 0 && me.speed < 0.01 && within(me, x, y) > 0);
        if (!hers) continue;
        found.pieces++;
        const { down } = fair.at(hers.y, land.cubits);
        // As if she went up the river, however she lies.
        if (Math.cos(heading - down - Math.PI) < 0.97) found.awry++;
        const slant = Math.abs(Math.sin(hers.heading - heading));
        if (wake.breadth > hers.breadth + slant * hers.length) found.broad++;
        if (Math.abs(wake.through - fair.stream(hers.x, hers.y, land.cubits)) > 0.02) found.beside++;
        seen.set(trace, { x, y, seconds: wake.seconds });
      }
    });
    expect(found.pieces).toBeGreaterThan(20);
    expect(found).toMatchObject({ awry: 0, beside: 0, broad: 0 });
    expect(found.gone).toBeGreaterThan(found.pieces / 2);
  });

  it('leaves a small ring on the water where the blade of an oar has come out of it', () => {
    const r = river('m5', 9, [FERRIES]);
    r.hour = 9;
    const { town } = r.life;
    /** Where a mark lies in the boat's own measure: tiles ahead of her middle, tiles to her right. */
    const inHer = (boat: Being, { x, y }: Trace): [number, number] => {
      const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
      const [dx, dy] = [x - boat.x, y - boat.y];
      return [dx * c + dy * s, dy * c - dx * s];
    };
    const phases = new Map<Being, number>();
    const laid = new Map<Trace, { boat: Being; ahead: number; age: number }>();
    const found = { strokes: 0, rings: 0, missing: 0, behind: 0 };
    r.pass(240, () => {
      const fresh: Trace[] = [];
      for (const ring of r.life.traces.slice(0, r.life.traceCount)) {
        // Those of the passengers who wade to her are larger.
        if (ring.kind !== 'ring' || ring.size !== 0.15) continue;
        const was = laid.get(ring);
        if (!was || was.age > ring.age) {
          fresh.push(ring);
          continue;
        }
        // She glides on, and it stays with the water.
        const [ahead] = inHer(was.boat, ring);
        if (was.age < 0.75 && ring.age >= 0.75 && ahead < was.ahead - 0.08) found.behind++;
        was.age = ring.age;
      }
      found.rings += fresh.length;
      for (const me of town.beings) {
        const rows = me.actName === 'row' && me.bearer !== null;
        const was = phases.get(me) ?? 1;
        phases.set(me, rows ? me.phase : 1);
        if (!me.bearer || !rows || was >= 0.58 || me.phase < 0.58) continue;
        // His hands have come to his ribs, and the blade is lifted: far out on his own side, and a little astern of him.
        found.strokes++;
        const own = Math.sign(me.deckY);
        for (const ring of fresh) {
          const [ahead, side] = inHer(me.bearer, ring);
          const [astern, out] = [me.deckX - ahead, side * own - me.deckY * own];
          if (out > 0.4 && out < 0.6 && astern > 0.1 && astern < 0.25)
            laid.set(ring, { boat: me.bearer, ahead, age: ring.age });
        }
      }
      found.missing += fresh.filter((ring) => laid.get(ring)?.age !== ring.age).length;
    });
    expect(found.strokes).toBeGreaterThan(20);
    expect(found).toMatchObject({ rings: found.strokes, missing: 0 });
    expect(found.behind).toBeGreaterThan(found.rings * 0.7);
  });

  it('never leaves a boat or one of her crew out of a crowded picture', () => {
    const t = openTown('m8');
    const life = lifeOf(undefined, 13);
    life.crowd = 'few';
    for (let k = 0; k < 200; k++) life.update(t.state, t.ctx, wholeMap(t.state), k ? 1 / 20 : 0);
    const drawn = new Set(life.figures.slice(0, life.count).map((f) => f.who));
    const theirs = life.town.beings.filter(
      (me) => (isBoat(me) || me.bearer?.kind.set === 'boats') && !me.hidden,
    );
    const inMap = theirs.filter(({ y }) => y > 0 && y < life.town.land.h);
    expect(inMap.length).toBeGreaterThan(30);
    expect(inMap.filter((me) => !drawn.has(me.who)).map((me) => me.kind.name)).toEqual([]);
    // Four things on her deck, or on the ground, take the place of one of the living.
    const things = life.figures.slice(0, life.count).filter((f) => f.body.set === 'things').length;
    expect(things).toBeGreaterThan(20);
    expect(life.count - things + Math.ceil(things / 4)).toBeLessThanOrEqual(150);
  });

  it('finds a boat under a finger anywhere on her deck, and her crew where they stand', () => {
    const r = river('m8', 13);
    r.pass(10);
    const { town } = r.life;
    const found = { hull: 0, own: 0, crew: 0, all: 0 };
    for (const boat of boatsOf(r)) {
      const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
      for (const along of [-0.4, -0.2, 0, 0.2, 0.4]) {
        const who = town.being(
          r.life.at(boat.x + c * boat.length * along, boat.y + s * boat.length * along, 0.1),
        );
        found.all++;
        if (who === boat || who?.bearer === boat) found.hull++;
        if (who === boat) found.own++;
      }
      for (const me of town.beings)
        if (me.bearer === boat && r.life.at(me.x, me.y - 0.78 * (me.z + 0.15), 0.1) === me.who) found.crew++;
    }
    expect(found.hull).toBe(found.all);
    expect(found.own).toBeGreaterThan(found.all / 4);
    expect(found.crew).toBeGreaterThan(20);
  });
});

describe('the deck of a boat', () => {
  it.each(['canoe', 'boat', 'boat-m7', 'boat-m8'])(
    'lets whoever gets into a %s pass by those who sit in her',
    (name) => {
      const boat = hull(name);
      const seats = seatsOf(boat, 'deck');
      expect(seats.length).toBeGreaterThan(3);
      // He who sits nearest to the bow stands ashore and holds her.
      const crew = [...driversOf(boat).slice(1), ...steersOf(boat)];
      for (const seat of seats) {
        const way = [stemOf(boat), ...gangway(boat, seat), seat];
        // Seats are taken from the stern on.
        const others = [...crew, ...seats.filter(({ ahead }) => ahead < seat.ahead)];
        let nearest = Number.POSITIVE_INFINITY;
        for (const [k, to] of way.entries()) {
          const from = way[k - 1] ?? to;
          for (let q = 0; q <= 1; q += 0.05) {
            const ahead = from.ahead + (to.ahead - from.ahead) * q;
            const side = from.side + (to.side - from.side) * q;
            for (const other of others)
              nearest = Math.min(nearest, Math.hypot(ahead - other.ahead, side - other.side));
          }
        }
        // As broad as a man sits is a tenth of a tile.
        expect(nearest, `${seat.ahead} ${seat.side}`).toBeGreaterThan(0.075);
      }
    },
  );

  it('is left by night by whoever has his bed in the house: he creeps in at its door, and out again', () => {
    const r = river('m5', 19, [VOYAGES]);
    const was = new Map<Being, boolean>();
    const ways: string[] = [];
    r.pass(75, () => {
      for (const me of r.life.town.beings) {
        const boat = me.bearer;
        if (isBoat(me) || !boat || boat.hidden || !isLarge(boat)) continue;
        const before = was.get(me);
        was.set(me, me.hidden);
        if (before === undefined || before === me.hidden) continue;
        const { ahead, side } = seatsOf(boat, 'door')[0];
        expect(Math.hypot(me.deckX - ahead, me.deckY - side)).toBeLessThan(0.05);
        ways.push(me.hidden ? 'in' : 'out');
        // Head first, both ways: the bed lies before the door.
        if (!me.hidden) expect(Math.cos(me.heading - boat.heading)).toBeLessThan(-0.9);
      }
    });
    expect(ways.filter((way) => way === 'in').length).toBeGreaterThan(3);
    expect(ways.filter((way) => way === 'out').length).toBeGreaterThan(3);
  });
});

describe('the hut of the fishermen', () => {
  it('has room under its roof in every picture of a fishery', () => {
    const looks = PICTURES.fishery?.looks ?? {};
    expect(Object.keys(looks).length).toBe(HUTS.length);
    for (const [k, look] of Object.keys(looks).entries()) {
      const floor = floorOf(`fishery-${look}`, 2, 2);
      expect([look, floor?.floored(HUTS[k].x, HUTS[k].y)]).toEqual([look, true]);
    }
  });
});

describe('the first village', () => {
  // The words on boats and on what is done with them may therefore name things that nobody had yet.
  it.each([6, 12, 18])('has no boat at %i h, and nobody who waits for one', (hour) => {
    const r = river('m1', hour, COMPANIES);
    const seen = new Set<string>();
    r.pass(60, () => {
      for (const me of r.life.town.beings) {
        if (isBoat(me)) seen.add(me.kind.name);
        if (/^(cross|dock|ferry|upriver|downriver|moor|fish|greens|camp)$/.test(me.why)) seen.add(me.why);
      }
    });
    expect([...seen]).toEqual([]);
  });
});
