// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the boats of one river keep out of one another's way. Each keeps to its right: whoever goes up the river stays
// near its west bank, where the stream is weaker, and whoever comes down stays in the east. They go round a hull that
// lies at the bank, no faster than the one before them, and take their oars in where they pass close to another. Where
// the river is too narrow for two, the one that goes up waits below that place, if she can still stop there: the one
// whom the stream carries cannot. That boats kept to one side is a guess; no rule of the kind has come down to us.
import type { MapState } from '../../core/types';
import type { Being } from '../being';
import { hullOf } from '../kinds/boats';
import { mps } from '../kinds/kind';
import type { Helm } from '../steps';
import type { Town } from '../town';
import { Fairway, type Reach } from './fairway';

/** 1: up the river, to the south; -1: down it, to the north; 0: she lies at the bank, fishes or crosses. */
export type Bound = 1 | -1 | 0;

/** A boat, and what the others have to know of her. */
export interface Vessel {
  readonly boat: Being;
  /** What her company asks of her (steps.ts): one object, written anew at every look. */
  readonly helm: Helm;
  bound: Bound;
  /** She is on her way over to the other bank: nobody goes round her, all wait. */
  crosses: boolean;
  /** She is beyond the edge of the map, and in nobody's way. */
  away: boolean;
  /** Her crew rows or paddles just now. */
  strokes: boolean;
  /** Tiles to each side of her middle line that she needs: up to the blades of her oars, if she has any out. */
  needs: number;
  /** Tiles to the east of the middle of the river on which she keeps, across the stream; and on which she should. */
  lane: number;
  keepsTo: number;
  /** What she makes over the ground when nobody is in her way, in tiles a second. */
  goes: number;
  /** The most that she may make over the ground, for those before her; and whether one is close beside her. */
  most: number;
  close: boolean;
  /** Whom she lets through a narrow place, and the row at which she waits for that. */
  waits: Vessel | null;
  waitsAt: number;
  /** When she looked round last, in seconds of the town. */
  looked: number;
}

/** Between which bounds the middle of a hull has room at one row, in tiles to the east of the middle of the river. */
interface Room {
  lo: number;
  hi: number;
}

/** Tiles beside the middle of the river on which a boat keeps, if there is room; and the broadest hull that may come towards her. */
const LANE = 0.65;
const BROADEST = 0.78;
/** Tiles that are left free between two hulls; and those within which another counts as close. */
const APART = 0.2;
const SPARE = 0.05;
/** Two that are under way are not so exactly on their lanes: for passing they need so much more. */
const WAVERS = 0.25;
/** Round a hull at the bank one steers in good time: so many tiles aside for each length of one's own along the river; and back sooner. */
const ROUND = 0.36;
const BACK = 0.3;
/** Shares of a hull's length at which it is measured, and how much of its breadth it has there. */
const ALONG = [-0.5, -0.25, 0, 0.25, 0.5];
const BROAD = [0.1, 0.85, 1, 0.85, 0.1];
/**
 * One steers for a point so many tiles before the middle of one's boat, and a share of her length more; so much farther
 * over as one is off one's lane, or every bend would carry one to its inner side. And one looks round every so many
 * seconds.
 */
const AHEAD = 0.8;
const LONGER = 0.3;
const MENDS = 1.2;
const LOOKS = 0.25;
/** Slower than that over the ground, in tiles a second, she steers for a point the nearer; at least for such a share. */
const STEERAGE = 0.35;
const NEARER = 0.15;
/** A change of lane is made in about so many seconds, and at most so many tiles at a time. */
const SHIFTS = 1.5;
const ASIDE = 0.6;
/** So many seconds pass before she has answered to that and to her rudder: she looks so much farther ahead, in such steps. */
const LEADS = 3;
const ROWS = 0.8;
/** So much faster than she should go, in tiles a second, she is slowed down by hand; and so much of her pace that takes from her in a second. */
const SLOWER = 0.02;
const BRAKES = mps(0.045);
/** Tiles behind another at which one goes just as fast, and what is made of each tile more, in tiles a second. */
const KEEPS = 1;
const EASES = 0.3;
/** Whoever is farther off than that, in tiles, needs no heed: before one's bow, and coming towards one. */
const SEES = 5;
const MEETS = 30;
/** Tiles up and down the river that two need for passing each other; and in what steps a place for it is looked for. */
const PASSES = 1.5;
const STEPS = 0.5;
/** Nobody knows exactly where they will meet: so many tiles up or down the river from there it may be. */
const DOUBTS = 2;
/** Tiles between a boat that crosses and one that comes along; and the least pace at which that one is reckoned. */
const CLEAR = 0.4;
const SLOWEST = 0.05;

