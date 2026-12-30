// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a boat is held at the bank: by one rope from her bow to a stake, up the river and inland of her, so that the
// stream keeps it tight. At a dock and at the landing of a ferry stakes stand ready in the picture. Anywhere else one of
// her crew drives one into the bank with a heavy mallet, and leaves it there for the next. When she goes on he unties
// the rope and takes it on board with him: docs/research/visual/town-boats.md, dock ("Heavy wooden stakes, driven into
// the bank with big wooden mallets, hold the ropes. A man bends to such a peg at the bow"), and
// docs/research/life/ranks.md 5.2, crew. He goes over her bow, or over her side where a plank would lie, wades, and swims
// a stroke or two if the bank falls off steeply there. How far off a stake stands, how long the work takes, and that a
// stake is left where it is are guesses.
import { K } from '../../core/constants';
import type { BuildingId } from '../../core/types';
import { outOf } from '../afloat';
import type { Being } from '../being';
import type { Ids } from '../ids';
import { type Laid, thingAt } from '../laid';
import { G, TRUNK } from '../land';
import { scatter, seedOf } from '../scatter';
import { aboard, ashore, type Deck, type Point, type Row } from '../steps';
import type { Town } from '../town';
import type { BodyRef } from '../types';
import { turnBetween } from '../walk';
import type { Why } from '../whys';
import { deckAt, goesOver, onTheBank, pointOf, seatsOf, sideTo, stemOf } from './crew';
import { trafficOf } from './traffic';

