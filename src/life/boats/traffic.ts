// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the boats of one river keep out of one another's way. Each keeps to its right: whoever goes up the river stays
// near its west bank, where the stream is weaker, and whoever comes down stays in the east. They go round a hull that
// lies at the bank, no faster than the one before them, and take their oars in where they pass close to another. Where
// the river is too narrow for two, the one that goes up waits: the one whom the stream carries cannot. So she only goes
// on from one place where two can pass to the next if she is there before the other. The yard of a sail reaches out
// farther than the hull under it: it is kept clear of other ships and of the trees on the bank, but passes over small
// boats. That boats kept to one side is a guess; no rule of the kind has come down to us.
import { Feature } from '../../core/types';
import type { Being } from '../being';
import { hullOf, largeBoat } from '../kinds/boats';
import { mps } from '../kinds/kind';
import type { Helm } from '../steps';
import type { Town } from '../town';
import { turnBetween } from '../walk';
import type { Berth } from './berth';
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
  /** And the berth for which she makes there: whoever waits already keeps to the lane on which he passes it. */
  lands: Berth | null;
  /** But those go on who will be past before she has come over to their side: for them she did not wait either. */
  readonly lets: Vessel[];
  /** She makes ready beside the bank to go on up the river: whoever comes up behind her waits, the others go round her. */
  readies: boolean;
  /** The rows through which a small boat goes just now, over the river or along a bank: others of her kind wait until she is through. */
  readonly sweeps: { from: number; to: number };
  /** She is beyond the edge of the map, and in nobody's way. */
  away: boolean;
  /** Her crew rows or paddles just now. */
  strokes: boolean;
  /** Tiles to each side of her middle line that she needs: up to the blades of her oars, if she has any out. */
  needs: number;
  /** Tiles to each side that her yards need, high above the water; and how far before her middle her mast stands. */
  aloft: number;
  readonly mast: number;
  /** Tiles to the east of the middle of the river on which she keeps, across the stream; and on which she should. */
  lane: number;
  keepsTo: number;
  /** What she makes over the ground when nobody is in her way, in tiles a second. */
  goes: number;
  /** The most that she may make over the ground, for those before her; and whether one is close beside her. */
  most: number;
  close: boolean;
  /** The stream has borne her off her lane, or she has to change it: her crew sees to that. */
  strays: boolean;
  /** Somebody is before her, not far to the side of her lane: then she does not just drift. */
  heeds: boolean;
  /** Whom she lets through a narrow place, and the row at which she waits for that. */
  waits: Vessel | null;
  waitsAt: number;
  /** The farthest row at which she would wait for anybody who comes, for those behind her. */
  holds: number;
  /** When she looked round last, and far ahead, in seconds of the town. */
  looked: number;
  lookedFar: number;
}

/**
 * Between which bounds the middle of a hull has room at one row, in tiles to the east of the middle of the river; and
 * between which her yards are clear of trees and ships as well. Where the river is too narrow for that they are not.
 */
interface Room {
  lo: number;
  hi: number;
  yardLo: number;
  yardHi: number;
}

/** Tiles beside the middle of the river on which a boat keeps, if there is room; and the broadest hull that may come towards her. */
const LANE = 0.65;
const BROADEST = 0.78;
/** Tiles that are left free between two hulls; and those within which another counts as close, or between a yard and what stands beside it. */
const APART = 0.2;
const SPARE = 0.05;
/** Longer than that it is a ship, and a yard does not pass over it as it does over a small boat, whose men are lower. */
const SHIP = 2;
/** The branches of a tree reach so many tiles from the middle of the tile on which it stands: the middling one of all kinds. */
const CROWN = 0.95;
/** Two that are under way are not so exactly on their lanes: for passing they need so much more. */
const WAVERS = 0.25;
/**
 * Round a hull at the bank one steers in good time: so many tiles aside for each length of one's own along the river;
 * and back sooner. Whoever waits before it stays at her own bank as long, and goes round it slowly.
 */
const ROUND = 0.36;
const BACK = 0.3;
/** In a bend a hull still points where the river ran so many tiles before. */
const LATE = 0.6;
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
/**
 * A hull that only drifts goes where the water goes, and no rudder turns her out of that. Off her lane by more tiles
 * than the first, and near the side of the channel by less, her crew gives her way until it is less than the second: so
 * many tiles a second, with oars; and with poles while another is close beside her. They have it on her in good time,
 * too, when somebody is so many tiles before her and no more than so many to the side of her way.
 */
const [ASTRAY, TRUE] = [0.2, 0.06];
const STEERS = { oars: 0.2, poles: 0.13 } as const;
const HEEDS = { ahead: 6, aside: 0.5 } as const;
/**
 * And she points her bow at most so far out of the stream, in radians. Whoever is broadside on it has no way on that
 * would take her across, and lies in everybody's way; aslant she gets over while the water bears her along.
 */
