// SPDX-License-Identifier: GPL-3.0-or-later
//
// What is seen at the docks while ships are unloaded and loaded there, for the tests of that: it is looked at every
// twentieth of a second, and written down.
import type { TownLife } from '../../../src/life';
import { outOf } from '../../../src/life/afloat';
import type { Being } from '../../../src/life/being';
import type { Cargo, Heap, Piece } from '../../../src/life/boats/cargo';
import { pointOf, seatsOf } from '../../../src/life/boats/crew';
import type { Mooring } from '../../../src/life/boats/mooring';
import type { Point } from '../../../src/life/steps';
import type { Seat } from '../../../src/life/types';
import { isCrew } from './river';

/** What can be known of the loading only from within. */
interface Inside {
  isOn: boolean;
  round: number;
  /** Which of the hands carry. */
  gang: readonly number[];
  does(me: Being): string;
  quay: { landed: Heap; ready: Heap } | null;
  plank: {
    isOut: boolean;
    isIn: boolean;
    end: Point;
    rail: Seat;
    under(me: Being): number | null;
  } | null;
}

interface Ship {
  readonly boat: Being;
  readonly cargo: Cargo;
  readonly loading: Inside;
  readonly rope: Mooring | null;
  readonly phase: string;
}

interface Seen {
  readonly at: Map<Being, { x: number; y: number; z: number }>;
  phase: string;
  round: number;
}

/** What lay on deck and on the mats, and what everybody near them had in his hands. */
interface Goods {
  readonly heaps: readonly (readonly Piece[])[];
  readonly loads: Map<Being, string>;
  readonly lies: boolean;
}

/** What somebody carries: the rope of the ship is no part of her goods, and a stick or a tool no load. */
const NO_LOADS: readonly string[] = ['lead', 'staff', 'drive', 'tool'];
const loadOf = ({ bearing }: Being): string => (NO_LOADS.includes(bearing) ? '' : bearing);

/** The line from the foot of a plank to its head. */
const lineOf = ({ boat, loading }: Ship): readonly [Point, Point] | null => {
  const { plank } = loading;
  return plank && [plank.end, pointOf(boat, plank.rail)];
};

function farFrom([a, b]: readonly [Point, Point], { x, y }: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const at = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(a.x + at * dx - x, a.y + at * dy - y);
}

function cross([a, b]: readonly [Point, Point], [c, d]: readonly [Point, Point]): boolean {
  const left = (p: Point, q: Point, r: Point): boolean =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0;
  return left(a, b, c) !== left(a, b, d) && left(c, d, a) !== left(c, d, b);
}

/** Tiles from somebody's feet to the nearest side of a thing: 0 when he stands in it. */
function gapTo({ thing }: Piece, me: Being): number {
  const [long, broad] = thing.body.box;
  const [c, s] = [Math.cos(thing.heading), Math.sin(thing.heading)];
  const [dx, dy] = [me.x - thing.x, me.y - thing.y];
  const [ahead, side] = [Math.abs(dx * c + dy * s) - long / 2, Math.abs(dy * c - dx * s) - broad / 2];
  return Math.hypot(Math.max(0, ahead), Math.max(0, side));
}