/** Turns of the rope round a stake, or its other end in somebody's hand: on the map, and over the ground. */
export interface End {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Stake extends End {
  /** The building in whose picture it stands; 0: one of a crew has driven it in. */
  readonly of: number;
  /** The ground into which it has been driven. */
  readonly on: number;
  /** Tiles by which it still stands higher than when it has been driven home. */
  out: number;
  readonly thing: Laid | null;
}

/** Buildings whose pictures have stakes for boats. */
const STAKED: readonly BuildingId[] = ['dock', 'ferry'];
/** So high over the ground the rope goes round a stake that a crew has driven in (art/blender/live/laid.py). */
const KNOT = 0.055;
/** Where the player has built on its ground nothing is left of a stake; that water comes over it does it no harm. */
const BUILT: ReadonlySet<number> = new Set([G.Closed, G.Road, G.Canal, G.Dike]);
/** A crew leaves its stakes behind. When there are more than so many, those go that nobody needs and nobody sees. */
const LEFT = 12;
/** Tiles between two stakes; from the trunk of a tree to a stake; and to the way that people take down to the water. */
const APART = 0.3;
const TREE = 0.3;
const LANE = 0.2;

/** Open ground into which one drives a stake; that on which something grows only where there is no other. */
const OPEN: ReadonlySet<number> = new Set([G.Grass, G.Bare, G.Stubble, G.Sand, G.Shelf, G.Parched, G.Trees]);
const TILLED: ReadonlySet<number> = new Set([...OPEN, G.Sown, G.Growing, G.Ripe]);
/** Where there is nothing but trodden ground he drives it in at the brink, so many tiles from the water, where nobody walks. */
const TRODDEN: ReadonlySet<number> = new Set([...TILLED, G.Road]);
const BRINK = 0.45;

/** Length of a rope with which she is made fast, in tiles; and with which she still lies well when the river has moved her. */
const MADE = { least: 0.25, most: 2.2 };
const KEPT = { least: 0.1, most: 2.7 };
/**
 * It leads inland or up the river: so far, in radians, from straight inland towards up the river. Of the stakes that
 * stand ready those are good too that lie farther to one side.
 */
const LEADS = { least: -0.9, most: 1.4 };
const READY = { least: -1.3, most: 1.6 };
/** Where he looks for the place of a new stake: these ways, and so many tiles from the tip of her bow. */
const WAYS = [0.6, 0.3, 0.9, 0, 1.2, -0.3, -0.6, -0.85];
const OFF = [0.55, 0.75, 0.95, 1.2, 1.5, 1.9];
/** Whoever ties up from this day of the year on may still lie there when the river comes. */
const LATE = 285;
/** Water round a stake at which nobody ties a rope to it any more, and at which she is given another one, in tiles. */
const WET = 0.02;
const DROWNED = 0.07;
/** Out of sight under water. */
const GONE = 0.14;
/** Water in which he can still work on his knees; in which he can stand; and tiles that he swims at most to get there. */
const KNEELS_IN = 0.05;
const STANDS_IN = 0.2;
const SWIMS = 0.85;
/** With so few tiles to swim a place is good enough, and he looks no farther. */
const FEW = 0.3;
/** Points that are looked at on the way from her rail to it. */
const PARTS = 8;

/** He kneels so far from a stake: there his hands meet it (art/blender/live/shore.py); on one of these sides of the rope. */
const KNEELS = 0.105;
const SIDES = [0.5, -0.5, 0.67, -0.67, 0.35, -0.35, 1].map((share) => share * Math.PI);
/** Room that he needs there; and so far he keeps from her side. */
const ROOM = 0.08;
const CLEAR = 0.05;
/** He picks up the end of the rope so far behind the bow over which he goes, or beside her rail, in so many seconds. */
const BEHIND = 0.15;
const ASIDE = 0.115;
const PICKS_UP = 1.2;
/** Blows that drive a stake home, how high it stands before the first, and the moment of the act at which the mallet falls. */
const BLOWS = 5;
const STANDS_OUT = 0.035;
const FALLS = 0.7;
const AT_MOST = 9;
/** Seconds that it takes to tie the rope to it, and to untie it. */
const TIES = 4;
const UNTIES = 3;
/** Whoever finds no place for a stake looks again after so many seconds; sooner when the river has moved her so far. */
const LATER = 15;
const ELSEWHERE = 0.6;

/** Where the hands are, in tiles before somebody, to his right and over the ground: with the rope behind him, and with it held. */
const LEADING = { before: -0.036, right: 0.057, high: 0.181 };
const HOLDING = { before: 0.053, right: 0, high: 0.206 };
/** And whoever swims has it on his shoulder, so high over the water. */
const SWIMMING = { before: 0, right: 0.03 };
const AFLOAT = 0.004;

/** The three ropes from the workshop: each is stretched a little, and none so far that it would look like another thing. */
const ROPES = ['mooring-short', 'mooring', 'mooring-long'];
const LONGER = [0.75, 1.5];
/** Of a shorter piece nothing is seen. */
const PIECE = 0.12;

const apart = (a: Pick<End, 'x' | 'y'>, b: Pick<End, 'x' | 'y'>): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The ropes that have been made, from the shortest to the longest. */
export const ropesOf = (ids: Ids): BodyRef[] => ROPES.flatMap((name) => ids.bodyOf(name, 'stand') ?? []);

/** Hangs a rope from one point to another. False: it would be so short that nothing is seen of it. */
export function spans(rope: Laid, ropes: readonly BodyRef[], a: End, b: End): boolean {
  const far = apart(a, b);
  const long = Math.hypot(far, b.z - a.z);
  if (long < PIECE) return false;
  const k = LONGER.filter((most) => long > most).length;
  rope.body = ropes[k] ?? rope.body;
  rope.size = long / rope.body.box[0];
  rope.x = a.x;
  rope.y = a.y;
  rope.z = a.z;
  rope.heading = Math.atan2(b.y - a.y, b.x - a.x);
  rope.pitch = Math.atan2(b.z - a.z, far);
  return true;
}

/** Where he kneels at a stake; the place on her rail over which he gets there, null when he is ashore already; and how far he swims. */
interface Way {
  readonly kneels: Point;
  readonly rail: Deck | null;
  readonly swims: number;
}

/** A stake for her rope, or the place for a new one, and the way to it. */
interface Found extends Way {
  readonly stake: Stake | null;
  readonly at: Point;
}

/** The stakes of a town: those in the pictures of its docks and ferries, and those that crews have left at the banks. */
export class Stakes {
  private readonly driven: Stake[] = [];
  private readonly moorings: Mooring[] = [];