const LEANS = 0.7;
const DRIVEN = 0.03;
/**
 * Whoever gets on more slowly than that against the stream, or waits in it, steers for no point: she holds her bow into
 * the stream, and so far aslant that the water sets her over to her lane in about so many seconds, but no farther. And
 * for all that she falls back her crew puts on so many times more.
 */
const BREASTS = { below: 0.08, seconds: 4.5, leans: 0.4, slips: 3 } as const;
/**
 * So many times the seconds in which she gathers way pass before she has answered to that and to her rudder: she looks
 * so much farther ahead, in such steps.
 */
const LEADS = 0.5;
const ROWS = 0.8;
/** So much faster than she should go, in tiles a second, she is slowed down by hand; and so much of her pace that takes from her in a second. */
const SLOWER = 0.02;
const BRAKES = mps(0.045);
/** Tiles behind another at which one goes just as fast, and what is made of each tile more, in tiles a second. */
const KEEPS = 1;
const EASES = 0.3;
/** Whoever is farther off than that before one's bow, in tiles, needs no heed. */
const SEES = 9;
/**
 * She who goes up looks so many tiles ahead for whoever comes, once in so many seconds, and goes through the lanes of
 * both in such steps. Hulls are long and follow their lanes about a tile late: for passing each other at a place they
 * need room from so many steps before it to so many beyond it.
 */
const MEETS = 60;
const FAR = 1;
const STEP = 0.75;
const HERS = [-2, 1] as const;
const ITS = [-2, 3] as const;
/** She has to be at a place so many seconds before the other, and may turn out slower than reckoned by such a share. */
const SOONER = 6;
const SLACKENS = 0.85;
/** Tiles more up and down the river in which they may meet. */
const DOUBTS = 1;
/** Tiles between a boat that crosses and one that comes along; and the least pace at which that one is reckoned. */
const CLEAR = 0.4;
/** After so much of the time that it takes to go over the river her bow is on the other side, and her stern has left the first. */
const [ENTERS, LEAVES_IT] = [0.25, 0.65];
/** A small boat needs so many tiles more up and down the river than the rows between which her middle goes. */
const SWEEPS = 0.5;
/** Whoever lies at the bank is not pushed out into the river while somebody comes past who is nearer than that, in tiles. */
const PASSES = 5;
const MOVED = 0.02;
/**
 * Where two hulls touch all the same they rub along each other, and hands and poles push them off: by so many tiles a
 * second for each tile that they are in each other's way, and at most by so many. Pushed at one end she turns as well.
 */
const FENDS = { each: 4, most: 0.3, turns: 3 } as const;
const SLOWEST = 0.05;

export class Traffic {
  readonly fair: Fairway;
  readonly vessels: Vessel[] = [];
  /** Tiles from the middle of the broadest sail on this river to the end of its yard; and beside its middle a ship keeps so far. */
  readonly widest: number;
  private readonly lane: number;
  /** For each row of the map the tree nearest to the river on its west and on its east side, as the x of its middle. */
  private readonly trees: { readonly west: Float32Array; readonly east: Float32Array };
  private treesRev = -1;

