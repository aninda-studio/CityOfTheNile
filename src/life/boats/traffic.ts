// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the boats of one river keep out of one another's way. Each keeps to its right: whoever goes up the river stays
// near its west bank, where the stream is weaker, and whoever comes down stays in the east. They go round a hull that
// lies at the bank, no faster than the one before them, and take their oars in where they pass close to another. Where
// the river is too narrow for two, the one that goes up waits below: she can, and the one whom the stream carries
// cannot. That boats kept to one side is a guess; no rule of the kind has come down to us.
import type { MapState } from '../../core/types';
import type { Being } from '../being';
import { hullOf } from '../kinds/boats';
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
  /** Tiles to each side of her middle line that she needs: up to the blades of her oars, if she has any out. */
  needs: number;
  /** Tiles to the east of the middle of the river on which she keeps, across the stream. */
  lane: number;
  /** The most that she may make over the ground, for those before her; and whether one is close beside her. */
  most: number;
  close: boolean;
  /** Whom she lets through a narrow place. */
  waits: Vessel | null;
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
/** Tiles that are left free between a hull and the side of the channel, and between two hulls. */
const SPARE = 0.05;
const APART = 0.1;
/** Round a hull at the bank one steers in good time: so many tiles aside for each tile along the river. */
const ROUND = 0.35;
/** Shares of a hull's length at which it is measured, and how much of its breadth it has there. */
const ALONG = [-0.5, -0.25, 0, 0.25, 0.5];
const BROAD = [0.1, 0.85, 1, 0.85, 0.1];
/** One steers for a point so many tiles before one's bow, and looks round so many times a second. */
const AHEAD = 1.2;
const LOOKS = 0.25;
/** A change of lane is made in about so many seconds. */
const SHIFTS = 1.5;
/** Tiles behind another at which one goes just as fast, and what is made of each tile more, in tiles a second. */
const KEEPS = 1;
const EASES = 0.3;
/** Whoever is farther off than that, in tiles, needs no heed: before one's bow, and coming towards one. */
const SEES = 5;
const MEETS = 14;
/** Tiles up and down the river that two need for passing each other. */
const PASSES = 1.5;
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
      needs: boat.breadth / 2,
      lane: 0,
      most: Number.POSITIVE_INFINITY,
      close: false,
      waits: null,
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
   * On up or down the river. `through`: how fast she would go through the water, `byHand`: with oars or paddles.
   * Whoever comes down by hand takes them in beside another, and the stream bears her past.
   */
  keepsOn(v: Vessel, through: number, byHand: boolean, dt: number): void {
    const { boat, helm, bound } = v;
    const { fair, level, town } = this;
    if (town.seconds - v.looked >= LOOKS || v.looked < 0) this.looksRound(v);
    const y = boat.y + bound * (AHEAD + boat.length / 2);
    const lane = this.laneAt(v, y);
    v.lane = boat.skips > 0 ? lane : v.lane + (lane - v.lane) * (1 - Math.exp(-dt / SHIFTS));
    const point = fair.point(y, v.lane, level);
    helm.x = point.x;
    helm.y = y;
    helm.berth = null;
    this.carries(v);
    const stream = Math.hypot(helm.streamX, helm.streamY);
    const rests = byHand && bound < 0 && v.close;
    helm.through = rests ? 0 : Math.max(0, Math.min(through, v.most + bound * stream));
    helm.driven = byHand && helm.through > 0.02;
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

  /** Tiles beside the middle of the river on which a boat goes at a row: on her right, and no nearer to the other side than need be. */
  laneAt(v: Vessel, y: number): number {
    const { bound, boat } = v;
    const half = bound > 0 ? v.needs : boat.breadth / 2;
    const { lo, hi } = this.room(y, half, boat.length, v, ROOM);
    if (lo > hi) return (lo + hi) / 2;
    // To her left a ship should find room as well, wherever there is any.
    const other = BROADEST + APART;
    const wanted = bound > 0 ? Math.min(-LANE, hi - other) : Math.max(LANE, lo + other);
    return Math.max(lo, Math.min(hi, wanted));
  }

  /** Where at a row the middle of a hull has room that needs `half` to each side: between the sides of the channel and all who lie there. */
  private room(y: number, half: number, length: number, but: Vessel | null, out: Room): Room {
    const { fair, level, vessels } = this;
    const { west, east } = fair.at(y, level, REACH);
    out.lo = -west + half + SPARE;
    out.hi = east - half - SPARE;
    for (const o of vessels) {
      if (o === but || o.bound !== 0 || o.crosses || o.away || !this.knows(o)) continue;
      const { boat } = o;
      if (Math.abs(boat.y - y) > (boat.length + length) / 2 + LANE * 2 * (1 / ROUND)) continue;
      const [c, s] = [Math.cos(boat.heading) * boat.length, Math.sin(boat.heading) * boat.length];
      const atWest = fair.beside(boat.x, boat.y, level) < 0;
      for (let k = 0; k < ALONG.length; k++) {
        const py = boat.y + s * ALONG[k];
        const aside = fair.beside(boat.x + c * ALONG[k], py, level);
        const far = Math.max(0, Math.abs(y - py) - length * 0.3);
        const clear = (BROAD[k] * boat.breadth) / 2 + half + APART - ROUND * far;
        if (atWest) out.lo = Math.max(out.lo, aside + clear);
        else out.hi = Math.min(out.hi, aside - clear);
      }
    }
    return out;
  }

  /** The breadth that hulls have side by side at a row and a little up and down the river from it. */
  private breadthAt(y: number, but: Vessel): number {
    let least = Number.POSITIVE_INFINITY;
    for (let d = -PASSES; d <= PASSES; d += PASSES / 2) {
      const { lo, hi } = this.room(y + d, 0, 0, but, ROOM);
      least = Math.min(least, hi - lo);
    }
    return least;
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
      if (bound > 0 && this.letsPass(v, o)) most = Math.min(most, 0);
    }
    v.most = most;
    v.close = close;
  }

  /** Whether one that comes down the river has not yet passed another. */
  private comes(o: Vessel, v: Vessel): boolean {
    if (o.bound >= 0 || o.away || !this.knows(o)) return false;
    return o.boat.y > v.boat.y - (o.boat.length + v.boat.length) / 2 - SPARE;
  }

  /** Whether she who goes up waits here until the other has come down, because they would meet where only one has room. */
  private letsPass(v: Vessel, o: Vessel): boolean {
    if (v.waits === o) return true;
    if (!this.comes(o, v)) return false;
    const far = o.boat.y - v.boat.y;
    if (far < 0 || far > MEETS) return false;
    const [up, down] = [Math.max(v.boat.speed, SLOWEST), Math.max(o.boat.speed, SLOWEST)];
    const needs = v.boat.breadth + o.boat.breadth + APART - SPARE;
    if (this.breadthAt(v.boat.y + (far * up) / (up + down), v) >= needs) return false;
    // Where she is there has to be room for both; else she had better go on until there is.
    if (this.breadthAt(v.boat.y, v) < needs) return false;
    v.waits = o;
    return true;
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

/** How fast a boat's crew drives her through the water when they take it easily and the stream is against her. */
export function against(boat: Being, stream: number): number {
  const { pace } = boat.kind;
  return Math.max(pace, Math.min(pace * 1.3, stream + 0.12));
}

/** Tiles to each side of her middle line that a boat needs when her crew drives her by hand. */
export const reachOf = (boat: Being): number => Math.max(boat.breadth / 2, hullOf(boat.kind).reach);