  constructor(private readonly town: Town) {}

  join(mooring: Mooring): void {
    for (let k = this.moorings.length - 1; k >= 0; k--)
      if (this.moorings[k]?.boat.gone) this.moorings.splice(k, 1);
    this.moorings.push(mooring);
  }

  /** Those that stand within so many tiles of a point and to which no other boat is tied. */
  near(at: Pick<End, 'x' | 'y'>, far: number, mooring: Mooring): Stake[] {
    const { town } = this;
    const all = this.driven.filter((stake) => this.stands(stake));
    for (const type of STAKED)
      for (const b of town.buildings(type)) {
        // No plot of them is larger than three tiles.
        if (apart(b, at) > far + 5) continue;
        for (const { x, y, z } of town.places.posts(b))
          all.push({ x, y, z, of: b.id, on: G.Closed, out: 0, thing: null });
      }
    return all.filter((stake) => apart(stake, at) <= far && !this.holdsAnother(stake, mooring));
  }

  /** Whether somebody else's boat is tied to a stake. */
  private holdsAnother(stake: Stake, mooring: Mooring): boolean {
    return this.moorings.some(
      (other) => other !== mooring && !other.boat.gone && other.at !== null && apart(other.at, stake) < 0.01,
    );
  }

  /** Whether it is still there: nobody has pulled down the dock, or built on the bank. */
  stands({ of, on, x, y }: Stake): boolean {
    const { town } = this;
    if (of === 0) {
      const now = town.land.groundAt(x, y);
      return now === on || !BUILT.has(now);
    }
    const b = town.building(of);
    return b !== undefined && town.places.posts(b).some((post) => post.x === x && post.y === y);
  }

  /** Whether another one finds its place at a point. */
  hasRoom(at: Pick<End, 'x' | 'y'>): boolean {
    return this.driven.every((stake) => apart(stake, at) >= APART);
  }

  /** A new one, which has still to be driven home: it leans away from the boat that it shall hold. */
  drives({ x, y }: Point, towards: number): Stake {
    const { town, driven } = this;
    this.tidies();
    const seed = seedOf(town.state.seed, Math.round(x * 100), Math.round(y * 100));
    const thing = thingAt(town.ids, 'post', town.age, x, y, seed, (post) => {
      const deep = Math.max(0, town.land.depthAt(x, y));
      post.z = stake.out;
      post.sunk = deep;
      return deep < GONE && this.stands(stake);
    });
    const stake: Stake = { x, y, z: KNOT, of: 0, on: town.land.groundAt(x, y), out: STANDS_OUT, thing };
    driven.push(stake);
    if (thing) {
      thing.rooted = true;
      thing.heading = towards + (scatter(seed, 2) - 0.5) * 0.5;
      town.laid.push(thing);
    }
    return stake;
  }

  /** Those are pulled out, while nobody looks, that nobody needs any more. */
  private tidies(): void {
    const { town, driven } = this;
    for (let k = 0; k < driven.length; ) {
      const stake = driven[k] as Stake;
      const isUsed = this.moorings.some((other) => other.at === stake);
      const isLeft = driven.length > LEFT && !town.inSight(stake.x, stake.y);
      if (isUsed || (this.stands(stake) && !isLeft)) {
        k++;
        continue;
      }
      driven.splice(k, 1);
      const at = stake.thing ? town.laid.indexOf(stake.thing) : -1;
      if (at >= 0) town.laid.splice(at, 1);
    }
  }
}

export const stakesOf = (town: Town): Stakes => town.inCommon(Stakes);

/** The rope of one boat, and what is done with it. */
export class Mooring {
  /** The stake round which her rope is tied. */
  private stake: Stake | null = null;
  /** Who is at work with it, and at what. */
  private doer: Being | null = null;
  private work: 'ties' | 'loosens' = 'ties';
  /** Who has its other end in his hands; and where he has put it down while he needs both of them. */
  private mate: Being | null = null;
  private put: End | null = null;
  /** The place on her rail over which he goes ashore. */
  private leavesBy: Deck | null = null;
  /** Where she lay when no place has been found for a stake: nobody looks for one again there before that second. */
  private vain: Pick<End, 'x' | 'y'> | null = null;
  private notBefore = 0;
  /** A plank lies over her rail on the side of the bank: nobody climbs over it there. */
  planked = false;
  private readonly ropes: readonly BodyRef[];

