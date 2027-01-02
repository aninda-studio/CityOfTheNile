// SPDX-License-Identifier: GPL-3.0-or-later
//
// Fishermen on a papyrus skiff. Two men live in the reed hut of their fishery. In the early morning one pushes the skiff
// along the bank with a long pole, and wherever the water promises something he holds her there while the other fishes,
// with a line, and in the oldest times also with a spear. Before noon they are back and carry their catch up:
// docs/research/visual/town-boats.md, papyrus skiff; docs/research/visual/homes-food.md, fishery;
// docs/research/life/work-steps.md 4 and day-and-year.md 1.10. They keep close to their bank, out of the way of the ships,
// and pole her up the stream first and down with it afterwards. While the flood stands at the landing they stay at home.
// That every fishery up to the fourth has a skiff, that nobody fishes near a landing, and how long they stay at one
// place are guesses.
import { lies } from '../afloat';
import type { Being } from '../being';
import { Company, type CompanyKind } from '../company';
import type { LandingPlace } from '../places';
import {
  aboard,
  ashore,
  type Deck,
  go,
  type Helm,
  type Point,
  type Row,
  sail,
  stay,
  waitFor,
} from '../steps';
import { line, placeOf } from '../telling';
import type { BeingCard } from '../types';
import { turnBetween } from '../walk';
import type { Wear } from '../wardrobe';
import { type Berth, berthAt } from './berth';
import { AMIDSHIPS, putAboard, seatsOf, stemOf } from './crew';
import { reachOf, trafficOf, type Vessel } from './traffic';

/** So many of a town's fisheries have a skiff; before the second mission nobody is known to have had one. */
const MOST = 4;
const SINCE = 2;
/** The hours at which they set out at the latest, and from when on they are on their way home; the earliest is dawn. */
const DAWN = 4.8;
const OUT_BY = 8.8;
const HOME = 10.7;
/** If the river leaves their landing dry only after that hour, they stay on board until dawn. */
const DUSK = 20;
/** On the water an hour of their day goes by more slowly: else they would fish at one place only, and be home. */
const LINGERS = 0.25;
/** Seconds that they stay at one place. */
const STAYS = [25, 60] as const;
/** They fish no farther than so many tiles up or down the river from their landing, and never twice within so many. */
const RANGE = 7;
const APART = 1;
/** Free of others at a place for fishing: boats that lie at the bank, landings of boats, and ways down to the water. */
const ROOM = { boats: 1.8, landings: 1.6, people: 0.7 };
/** With her bow on the bank a boat lies down the river from her landing: a skiff keeps clear of so many tiles there. */
const LIES = { dock: 3.3, ferry: 2.3 } as const;
const BESIDE = 0.8;
/** Beside her so much of the channel must be free that the broadest ship gets past her. */
const PASSES = 1.2;
/** Tiles that she keeps from the ends of the map. */
const EDGE = 1.2;
/** So many tiles before the middle of the skiff the man at the pole steers for a point; and that he makes in a second. */
const AHEAD = 0.8;
const PACE = 0.13;
/** The nearer they are to the place the slower they go: tiles a second for each tile, but no less than that. */
const SLOWS = 0.3;
const CREEPS = 0.04;
/** They are there when it is no farther than this, in tiles. */
const THERE = 0.12;
/** Somebody comes past so close that she is pushed aside: faster than so nobody has a line in the water. */
const STIRS = 0.05;
/** To turn her about he pushes her so far out, and lets her swing round; then she points so nearly across the river. */
const OUT = 0.5;
const TURNED = 0.35;
/** Beside another boat she has not begun to swing while there is more than that left to turn. */
const SWINGS = 1.3;
/** So many seconds the river must be free of others for going round one who lies at the bank, and for turning about. */
const ROUND = 25;
/** He who fishes sits so far turned to the river, in radians. */
const ASIDE = 1.2;
/** In the reed hut, in each picture of a fishery, from its corner (art/blender/models/food.py). */
export const HUTS: readonly Point[] = [
  { x: 0.45, y: 0.45, face: -Math.PI / 2 },
  { x: 1.54, y: 0.42, face: -Math.PI / 2 },
];
/** So many tiles beyond the edge of the map nothing of her is seen any more. */
const BEYOND = 2;
/** Whoever waits for the other man to get on board, or for his turn, does so for so many seconds. */
const A_TURN = 30;