export class Traffic {
  readonly fair: Fairway;
  readonly vessels: Vessel[] = [];

  constructor(
    private readonly town: Town,
    readonly map: MapState,
  ) {
    this.fair = new Fairway(map);
  }

  /** The height of the river, in cubits. */
  get level(): number {
    return this.town.land.cubits;
  }

  /** Makes a boat known to the others. */
  join(boat: Being): Vessel {
    const known = this.vessels.find((v) => v.boat === boat);
    if (known) return known;
    this.vessels.splice(0, this.vessels.length, ...this.vessels.filter((v) => this.knows(v)));
    const { x, y, heading } = boat;
    const helm: Helm = {
      x,
      y,
      through: 0,
      act: 'stand',
      driven: false,
      streamX: 0,
      streamY: 0,
      berth: heading,
    };
    const vessel: Vessel = {
      boat,
      helm,
      bound: 0,
      crosses: false,
      away: false,
      strokes: false,
      needs: boat.breadth / 2,
      lane: 0,
      keepsTo: 0,
      goes: SLOWEST,
      most: Number.POSITIVE_INFINITY,
      close: false,
      waits: null,
      waitsAt: 0,
      looked: -1,
    };
    this.vessels.push(vessel);
    return vessel;
  }

  /** Whether a boat is still there. */
  private knows({ boat }: Vessel): boolean {
    return !boat.gone && this.town.being(boat.who) === boat;
  }

  /** How the water runs where a boat is. */
  carries({ boat, helm }: Vessel): void {
    const { fair, level } = this;
    const pace = fair.stream(boat.x, boat.y, level);
    const { down } = fair.at(boat.y, level, REACH);
    helm.streamX = pace * Math.cos(down);
    helm.streamY = pace * Math.sin(down);
  }

  /**
   * On up or down the river. `through`: how fast she would go through the water, `byHand`: with oars or paddles,
   * `most`: no faster than that over the ground. Whoever comes down by hand takes them in beside another, and the
   * stream bears her past.
   */
  keepsOn(v: Vessel, through: number, byHand: boolean, dt: number, most = Number.POSITIVE_INFINITY): void {
    const { boat, helm, bound } = v;
    const { fair, level, town } = this;
    const slow = Math.max(NEARER, Math.min(1, boat.speed / STEERAGE));
    const y = boat.y + bound * (AHEAD + boat.length * LONGER) * slow;
    if (town.seconds - v.looked >= LOOKS || v.looked < 0) {
      this.looksRound(v);
      // Whoever waits for another lets her have the way round what lies ahead.
      const ahead = y + bound * boat.speed * LEADS;
      v.keepsTo = this.laneAt(v, boat.y, v.waits ? Math.min(ahead, v.waitsAt) : ahead);
    }
    const shifts = boat.skips > 0 ? 1 : 1 - Math.exp(-dt / SHIFTS);
    v.lane += (v.keepsTo - v.lane) * shifts;
    const off = v.lane - fair.beside(boat.x, boat.y, level);
    const point = fair.point(y, v.lane + MENDS * Math.max(-ASIDE, Math.min(ASIDE, off)), level);
    helm.x = point.x;
    helm.y = y;
    helm.berth = null;
    this.carries(v);
    const stream = Math.hypot(helm.streamX, helm.streamY);
    v.goes = Math.max(SLOWEST, through - bound * stream);
    const rests = byHand && bound < 0 && v.close;
    helm.through = rests ? 0 : Math.max(0, Math.min(through, Math.min(v.most, most) + bound * stream));
    v.strokes = byHand && helm.through > 0.02;
    // Under sail too there are poles on board, and the bed is near.
    const slows = Math.min(v.most, most) < Number.POSITIVE_INFINITY && helm.through < boat.through - SLOWER;
    helm.driven = v.strokes || slows;
  }