  constructor(private readonly town: Town) {
    const { map } = town.state;
    this.fair = new Fairway(map);
    this.widest = hullOf({ name: largeBoat(town.age) }).yard;
    this.lane = Math.max(LANE, (this.widest + BROADEST / 2 + APART) / 2);
    this.trees = { west: new Float32Array(map.h), east: new Float32Array(map.h) };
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
      points: null,
    };
    const vessel: Vessel = {
      boat,
      helm,
      bound: 0,
      crosses: false,
      lands: null,
      lets: [],
      readies: false,
      sweeps: { from: Number.POSITIVE_INFINITY, to: Number.NEGATIVE_INFINITY },
      away: false,
      strokes: false,
      needs: boat.breadth / 2,
      aloft: boat.breadth / 2,
      mast: hullOf(boat.kind).mast,
      lane: 0,
      keepsTo: 0,
      goes: SLOWEST,
      most: Number.POSITIVE_INFINITY,
      close: false,
      strays: false,
      heeds: false,
      waits: null,
      waitsAt: 0,
      holds: Number.POSITIVE_INFINITY,
      looked: -1,
      lookedFar: -1,
    };
    this.vessels.push(vessel);
    return vessel;
  }

  /** Whether a boat is still there. */
  private knows({ boat }: Vessel): boolean {
    return !boat.gone && this.town.being(boat.who) === boat;
  }

  /** Notes the rows through which a small boat goes now; without any she keeps still. */
  sweeps({ sweeps }: Vessel, a = Number.NaN, b = a): void {
    const still = Number.isNaN(a);
    sweeps.from = still ? Number.POSITIVE_INFINITY : Math.min(a, b) - SWEEPS;
    sweeps.to = still ? Number.NEGATIVE_INFINITY : Math.max(a, b) + SWEEPS;
  }

  /** Whether another small boat goes through the rows between two just now. */
  isSwept(v: Vessel, a: number, b: number): boolean {
    const [from, to] = [Math.min(a, b) - SWEEPS, Math.max(a, b) + SWEEPS];
    return this.vessels.some(
      (o) => o !== v && !o.away && o.sweeps.from < to && o.sweeps.to > from && this.knows(o),
    );
  }

  /** How the water runs where a boat is. */
  carries({ boat, helm }: Vessel): void {
    const { fair, level } = this;
    helm.points = null;
    const pace = fair.stream(boat.x, boat.y, level);
    const { down } = fair.at(boat.y, level, REACH);
    helm.streamX = pace * Math.cos(down);
    helm.streamY = pace * Math.sin(down);
  }

  /** Poles and ropes bring a boat to a point and hold her there, turned so, while the stream runs past her. */
  holds(v: Vessel, x: number, y: number, heading: number): Helm {
    this.carries(v);
    const { helm } = v;
    helm.x = x;
    helm.y = y;
    helm.berth = heading;
    helm.through = 0;
    helm.act = 'stand';
    helm.driven = false;
    return helm;
  }

  /**
   * On up or down the river. `through`: how fast she would go through the water, `byHand`: with oars or paddles,
   * `most`: no faster than that over the ground. Whoever comes down takes them in beside another, and the stream bears
   * her past.
   */
  keepsOn(v: Vessel, through: number, byHand: boolean, dt: number, most = Number.POSITIVE_INFINITY): void {
    const { boat, helm, bound } = v;
    const { fair, level, town } = this;
    const slow = Math.max(NEARER, Math.min(1, boat.speed / STEERAGE));
    const y = boat.y + bound * (AHEAD + boat.length * LONGER) * slow;
    if (town.seconds - v.looked >= LOOKS || v.looked < 0) {
      this.looksRound(v);
      // Whoever comes to a stop for another lets her have the way round what lies ahead.
      const ahead = y + bound * boat.speed * boat.kind.ease * LEADS;
      v.keepsTo =
        v.waits && v.waitsAt < ahead
          ? this.laneAt(v, boat.y, v.waitsAt, true)
          : this.laneAt(v, boat.y, ahead);
    }
    const shifts = boat.skips > 0 ? 1 : 1 - Math.exp(-dt / SHIFTS);
    v.lane += (v.keepsTo - v.lane) * shifts;
    const beside = fair.beside(boat.x, boat.y, level);
    const off = v.lane - beside;
    const { west, east } = fair.at(boat.y, level, REACH);
    const spare = (off < 0 ? east - v.lane : v.lane + west) - boat.breadth / 2;
    if (Math.abs(off) > Math.max(2 * TRUE, Math.min(ASTRAY, spare))) v.strays = true;
    else if (Math.abs(off) < TRUE) v.strays = false;
    this.carries(v);
    const stream = Math.hypot(helm.streamX, helm.streamY);
    v.goes = Math.max(SLOWEST, through - bound * stream);
    const drifts = bound < 0 && (v.close || !byHand);
    const steers = drifts && (v.strays || v.heeds);
    const aims = drifts && !steers ? beside : v.lane + MENDS * Math.max(-ASIDE, Math.min(ASIDE, off));
    helm.x = fair.point(y, aims, level).x;
    helm.y = y;
    helm.berth = null;
    const may = Math.min(v.most, most);
    if (bound < 0) leansAtMost(v);
    const falls = bound > 0 ? Math.max(0, may - breasts(v, stream, aims - beside)) : 0;
    const wanted = !drifts
      ? through
      : steers
        ? v.close
          ? STEERS.poles
          : STEERS.oars
        : v.close
          ? 0
          : through;
    const back = may < Number.POSITIVE_INFINITY ? falls * BREASTS.slips : 0;
    helm.through = Math.max(0, Math.min(wanted, may + bound * stream + back));
    v.strokes = (byHand || steers) && helm.through > 0.02 && !(bound < 0 && v.close);
    // Under sail too there are poles on board, and the bed is near.
    const slows = may < Number.POSITIVE_INFINITY && helm.through < boat.through - SLOWER;
    helm.driven = v.strokes || steers || slows;
    this.fends(v, dt);
  }

  /** Pushes a boat that is under way off all others that she touches. */
  fends(v: Vessel, dt: number): void {
    const { boat } = v;
    for (const o of this.vessels) {
      if (o === v || o.away || !this.knows(o)) continue;
      const both = (boat.length + o.boat.length) / 2;
      if (Math.abs(o.boat.y - boat.y) > both || Math.abs(o.boat.x - boat.x) > both) continue;
      touches(boat, o.boat);
      if (TOUCH.deep <= 0) continue;
      const push = boat.skips > 0 ? TOUCH.deep : Math.min(FENDS.most, TOUCH.deep * FENDS.each) * dt;
      boat.x += TOUCH.x * push;
      boat.y += TOUCH.y * push;
      const turns = Math.cos(boat.heading) * TOUCH.y - Math.sin(boat.heading) * TOUCH.x;
      boat.heading += (turns * TOUCH.at * push * FENDS.turns) / boat.length;
    }
  }

  /**
   * Keeps a boat in her berth. That goes with the water's edge, and where the bed is flat a few inches less in the river
   * are half a tile; but nobody pushes her out before the bow of one who comes past.
   */
  lies(v: Vessel, { x, y, heading }: Berth): Helm {
    const { boat, helm } = v;
    const moves = helm.berth === null || Math.hypot(helm.x - x, helm.y - y) > MOVED;
    if (moves && helm.berth !== null && this.isPassed(boat)) return this.holds(v, helm.x, helm.y, helm.berth);
    return this.holds(v, x, y, heading);
  }

  /** Puts a boat into her berth, for the opening of a town. */
  putInBerth(v: Vessel, { x, y, heading }: Berth): void {
    const { boat } = v;
    boat.x = x;
    boat.y = y;
    boat.heading = heading;
    this.holds(v, x, y, heading);
  }

  /** Whether somebody is just going past a boat that lies at the bank, or soon will. */
  private isPassed(boat: Being): boolean {
    for (const o of this.vessels) {
      if (o.bound === 0 || o.away || !this.knows(o)) continue;
      const before = (boat.y - o.boat.y) * o.bound;
      const both = (boat.length + o.boat.length) / 2;
      if (before > -both && before < both + PASSES) return true;
    }
    return false;
  }

  /** Puts a boat into her lane at a row, for the opening of a town and for whoever comes in over its edge. */
  putInLane(v: Vessel, y: number, bound: 1 | -1): void {
    const { boat } = v;
    v.bound = bound;
    // She has long seen whoever lies before her.
    v.lane = this.laneAt(v, y, y + bound * boat.length * 2);
    const { x } = this.fair.point(y, v.lane, this.level);
    boat.x = x;
    boat.y = y;
    boat.heading = this.fair.at(y, this.level, REACH).down + (bound > 0 ? Math.PI : 0);
    // Whatever way she had on, she had it on another course.
    boat.through = 0;
    boat.turning = 0;
    boat.driftX = 0;
    boat.driftY = 0;
  }

  /**
   * Tiles beside the middle of the river on which a boat goes, from one row to another: on her right, and no nearer to
   * the other side than need be. `waits`: she comes to a stop there for another.
   */
  laneAt(v: Vessel, y: number, to = y, waits = false): number {
    const { bound, boat } = v;
    const half = bound > 0 ? v.needs : boat.breadth / 2;
    let { lo, hi, yardLo, yardHi } = this.room(y, half, v, ROOM, waits);
    for (let far = ROWS; far <= Math.abs(to - y); far += ROWS) {
      this.room(y + bound * far, half, v, ROOM, waits);
      // What lies nearer goes before what lies farther off.
      if (ROOM.lo <= hi) lo = Math.max(lo, ROOM.lo);
      if (ROOM.hi >= lo) hi = Math.min(hi, ROOM.hi);
      if (ROOM.yardLo <= yardHi) yardLo = Math.max(yardLo, ROOM.yardLo);
      if (ROOM.yardHi >= yardLo) yardHi = Math.min(yardHi, ROOM.yardHi);
    }
    if (lo > hi) return (lo + hi) / 2;
    // To her left a ship should find room as well, wherever there is any: with her yards, if it is she who sails. Over a
    // small boat they pass.
    const isShip = boat.length > SHIP;
    const yards = bound > 0 ? v.aloft - half + BROADEST : isShip ? this.widest + BROADEST / 2 : 0;
    const other = Math.max(BROADEST + APART, yards + SPARE);
    const lane = isShip ? this.lane : LANE;
    const wanted = bound > 0 ? Math.min(-lane, hi - other) : Math.max(lane, lo + other);
    const clear = yardLo > yardHi ? (yardLo + yardHi) / 2 : Math.max(yardLo, Math.min(yardHi, wanted));
    return Math.max(lo, Math.min(hi, clear));
  }

  /**
   * Tiles beside the middle of the river on which a small boat keeps that goes along one of the banks, -1 the west and
   * 1 the east: as near to it as the water bears her, and round all who lie there.
   */
  laneBeside(v: Vessel, side: -1 | 1, y: number): number {
    const { lo, hi } = this.room(y, v.boat.breadth / 2, v, ROOM);
    if (lo > hi) return (lo + hi) / 2;
    return side < 0 ? lo : hi;
  }

  /** Where at a row the middle of a boat has room that needs `half` to each side: between the sides of the channel and all who lie there. */
  private room(y: number, half: number, v: Vessel, out: Room, waits = false): Room {
    const { fair, level, vessels } = this;
    const { west, east } = fair.at(y, level, REACH);
    const { length } = v.boat;
    const round = waits ? BACK : ROUND / length;
    out.lo = -west + half;
    out.hi = east - half;
    out.yardLo = Number.NEGATIVE_INFINITY;
    out.yardHi = Number.POSITIVE_INFINITY;
    if (v.aloft > half) this.clearOfTrees(v, y, out);
    // She is straight and the river is not: at other rows than her middle her hull is nearer to one of the banks.
    const { middle } = REACH;
    const { down } = fair.at(y - v.bound * LATE, level, REACH);
    const slope = Math.cos(down) / Math.sin(down);
    const swings = (row: number): number => {
      const along = Math.max(-length / 2, Math.min(length / 2, row - y));
      return fair.beside(middle + slope * along, y + along, level);
    };
    for (const o of vessels) {
      if (o === v || o.away) continue;
      const { boat } = o;
      const at = bars(o, v) ? o.lands : o.bound === 0 ? boat : null;
      if (!at || !this.knows(o)) continue;
      if (Math.abs(at.y - y) > (boat.length + length) / 2 + (LANE * 2) / round) continue;
      const [c, s] = [Math.cos(at.heading) * boat.length, Math.sin(at.heading) * boat.length];
      const atWest = fair.beside(at.x, at.y, level) < 0;
      const isShip = boat.length > SHIP;
      for (let k = 0; k < ALONG.length; k++) {
        const py = at.y + s * ALONG[k];
        const aside = fair.beside(at.x + c * ALONG[k], py, level);
        const far = Math.max(0, Math.abs(y - py) - length * 0.3);
        const passed = v.bound * (y - py) > 0;
        const taper = (passed ? BACK : round) * far;
        const broad = (BROAD[k] * boat.breadth) / 2;
        const swing = swings(py);
        const clear = broad + half + APART - taper;
        if (atWest) out.lo = Math.max(out.lo, aside + clear - swing);
        else out.hi = Math.min(out.hi, aside - clear - swing);
        if (!isShip) continue;
        // Her yards beside the other's hull, and beside its yards where its mast stands.
        const yards = (k === 2 || k === 3 ? Math.max(broad, o.aloft) : broad) + v.aloft + SPARE - taper;
        if (atWest) out.yardLo = Math.max(out.yardLo, aside + yards - swing);
        else out.yardHi = Math.min(out.yardHi, aside - yards - swing);
      }
    }
    return out;
  }

  /** Keeps the ends of her yards out of the trees beside the river, as far as its middle leaves room for that. */
  private clearOfTrees(v: Vessel, y: number, out: Room): void {
    const { fair, level } = this;
    const { west, east } = this.treesBeside();
    const at = y + v.bound * v.mast;
    const last = Math.min(west.length - 1, Math.floor(at + CROWN));
    for (let j = Math.max(0, Math.floor(at - CROWN)); j <= last; j++) {
      const dy = j + 0.5 - at;
      if (Math.abs(dy) >= CROWN) continue;
      const reach = Math.sqrt(CROWN * CROWN - dy * dy) + v.aloft + SPARE;
      out.yardLo = Math.max(out.yardLo, Math.min(0, fair.beside((west[j] as number) + reach, at, level)));
      out.yardHi = Math.min(out.yardHi, Math.max(0, fair.beside((east[j] as number) - reach, at, level)));
    }
  }

  private treesBeside(): { readonly west: Float32Array; readonly east: Float32Array } {
    const { trees, fair, level } = this;
    const { map } = this.town.state;
    if (this.treesRev === map.rev) return trees;
    this.treesRev = map.rev;
    const { w, h, feature } = map;
    for (let j = 0; j < h; j++) {
      const { middle } = fair.at(j + 0.5, level, REACH);
      let [west, east] = [-w, 2 * w];
      for (let i = 0; i < w; i++) {
        if (feature[j * w + i] !== Feature.Trees) continue;
        if (i + 0.5 < middle) west = i + 0.5;
        else east = Math.min(east, i + 0.5);
      }
      trees.west[j] = west;
      trees.east[j] = east;
    }
    return trees;
  }

  /** Whether a mast would stand among the branches of a tree, or a yard on it that reaches so far out to each side. */
  isUnderTree(x: number, y: number, heading: number, aloft: number): boolean {
    const { w, h, feature } = this.town.state.map;
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const most = aloft + CROWN;
    for (let j = Math.max(0, Math.floor(y - most)); j <= Math.min(h - 1, Math.floor(y + most)); j++)
      for (let i = Math.max(0, Math.floor(x - most)); i <= Math.min(w - 1, Math.floor(x + most)); i++) {
        if (feature[j * w + i] !== Feature.Trees) continue;
        const [dx, dy] = [i + 0.5 - x, j + 0.5 - y];
        const beyond = Math.max(0, Math.abs(dy * c - dx * s) - aloft);
        if (Math.hypot(dx * c + dy * s, beyond) < CROWN) return true;
      }
    return false;
  }

  /** What there is to heed: who is before her, who comes towards her, and who is close beside her. */
  private looksRound(v: Vessel): void {
    const { boat, bound } = v;
    v.looked = this.town.seconds;
    let most = Number.POSITIVE_INFINITY;
    let close = false;
    let heeds = false;
    const mine = this.fair.beside(boat.x, boat.y, this.level);
    if (bound > 0 && (v.looked - v.lookedFar >= FAR || v.lookedFar < 0)) this.looksFar(v);
    if (v.waits) most = paceBefore(v.waitsAt - boat.y);
    for (const o of this.vessels) {
      if (o === v || o.away || !this.knows(o)) continue;
      const far = bound * (o.boat.y - boat.y);
      const both = (boat.length + o.boat.length) / 2;
      const gap = far - both;
      if (gap < 1.2 && far > -both - 0.2) {
        const aside = Math.abs(this.fair.beside(o.boat.x, o.boat.y, this.level) - mine);
        if (aside < v.needs + o.needs + (v.close ? 0.15 : SPARE)) close = true;
      }
      if (far > -both && gap < HEEDS.ahead) {
        const aside = Math.abs(this.fair.beside(o.boat.x, o.boat.y, this.level) - v.lane);
        if (aside < (boat.breadth + o.boat.breadth) / 2 + APART + HEEDS.aside) heeds = true;
      }
      if (far > 0 && gap < SEES) {
        if (bars(o, v)) most = Math.min(most, behind(0, bound * (nearest(o, bound) - boat.y) - both - CLEAR));
        else if (o.bound === bound) most = Math.min(most, behind(o.boat.speed, gap - KEEPS));
      }
    }
    v.most = most;
    v.close = close;
    v.heeds = heeds;
  }

  /** Whether one that comes down the river has not yet passed another. */
  private comes(o: Vessel, v: Vessel): boolean {
    if (o.bound >= 0 || o.away || !this.knows(o)) return false;
    return o.boat.y > v.boat.y - (o.boat.length + v.boat.length) / 2 - SPARE;
  }

  /** For whom she who goes up has to stop, and where: for the one that stops her first. */
  private looksFar(v: Vessel): void {
    v.lookedFar = v.looked;
    const { boat, waits } = v;
    const { y } = boat;
    // No farther than behind one of her own way who may have to wait, and not into the way of one who crosses.
    let reach = Number.POSITIVE_INFINITY;
    for (const o of this.vessels) {
      const far = o.boat.y - y;
      if (o === v || o.away || far <= 0 || !this.knows(o)) continue;
      const both = (boat.length + o.boat.length) / 2;
      if (bars(o, v)) reach = far - both < SEES ? Math.min(reach, nearest(o, 1) - both - CLEAR) : reach;
      else if (o.bound > 0) reach = Math.min(reach, o.holds - both - KEEPS);
    }
    let least = Number.POSITIVE_INFINITY;
    v.waits = null;
    v.holds = Number.POSITIVE_INFINITY;
    for (const o of this.vessels) {
      if (o === v || !this.comes(o, v) || o.boat.y - y > MEETS) continue;
      this.meets(v, o, reach, waits === o ? v.waitsAt : Number.NaN);
      v.holds = Math.min(v.holds, PLAN.holds);
      if (PLAN.stops >= least) continue;
      least = PLAN.stops;
      v.waits = o;
      v.waitsAt = PLAN.stops;
    }
  }

  /**
   * Where she who goes up stops for one that comes down: at the farthest place that she reaches before the other, and
   * where both have room. Nowhere, if they have it wherever they may meet. `reach`: farther up than that she does not
   * get now; `now`: where she already waits, or is about to.
   */
  private meets(v: Vessel, o: Vessel, reach: number, now: number): void {
    const { boat } = v;
    const { y, speed, kind } = boat;
    const yards = o.boat.length > SHIP ? v.aloft + o.aloft + SPARE : 0;
    const needs = Math.max((boat.breadth + o.boat.breadth) / 2 + APART, yards) + WAVERS;
    // The other may come with all her oars, or only drift; and it takes a while until she herself is under way.
    const stream = Math.hypot(o.helm.streamX, o.helm.streamY);
    const quick = Math.max(o.goes, o.boat.speed, o.boat.pace + stream);
    const drifts = Math.max(SLOWEST, stream);
    const late = kind.ease * Math.max(0, 1 - speed / v.goes);
    const pace = v.goes * SLACKENS;
    const far = Math.max(0, o.boat.y - y);
    const soonest = Math.max(0, (far * pace - late * pace * quick) / (pace + quick));
    const latest = (far * v.goes) / (v.goes + drifts);
    const last = Math.ceil((latest + DOUBTS) / STEP) + ITS[1];
    for (let k = HERS[0]; k <= last; k++) {
      const row = y + k * STEP;
      UNDER_WAY[k - HERS[0]] = this.laneAt(v, row);
      WAITING[k - HERS[0]] = this.laneAt(v, row, row, true);
      COMING[k - HERS[0]] = this.laneAt(o, row);
    }
    // Wherever they may meet under way.
    let free = Number.POSITIVE_INFINITY;
    const from = Math.max(0, Math.floor((soonest - DOUBTS) / STEP));
    for (let k = from; k * STEP <= latest + DOUBTS; k++)
      free = Math.min(free, y + k * STEP > reach ? 0 : between(UNDER_WAY, k));
    let holds = Number.NaN;
    let best = 0;
    if (!Number.isNaN(now)) {
      best = this.laneBetween(v, o, now);
      holds = now;
    }
    for (let k = Math.ceil(stopsIn(speed) / STEP); k <= last - ITS[1]; k++) {
      const row = y + k * STEP;
      if (row > reach || late + (k * STEP) / pace + SOONER > (far - k * STEP) / quick) break;
      const room = between(WAITING, k);
      if (room < needs && room <= best) continue;
      best = Math.min(room, needs);
      holds = row;
    }
    PLAN.holds = Number.isNaN(holds) ? y : holds;
    // Where there is no good place at all she takes the best, if it is better than to go on.
    PLAN.stops = free >= needs || Number.isNaN(holds) || free > best ? Number.POSITIVE_INFINITY : holds;
  }

  /** Tiles between the lanes of two at a row where she who goes up has stopped. */
  private laneBetween(up: Vessel, down: Vessel, y: number): number {
    let hers = Number.NEGATIVE_INFINITY;
    let its = Number.POSITIVE_INFINITY;
    for (let k = HERS[0]; k <= HERS[1]; k++) {
      const row = y + k * STEP;
      hers = Math.max(hers, this.laneAt(up, row, row, true));
    }
    for (let k = ITS[0]; k <= ITS[1]; k++) its = Math.min(its, this.laneAt(down, y + k * STEP));
    return its - hers;
  }

  /**
   * Whether nobody who goes up or down the river, or over it, comes between two rows in the next seconds: then one can
   * cross there. `side`: she goes all the way over, from the west bank (-1) or the east bank (1); then whoever keeps to
   * that side may come as soon as she has left it, and on the other side whoever is there now may have passed by then.
   * `up`: so many seconds count for those who go up the river, if she is longer in their way than in that of the others.
   */
  isClear(v: Vessel, from: number, to: number, most: number, side: Bound = 0, up = most): boolean {
    v.lets.length = 0;
    const isFree = this.vessels.every((o) => {
      if (o === v || o.away || !this.knows(o)) return true;
      const { y, speed, length } = o.boat;
      const { bound } = o;
      const seconds = bound > 0 ? up : most;
      const room = length / 2 + CLEAR;
      if (bound === 0) return !o.crosses || y > to + room || y < from - room;
      // Whoever comes along behind her sees that she crosses, and waits.
      if (bound === v.bound && (v.boat.y - y) * bound > 0) return true;
      const pace = Math.max(speed, SLOWEST);
      const comes = ((bound > 0 ? from - y : y - to) - room) / pace;
      const goes = ((bound > 0 ? to - y : y - from) + room) / pace;
      // Up the river they keep to the west.
      const near = side === -bound;
      const enters = side === 0 || near ? 0 : seconds * ENTERS;
      const leaves = side !== 0 && near ? seconds * LEAVES_IT : seconds;
      if (comes > leaves) return true;
      if (goes < enters) v.lets.push(o);
      return goes < enters;
    });
    if (!isFree) v.lets.length = 0;
    return isFree;
  }
}