/** Numbers are the worst of their sort, sums of seconds, or counts. */
export class Docks {
  /** Goods are carried, or the plank is hauled out or in; and rounds that the men have made. */
  working = 0;
  rounds = 0;
  /** Things that have come ashore; and things that have come on board. */
  landed = 0;
  shipped = 0;
  /** Two of a crew come so near to each other, while one of them carries or goes over the plank. */
  nearest = 9;
  /** Somebody hauls although the plank does not move. */
  idle = 0;
  /** One of them stands in goods on the mats or on deck; so deep one stands in water; or is between ship and bank without a plank. */
  trampled = 0;
  wet = 0;
  inAir = 0;
  /** So deep a thing on the mats lies in water while they carry others to it, or from it. */
  soaked = 0;
  /** So far somebody is lifted up or let down at one look, or goes at one look, in tiles. */
  falls = 0;
  jumps = 0;
  /** Things that appear or vanish without somebody who bends down there; and those that do so in somebody's hands. */
  swapped = 0;
  conjured = 0;
  /** So far one of them stands from a thing that he takes, or puts down. */
  reach = 0;
  /** So deep the foot of the plank stands in water; so near the plank lies to a stake; and seconds across her rope. */
  footWet = 0;
  nearStake = 9;
  crossed = 0;
  /** She leaves although somebody is ashore or has something in his hands, or the plank is out. */
  leftBehind = 0;
  /** What men of the town have carried off the mats, and what they have put down there; how often while her crew was at work. */
  cleared = 0;
  brought = 0;
  meddled = 0;
  /** So near to each other two of them bend down. */
  elbows = 9;
  /** Where the worst of it was. */
  readonly notes = new Map<string, string>();
  private readonly seen = new Map<Being, Seen>();
  private readonly lay = new Map<Being, Goods>();

  constructor(private readonly life: TownLife) {}

  /** What there is of ships at the docks of the town. */
  get ships(): Ship[] {
    const { companies, land } = this.life.town;
    const ships = companies as unknown as Ship[];
    return ships.filter(
      ({ boat, loading }) => boat && loading && !boat.hidden && boat.y > 0 && boat.y < land.h,
    );
  }

  private note(what: string, me: Being, more = ''): void {
    const { town } = this.life;
    const { role, n, actName, bearing, deckX, deckY, z, sunk } = me;
    const at = `(${deckX.toFixed(2)}, ${deckY.toFixed(2)}, ${(z - sunk).toFixed(2)})`;
    this.notes.set(what, `${town.seconds.toFixed(2)} ${role}${n} ${actName} ${bearing} ${at} ${more}`);
  }

  look(dt: number): void {
    const { ships } = this;
    // Whoever has been away comes back at another place.
    for (const boat of this.seen.keys())
      if (!ships.some((ship) => ship.boat === boat)) this.seen.delete(boat);
    for (const ship of ships) this.at(ship, dt);
    // What lies on the mats stays there while she is away.
    for (const ship of this.life.town.companies as unknown as Ship[])
      if (ship.boat && ship.loading) this.goods(ship, ships.includes(ship) && ship.phase === 'lies', dt);
  }

  /** People of the town on the ground of the dock at which a ship calls. */
  private townsmen({ boat }: Ship): Being[] {
    const { town } = this.life;
    const dock = town.building(boat.company.site);
    if (!dock) return [];
    return town.beings.filter(
      (me) =>
        me.kind.set === 'people' &&
        me.company !== boat.company &&
        !me.hidden &&
        me.x > dock.x &&
        me.x < dock.x + dock.w &&
        me.y > dock.y &&
        me.y < dock.y + dock.h,
    );
  }

  private at(ship: Ship, dt: number): void {
    const { boat, loading, phase } = ship;
    const crew = boat.company.members.filter((me) => isCrew(me) && me.bearer === boat && !me.hidden);
    const porters = crew.filter((me) => loading.does(me) !== '');
    const gang = crew.filter(({ role, n }) => role === 'hand' && loading.gang.includes(n));
    const was = this.seen.get(boat);
    if (loading.isOn) {
      this.working += dt;
      this.plankOf(ship, dt);
      this.men(ship, crew, porters, dt);
    }
    if (phase === 'lies') this.feet(ship, gang, dt);
    if (was) {
      this.moves(crew, was);
      this.rounds += Math.max(0, loading.round - was.round);
      if (was.phase === 'lies' && phase !== 'lies') {
        const isIn = !loading.plank || loading.plank.isIn;
        const isBusy = crew.some((me) => me.ashore || (me.role === 'hand' && loadOf(me) !== ''));
        if (!isIn || isBusy) this.leftBehind++;
      }
    }
    this.seen.set(boat, {
      at: new Map(crew.map((me) => [me, { x: me.deckX, y: me.deckY, z: me.z - me.sunk }])),
      phase,
      round: loading.round,
    });
  }