  /** Puts a boat into her lane at a row, for the opening of a town and for whoever comes in over its edge. */
  putInLane(v: Vessel, y: number, bound: 1 | -1): void {
    const { boat } = v;
    v.bound = bound;
    v.lane = this.laneAt(v, y);
    const { x } = this.fair.point(y, v.lane, this.level);
    boat.x = x;
    boat.y = y;
    boat.heading = this.fair.at(y, this.level, REACH).down + (bound > 0 ? Math.PI : 0);
  }

  /**
   * Tiles beside the middle of the river on which a boat goes, from one row to another: on her right, and no nearer to
   * the other side than need be.
   */
  laneAt(v: Vessel, y: number, to = y): number {
    const { bound, boat } = v;
    const half = bound > 0 ? v.needs : boat.breadth / 2;
    let { lo, hi } = this.room(y, half, v, ROOM);
    for (let far = ROWS; far <= Math.abs(to - y); far += ROWS) {
      this.room(y + bound * far, half, v, ROOM);
      // What lies nearer goes before what lies farther off.
      if (ROOM.lo <= hi) lo = Math.max(lo, ROOM.lo);
      if (ROOM.hi >= lo) hi = Math.min(hi, ROOM.hi);
    }
    if (lo > hi) return (lo + hi) / 2;
    // To her left a ship should find room as well, wherever there is any.
    const other = BROADEST + APART;
    const wanted = bound > 0 ? Math.min(-LANE, hi - other) : Math.max(LANE, lo + other);
    return Math.max(lo, Math.min(hi, wanted));
  }

  /** Where at a row the middle of a boat has room that needs `half` to each side: between the sides of the channel and all who lie there. */
  private room(y: number, half: number, v: Vessel, out: Room): Room {
    const { fair, level, vessels } = this;
    const { west, east } = fair.at(y, level, REACH);
    const { length } = v.boat;
    const round = ROUND / length;
    out.lo = -west + half;
    out.hi = east - half;
    for (const o of vessels) {
      if (o === v || o.bound !== 0 || o.crosses || o.away || !this.knows(o)) continue;
      const { boat } = o;
      if (Math.abs(boat.y - y) > (boat.length + length) / 2 + (LANE * 2) / round) continue;
      const [c, s] = [Math.cos(boat.heading) * boat.length, Math.sin(boat.heading) * boat.length];
      const atWest = fair.beside(boat.x, boat.y, level) < 0;
      for (let k = 0; k < ALONG.length; k++) {
        const py = boat.y + s * ALONG[k];
        const aside = fair.beside(boat.x + c * ALONG[k], py, level);
        const far = Math.max(0, Math.abs(y - py) - length * 0.3);
        const passed = v.bound * (y - py) > 0;
        const clear = (BROAD[k] * boat.breadth) / 2 + half + APART - (passed ? BACK : round) * far;
        if (atWest) out.lo = Math.max(out.lo, aside + clear);
        else out.hi = Math.min(out.hi, aside - clear);
      }
    }
    return out;
  }

  /** Whether two that keep to their lanes, one up and one down the river, have room to pass each other at a row. */
  private bothPass(up: Vessel, down: Vessel, y: number): boolean {
    const needs = (up.boat.breadth + down.boat.breadth) / 2 + APART + WAVERS;
    for (let d = -PASSES; d <= PASSES; d += PASSES / 2)
      if (this.laneAt(down, y + d) - this.laneAt(up, y + d) < needs) return false;
    return true;
  }