/**
 * New, she comes down the river; lies at her landing; is pushed off; turns about; goes along the bank; is held at a
 * place for fishing; comes back to her landing; leaves for good.
 */
type Phase = 'comes' | 'lies' | 'off' | 'turns' | 'goes' | 'fishes' | 'in' | 'leaves';

class Fishers extends Company {
  private phase: Phase = 'lies';
  /** The way along the bank: 1 up the river, to the south. */
  private way: 1 | -1 = 1;
  /** The row at which they want to fish; null: they are going home. */
  private goal: number | null = null;
  /** The row of the last place, or of the landing, from which they set out. */
  private last = Number.NaN;
  private until = 0;
  /** With the spear, and not with the line, at this place; and she lies still there: before that no line goes out. */
  private spears = false;
  private settled = false;
  private landing: LandingPlace | null = null;
  private berth: Berth | null = null;
  /** The west bank is -1, the east bank 1. */
  private side: -1 | 1 = -1;

  /** What those wear who are wet all morning. */
  override outfit(): Wear {
    return 'nets';
  }

  override muster(): void {
    const { building, town } = this;
    if (!building) return;
    this.looks();
    if (!this.landing) return;
    const n = this.isShutIn ? 0 : 1;
    this.keep('boat', 'skiff', n);
    if (!this.boat) return;
    this.keep('poleman', 'worker', n);
    this.keep('fisher', 'worker', n);
    if (town.age <= 3 && Number.isNaN(this.last)) this.spears = this.dice.chance(0.5);
  }

  private get boat(): Being | undefined {
    return this.members.find((me) => me.role === 'boat' && !me.gone);
  }

  /** On the water an hour goes by slowly, at home as usual. */
  override haste(): number {
    return this.phase === 'lies' ? 1 : LINGERS;
  }

  // ---------------------------------------------------------------- how they come

  override arrive(me: Being): void {
    const { boat, town } = this;
    if (me === boat) this.launch(me);
    else if (boat && this.phase !== 'lies') putAboard(me, boat, this.seatOf(me, boat));
    else {
      const { hut, building } = this;
      if (!hut || !building) return;
      [me.x, me.y, me.heading] = [hut.x, hut.y, hut.face ?? 0];
      town.standsIn(me, building);
      hides(me);
    }
  }

  /** When the town is opened they may be out on the water; a new skiff comes down the river while one looks. */
  private launch(boat: Being): void {
    const { town } = this;
    this.looks(boat);
    const { berth } = this;
    if (!berth) return;
    const v = trafficOf(town).join(boat);
    trafficOf(town).putInBerth(v, berth);
    if (boat.skips > 0) {
      if (!this.goesOut || !this.clock.between(DAWN, HOME)) return;
      this.way = this.dice.chance(0.5) ? 1 : -1;
      const row = this.nextPlace(v);
      if (row === null) return;
      this.goal = row;
      boat.y = row;
      this.starts();
    } else if (town.inSight(berth.x, berth.y)) {
      this.phase = 'comes';
      trafficOf(town).putInLane(v, town.land.h + BEYOND, -1);
    }
  }

  // ---------------------------------------------------------------- what they have in mind

  override think(): void {
    const { town, boat } = this;
    if (!boat || this.closing) return;
    this.looks(boat);
    const v = trafficOf(town).join(boat);
    if (this.phase === 'lies') {
      if (!this.goesOut || !this.clock.between(DAWN, OUT_BY) || !this.allAboard(boat)) return;
      this.way = 1;
      const goal = this.nextPlace(v);
      if (goal !== null) this.setsOut(v, goal, 'off');
      return;
    }
    if (this.phase !== 'fishes') return;
    const late = !this.goesOut || !this.clock.between(DAWN - 1, HOME);
    if (!late && town.seconds < this.until) return;
    this.setsOut(v, late ? null : this.nextPlace(v), 'goes');
  }

  /** On to another place, or home. To turn about they need the river for themselves. */
  private setsOut(v: Vessel, goal: number | null, phase: 'off' | 'goes'): void {
    const { y } = v.boat;
    const row = goal ?? this.berth?.y ?? y;
    const way = row > y ? 1 : -1;
    const traffic = trafficOf(this.town);
    if (traffic.isSwept(v, y, row)) return;
    if (way !== this.way && !traffic.isClear(v, y - 1, y + 1, ROUND)) return;
    this.phase = way === this.way ? phase : 'turns';
    this.goal = goal;
    this.way = way;
    this.last = y;
  }