  constructor(
    readonly boat: Being,
    /** Points of a way that people take to her, on which nobody drives in a stake. */
    private readonly lane: () => readonly Point[] = () => [],
  ) {
    const { company, seed } = boat;
    const { ids, age } = company.town;
    stakesOf(company.town).join(this);
    this.ropes = ropesOf(ids);
    const rope = thingAt(ids, ROPES[0] as string, age, boat.x, boat.y, seed, (thing) => this.hangs(thing));
    if (!rope) return;
    // Where it sags as far as the ground the ground hides it.
    rope.rooted = true;
    company.laid.push(rope);
  }

  private get town(): Town {
    return this.boat.company.town;
  }

  /** The stake to which she is tied; null when she is not. */
  get at(): Stake | null {
    return this.stake;
  }

  /** Her rope holds her. */
  get holds(): boolean {
    return this.stake !== null && stakesOf(this.town).stands(this.stake);
  }

  /** Nothing holds her any more, and nobody is at work with her rope. */
  get isLoose(): boolean {
    return !this.holds && (this.doer === null || this.doer.gone);
  }

  /** What somebody does with it, as the player reads it: he makes her fast, or drives in the stake for that, or unties her. */
  does(me: Being): 'ties' | 'loosens' | 'chisel' | '' {
    if (this.doer !== me) return '';
    return me.actName === 'chisel' ? 'chisel' : this.work;
  }

  /**
   * What has to be done with her rope. `leaves`: she wants to set out; `sleeps`: by night she is tied up when she has only
   * just come, and else nobody gets up for that.
   */
  wants(leaves: boolean, sleeps: boolean): 'ties' | 'loosens' | '' {
    if (seatsOf(this.boat, 'tie').length === 0) return '';
    if (this.holds) return leaves || (!sleeps && !this.isSound) ? 'loosens' : '';
    if (leaves) return '';
    return !this.isInVain || (!sleeps && this.town.seconds >= this.notBefore) ? 'ties' : '';
  }

  /** Here somebody has looked for a place for a stake already, and found none. */
  get isInVain(): boolean {
    return this.vain !== null && apart(this.vain, this.boat) < ELSEWHERE;
  }

  /** Whether her rope is still long enough, and its stake clear of the water and of her. */
  private get isSound(): boolean {
    const { stake } = this;
    return stake !== null && this.reaches(stake, this.tie, KEPT, DROWNED, 0);
  }

  // ---------------------------------------------------------------- where it goes

  /** Where it is made fast on board. */
  private get tie(): End {
    const [seat] = seatsOf(this.boat, 'tie');
    return pointOf(this.boat, seat ?? stemOf(this.boat));
  }

  /** Its other end: at the stake, in somebody's hand, or where he has put it down. Null: the whole of it is on board. */
  private get end(): End | null {
    const { stake, mate, put, boat } = this;
    if (stake) {
      if (!this.holds) return null;
      return { ...stake, z: stake.z + stake.out - Math.max(0, this.town.land.depthAt(stake.x, stake.y)) };
    }
    if (!mate || mate.gone || mate.hidden || mate.bearer !== boat) return null;
    if (put) return put;
    const [c, s] = [Math.cos(mate.heading) * mate.scale, Math.sin(mate.heading) * mate.scale];
    const at = ({ before, right }: typeof SWIMMING, z: number): End => ({
      x: mate.x + c * before - s * right,
      y: mate.y + s * before + c * right,
      z,
    });
    if (mate.afloat) return at(SWIMMING, AFLOAT);
    const hands = mate.actName === 'hands-still' ? HOLDING : mate.bearing === 'lead' ? LEADING : null;
    return hands && at(hands, mate.z - mate.sunk + hands.high * mate.scale);
  }

