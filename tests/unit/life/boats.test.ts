// SPDX-License-Identifier: GPL-3.0-or-later
//
// Boats and whoever is on them: how a hull glides and answers, and what is seen on the river of a town in the course
// of a year, while the water rises under its boats and falls again. The first village has none.
// Numbers: docs/research/life/nature-in-numbers.md 6; what a boat and its crew do: docs/research/visual/town-boats.md.
import { beforeAll, describe, expect, it } from 'vitest';
import { removeBuilding } from '../../../src/core/construction';
import { stepDay } from '../../../src/core/sim';
import type { TownLife } from '../../../src/life';
import { glide, lies, putAfloat } from '../../../src/life/afloat';
import type { Being } from '../../../src/life/being';
import { FERRIES } from '../../../src/life/boats/ferry';
import { FISHERS, HUTS } from '../../../src/life/boats/fishers';
import { trafficOf } from '../../../src/life/boats/traffic';
import { TRADERS, VOYAGES } from '../../../src/life/boats/voyages';
import { A_DAY } from '../../../src/life/clock';
import { COMPANIES } from '../../../src/life/companies';
import { Company, type CompanyKind } from '../../../src/life/company';
import { floorOf } from '../../../src/life/floors';
import { mps } from '../../../src/life/kinds/kind';
import { type Helm, type Row, stay } from '../../../src/life/steps';
import type { Trace } from '../../../src/life/types';
import { turnBetween } from '../../../src/life/walk';
import { PICTURES } from '../../../src/render/pictures';
import { lifeOf, NOTHING, openTown, type TestTown, type TownName, wholeMap } from './towns';

const OF_THE_RIVER = [FERRIES, FISHERS, TRADERS, VOYAGES];
const isBoat = (me: Being): boolean => me.kind.set === 'boats';
const isLarge = (me: Being): boolean => me.kind.name.startsWith('ship');
const isCrew = (me: Being): boolean => /^(steersman|rower|hand|lookout|ropes|poleman|fisher)$/.test(me.role);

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

interface River {
  readonly t: TestTown;
  readonly life: TownLife;
  /** Lets so many seconds pass, and the days with them; `seen` is called after every look. */
  pass(seconds: number, seen?: (dt: number) => void): void;
  /** From now on it is that hour for everybody, or no longer. */
  hour: number | null;
}

function river(name: TownName, hour: number, sorts: readonly CompanyKind[] = OF_THE_RIVER): River {
  const t = openTown(name);
  const life = lifeOf(sorts, hour);
  const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
  look(0);
  let days = 0;
  const it: River = {
    t,
    life,
    hour: null,
    pass(seconds, seen) {
      const dt = 1 / 20;
      for (let s = 0; s < seconds - 1e-9; s += dt) {
        if (it.hour !== null) for (const c of life.town.companies) c.clock.hour = it.hour;
        look(dt);
        days += dt / A_DAY;
        if (days >= 1) {
          days--;
          stepDay(t.state, t.ctx);
          t.state.fx.length = 0;
        }
        seen?.(dt);
      }
    },
  };
  return it;
}

/** Tiles by which a point lies within a hull; below 0 it lies beside it. Hulls are full amidships and run out to a point. */
function within(boat: Being, x: number, y: number): number {
  const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
  const [dx, dy] = [x - boat.x, y - boat.y];
  const along = Math.min(1, Math.abs(dx * c + dy * s) / (boat.length / 2));
  return (boat.breadth / 2) * (1 - along ** 4) - Math.abs(dy * c - dx * s);
}

/** Tiles by which two hulls are in each other's way, felt along the sides of both. */
function overlap(a: Being, b: Being): number {
  if (Math.hypot(a.x - b.x, a.y - b.y) > (a.length + b.length) / 2) return 0;
  let most = 0;
  for (const [one, other] of [
    [a, b],
    [b, a],
  ]) {
    const [c, s] = [Math.cos(one.heading), Math.sin(one.heading)];
    for (let k = -8; k <= 8; k++) {
      const along = (k / 8) * (one.length / 2);
      const half = (one.breadth / 2) * (1 - (k / 8) ** 4);
      for (const side of [-half, half])
        most = Math.max(most, within(other, one.x + c * along - s * side, one.y + s * along + c * side));
    }
  }
  return most;
}