  /** Whether they go out on the river these days: not in the flood, nor when hot dust blows. */
  private get goesOut(): boolean {
    const { town, landing } = this;
    return landing !== null && town.weather.dust === 0 && town.dry(landing.top.x, landing.top.y);
  }

  /** Their landing, and how the skiff lies there. */
  private looks(boat = this.boat): void {
    const { town, site } = this;
    const { fair, level } = trafficOf(town);
    this.landing = town.places.landing(site, false);
    const { landing } = this;
    if (!landing) return;
    this.side = fair.beside(landing.bow.x, landing.bow.y, level) < 0 ? -1 : 1;
    if (boat) this.berth = berthAt(town.land, fair, boat, landing.bow);
  }

  /** Whether the boats that call at a dock or a ferry lie before their landing: then they have no skiff. */
  private get isShutIn(): boolean {
    const { town, landing, side } = this;
    const { fair, level } = trafficOf(town);
    // Boats lie a little farther up or down as the river falls and rises: a skiff that is there stays for that.
    const spare = this.boat ? 0.4 : 0;
    return (Object.keys(LIES) as (keyof typeof LIES)[]).some((type) =>
      town.buildings(type).some((b) =>
        [false, true].some((over) => {
          const bow = town.places.landing(b.id, over)?.bow;
          if (!bow || !landing || fair.beside(bow.x, bow.y, level) < 0 !== side < 0) return false;
          const down = bow.y - landing.bow.y;
          return down > spare - BESIDE && down < LIES[type] - spare;
        }),
      ),
    );
  }

  /** They have come to their place, and begin. */
  private starts(): void {
    const { town, dice } = this;
    this.phase = 'fishes';
    this.settled = false;
    this.until = town.seconds + dice.between(...STAYS);
    this.spears = town.age <= 3 && dice.chance(0.5);
  }

  /** The row of the next place for fishing: farther on the way that they are going, or else back on the other side. */
  private nextPlace(v: Vessel): number | null {
    const { berth, dice } = this;
    if (!berth) return null;
    const { y } = v.boat;
    for (const way of [this.way, -this.way]) {
      const rows: number[] = [];
      for (let far = APART; far <= RANGE; far += 0.5) {
        const row = y + way * far;
        if (Math.abs(row - berth.y) > RANGE || this.isBarred(v, row)) break;
        if (this.isGood(v, row)) rows.push(row);
      }
      if (rows.length > 0) return dice.pick(rows.slice(0, 5));
    }
    return null;
  }

  /** Whether boats land or lie between them and a row: they do not pass others only to fish behind them. */
  private isBarred(v: Vessel, row: number): boolean {
    const { town, side, berth } = this;
    const at = berth?.y ?? row;
    const [from, to] = [Math.min(v.boat.y, row, at), Math.max(v.boat.y, row, at)];
    if (row < EDGE || row > town.land.h - EDGE) return true;
    // A landing beside their own shuts off the river on its own side only, and not on the other.
    const [north, south] = [row < at ? from - 1 : from, row > at ? to + 1 : to];
    return (
      town.places.boatsLand(side).some((y) => Math.abs(y - at) > 0.6 && y > north && y < south) ||
      this.lyingBetween(v, from, to).length > 0
    );
  }

  /** Whoever lies at their bank between two rows. */
  private lyingBetween(v: Vessel, from: number, to: number): Vessel[] {
    const { fair, level, vessels } = trafficOf(this.town);
    return vessels.filter((o) => {
      if (o === v || o.bound !== 0 || o.away || o.boat.gone) return false;
      const { x, y, length } = o.boat;
      if (y + length / 2 < from || y - length / 2 > to) return false;
      return fair.beside(x, y, level) < 0 === this.side < 0;
    });
  }

  /** Whether a row is good for fishing: free of others, deep enough for her, and broad enough for ships to pass. */
  private isGood(v: Vessel, row: number): boolean {
    const { town, side, last } = this;
    const traffic = trafficOf(town);
    if (Math.abs(row - last) < APART) return false;
    if (town.places.boatsLand(side).some((y) => Math.abs(y - row) < ROOM.landings)) return false;
    if (town.places.landsBetween(side, row - ROOM.people, row + ROOM.people, 0)) return false;
    if (this.lyingBetween(v, row - ROOM.boats, row + ROOM.boats).length > 0) return false;
    if (town.companies.some((c) => c instanceof Fishers && c !== this && c.isOnTheWayTo(row, side)))
      return false;
    const { west, east } = traffic.fair.at(row, traffic.level);
    const lane = traffic.laneBeside(v, side, row);
    return (side < 0 ? east - lane : lane + west) - v.boat.breadth / 2 > PASSES;
  }