  private plankOf(ship: Ship, dt: number): void {
    const { boat, loading, rope } = ship;
    const { plank } = loading;
    const { town } = this.life;
    const line = lineOf(ship);
    if (!plank || !line || !plank.isOut) return;
    const { x, y } = plank.end;
    this.footWet = Math.max(this.footWet, town.land.depthAt(x, y));
    const building = town.building(boat.company.site);
    for (const post of building ? town.places.posts(building) : [])
      this.nearStake = Math.min(this.nearStake, farFrom(line, post));
    const [tie] = seatsOf(boat, 'tie');
    if (!rope?.holds || !rope.at || !tie || !cross(line, [pointOf(boat, tie), rope.at])) return;
    this.crossed += dt;
    const ends = [...line, pointOf(boat, tie), rope.at].map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`);
    this.notes.set('crossed', `until ${town.seconds.toFixed(2)}: ${ends.join(' ')}`);
  }

  private men(ship: Ship, crew: readonly Being[], porters: readonly Being[], dt: number): void {
    const { cargo, loading } = ship;
    const { quay, plank } = loading;
    const { land } = this.life.town;
    const onMats = [...(quay?.landed.pieces ?? []), ...(quay?.ready.pieces ?? [])];
    for (const { thing } of onMats) this.soaked = Math.max(this.soaked, land.depthAt(thing.x, thing.y));
    const goods = [...onMats, ...cargo.pieces];
    for (const me of porters) {
      if (me.actName === 'haul' && (!plank || plank.isOut || plank.isIn)) this.idle += dt;
      for (const other of crew) {
        if (other === me || Math.abs(other.z - me.z) > 0.25) continue;
        const far = Math.hypot(other.x - me.x, other.y - me.y);
        if (far >= this.nearest) continue;
        this.nearest = far;
        this.note('nearest', me, `${other.role}${other.n} ${other.actName} ${far.toFixed(3)}`);
      }
      if (goods.some((piece) => gapTo(piece, me) < 0.01)) {
        this.trampled += dt;
        this.note('trampled', me);
      }
    }
  }

  /** What there is under the feet of those who carry, also when nobody carries any more: ground, water, or the plank. */
  private feet({ boat, loading }: Ship, gang: readonly Being[], dt: number): void {
    const { land } = this.life.town;
    for (const me of gang) {
      if (!me.ashore && outOf(boat, me.deckX, me.deckY) <= 0) continue;
      // How deep somebody stands is written down only as far as his legs go: the water itself is asked.
      const deep = me.z > 0 ? 0 : land.depthAt(me.x, me.y);
      if (deep > this.wet) {
        this.wet = deep;
        this.note('wet', me, deep.toFixed(3));
      }
      if (me.z > 0.03 && (loading.plank?.under(me) ?? null) === null) {
        this.inAir += dt;
        this.note('inAir', me);
      }
    }
  }

  /** How far each of the crew has moved since the last look, seen from the ship. */
  private moves(crew: readonly Being[], was: Seen): void {
    for (const me of crew) {
      const at = was.at.get(me);
      if (!at) continue;
      const falls = Math.abs(me.z - me.sunk - at.z);
      if (falls > this.falls) {
        this.falls = falls;
        this.note('falls', me);
      }
      const jumps = Math.hypot(me.deckX - at.x, me.deckY - at.y);
      if (jumps > this.jumps) {
        this.jumps = jumps;
        this.note('jumps', me);
      }
    }
  }

  private goods(ship: Ship, lies: boolean, dt: number): void {
    const { boat, cargo, loading } = ship;
    const { quay } = loading;
    const heaps = [cargo, quay?.landed, quay?.ready].map((heap) => [...(heap?.pieces ?? [])]);
    const hands = boat.company.members.filter(
      (me) => me.role === 'hand' && me.bearer === boat && !me.hidden && !boat.hidden,
    );
    const townsmen = this.townsmen(ship);
    this.atTheMats(townsmen, [...(heaps[1] ?? []), ...(heaps[2] ?? [])], dt);
    const was = this.lay.get(boat);
    const near = [...hands, ...townsmen];
    if (was) this.changes(ship, was, heaps, near, lies);
    this.lay.set(boat, { heaps, loads: new Map(near.map((me) => [me, loadOf(me)])), lies });
  }

  private atTheMats(townsmen: readonly Being[], goods: readonly Piece[], dt: number): void {
    const bent = townsmen.filter((me) => me.actName === 'lift');
    for (const me of townsmen) {
      if (goods.some((piece) => gapTo(piece, me) < 0.01)) {
        this.trampled += dt;
        this.note('trampled', me);
      }
      for (const other of bent) {
        const far = Math.hypot(other.x - me.x, other.y - me.y);
        if (other === me || !bent.includes(me) || far >= this.elbows) continue;
        this.elbows = far;
        this.note('elbows', me, far.toFixed(3));
      }
    }
  }

  /** Whoever bends down for a thing, or with one, has it in his hands afterwards, or no longer: one for each of them. */
  private changes(
    ship: Ship,
    was: Goods,
    heaps: readonly (readonly Piece[])[],
    near: readonly Being[],
    lies: boolean,
  ): void {
    const { town } = this.life;
    const hands = near.filter((me) => {
      if (!was.loads.has(me) || was.loads.get(me) === loadOf(me)) return false;
      if (me.actName === 'lift' && (was.loads.get(me) !== '') !== (loadOf(me) !== '')) return true;
      this.conjured++;
      this.note('conjured', me, ship.phase);
      return false;
    });
    heaps.forEach((now, k) => {
      // What she has on board changes beyond the edge of the map as well.
      if (k === 0 && !(was.lies && lies)) return;
      const before = was.heaps[k] ?? [];
      const come = now.filter((piece) => !before.includes(piece));
      const gone = before.filter((piece) => !now.includes(piece));
      if (k === 0) this.shipped += come.length;
      if (k === 1) this.landed += come.length;
      if (k > 0)
        for (const { thing } of come)
          this.soaked = Math.max(this.soaked, town.land.depthAt(thing.x, thing.y));
      for (const piece of [...come, ...gone]) {
        const isGone = gone.includes(piece);
        const far = hands.map((me) => ((loadOf(me) !== '') === isGone ? gapTo(piece, me) : 9));
        const [least, n] = [Math.min(9, ...far), far.indexOf(Math.min(9, ...far))];
        const [me] = hands.splice(Math.max(0, n), 1);
        if (!me || least > 1) {
          this.swapped++;
          this.notes.set('swapped', `${town.seconds.toFixed(2)} heap ${k} ${piece.good} ${isGone}`);
          continue;
        }
        if (me.company !== ship.boat.company) {
          if (isGone) this.cleared++;
          else this.brought++;
          if (ship.loading.isOn) this.meddled++;
        }
        if (least <= this.reach) continue;
        this.reach = least;
        this.note('reach', me, `${piece.good} in heap ${k}`);
      }
    });
    this.conjured += hands.length;
  }

  /** All of it in one line. */
  get told(): Record<string, number> {
    const { working, rounds, landed, shipped, nearest, idle, trampled, wet, inAir, falls, jumps } = this;
    const { soaked, swapped, conjured, reach, footWet, nearStake, crossed, leftBehind } = this;
    const { cleared, brought, meddled, elbows } = this;
    const all = { working, rounds, landed, shipped, nearest, idle, trampled, wet, inAir, falls, jumps };
    const more = { soaked, swapped, conjured, reach, footWet, nearStake, crossed, leftBehind };
    const town = { cleared, brought, meddled, elbows };
    return Object.fromEntries(
      Object.entries({ ...all, ...more, ...town }).map(([name, n]) => [name, Math.round(n * 1000) / 1000]),
    );
  }
}