/** Whether one boat has to wait for another who is before her, and may not go round her. */
const bars = (o: Vessel, v: Vessel): boolean =>
  (o.crosses && !o.lets.includes(v)) || (o.readies && v.bound > 0);

/** The row nearest to whoever comes along the river to which the middle of a boat gets that goes over it: the stream bears her down. */
const nearest = ({ boat, sweeps }: Vessel, bound: Bound): number =>
  bound > 0 ? Math.min(boat.y, sweeps.from + SWEEPS) : Math.max(boat.y, sweeps.to - SWEEPS);

const REACH: Reach = { middle: 0, west: 0, east: 0, down: 0, wide: 1 };
const ROOM: Room = { lo: 0, hi: 0, yardLo: 0, yardHi: 0 };
/** Where she stops for one that comes, if she does; and where she would. */
const PLAN = { stops: 0, holds: 0 };
/** The lanes of two that meet, step by step up the river: hers under way, hers where she waits, and the other's. */
const UNDER_WAY: number[] = [];
const WAITING: number[] = [];
const COMING: number[] = [];

/** Tiles between the lanes of two that meet so many steps ahead. */
function between(hers: readonly number[], step: number): number {
  let up = Number.NEGATIVE_INFINITY;
  let down = Number.POSITIVE_INFINITY;
  for (let k = HERS[0]; k <= HERS[1]; k++) up = Math.max(up, hers[step + k - HERS[0]] as number);
  for (let k = ITS[0]; k <= ITS[1]; k++) down = Math.min(down, COMING[step + k - HERS[0]] as number);
  return down - up;
}