  /** Whether they have chosen a place that near to a row for themselves. */
  private isOnTheWayTo(row: number, side: number): boolean {
    return this.side === side && this.goal !== null && Math.abs(this.goal - row) < ROOM.boats;
  }

  /** Both men are at their places. */
  private allAboard(boat: Being): boolean {
    const crew = this.members.filter((me) => me !== boat && !me.leaving);
    return (
      crew.length === 2 &&
      crew.every((me) => me.bearer === boat && me.speed === 0 && me.deckX < boat.length * 0.4)
    );
  }

  // ---------------------------------------------------------------- the skiff

  private helm(boat: Being, dt: number): Helm {
    const { town, berth, side, way } = this;
    const traffic = trafficOf(town);
    const v = traffic.join(boat);
    const { helm } = v;
    v.crosses = false;
    v.needs = boat.breadth / 2;
    if (this.phase === 'comes' || this.phase === 'leaves') {
      v.bound = -1;
      v.needs = reachOf(boat);
      traffic.sweeps(v);
      if (this.phase === 'leaves' || !berth || boat.y > berth.y + 0.3) {
        traffic.keepsOn(v, boat.pace, true, dt);
        helm.act = 'stand';
        return helm;
      }
      v.crosses = true;
      this.phase = 'in';
    }
    v.bound = 0;
    const isStill = this.phase === 'lies' || this.phase === 'fishes';
    traffic.sweeps(v, isStill ? undefined : boat.y, this.goal ?? berth?.y);
    if (!berth) return traffic.holds(v, boat.x, boat.y, boat.heading);
    const { fair, level } = traffic;
    const { down } = fair.at(boat.y, level);
    const along = way > 0 ? down + Math.PI : down;
    if (this.phase === 'off') {
      const at = this.besideBank(v, berth.y);
      if (boat.distanceTo(at.x, at.y) > THERE || Math.abs(turnBetween(boat.heading, along)) > TURNED)
        return traffic.holds(v, at.x, at.y, along);
      this.phase = 'goes';
    }
    if (this.phase === 'turns') {
      // The bow swings out over the river, and not over the bank.
      const across = down + (side < 0 ? Math.PI / 2 : -Math.PI / 2);
      const { length } = boat;
      const isAlone = this.lyingBetween(v, this.last - length, this.last + length).length === 0;
      const out = isAlone ? OUT : OUT + length / 2;
      const at = fair.point(this.last, traffic.laneBeside(v, side, this.last) - side * out, level);
      const left = Math.abs(turnBetween(boat.heading, across));
      // Beside another she is pushed out first, or her stern would sweep over it.
      if (!isAlone && left > SWINGS && boat.distanceTo(at.x, at.y) > THERE)
        return traffic.holds(v, at.x, at.y, along + Math.PI);
      if (left > TURNED) return traffic.holds(v, at.x, at.y, across);
      this.phase = 'goes';
    }
    if (this.phase === 'goes') {
      const row = this.goal ?? berth.y;
      const left = (row - boat.y) * way;
      if (left > THERE) return this.poles(v, left);
      if (this.goal === null) this.phase = 'in';
      else this.starts();
    }
    if (this.phase === 'fishes') {
      const at = this.besideBank(v, this.goal ?? boat.y);
      traffic.holds(v, at.x, at.y, along);
      if (!this.settled && lies(boat, helm)) {
        this.settled = true;
        this.until = town.seconds + this.dice.between(...STAYS);
      } else if (boat.speed > STIRS) this.settled = false;
      return helm;
    }
    if (this.phase === 'lies') return traffic.lies(v, berth);
    traffic.holds(v, berth.x, berth.y, berth.heading);
    if (this.phase === 'in' && lies(boat, helm)) this.phase = 'lies';
    return helm;
  }

  /** The point beside their bank at a row, as near to it as she floats and clear of whoever lies there. */
  private besideBank(v: Vessel, row: number): Point {
    const { fair, level } = trafficOf(this.town);
    return fair.point(row, trafficOf(this.town).laneBeside(v, this.side, row), level);
  }