  /** Hangs the rope between its ends, for one look. */
  private hangs(rope: Laid): boolean {
    const { boat, ropes } = this;
    const end = boat.gone || boat.hidden ? null : this.end;
    return end !== null && spans(rope, ropes, this.tie, end);
  }

  // ---------------------------------------------------------------- which stake

  /** On which bank she lies, 1 the east and -1 the west; and the way that leads straight inland there. */
  private inland(tie: End): { bank: -1 | 1; inland: number } {
    const { fair, level } = trafficOf(this.town);
    const bank = fair.beside(tie.x, tie.y, level) < 0 ? -1 : 1;
    return { bank, inland: fair.at(tie.y, level).down + (bank * Math.PI) / 2 };
  }

  /** Whether her rope can go to a point: neither too short nor too long, clear of her hull, and not into the water. */
  private reaches(
    at: Pick<End, 'x' | 'y'>,
    tie: End,
    { least, most }: typeof MADE,
    wet: number,
    clear: number,
  ): boolean {
    const far = apart(at, tie);
    if (far < least || far > most || this.town.land.depthAt(at.x, at.y) > wet) return false;
    const { ahead, side } = onTheBank(this.boat, at);
    return outOf(this.boat, ahead, side) >= clear;
  }

  /** The stake for her rope, or the place for a new one; and the way to it. The less he has to swim the better. */
  private finds(me: Being): Found | null {
    const { town, boat } = this;
    const { day, land } = town;
    const { tie } = this;
    const { bank, inland } = this.inland(tie);
    const stakes = stakesOf(town);
    const fits = (at: Point, { least, most }: typeof LEADS): boolean => {
      if (!this.reaches(at, tie, MADE, WET, KNEELS) || land.soonAt(at.x, at.y) > WET) return false;
      const angle = turnBetween(inland, Math.atan2(at.y - tie.y, at.x - tie.x)) * bank;
      return angle > least && angle < most;
    };
    let best: Found | null = null;
    /** Whether a place is so good that he looks no farther. */
    const does = (at: Point, stake: Stake | null): boolean => {
      const way = this.wayTo(me, at, tie);
      if (way && (!best || way.swims < best.swims)) best = { ...way, at, stake };
      return best !== null && best.swims <= FEW;
    };
    // While the river comes up she comes with it, so the farther up the bank the better.
    const rises = day >= LATE || day < K.riseEnd ? -1 : 1;
    const known = stakes.near(tie, MADE.most, this).filter((stake) => fits(stake, READY));
    known.sort((a, b) => (apart(a, tie) - apart(b, tie)) * rises);
    for (const stake of known) if (does(stake, stake)) return best;
    if (best) return best;
    const tip = pointOf(boat, { ahead: boat.length / 2, side: 0, height: 0 });
    for (const grounds of [OPEN, TILLED, TRODDEN]) {
      for (const way of WAYS)
        for (const far of rises < 0 ? [...OFF].reverse() : OFF) {
          const to = inland + way * bank;
          const at = { x: tip.x + Math.cos(to) * far, y: tip.y + Math.sin(to) * far };
          if (this.isFree(at, grounds) && fits(at, LEADS) && does(at, null)) return best;
        }
      if (best) return best;
    }
    return null;
  }

  /** Whether a stake can be driven in at a point: open and dry ground, nobody there, no tree, and no way over it. */
  private isFree({ x, y }: Point, grounds: ReadonlySet<number>): boolean {
    const { town } = this;
    const { land } = town;
    if (!town.dry(x, y) || !grounds.has(land.groundAt(x, y)) || isAtTree(land, x, y, TREE)) return false;
    for (const [dx, dy] of [
      [0.12, 0],
      [-0.12, 0],
      [0, 0.12],
      [0, -0.12],
    ] as const)
      if (!grounds.has(land.groundAt(x + dx, y + dy))) return false;
    if (land.groundAt(x, y) === G.Road && !isByWater(land, x, y)) return false;
    if (town.taken(x, y, 0.1) || !stakesOf(town).hasRoom({ x, y })) return false;
    const lane = this.lane();
    for (let k = 1; k < lane.length; k++)
      if (besideLine(lane[k - 1] as Point, lane[k] as Point, { x, y }) < LANE) return false;
    return true;
  }