/** How deep one hull is in another, the way in which it has to be pushed off, and where along it: its bow is at .5. */
const TOUCH = { deep: 0, x: 0, y: 0, at: 0 };

/** Works out where two hulls touch each other most. */
function touches(a: Being, b: Being): void {
  TOUCH.deep = 0;
  pokes(a, b, false);
  pokes(b, a, true);
}

/** How deep the ends and the sides of one hull are in another. `back`: it is the other that shall be pushed off. */
function pokes(a: Being, b: Being, back: boolean): void {
  const [ca, sa] = [Math.cos(a.heading) * a.length, Math.sin(a.heading) * a.length];
  const [cb, sb] = [Math.cos(b.heading), Math.sin(b.heading)];
  for (let k = 0; k < ALONG.length; k++) {
    const dx = a.x + ca * ALONG[k] - b.x;
    const dy = a.y + sa * ALONG[k] - b.y;
    const along = Math.max(-0.5, Math.min(0.5, (dx * cb + dy * sb) / b.length));
    const x = dx - cb * along * b.length;
    const y = dy - sb * along * b.length;
    const far = Math.hypot(x, y);
    const deep = (BROAD[k] * a.breadth + broadAt(along) * b.breadth) / 2 - far;
    if (deep <= TOUCH.deep || far < 1e-4) continue;
    TOUCH.deep = deep;
    TOUCH.x = (back ? -x : x) / far;
    TOUCH.y = (back ? -y : y) / far;
    TOUCH.at = back ? along : ALONG[k];
  }
}