  /** On along the bank to a row that is so many tiles off. */
  private poles(v: Vessel, left: number): Helm {
    const { boat, helm } = v;
    const { way } = this;
    const traffic = trafficOf(this.town);
    // Round one who lies at the bank the way goes through the river, and there others may come.
    const next = boat.y + way * (boat.length / 2 + 1.5);
    const others = this.lyingBetween(v, Math.min(boat.y, next), Math.max(boat.y, next));
    if (others.some((o) => (o.boat.y - boat.y) * way > (o.boat.length + boat.length) / 2 + 0.3)) {
      const rows = others.flatMap(({ boat: { y, length } }) => [y - length, y + length]);
      if (!traffic.isClear(v, Math.min(...rows), Math.max(...rows), ROUND)) {
        // She waits at the bank and not in the middle of the river, where they want to pass.
        const here = this.besideBank(v, boat.y);
        const { down } = traffic.fair.at(boat.y, traffic.level);
        return traffic.holds(v, here.x, here.y, way > 0 ? down + Math.PI : down);
      }
    }
    // Always the same way ahead, also when the place is nearer: to a point close beside her she would swing round.
    const at = this.besideBank(v, boat.y + way * AHEAD);
    traffic.carries(v);
    const stream = Math.hypot(helm.streamX, helm.streamY);
    const goes = Math.max(CREEPS, Math.min(PACE, SLOWS * left));
    helm.x = at.x;
    helm.y = at.y;
    helm.berth = null;
    helm.through = Math.max(0, goes + way * stream);
    helm.act = 'stand';
    helm.driven = true;
    return helm;
  }

  // ---------------------------------------------------------------- what each of them does

  override *live(me: Being): Row {
    const { boat } = this;
    if (me === boat) {
      const lies = this.phase === 'lies';
      yield sail(
        (b, dt) => this.helm(b, dt),
        Number.POSITIVE_INFINITY,
        lies ? 'moor' : 'fish',
        () => (this.phase === 'lies') !== lies,
      );
    } else if (boat && me.bearer === boat) yield* this.works(me, boat);
    else if (me.hidden) yield* this.comesDown(me);
    else yield* this.goesHome(me);
  }

  /** Where one of them has his place on the skiff. He who fishes is turned to the river, with the line and with the spear. */
  private seatOf(me: Being, boat: Being): Deck {
    if (me.role === 'poleman') return seatsOf(boat, 'pole')[0] ?? AMIDSHIPS;
    const seat = seatsOf(boat, 'fish')[0] ?? AMIDSHIPS;
    return this.phase === 'fishes' ? { ...seat, turn: this.side * this.way * ASIDE } : seat;
  }

  private *works(me: Being, boat: Being): Row {
    const { phase, spears } = this;
    const fishes = this.isStill;
    const changes = (): boolean => this.phase !== phase || this.spears !== spears || this.isStill !== fishes;
    const seat = this.seatOf(me, boat);
    if (phase === 'lies' && !this.waitsForTheOther) {
      if (this.mayLand) yield* this.getsOff(me, boat);
      // The river has come up behind them: their bank and their hut stand in the water, and the skiff does not.
      else
        yield aboard(boat, seat, 'squat', 60, 'moor', {
          until: () => this.phase !== phase || this.mayLand,
        });
      return;
    }
    const until = phase === 'lies' ? () => this.phase !== 'lies' || !this.waitsForTheOther : changes;
    let act = 'squat';
    let tool = '';
    if (me.role === 'poleman' && phase !== 'lies') [act, tool] = [fishes ? 'pole-still' : 'pole', 'pole'];
    else if (fishes) [act, tool] = spears ? ['spear', 'fishspear'] : ['angle', 'line'];
    me.hold(tool);
    yield aboard(boat, seat, act, Number.POSITIVE_INFINITY, 'fish', { until });
  }

  /** At a place for fishing, where the pole holds her still. */
  private get isStill(): boolean {
    return this.phase === 'fishes' && this.settled;
  }

  /** At the landing in the morning, until both are there and she is pushed off. */
  private get waitsForTheOther(): boolean {
    return this.goesOut && this.clock.between(DAWN, OUT_BY);
  }

  /** Whether they go up to their hut: the way there is out of the water, and it is not the middle of the night. */
  private get mayLand(): boolean {
    const { town, landing, hut, clock } = this;
    if (!landing || !hut || !clock.between(DAWN, DUSK)) return false;
    return [landing.top, hut].every(({ x, y }) => town.dry(x, y));
  }