  /** Where somebody kneels at a stake, beside the rope or behind it, and how he gets there: with dry feet if he can. */
  private wayTo(me: Being, stake: Point, tie: End): Way | null {
    const { town, boat } = this;
    const { land } = town;
    const rope = Math.atan2(tie.y - stake.y, tie.x - stake.x);
    const rails = me.ashore ? [null] : this.rails;
    let best: Way | null = null;
    let least = Number.POSITIVE_INFINITY;
    for (const side of SIDES) {
      const x = stake.x + Math.cos(rope + side) * KNEELS;
      const y = stake.y + Math.sin(rope + side) * KNEELS;
      const wet = Math.max(0, land.depthAt(x, y));
      if (wet > KNEELS_IN || town.taken(x, y, ROOM, me)) continue;
      const kneels = { x, y, face: Math.atan2(stake.y - y, stake.x - x) };
      for (const rail of rails) {
        const swims = this.swimsTo(rail ? pointOf(boat, rail) : me, kneels, stake);
        if (swims === null || swims + wet >= least) continue;
        least = swims + wet;
        best = { kneels, rail, swims };
        if (least === 0) return best;
      }
    }
    return best;
  }

  /**
   * Tiles that he swims who goes straight from her rail, or from where he stands, to a place on the bank. Null when that is
   * too far, or no way: through a tree, past a wall, or through her side.
   */
  private swimsTo(from: Pick<End, 'x' | 'y'>, to: Point, stake: Point): number | null {
    const { town, boat } = this;
    const { land } = town;
    const isDock = land.groundAt(stake.x, stake.y) === G.Closed;
    if (besideLine(from, to, stake) < KNEELS * 0.8) return null;
    let deep = 0;
    for (let k = 1; k <= PARTS; k++) {
      const x = from.x + ((to.x - from.x) * k) / PARTS;
      const y = from.y + ((to.y - from.y) * k) / PARTS;
      const { ahead, side } = onTheBank(boat, { x, y });
      if (k > 1 && outOf(boat, ahead, side) < (k === PARTS ? CLEAR : 0)) return null;
      if (isAtTree(land, x, y, 0.12) || (land.groundAt(x, y) === G.Closed && !isDock)) return null;
      if (land.depthAt(x, y) > STANDS_IN) deep++;
    }
    const swims = (apart(from, to) * deep) / PARTS;
    return swims > SWIMS ? null : swims;
  }

  // ---------------------------------------------------------------- what is done with it

  /** The places on her rail over which one goes ashore: over her bow, and on a ship over her side, where a plank would lie. */
  private get rails(): readonly Deck[] {
    const { boat } = this;
    const bank = sideTo(this.inland(boat).bank);
    const plank = this.planked ? undefined : seatsOf(boat, 'plank').find(({ side }) => side * bank > 0);
    return plank ? [stemOf(boat, bank), plank] : [stemOf(boat, bank)];
  }

  private get rail(): Deck {
    return this.leavesBy ?? (this.rails[0] as Deck);
  }

  /** Whoever comes back on board does so where he has the least way through the water, and no long one. */
  private returnsBy(me: Being): Deck {
    const { land } = this.town;
    const costs = (rail: Deck): number => {
      const { x, y } = pointOf(this.boat, rail);
      const far = apart(me, { x, y });
      let deep = 0;
      for (let k = 1; k <= PARTS; k++)
        if (land.depthAt(me.x + ((x - me.x) * k) / PARTS, me.y + ((y - me.y) * k) / PARTS) > STANDS_IN)
          deep++;
      return far * (1 + (3 * deep) / PARTS);
    };
    const [stem, plank] = this.rails as [Deck, Deck | undefined];
    return plank && costs(plank) < costs(stem) ? plank : stem;
  }