/** How much of its breadth a hull has at a share of its length from the middle, between the places of `BROAD`. */
function broadAt(along: number): number {
  const at = (along + 0.5) * (BROAD.length - 1);
  const k = Math.min(BROAD.length - 2, Math.floor(at));
  return BROAD[k] + ((BROAD[k + 1] as number) - BROAD[k]) * (at - k);
}

/**
 * Brings the point for which she steers who comes down the river so near to the way on which the water bears her that she
 * need not turn farther out of it. In a bend that is not yet the way of the stream there: a hull turns into it later.
 */
function leansAtMost({ boat, helm }: Vessel): void {
  const drives = Math.max(DRIVEN, boat.through, helm.through * 0.5);
  const dx = helm.x - boat.x;
  const dy = helm.y - boat.y;
  const wants = Math.atan2(dy, dx);
  let way = leaning(wants, helm.streamX, helm.streamY, drives);
  if (Math.hypot(boat.driftX, boat.driftY) > DRIVEN) way = leaning(way, boat.driftX, boat.driftY, drives);
  if (way === wants) return;
  const far = Math.hypot(dx, dy);
  helm.x = boat.x + far * Math.cos(way);
  helm.y = boat.y + far * Math.sin(way);
}

/** The way nearest to that one which she makes good without pointing farther than that out of such a water. */
function leaning(way: number, waterX: number, waterY: number, drives: number): number {
  const most = Math.atan2(drives * Math.sin(LEANS), Math.hypot(waterX, waterY) + drives * Math.cos(LEANS));
  const down = Math.atan2(waterY, waterX);
  const off = turnBetween(down, way);
  return Math.abs(off) <= most ? way : down + Math.sign(off) * most;
}