  /** Out of the hut and down to the skiff, when it is time. He who fishes gets on board after the other. */
  private *comesDown(me: Being): Row {
    const { building, boat } = this;
    if (!building || !boat) return;
    const may = (): boolean => this.phase === 'lies' && this.goesOut && this.clock.between(DAWN, OUT_BY - 1);
    if (!may()) {
      yield waitFor(may, 60, 'sit', 'home');
      return;
    }
    const poleman = this.member('poleman');
    const onBoard = (): boolean => poleman?.bearer === boat;
    if (me !== poleman) yield stay('sit', this.dice.between(3, 6), 'home');
    const { landing } = this;
    me.hidden = false;
    if (!landing || !(yield go(landing.top, 'fish', { into: building }))) {
      yield* this.goesHome(me);
      return;
    }
    if (me !== poleman) yield waitFor(onBoard, A_TURN, 'stand', 'fish');
    if ((me !== poleman && !onBoard()) || this.phase !== 'lies') {
      yield* this.goesHome(me);
      return;
    }
    yield go((this.landing ?? landing).foot, 'fish', { into: building });
    yield aboard(boat, stemOf(boat), 'stand', 0, 'fish');
  }

  /** Up to the hut with the catch: he who fishes goes first. */
  private *getsOff(me: Being, boat: Being): Row {
    const { building, town } = this;
    if (!building || !this.landing) return;
    const fisher = this.member('fisher');
    me.hold('');
    if (me !== fisher && fisher?.bearer === boat) {
      yield aboard(boat, this.seatOf(me, boat), 'stand', A_TURN, 'fish', {
        until: () => fisher.bearer !== boat,
      });
    }
    yield aboard(boat, stemOf(boat), 'stand', 0, 'fish');
    // While he waited for the other the river may have risen by a man's height: he steps to where the water ends now.
    const { landing } = this;
    if (landing) yield ashore(boat, landing.foot, 'stand', 0, 'fish');
    town.standsIn(me, building);
    if (me === fisher && !Number.isNaN(this.last)) me.carry('fish-yoke', 'yoke');
    yield* this.goesHome(me);
  }

  /** Into the reed hut. */
  private *goesHome(me: Being): Row {
    const { hut, building } = this;
    if (hut && building && (yield go(hut, 'home', { into: building }))) {
      me.putDown();
      hides(me);
    } else yield stay('squat', 20, 'rest');
  }

  /** Under the roof of their hut. */
  private get hut(): Point | null {
    const b = this.building;
    const at = HUTS[(b?.variant ?? 0) % HUTS.length];
    return b && at ? { ...at, x: b.x + at.x, y: b.y + at.y } : null;
  }

  // ---------------------------------------------------------------- the end, and the card

  /** When the fishery is pulled down they go off down the river; a skiff that lies empty is carried away unseen. */
  override *depart(me: Being): Row {
    const { boat, town } = this;
    if (me === boat) {
      const manned = this.members.some((other) => other.bearer === me);
      if (manned) this.phase = 'leaves';
      yield sail(
        (b, dt) => this.helm(b, dt),
        Number.POSITIVE_INFINITY,
        'away',
        manned ? () => me.y < -BEYOND : () => !town.inSight(me.x, me.y),
      );
    } else if (boat && me.bearer === boat) {
      while (!boat.gone) yield* this.works(me, boat);
    } else yield* this.goesHome(me);
  }

  override card(me: Being): Partial<BeingCard> {
    const { building, boat } = this;
    const place = building && placeOf(building);
    if (me === boat) {
      const goes = this.phase !== 'lies' && !this.isStill;
      return { lines: place ? [line('belongs', place)] : [], ...(goes ? { act: 'going' } : {}) };
    }
    return { title: { key: 'life.title.fisher' }, lines: place ? [line('work', place)] : [] };
  }
}

/** Out of sight, in the hut. */
function hides(me: Being): void {
  me.hidden = true;
  me.speed = 0;
  me.claimX = -9;
}

export const FISHERS: CompanyKind = {
  name: 'fishers',
  ofBuildings: true,
  sites: (town) =>
    town.age < SINCE
      ? []
      : town
          .buildings('fishery')
          .filter((b) => b.built >= 1)
          .map((b) => b.id)
          .sort((a, b) => a - b)
          .slice(0, MOST),
  found: (town, site, sort) => new Fishers(town, site, sort),
};