  /** When the town is opened she has been tied up for a while. */
  tiesAtOnce(): void {
    const { boat } = this;
    if (seatsOf(boat, 'tie').length === 0) return;
    const found = this.finds(boat);
    if (!found) return;
    this.stake = found.stake ?? this.drives(found.at);
    this.stake.out = 0;
  }

  private drives(at: Point): Stake {
    const { tie } = this;
    return stakesOf(this.town).drives(at, Math.atan2(tie.y - at.y, tie.x - at.x));
  }

  /** Somebody has its end in his hands: he holds the boat by it (act `hands-still`), or goes about with it. */
  takenBy(me: Being): void {
    this.mate = me;
    this.put = null;
    me.bearing = 'lead';
  }

  /** He has it in his hands no longer. Whatever else he had begun with it he does not go on with. */
  drops(me: Being): void {
    if (this.doer === me) this.doer = null;
    if (this.mate !== me) return;
    this.mate = null;
    this.put = null;
    me.putDown();
  }

  private begins(me: Being, work: 'ties' | 'loosens'): void {
    this.drops(me);
    this.doer = me;
    this.work = work;
    this.leavesBy = null;
  }

  /** One of her crew goes ashore with the end of her rope and ties it to a stake. If none is there he drives one in first. */
  *makesFast(me: Being, why: Why): Row {
    const { boat, town } = this;
    this.begins(me, 'ties');
    const first = this.finds(me);
    if (!first) {
      yield* this.givesUp(me, why);
      return;
    }
    this.leavesBy = first.rail;
    if (!me.ashore) {
      yield* this.toTheRail(me, why);
      yield aboard(boat, this.behind, 'lift', PICKS_UP, why);
    }
    // Meanwhile the river has moved her, or somebody has sat down there.
    const found = this.finds(me);
    if (!found) {
      yield* this.givesUp(me, why);
      return;
    }
    const { at, kneels } = found;
    if (found.rail && found.rail !== this.leavesBy) {
      this.leavesBy = found.rail;
      yield* this.toTheRail(me, why);
    }
    this.vain = null;
    this.takenBy(me);
    if (!me.ashore) yield* this.over(me, why, true);
    yield ashore(boat, kneels, 'stand', 0, why, { swims: true });
    me.putDown();
    const stake = found.stake ?? this.drives(at);
    if (!found.stake) {
      const rope = Math.atan2(boat.y - at.y, boat.x - at.x);
      this.put = { x: at.x + Math.cos(rope) * 0.05, y: at.y + Math.sin(rope) * 0.05, z: 0.01 };
      me.hold('mallet');
      yield ashore(boat, kneels, 'chisel', AT_MOST, why, { until: blowsOn(me, stake) });
      stake.out = 0;
      me.hold('');
    }
    this.put = { ...stake, z: stake.z - Math.max(0, town.land.depthAt(at.x, at.y)) };
    yield ashore(boat, kneels, 'bind', TIES, why);
    this.stake = stake;
    this.mate = null;
    this.put = null;
    yield* this.over(me, why, false);
    this.drops(me);
  }

  /** One of her crew goes to the stake, unties her rope and comes back on board with it. */
  *loosens(me: Being, why: Why): Row {
    const { boat } = this;
    this.begins(me, 'loosens');
    const { stake } = this;
    const reachable = (): Way | null => (stake && this.holds ? this.wayTo(me, stake, this.tie) : null);
    const first = reachable();
    if (first && !me.ashore) {
      this.leavesBy = first.rail;
      yield* this.toTheRail(me, why);
    }
    const at = reachable()?.kneels;
    if (!at) {
      // Nobody gets to the stake any more, or it is there no longer: he lets go of the rope from on board.
      this.stake = null;
      if (me.ashore) yield* this.over(me, why, false);
      else yield aboard(boat, this.where(me), 'stand', 0.5, why);
      this.drops(me);
      return;
    }
    if (!me.ashore) yield* this.over(me, why, true);
    yield ashore(boat, at, 'stand', 0, why, { swims: true });
    yield ashore(boat, at, 'bind', UNTIES, why);
    this.stake = null;
    yield* this.comesBack(me, why);
  }