/** What was seen on the river in a year. Every number is the worst of its sort, or a sum of seconds. */
class Year {
  readonly boats = new Set<string>();
  /** Large boats that have not left the place where they were at first. */
  readonly idle = new Map<Being, { x: number; y: number }>();
  touch = 0;
  touching = 0;
  aground = 0;
  dry = 0;
  ends = 0;
  jump = 0;
  spin = 0;
  northUnderSail = 0;
  southUnderSail = 0;
  northWithout = 0;
  /** Seconds in which a ship says that it lies at its dock, and those in which none is near. */
  docked = 0;
  astray = 0;
  overboard = 0;
  empty = 0;
  sunk = 0;
  outOfStep = 0;
  strokes = 0;
  deep = 0;
  crossed = 0;
  fishing = 0;
  /**
   * Seconds under way by night, without anybody on board who has to be taken home; and of the crews who spend it on
   * board, the seconds asleep, at rest, and at work.
   */
  nightly = 0;
  asleep = 0;
  dozing = 0;
  toiling = 0;
  private readonly last = new Map<Being, { x: number; y: number; heading: number }>();
  private readonly from = new Map<Being, number>();

  constructor(private readonly life: TownLife) {}

  look(dt: number): void {
    const { town } = this.life;
    const { land } = town;
    const inMap = ({ y }: Being): boolean => y > 0 && y < land.h;
    const boats = town.beings.filter((me) => isBoat(me) && !me.hidden && inMap(me));
    for (const [k, boat] of boats.entries()) {
      this.boats.add(boat.kind.name);
      let touches = 0;
      for (const other of boats.slice(k + 1)) touches = Math.max(touches, overlap(boat, other));
      this.touch = Math.max(this.touch, touches);
      if (touches > 0.03) this.touching += dt;
      this.water(boat, dt);
      const was = this.last.get(boat);
      if (was) {
        this.jump = Math.max(this.jump, Math.hypot(boat.x - was.x, boat.y - was.y) / dt);
        this.spin = Math.max(this.spin, Math.abs(turnBetween(was.heading, boat.heading)) / dt);
      }
      if (isLarge(boat)) this.ship(boat, dt);
    }
    this.last.clear();
    for (const boat of boats) this.last.set(boat, { x: boat.x, y: boat.y, heading: boat.heading });
    for (const me of town.beings) if (!isBoat(me) && !me.hidden) this.lookAt(me, dt, inMap);
    for (const { members, clock } of town.companies) {
      const boat = members.find(isBoat);
      if (!boat || boat.hidden || !inMap(boat)) continue;
      // Each company has its own hours: a day of theirs is longer the more of them are on the way.
      const laden = members.some((me) => me.bearer === boat && !isCrew(me));
      if (clock.between(21.5, 4.5) && !laden) this.night(boat, members.filter(isCrew), dt);
      if (!boat.underWay) continue;
      const crew = members.filter(isCrew);
      if (crew.length === 0 || crew.some((me) => me.bearer !== boat)) this.empty += dt;
    }
  }

  private night(boat: Being, crew: readonly Being[], dt: number): void {
    if (boat.underWay) this.nightly += dt;
    for (const me of crew) {
      if (me.bearer !== boat) continue;
      if (me.actName === 'sleep') this.asleep += dt;
      else if (/^(squat|sit)$/.test(me.actName)) this.dozing += dt;
      else this.toiling += dt;
    }
  }

  /** Whether there is water under her middle and, with way on, under both her ends. */
  private water(boat: Being, dt: number): void {
    const { land } = this.life.town;
    const { x, y, heading, length, underWay, speed } = boat;
    if (land.depthAt(x, y) <= 0) this[underWay ? 'aground' : 'dry'] += dt;
    if (!underWay || speed < 0.12) return;
    for (const end of [-0.45, 0.45]) {
      const at = y + Math.sin(heading) * length * end;
      if (at < 0 || at > land.h) continue;
      if (land.depthAt(x + Math.cos(heading) * length * end, at) <= 0) this.ends += dt;
    }
  }