/**
 * What she makes over the ground, up the river; and if that is little, how she points to come over to her lane, which
 * lies `aside` tiles to the east of her.
 */
function breasts({ boat, helm }: Vessel, stream: number, aside: number): number {
  const up = Math.atan2(-helm.streamY, -helm.streamX);
  const [c, s] = [Math.cos(up), Math.sin(up)];
  const made = boat.driftX * c + boat.driftY * s + boat.through * Math.cos(boat.heading - up);
  if (made > BREASTS.below) return made;
  const over = (aside * s) / BREASTS.seconds / Math.max(DRIVEN, boat.through, stream);
  helm.points =
    up - Math.asin(Math.max(-1, Math.min(1, over / Math.sin(BREASTS.leans))) * Math.sin(BREASTS.leans));
  return made;
}

/** The traffic on the river of a town. */
export const trafficOf = (town: Town): Traffic => town.inCommon(Traffic);

/** Tiles over the ground in which a crew with poles brings its boat to a stop. */
export const stopsIn = (speed: number): number => (speed * speed) / (2 * BRAKES);

/** The most that she may make so many tiles before the place where she stops, in tiles a second. */
export const paceBefore = (tiles: number): number => Math.sqrt(2 * BRAKES * Math.max(0, tiles));

/** The most that one may make behind another who goes so fast, with so many tiles to spare: she may stop at any time. */
const behind = (speed: number, spare: number): number =>
  Math.min(speed + EASES * spare, Math.sqrt(speed * speed + 2 * BRAKES * Math.max(0, spare)));

/** How fast a boat's crew drives her through the water when they take it easily and the stream is against her. */
export function against(boat: Being, stream: number): number {
  const { pace } = boat.kind;
  return Math.max(pace, Math.min(pace * 1.3, stream + 0.12));
}

/** Tiles to each side of her middle line that a boat needs when her crew drives her by hand. */
export const reachOf = (boat: Being): number => Math.max(boat.breadth / 2, hullOf(boat.kind).reach);