  /** What there is to heed: who is before her, who comes towards her, and who is close beside her. */
  private looksRound(v: Vessel): void {
    const { boat, bound } = v;
    v.looked = this.town.seconds;
    let most = Number.POSITIVE_INFINITY;
    let close = false;
    const mine = this.fair.beside(boat.x, boat.y, this.level);
    if (v.waits && !this.comes(v.waits, v)) v.waits = null;
    for (const o of this.vessels) {
      if (o === v || o.away || !this.knows(o)) continue;
      const far = bound * (o.boat.y - boat.y);
      const both = (boat.length + o.boat.length) / 2;
      const gap = far - both;
      if (gap < 1.2 && far > -both - 0.2) {
        const aside = Math.abs(this.fair.beside(o.boat.x, o.boat.y, this.level) - mine);
        if (aside < v.needs + o.needs + (v.close ? 0.15 : SPARE)) close = true;
      }
      if (far > 0 && gap < SEES) {
        if (o.crosses) most = Math.min(most, EASES * (gap - CLEAR));
        else if (o.bound === bound) most = Math.min(most, o.boat.speed + EASES * (gap - KEEPS));
      }
      if (bound > 0 && this.letsPass(v, o)) most = Math.min(most, paceBefore(v.waitsAt - boat.y));
    }
    v.most = most;
    v.close = close;
  }

  /** Whether one that comes down the river has not yet passed another. */
  private comes(o: Vessel, v: Vessel): boolean {
    if (o.bound >= 0 || o.away || !this.knows(o)) return false;
    return o.boat.y > v.boat.y - (o.boat.length + v.boat.length) / 2 - SPARE;
  }

  /**
   * Whether she who goes up waits until the other has come down, because they would meet where only one has room; and
   * then the last place before that where both have it. If she cannot stop there any more she goes on.
   */
  private letsPass(v: Vessel, o: Vessel): boolean {
    if (v.waits === o) return true;
    if (!this.comes(o, v)) return false;
    const { y, speed } = v.boat;
    const far = o.boat.y - y;
    if (far < 0 || far > MEETS) return false;
    const meets = y + (far * v.goes) / (v.goes + Math.max(o.goes, o.boat.speed));
    let first = meets + DOUBTS;
    while (first >= meets - DOUBTS && this.bothPass(v, o, first)) first -= 1;
    if (first < meets - DOUBTS) return false;
    for (let row = Math.min(first, meets) - STEPS; row > y + stopsIn(speed); row -= STEPS) {
      if (!this.bothPass(v, o, row)) continue;
      v.waits = o;
      v.waitsAt = row;
      return true;
    }
    return false;
  }

  /**
   * Whether nobody who goes up or down the river, or over it, comes between two rows in the next seconds: then one can
   * cross there.
   */
  isClear(v: Vessel, from: number, to: number, seconds: number): boolean {
    return this.vessels.every((o) => {
      if (o === v || o.away || !this.knows(o)) return true;
      const { y, speed, length } = o.boat;
      const room = length / 2 + CLEAR;
      if (o.bound === 0) return !o.crosses || y > to + room || y < from - room;
      const then = y + o.bound * Math.max(speed, SLOWEST) * seconds;
      return Math.min(y, then) > to + room || Math.max(y, then) < from - room;
    });
  }
}

const REACH: Reach = { middle: 0, west: 0, east: 0, down: 0, wide: 1 };
const ROOM: Room = { lo: 0, hi: 0 };

const rivers = new WeakMap<Town, Traffic>();

/** The traffic on the river of a town. */
export function trafficOf(town: Town): Traffic {
  let traffic = rivers.get(town);
  if (!traffic || traffic.map !== town.state.map) {
    traffic = new Traffic(town, town.state.map);
    rivers.set(town, traffic);
  }
  return traffic;
}

/** Tiles over the ground in which a crew with poles brings its boat to a stop. */
export const stopsIn = (speed: number): number => (speed * speed) / (2 * BRAKES);

/** The most that she may make so many tiles before the place where she stops, in tiles a second. */
export const paceBefore = (tiles: number): number => Math.sqrt(2 * BRAKES * Math.max(0, tiles));

/** How fast a boat's crew drives her through the water when they take it easily and the stream is against her. */
export function against(boat: Being, stream: number): number {
  const { pace } = boat.kind;
  return Math.max(pace, Math.min(pace * 1.3, stream + 0.12));
}

/** Tiles to each side of her middle line that a boat needs when her crew drives her by hand. */
export const reachOf = (boat: Being): number => Math.max(boat.breadth / 2, hullOf(boat.kind).reach);