  /** Whoever stands on the bank comes back on board over her rail, with the end of the rope if it is tied to nothing. */
  *comesBack(me: Being, why: Why): Row {
    if (!this.holds) this.takenBy(me);
    this.leavesBy = null;
    yield* this.over(me, why, false);
    this.drops(me);
  }

  /** There is no place for a stake: he looks again later. */
  private *givesUp(me: Being, why: Why): Row {
    this.notBefore = this.town.seconds + LATER;
    this.vain = { x: this.boat.x, y: this.boat.y };
    this.drops(me);
    if (me.ashore) yield* this.over(me, why, false);
    else yield aboard(this.boat, this.where(me), 'stand', 1, why);
  }

  /** The place on deck where somebody is. */
  private where({ deckX, deckY }: Being): Deck {
    return { ahead: deckX, side: deckY, height: deckAt(this.boat, deckX), turn: 0 };
  }

  /** The place on deck just behind that rail. */
  private get behind(): Deck {
    const { rail, boat } = this;
    // Where one goes over her side it is beside him and not before him.
    const across = Math.abs(rail.side) > 0.05;
    const ahead = across ? rail.ahead : rail.ahead - BEHIND;
    const side = Math.sign(rail.side) * Math.max(0, Math.abs(rail.side) - ASIDE);
    return { ahead, side, height: deckAt(boat, ahead), turn: rail.turn };
  }

  private *toTheRail(me: Being, why: Why): Row {
    const { boat } = this;
    yield* goesOver(me, boat, this.behind, why, () => false);
    yield aboard(boat, this.behind, 'stand', 0, why);
  }

  /** Over her rail: he steps up on it where it is, and not before. */
  private *over(me: Being, why: Why, out: boolean): Row {
    if (!out) this.leavesBy = this.returnsBy(me);
    const { boat, rail, behind } = this;
    const on = (): number => {
      const far = Math.hypot(me.deckX - rail.ahead, me.deckY - rail.side);
      return me.ashore || outOf(boat, me.deckX, me.deckY) > -0.06 || far < 0.08 ? rail.height : behind.height;
    };
    yield aboard(boat, rail, 'stand', 0, why, { on, swims: true });
    if (!out) yield aboard(boat, behind, 'stand', 0, why, { on });
  }
}

/** Each time the mallet falls a stake goes in deeper; true when it has been driven home. */
function blowsOn(me: Being, stake: Stake): () => boolean {
  let blows = 0;
  let was = 0;
  return () => {
    const now = me.actName === 'chisel' ? me.phase : 0;
    if (was < FALLS && now >= FALLS) stake.out = STANDS_OUT * (1 - ++blows / BLOWS);
    was = now;
    return blows >= BLOWS;
  };
}

/** Whether a point on the bank lies close to the water. */
function isByWater(land: Town['land'], x: number, y: number): boolean {
  for (let k = 0; k < PARTS; k++) {
    const way = (k * 2 * Math.PI) / PARTS;
    if (land.depthAt(x + Math.cos(way) * BRINK, y + Math.sin(way) * BRINK) > WET) return true;
  }
  return false;
}

/** Whether a point is nearer than so many tiles to the trunk of a tree. */
function isAtTree(land: Town['land'], x: number, y: number, near: number): boolean {
  for (const [dx, dy] of [
    [0, 0],
    [near, 0],
    [-near, 0],
    [0, near],
    [0, -near],
  ] as const) {
    const [tx, ty] = [Math.floor(x + dx), Math.floor(y + dy)];
    if (land.groundAt(tx + 0.5, ty + 0.5) !== G.Trees) continue;
    if (Math.hypot(tx + TRUNK.x - x, ty + TRUNK.y - y) < near) return true;
  }
  return false;
}

/** Tiles between a point and the nearest point of a line from one point to another. */
function besideLine(a: Pick<End, 'x' | 'y'>, b: Pick<End, 'x' | 'y'>, p: Pick<End, 'x' | 'y'>): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const all = dx * dx + dy * dy;
  const share = all > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / all)) : 0;
  return Math.hypot(p.x - a.x - dx * share, p.y - a.y - dy * share);
}