  /** Which way a ship goes, and with what rigging. */
  private ship(boat: Being, dt: number): void {
    const { town } = this.life;
    const { x, y, heading, through, driftX, driftY, underWay, actName } = boat;
    const first = this.idle.get(boat);
    if (!first && !this.last.has(boat)) this.idle.set(boat, { x, y });
    else if (first && Math.hypot(x - first.x, y - first.y) > 3) this.idle.delete(boat);
    if (boat.why === 'dock') {
      const dock = boat.company.building;
      this.docked += dt;
      if (!dock || Math.hypot(x - dock.x - 1.5, y - dock.y - 1) > 4) this.astray += dt;
    }
    if (!underWay) return;
    const { fair, level } = trafficOf(town);
    const { down } = fair.at(y, level);
    // Over the ground and up the river, which is to the south.
    const up =
      -(driftX + through * Math.cos(heading)) * Math.cos(down) -
      (driftY + through * Math.sin(heading)) * Math.sin(down);
    const rig = boat.load?.name ?? '';
    if (rig.endsWith('-sail') && actName === 'stand' && up < -0.05) this.northUnderSail += dt;
    if (rig.endsWith('-sail') && up > 0.05) this.southUnderSail += dt;
    if (rig.endsWith('-down') && up < -0.05) this.northWithout += dt;
  }

  private lookAt(me: Being, dt: number, inMap: (me: Being) => boolean): void {
    const { town } = this.life;
    const { bearer } = me;
    const { fair, level } = trafficOf(town);
    const side = Math.sign(fair.beside(me.x, me.y, level));
    if (!bearer) {
      const from = this.from.get(me);
      if (from !== undefined && from !== side && /^(man|woman|worker|workwoman|elder)$/.test(me.role))
        this.crossed++;
      this.from.delete(me);
      this.deep = Math.max(this.deep, town.land.depthAt(me.x, me.y));
      return;
    }
    if (!this.from.has(me)) this.from.set(me, side);
    if (bearer.hidden || !inMap(bearer)) return;
    // One of the ferry's men stands in the shallows and holds her.
    if (me.z > 0) this.sunk = Math.max(this.sunk, me.sunk);
    if (bearer.underWay && within(bearer, me.x, me.y) < -0.03) this.overboard += dt;
    if (me.actName === 'row' && bearer.actName === 'row' && me.mix <= 0 && bearer.mix <= 0) {
      this.strokes += dt;
      const off = Math.abs(me.phase - bearer.phase);
      if (Math.min(off, 1 - off) > 0.03) this.outOfStep += dt;
    }
    if (me.actName === 'angle') this.fishing += dt;
  }
}

describe.each([
  ['m5', ['boat', 'ship', 'skiff']],
  ['m8', ['boat-m8', 'ship-m8', 'skiff']],
] as const)('a year on the river of %s', (name, kinds) => {
  let year: Year;
  let r: River;
  beforeAll(() => {
    r = river(name, 8);
    year = new Year(r.life);
    r.pass(365 * A_DAY, (dt) => year.look(dt));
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
    // On the deck of a ship there is room for half of her hands to lie down.
    expect(year.asleep).toBeGreaterThan((year.asleep + year.dozing) / 4);
  });

  it('takes people over the river, has men fish, and lets nobody wade in deep water', () => {
    expect(year.crossed).toBeGreaterThan(1);
    expect(year.fishing).toBeGreaterThan(20);
    expect(year.deep).toBeLessThan(0.2);
  });
});

/** The boats that are on the map, of all companies. */
const boatsOf = ({ life }: River): Being[] =>
  life.town.beings.filter((me) => isBoat(me) && !me.hidden && me.y > 0 && me.y < life.town.land.h);

describe('the river of a town', () => {
  it('has all boats at the bank when it is opened by night', () => {
    const boats = boatsOf(river('m8', 23));
    expect(boats.length).toBeGreaterThan(5);
    for (const boat of boats) expect([boat.kind.name, boat.underWay]).toEqual([boat.kind.name, false]);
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

  it('shows a wake behind whoever has way on: it goes with the stream and ends at the banks', () => {
    const r = river('m8', 13);
    const { land } = r.life.town;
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
          // A new piece: there is a boat with way on, whose it is.
          pieces++;
          if (!boatsOf(r).some((me) => me.distanceTo(x, y) < me.length && me.through > 0.04)) beside++;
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
    // How far it is to the banks is felt twice a second, while the stream takes the piece along.
    expect(dry).toBeLessThan(looks / 300);
    // The river runs to the north.
    expect(drifts).toBeGreaterThan(0.8);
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
    expect(life.count).toBeLessThanOrEqual(150);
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
