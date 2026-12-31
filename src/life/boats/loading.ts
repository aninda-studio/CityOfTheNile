// SPDX-License-Identifier: GPL-3.0-or-later
//
// How a ship is unloaded and loaded at a dock. One long plank leads from the bank to her rail; her hands go over it in
// a file, each with a sack or a jar or a beam on one shoulder; and a round-topped heap of sacks, or a row of jars, waits on the
// bank: docs/research/visual/town-boats.md, "dock", and docs/research/visual/people-animals.md, "porters". First what she
// has brought goes ashore, and whoever has nothing more to carry there comes back with what she takes on board. How the
// plank is brought out, how many men carry, how fast they are, and how many things they carry in one go are guesses.
//
// The plank is as narrow as a man, so nobody can meet another on it: all go ashore, the one who stands nearest to it
// first, and then all come back, in the opposite order. So nobody has to get past another on deck or at the heaps either.
import { K } from '../../core/constants';
import type { Building } from '../../core/types';
import type { Being } from '../being';
import { across } from '../floors';
import { mps } from '../kinds/kind';
import { type Laid, thingAt } from '../laid';
import { G } from '../land';
import { type Chore, type Quayside, quaysidesOf } from '../quayside';
import { aboard, ashore, type Point, type Ride, type Row } from '../steps';
import type { Town } from '../town';
import type { BodyRef, Seat } from '../types';
import { turnBetween } from '../walk';
import type { Why } from '../whys';
import {
  type Cargo,
  freeIn,
  type Good,
  Heap,
  type Load,
  liesOn,
  type Piece,
  planned,
  roomOf,
  type Slot,
} from './cargo';
import { deckAt, goesOver, type Hold, holdOf, onTheBank, pointOf, seatsOf } from './crew';
import { besideLine, doCross } from './lines';
import { type Mooring, ropesOf, spans } from './mooring';

/** How each sort of thing is borne: its name among the loads (art/blender/live/things.py), and where on him. */
const BORNE: Readonly<Record<Good, readonly [string, string]>> = {
  sack: ['sack', 'shoulder'],
  jar: ['jar', 'shoulder'],
  beam: ['beam', 'shoulder'],
  bale: ['linen', 'head'],
  basket: ['basket', 'head'],
  // Nobody carries that; it never comes to a dock.
  'stone-block': ['sack', 'shoulder'],
};

/** Whoever goes in the file goes as fast as the others, in tiles a second; and sets out so many seconds after the one before him. */
const PACE = mps(1);
const AFTER = 1.5;
/** Seconds until the hands are at a thing, and from there until one stands upright with it: as in ../loads.ts. */
const DOWN = 1.2;
const UP = 2.1;
/** He asks again after so many seconds whether he can get at a thing, or at the place for one; and that so often at most. */
const LOOKS = 0.3;
const TRIES = 20;
/** Tiles from one man at a heap to the next, at least and at most. */
const APART = { least: 0.115, most: 0.165 };
/** His hands are so far before him when he bends down; his feet need so much room; and so far from the goods he goes past them. */
const REACH = 0.085;
const FEET = 0.035;
/** He does not reach farther to the side than so if he can stand elsewhere. */
const SIDEWAYS = 0.1;
const PAST = { onDeck: 0.055, ashore: 0.09 };
/** Before the heaps on the dock one goes from one to the other so far from them. */
const BACK = 0.15;

/** The foot of the plank is so far from the rail on which its head lies, in tiles; the plank itself is a hand's breadth longer. */
const LONG = 1.1;
/** So thick it is; and so far beside its middle line one is no longer on it. */
const THICK = 0.0228;
const ASIDE = 0.09;
/** The ways in which it is laid, from straight out to the side: the first that is good is taken. */
const WAYS = [0, -15, 15, -30, 30, -45, 45].map((degrees) => (degrees * Math.PI) / 180);
/** Tiles that it keeps from the stakes; and water at its foot that is still no water. */
const CLEAR = 0.1;
const WET = 0.02;
/** When it is not needed it lies on the ground, so much farther from her; under so much water nothing is seen of it. */
const DRAWN = 0.24;
const SUNKEN = 0.03;
/** Seconds in which it is hauled up to her rail, or let down; and in which its foot is moved to another place. */
const HAULS = 4;
const MOVES = 2.5;
/** If there is no place for it now somebody looks again so many seconds later. */
const LATER = 8;
/** If nobody has gone over it for so long although goods are carried, something has come between, and they stop. */
const STUCK = 90;
/** What lies on the mats is under water then. */
const DROWNED = 0.1;
/**
 * If the men of the dock have not asked for so long, nobody carries away what lies there; and if one of them has not
 * done for so long what he had set out to do, he does something else now.
 */
const TENDED = 100;
const FORGOTTEN = 150;
/** Two of them stand so far from each other at a heap, at least. */
const ELBOWS = 0.14;
/** The hours in which men come from the houses near by. */
const BY_DAY = [5.5, 18] as const;
/**
 * A round takes about fifty days of the river's year. From the day on from which it could come up before the men are
 * back, and until it stands at its highest, they begin none.
 */
const LOW = { from: K.riseEnd, till: K.daysPerYear + K.riseStart - 50 };

/** Points of a deck, or of a heap on the mats: along it, and to the right. */
interface Spot {
  readonly ahead: number;
  readonly side: number;
}

/** Goods on the mats of a dock, as one sees them who looks along the shore with the water on his right. */
class Pile extends Heap {
  readonly room: Hold;

  constructor(
    town: Town,
    laid: Laid[],
    private readonly middle: Point,
    private readonly heading: number,
    long: number,
    broad: number,
  ) {
    super(town, laid);
    this.room = { from: -long / 2, to: long / 2, left: -broad / 2, right: broad / 2 };
  }

  /** Where a point of it is on the map; and the way somebody faces there who has turned so much from its own way. */
  at({ ahead, side }: Spot, turn = 0): { x: number; y: number; face: number } {
    const [c, s] = [Math.cos(this.heading), Math.sin(this.heading)];
    const { x, y } = this.middle;
    return { x: x + c * ahead - s * side, y: y + s * ahead + c * side, face: this.heading + turn };
  }

  /** How far along the shore a point of the map is, seen from its middle. */
  along({ x, y }: Pick<Point, 'x' | 'y'>): number {
    return (x - this.middle.x) * Math.cos(this.heading) + (y - this.middle.y) * Math.sin(this.heading);
  }

  /** Whether a point of the map is so far from its mats. */
  isOff({ x, y }: Pick<Point, 'x' | 'y'>, by: number): boolean {
    const [c, s] = [Math.cos(this.heading), Math.sin(this.heading)];
    const [dx, dy] = [x - this.middle.x, y - this.middle.y];
    const [ahead, side] = [dx * c + dy * s, dy * c - dx * s];
    const { from, to, left, right } = this.room;
    return ahead < from - by || ahead > to + by || side < left - by || side > right + by;
  }

  /** No water stands on its mats, or will in a moment. */
  get isDry(): boolean {
    const { land } = this.town;
    const { from, to, left, right } = this.room;
    const corners = [from, to].flatMap((ahead) => [left, right].map((side) => this.at({ ahead, side })));
    return corners.every(({ x, y }) => land.depthAt(x, y) <= 0 && land.soonAt(x, y) <= WET);
  }

  get isSeen(): boolean {
    return this.town.inSight(this.middle.x, this.middle.y);
  }

  protected floorAt(): Pick<Piece, 'height' | 'rises'> {
    return { height: 0, rises: 0 };
  }

  protected stands(piece: Piece, thing: Laid): boolean {
    const { x, y } = this.at(piece);
    const deep = Math.max(0, this.town.land.depthAt(x, y));
    if (deep > DROWNED) return false;
    thing.x = x;
    thing.y = y;
    thing.z = Math.max(0, piece.height - deep);
    thing.sunk = Math.max(0, deep - piece.height);
    thing.heading = this.heading + piece.turn;
    return true;
  }
}

/** The mats of a dock, and the floor round them. */
interface Quay {
  readonly key: string;
  readonly building: Building;
  /** What has come ashore; and what is to go on board. */
  readonly landed: Pile;
  readonly ready: Pile;
}

/** At which end of both heaps the first of the men stands: at that end of the first heap where the second is. */
const firstAt = ({ landed, ready }: Quay): 1 | -1 =>
  landed.along(ready.at({ ahead: 0, side: 0 })) > 0 ? 1 : -1;

/** How many things of each sort there are, in the order in which they lie. */
function countOf(slots: readonly Slot[]): Map<Good, number> {
  const numbers = new Map<Good, number>();
  for (const { good } of slots) numbers.set(good, (numbers.get(good) ?? 0) + 1);
  return numbers;
}

/**
 * Goods of a deck as they lie on the mats: sort beside sort in such an order that each of the men has the same sort before
 * him there and on deck, where the first of them stands nearest to the bow and the first sort lies farthest from it.
 */
function loadFrom(numbers: ReadonlyMap<Good, number>, quay: Quay): Load {
  const goods = [...numbers.keys()].map((good) => [good, 1 / numbers.size] as const);
  return firstAt(quay) > 0 ? goods : goods.reverse();
}

/** A heap as those see it who work at it. */
interface Site {
  readonly heap: Heap;
  /** They stand on its right side (1), or on its left; and go past it there, so far from its middle line. */
  readonly front: 1 | -1;
  readonly lane: number;
  /** For each of them how far along it he stands in this round; and how that is found for so many who work at such places. */
  columns: readonly number[];
  readonly row: (at: readonly Spot[], men: number) => readonly number[];
  /** How far along it somebody is just now. Null: he is not there. */
  readonly along: (me: Being) => number | null;
  /** What is going to be there. */
  readonly plan: readonly Slot[];
  /** One of them goes to a point of it, faces this way there, and does something. */
  readonly goes: (
    me: Being,
    at: Spot,
    turn: number,
    act: string,
    seconds: number,
    why: Why,
    until?: () => boolean,
  ) => Ride;
}

/** What one of the men has in hand just now. */
interface Porter {
  does: 'unloads' | 'loads' | 'plank' | '';
  /** The thing that he bears, or for which he bends down; and the place that waits for it. */
  bears: Piece | null;
  piece: Piece | null;
  slot: Slot | null;
  /** Where he stands in a heap while he bends down there. */
  stands: { readonly heap: Heap; readonly at: Spot } | null;
  /** The heap before which he has his place, and how far along it that is. Null: he is on his way. */
  site: Site | null;
  column: number;
}

const within = (n: number, least: number, most: number): number => Math.max(least, Math.min(most, n));

/**
 * Where the men stand along a heap: the first of them at that end of it to which `first` points. If the heap is shorter
 * than the row of them they stand beside its ends too, but not farther out than so.
 */
function columnsAt(
  slots: readonly Spot[],
  men: number,
  first: 1 | -1,
  { from, to }: Pick<Hold, 'from' | 'to'>,
): number[] {
  const all = slots.map(({ ahead }) => ahead);
  const [least, most] = all.length > 0 ? [Math.min(...all), Math.max(...all)] : [from, to];
  const space = within((most - least) / Math.max(1, men - 1), APART.least, APART.most);
  const half = ((men - 1) * space) / 2;
  const middle = to - from <= 2 * half ? (from + to) / 2 : within((least + most) / 2, from + half, to - half);
  return Array.from({ length: men }, (_, k) => middle + first * (half - k * space));
}

const apart = (a: Pick<Point, 'x' | 'y'>, b: Pick<Point, 'x' | 'y'>): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

const eased = (share: number): number => share * share * (3 - 2 * share);

/** The plank of a dock: it lies on the ground beside a ship, or leads from there to her rail. */
class Plank {
  /** Where it lies when nobody needs it: its foot, and the way that it points. Null: nobody has brought it yet. */
  private lies: { x: number; y: number; heading: number } | null = null;
  /** Its foot as seen from the ship: now, and before it was moved the last time. */
  private foot: Spot | null = null;
  private last: Spot | null = null;
  private movedAt = Number.NEGATIVE_INFINITY;
  /** It has been hauled out (1) or let down again (0), since that second. */
  private goal: 0 | 1 = 0;
  private since = Number.NEGATIVE_INFINITY;
  /** Who hauls it: the rope is in his hands. */
  hauler: Being | null = null;
  private readonly ropes: readonly BodyRef[];

  constructor(
    private readonly boat: Being,
    /** The place on her rail where its head lies. */
    readonly rail: Seat,
    laid: Laid[],
    seed: number,
  ) {
    const { ids, age } = boat.company.town;
    this.ropes = ropesOf(ids);
    const plank = thingAt(ids, 'gangplank', age, 0, 0, seed, (thing) => this.stands(thing));
    if (plank) laid.push(plank);
    const rope = thingAt(ids, this.ropes[0]?.name ?? '', age, 0, 0, seed + 1, (thing) => this.hangs(thing));
    if (rope) laid.push(rope);
  }

  private get now(): number {
    return this.boat.company.town.seconds;
  }

  /** How far it is out: 0 on the ground, 1 on her rail. */
  private get share(): number {
    const gone = within((this.now - this.since) / HAULS, 0, 1);
    return this.goal === 1 ? gone : 1 - gone;
  }

  /** Whether one can go over it now; and whether it lies on the ground again. */
  get isOut(): boolean {
    return this.goal === 1 && this.share === 1 && this.now - this.movedAt >= MOVES;
  }

  get isIn(): boolean {
    return this.goal === 0 && this.share === 0;
  }

  /** Where its foot has been put, seen from the ship. */
  get at(): Spot | null {
    return this.foot;
  }

  /** Where it is just now, also while it is being moved. */
  private get stood(): Spot | null {
    const { foot, last } = this;
    if (!foot || !last) return foot;
    const share = eased(within((this.now - this.movedAt) / MOVES, 0, 1));
    return {
      ahead: last.ahead + (foot.ahead - last.ahead) * share,
      side: last.side + (foot.side - last.side) * share,
    };
  }

  /** Where one steps off it on to the ground: with the ship it moves a little. */
  get end(): Point {
    const at = (): Point => pointOf(this.boat, { ...(this.stood ?? this.rail), height: 0 });
    return {
      get x() {
        return at().x;
      },
      get y() {
        return at().y;
      },
    };
  }

  /** It is hauled out to her rail with its foot there; or its foot is moved to another place. */
  comesOut(foot: Spot, atOnce: boolean): void {
    if (this.goal === 1) {
      this.last = this.stood;
      this.movedAt = this.now;
    } else {
      this.last = null;
      this.goal = 1;
      this.since = atOnce ? Number.NEGATIVE_INFINITY : this.now;
    }
    this.foot = foot;
    if (!this.lies || atOnce) this.lies = this.drawnBack(foot);
  }

  /** It is let down, and drawn back a little from her. */
  goesIn(): void {
    if (this.goal === 0) return;
    if (this.foot) this.lies = this.drawnBack(this.foot);
    this.goal = 0;
    this.since = this.now;
  }

  /** Nothing is left of it, and of its dock. */
  goes(): void {
    this.lies = null;
    this.foot = null;
    this.goal = 0;
    this.since = Number.NEGATIVE_INFINITY;
  }

  private drawnBack(foot: Spot): { x: number; y: number; heading: number } {
    const [a, b] = [pointOf(this.boat, { ...foot, height: 0 }), pointOf(this.boat, this.rail)];
    const heading = Math.atan2(b.y - a.y, b.x - a.x);
    return { x: a.x - Math.cos(heading) * DRAWN, y: a.y - Math.sin(heading) * DRAWN, heading };
  }

  /** Its foot, the way it points, and how steeply it rises. */
  private get pose(): { x: number; y: number; heading: number; pitch: number } | null {
    const { lies, share, boat, stood } = this;
    if (!stood || share === 0) return lies && { ...lies, pitch: 0 };
    const [a, b] = [pointOf(boat, { ...stood, height: 0 }), pointOf(boat, this.rail)];
    const heading = Math.atan2(b.y - a.y, b.x - a.x);
    const steep = Math.atan2(b.z, Math.hypot(b.x - a.x, b.y - a.y));
    if (share === 1 || !lies) return { x: a.x, y: a.y, heading, pitch: steep };
    // Its head is lifted clear of her side first, and only then it is drawn over the rail.
    const goes = eased(within((share - 0.3) / 0.7, 0, 1));
    return {
      x: lies.x + (a.x - lies.x) * goes,
      y: lies.y + (a.y - lies.y) * goes,
      heading: lies.heading + turnBetween(lies.heading, heading) * goes,
      pitch: steep * (Math.min(1, share * 2) + 0.35 * Math.sin(Math.PI * share)),
    };
  }

  private stands(thing: Laid): boolean {
    const { pose, boat } = this;
    if (!pose) return false;
    const { x, y, heading, pitch } = pose;
    const middle = { x: x + (Math.cos(heading) * LONG) / 2, y: y + (Math.sin(heading) * LONG) / 2 };
    if (this.share === 0 && boat.company.town.land.depthAt(middle.x, middle.y) > SUNKEN) return false;
    thing.x = x;
    thing.y = y;
    thing.heading = heading;
    thing.pitch = pitch;
    return true;
  }

  /** The rope from the hands of whoever hauls it to its head. */
  private hangs(rope: Laid): boolean {
    const { pose, hauler } = this;
    if (!pose || !hauler || hauler.gone || hauler.actName !== 'haul' || hauler.bearer !== this.boat)
      return false;
    const { x, y, heading, pitch } = pose;
    const far = Math.cos(pitch) * LONG;
    const head = {
      x: x + Math.cos(heading) * far,
      y: y + Math.sin(heading) * far,
      z: THICK + Math.sin(pitch) * LONG,
    };
    const { scale } = hauler;
    const hands = {
      x: hauler.x + Math.cos(hauler.heading) * 0.07 * scale,
      y: hauler.y + Math.sin(hauler.heading) * 0.07 * scale,
      z: hauler.z + 0.2 * scale,
    };
    return spans(rope, this.ropes, hands, head);
  }

  /** How high it is under somebody who goes over it; null: he is not on it. */
  under({ deckX, deckY }: Being): number | null {
    const { stood, rail, boat } = this;
    if (!stood || this.goal === 0) return null;
    const [a, b] = [rail.ahead - stood.ahead, rail.side - stood.side];
    const [x, y] = [deckX - stood.ahead, deckY - stood.side];
    const share = (x * a + y * b) / (a * a + b * b);
    if (share < 0 || share > 1.04 || Math.abs(x * b - y * a) > ASIDE * Math.hypot(a, b)) return null;
    return THICK + within(share, 0, 1) * pointOf(boat, rail).z;
  }
}

/** What one of the men of the dock has set out to do. */
interface Errand {
  readonly heap: Pile;
  readonly piece: Piece | null;
  readonly slot: Slot | null;
  readonly since: number;
  /** He is in between the things, or bends down for one. */
  isIn: boolean;
}

export class Loading implements Quayside {
  /** The men are at work, or the plank is being brought out or in. */
  private isOn = false;
  /** On this visit everything has been done that can be done; and she lies at the dock, or has not turned round yet since. */
  private isDone = false;
  private isHere = false;
  private notBefore = 0;
  private quay: Quay | null = null;
  private plank: Plank | null = null;
  /** Which of the hands carry, that one first who goes first. */
  private gang: readonly number[] = [];
  private bank: -1 | 1 = 1;
  /** What she is to take on board next, each thing at its place on deck; and that of it which lies ready for her. */
  private wished: readonly Slot[] = [];
  private next: readonly Slot[] = [];
  /** Places on the mats that the men of the dock have still to fill for her; what they are about; and when one asked last. */
  private wanted: readonly Slot[] = [];
  private readonly errands = new Map<Being, Errand>();
  private askedAt = Number.NEGATIVE_INFINITY;
  private onDeck: Site | null = null;
  private onLanded: Site | null = null;
  private onReady: Site | null = null;
  private aboardNext: Site | null = null;
  /**
   * How many rounds have begun; in this one so many men take part, of whom the first so many carry something ashore, and
   * the first so many bring something back; and so many of them have left the deck, the first heap, and the bank.
   */
  private round = 0;
  private men = 0;
  private lands = 0;
  private brings = 0;
  private out = 0;
  private over = 0;
  private back = 0;
  private wentAt = 0;
  /** All are on board again, and wait until the first of them has looked what there is to do next. */
  private isBetween = false;
  /** So many of them have come to the last heap ashore to which they go: before that nobody goes back, and into their way. */
  private there = 0;
  /** Things that are still to go ashore, and still to come on board. */
  private toLand = 0;
  private toBring = 0;
  private readonly porters = new Map<Being, Porter>();
  /** Places that have been filled. */
  private readonly filled = new Set<Slot>();

  constructor(
    private readonly boat: Being,
    private readonly cargo: Cargo,
    private readonly rope: Mooring | null,
    /** Which of the hands carry when the bank is on her right, or on her left. */
    private readonly gangs: (bank: -1 | 1) => readonly number[],
    /** Whether somebody sees to her rope, or would do so if nobody stood in his way. */
    private readonly isAtRope: () => boolean,
  ) {
    quaysidesOf(this.town).opens(boat.company.site, this);
  }

  private get town(): Town {
    return this.boat.company.town;
  }

  /** So many of the hands are needed for it now. */
  get needs(): number {
    return this.isOn ? this.men : 0;
  }

  /** She has to stay for it. */
  get holds(): boolean {
    return this.isOn;
  }

  /** Whoever has something to do at her bow would have to get past the men just now, or past the plank while it is hauled. */
  get isInTheWay(): boolean {
    return this.isOn && !this.isBetween;
  }

  /** The plank does not lie on her rail any more. */
  get isIn(): boolean {
    return !this.plank || this.plank.isIn;
  }

  /** She has goods on board that she has taken on at this dock. */
  get isLaden(): boolean {
    return this.isDone && (this.aboardNext?.plan.some((slot) => this.filled.has(slot)) ?? false);
  }

  /** On which side of her the bank is where it goes on. */
  get side(): -1 | 1 {
    return this.bank;
  }

  /** What goes on, for her own card: her goods go ashore, or others come on board. */
  get state(): 'unloads' | 'loads' | '' {
    if (!this.isOn || this.men === 0) return '';
    return this.toLand > 0 || this.lands > 0 ? 'unloads' : 'loads';
  }

  /** What one of the men does, as the player reads it. */
  does(me: Being): 'unloads' | 'loads' | 'plank' | '' {
    return this.porters.get(me)?.does ?? '';
  }

  // ---------------------------------------------------------------- the dock

  /** The mats of the dock. They are made anew when it stands elsewhere. */
  private atTheQuay(): Quay | null {
    const { building } = this.boat.company;
    const { town, quay } = this;
    if (!building) return null;
    const key = [building.id, building.x, building.y, building.built >= 1].join(' ');
    if (quay?.key === key) return quay;
    quay?.landed.empties();
    quay?.ready.empties();
    this.quay = null;
    const [first, second] = town.places.piles(building);
    const landing = town.places.landing(building.id, false);
    if (!first || !second || !landing) return null;
    // The water is on that side of it on which the way down begins.
    const [dx, dy] = [
      landing.top.x - building.x - building.w / 2,
      landing.top.y - building.y - building.h / 2,
    ];
    const isWide = Math.abs(dx) > Math.abs(dy);
    const [wx, wy] = isWide ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
    const heading = Math.atan2(-wx, wy);
    const { laid } = this.boat.company;
    const pile = ({ x, y, w, h }: typeof first): Pile =>
      new Pile(town, laid, { x: x + w / 2, y: y + h / 2 }, heading, isWide ? h : w, isWide ? w : h);
    this.quay = { key, building, landed: pile(first), ready: pile(second) };
    return this.quay;
  }

  /**
   * Before she comes the men of the dock carry away what the last ship brought, and make ready what she takes on board:
   * thing by thing, and where nobody looks all at once.
   */
  refills(): void {
    this.isHere = false;
    const quay = this.atTheQuay();
    if (!quay || this.isOn) return;
    const { landed, ready } = quay;
    const { town, boat, cargo } = this;
    // What was meant for her the last time, and has been left behind, is still meant for her.
    if (ready.pieces.length + this.wanted.length === 0) {
      this.wished = cargo.plans(-1);
      const numbers = countOf(this.wished);
      const some = (good: Good, all: number): number => Math.min(all, numbers.get(good) ?? 0);
      const seed = this.wished[0]?.seed ?? 0;
      this.wanted = planned(town.ids, ready.room, loadFrom(numbers, quay), some, seed);
    }
    if (boat.skips === 0 && (landed.isSeen || ready.isSeen)) return;
    landed.empties();
    for (const slot of this.wanted) ready.adds(slot);
    this.wanted = [];
  }

  /** What does not lie ready for her, because the mats have no room for it or nobody has brought it, stays out of the ship: the last, which lies on top. */
  private readyFor({ ready }: Quay): readonly Slot[] {
    const numbers = countOf(ready.pieces);
    return this.wished.filter(({ good }) => {
      const left = numbers.get(good) ?? 0;
      numbers.set(good, left - 1);
      return left > 0;
    });
  }

  // ---------------------------------------------------------------- the men of the dock

  /** While she lies there and has still to be laden nothing more is put down for her. */
  private get mayBring(): boolean {
    return !this.isHere || this.isDone;
  }

  get calls(): boolean {
    if (this.isOn || !this.quay || !this.boat.company.clock.between(...BY_DAY)) return false;
    const { landed, ready } = this.quay;
    const things = landed.pieces.length + (this.mayBring ? this.wanted.length : 0);
    if (things === 0) return false;
    let taken = 0;
    for (const { heap } of this.errands.values()) if (heap === landed || this.mayBring) taken++;
    return things > taken && landed.isDry && ready.isDry;
  }

  /** Of what lies on the first heap that which is nearest to the land: so nobody shuts himself in. */
  offers(me: Being): Chore | null {
    const quay = this.asks(me);
    if (!quay) return null;
    const { landed } = quay;
    const [piece] = freeIn(landed.pieces)
      .filter((it) => this.isLeft(it))
      .sort((a, b) => this.crowdAt(landed, a) - this.crowdAt(landed, b) || a.side - b.side);
    if (!piece) return null;
    this.errands.set(me, { heap: landed, piece, slot: null, since: this.town.seconds, isIn: false });
    const isFree = (): boolean => freeIn(landed.pieces).includes(piece);
    return this.chore(me, landed, piece, isFree, () => landed.removes(piece));
  }

  /** Of the places that wait for something that which is farthest from the land, once what lies under it is there. */
  awaits(me: Being): Chore | null {
    const quay = this.asks(me);
    if (!quay || !this.mayBring) return null;
    const { ready } = quay;
    const [slot] = this.wanted.filter((it) => this.isLeft(it)).sort((a, b) => a.up - b.up || b.side - a.side);
    if (!slot) return null;
    this.errands.set(me, { heap: ready, piece: null, slot, since: this.town.seconds, isIn: false });
    const isFree = (): boolean =>
      this.wanted.includes(slot) &&
      !this.wanted.some((other) => other !== slot && liesOn(slot, other, this.boxOf(slot.good)));
    return this.chore(me, ready, slot, isFree, () => {
      ready.adds(slot);
      this.wanted = this.wanted.filter((other) => other !== slot);
    });
  }

  /** Nobody has taken it in hand yet. */
  private isLeft(thing: Slot): boolean {
    for (const { piece, slot } of this.errands.values()) if (piece === thing || slot === thing) return false;
    return true;
  }

  /** How many others are, or will be, too near to it for one more beside them. */
  private crowdAt(heap: Pile, thing: Slot): number {
    let n = 0;
    for (const errand of this.errands.values()) if (!this.hasRoom(errand, heap, thing)) n++;
    return n;
  }

  /** One of them asks what there is to do. What others have not done for a long time they have forgotten. */
  private asks(me: Being): Quay | null {
    const { errands, town } = this;
    this.askedAt = town.seconds;
    errands.delete(me);
    for (const [other, { since }] of errands)
      if (other.gone || town.seconds - since > FORGOTTEN) errands.delete(other);
    const quay = this.isOn ? null : this.atTheQuay();
    return quay?.landed.isDry && quay.ready.isDry ? quay : null;
  }

  /** Whether there is room for one more beside somebody who is at a heap, or will be. */
  private hasRoom({ heap, piece, slot }: Errand, at: Pile, { ahead }: Slot): boolean {
    const other = piece ?? slot;
    return heap !== at || !other || Math.abs(other.ahead - ahead) >= ELBOWS;
  }

  /** `isFree`: it can be taken off the heap, or put down on it. */
  private chore(me: Being, heap: Pile, thing: Slot, isFree: () => boolean, moves: () => void): Chore {
    const { errands } = this;
    const { ahead } = thing;
    const [load, bears] = BORNE[thing.good];
    const lane = heap.room.left - PAST.ashore;
    // He goes in between the things as far as his feet have room, or until his hands are at it.
    const nearest = (): Spot => {
      let at = { ahead, side: lane };
      while (at.side < thing.side - REACH) {
        const next = { ahead, side: at.side + 0.02 };
        if (!heap.isClear(ahead, next.side, FEET) || !this.isBeside(thing, next, -1)) break;
        at = next;
      }
      return at;
    };
    const his = (): Errand | null => {
      const errand = errands.get(me);
      return errand && (errand.piece ?? errand.slot) === thing ? errand : null;
    };
    return {
      ...{ load, bears },
      get via() {
        return heap.at({ ahead, side: lane }, Math.PI / 2);
      },
      get at() {
        return heap.at(nearest(), Math.PI / 2);
      },
      enters: () => {
        const errand = his();
        if (!errand || this.isOn || !isFree()) return false;
        let isAlone = true;
        for (const other of errands.values())
          if (other !== errand && other.isIn && !this.hasRoom(other, heap, thing)) isAlone = false;
        errand.isIn ||= isAlone;
        return errand.isIn;
      },
      does: () => {
        if (!his() || this.isOn || !isFree()) return false;
        moves();
        return true;
      },
      ends: () => {
        if (his()) errands.delete(me);
      },
    };
  }

  /** She has come to the dock. */
  arrives(): void {
    this.isHere = true;
    this.isDone = false;
    this.notBefore = 0;
  }

  /** When the town is opened the men are in the middle of it. */
  opens(): void {
    this.isHere = true;
    this.thinks(true);
    if (!this.isOn || !this.quay || !this.onLanded) return;
    const { cargo, onLanded } = this;
    const ashore = Math.floor(cargo.pieces.length / 2);
    for (let n = 0; n < ashore; n++) {
      const [piece] = freeIn(cargo.pieces);
      const slot = piece && this.emptyIn(onLanded, piece.good)[0];
      if (!piece || !slot) break;
      cargo.removes(piece);
      onLanded.heap.adds({ ...slot, seed: piece.seed });
      this.filled.add(slot);
      this.toLand--;
    }
  }

  /** Asked every half second while she lies there. `isTime`: she is tied up, and it is day. */
  thinks(isTime: boolean): void {
    const { town, boat, cargo } = this;
    if (this.isOn && town.seconds - this.wentAt > STUCK) this.stops();
    // As long as nothing can be carried the men of the dock are not late.
    if (!isTime || !this.isLow || !this.quay?.landed.isDry) this.askedAt = town.seconds;
    if (this.isOn || this.isDone || !isTime || !this.isLow || town.seconds < this.notBefore) return;
    const quay = this.atTheQuay();
    const hold = holdOf(boat);
    if (!quay || !hold) return;
    const { landed, ready } = quay;
    if (landed.pieces.length > 0 && cargo.pieces.length > 0 && town.seconds - this.askedAt < TENDED) {
      // The men of the dock are about to make room for what she has brought.
      this.notBefore = town.seconds + LATER;
      return;
    }
    this.next = this.readyFor(quay);
    this.toLand = landed.pieces.length === 0 ? cargo.pieces.length : 0;
    this.toBring = this.toLand === cargo.pieces.length ? Math.min(ready.pieces.length, this.next.length) : 0;
    if (this.toLand + this.toBring === 0) {
      this.isDone = true;
      return;
    }
    const plank = this.plankOf();
    const foot = plank && landed.isDry && ready.isDry ? this.footOf(plank, quay) : null;
    if (!plank || !foot) {
      this.notBefore = town.seconds + LATER;
      return;
    }
    this.gang = this.gangs(this.bank);
    this.filled.clear();
    this.porters.clear();
    this.sitesOf(quay, hold, plank);
    this.wentAt = town.seconds;
    this.isOn = true;
    this.round = 0;
    this.men = this.gang.length;
    if (this.rope) this.rope.planked = true;
    if (boat.skips > 0) plank.comesOut(foot, true);
  }

  /** The river does not come up before the men are back. */
  private get isLow(): boolean {
    const { day } = this.town;
    return day >= LOW.from && day < LOW.till;
  }

  /** Something has come between: whoever is ashore goes back on board, and nothing more is carried on this visit. */
  stops(): void {
    this.isOn = false;
    this.isDone = true;
    this.men = 0;
  }

  /** The dock is no more, and what lay on its mats has gone with it. */
  ends(): void {
    this.stops();
    this.quay?.landed.empties();
    this.quay?.ready.empties();
    quaysidesOf(this.town).closes(this.boat.company.site, this);
  }

  /** Once nobody needs it any more the plank is taken in. */
  clears(): void {
    const { boat, plank, rope } = this;
    if (this.isOn || !plank) return;
    const isBusy = boat.company.members.some((me) => me !== boat && (me.ashore || plank.under(me) !== null));
    if (plank.isOut && !isBusy) plank.goesIn();
    if (rope) rope.planked = !plank.isIn;
  }

  // ---------------------------------------------------------------- the plank

  /** The plank for that side of her on which the bank is. */
  private plankOf(): Plank | null {
    const { boat, town } = this;
    const landing = town.places.landing(boat.company.site, false);
    if (!landing) return null;
    this.bank = onTheBank(boat, landing.top).side > 0 ? 1 : -1;
    const rail = seatsOf(boat, 'plank').find(({ side }) => side * this.bank > 0);
    if (!rail) return null;
    if (this.plank?.rail !== rail) {
      this.plank?.goes();
      this.plank = new Plank(boat, rail, boat.company.laid, boat.seed + 7);
    }
    return this.plank;
  }

  /** Where its foot can stand: dry, clear of stakes and of her rope, and with a way from there to the mats. */
  private footOf(plank: Plank, quay: Quay): Spot | null {
    const { rail } = plank;
    for (const way of WAYS) {
      const to = (this.bank * Math.PI) / 2 + way;
      const foot = { ahead: rail.ahead + Math.cos(to) * LONG, side: rail.side + Math.sin(to) * LONG };
      if (this.isGood(plank, foot, quay)) return foot;
    }
    return null;
  }

  private isGood({ rail }: Plank, foot: Spot | null, quay: Quay): boolean {
    if (!foot) return false;
    const { boat } = this;
    const more = 1 + DRAWN / LONG;
    const back = {
      ahead: rail.ahead + (foot.ahead - rail.ahead) * more,
      side: rail.side + (foot.side - rail.side) * more,
    };
    const [head, end, behind] = [rail, foot, back].map((spot) => pointOf(boat, { ...spot, height: 0 })) as [
      Point,
      Point,
      Point,
    ];
    return this.isClear(head, behind, quay.building) && this.leads(end, quay);
  }

  private isClear(head: Point, foot: Point, building: Building): boolean {
    const { town, rope, boat } = this;
    if (town.places.posts(building).some((post) => besideLine(head, foot, post) < CLEAR)) return false;
    const stake = rope?.at;
    if (!stake) return true;
    const [tie] = seatsOf(boat, 'tie');
    if (besideLine(head, foot, stake) < CLEAR) return false;
    return !tie || !doCross(head, foot, pointOf(boat, tie), stake);
  }

  /** Whether one steps from there on to dry ground, and gets to the mats with dry feet, and from the one to the other. */
  private leads(foot: Point, { landed, ready }: Quay): boolean {
    const { town } = this;
    if (!town.dry(foot.x, foot.y) || town.land.soonAt(foot.x, foot.y) > WET) return false;
    const [one, other] = [landed, ready].map((pile) =>
      pile.at({ ahead: 0, side: pile.room.right + BACK }),
    ) as [Point, Point];
    const way = [foot, ...this.wayAshore(foot, one), other];
    return way.every((to, k) => k === 0 || this.isDryBetween(way[k - 1] ?? to, to));
  }

  private isDryBetween(a: Point, b: Point): boolean {
    const { land } = this.town;
    const parts = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.25));
    for (let k = 1; k <= parts; k++) {
      const [x, y] = [a.x + ((b.x - a.x) * k) / parts, a.y + ((b.y - a.y) * k) / parts];
      if (land.depthAt(x, y) > 0 || land.soonAt(x, y) > WET) return false;
      const tile = land.groundAt(x, y);
      if (tile === G.Trees || (tile === G.Closed && !this.isInYard({ x, y }))) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------- the ways ashore

  /** Whether there is open floor round a point on the ground of her dock, so far to all sides, and no goods lie there. */
  isFloor(at: Pick<Point, 'x' | 'y'>, room: number): boolean {
    const quay = this.atTheQuay();
    const yard = quay && this.town.places.yard(quay.building);
    if (!yard) return false;
    const [x, y] = [at.x - yard.x, at.y - yard.y];
    const isFree = yard.floor.height(x, y) === 0 && yard.floor.holds(x, y, 0, 2 * room, 2 * room);
    return isFree && quay.landed.isOff(at, room) && quay.ready.isOff(at, room);
  }

  private isInYard({ x, y }: Point): boolean {
    const { x: x0, y: y0, w, h } = this.quay?.building ?? { x: 0, y: 0, w: 0, h: 0 };
    return x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
  }

  /** From one point of the bank to another: over the ground of the dock round what stands there, and on to it where the way down begins. */
  private wayAshore(from: Point, to: Point): Point[] {
    const { town, quay } = this;
    const yard = quay && town.places.yard(quay.building);
    const top = quay && town.places.landing(quay.building.id, false)?.top;
    if (!yard || !top) return [to];
    const way: Point[] = [];
    let start = from;
    if (!this.isInYard(from)) {
      start = { x: top.x, y: top.y };
      way.push(start);
    }
    const end = this.isInYard(to) ? to : { x: top.x, y: top.y };
    way.push(...across(yard, start, end));
    if (end !== to) way.push(end);
    way.push(to);
    return way;
  }

  // ---------------------------------------------------------------- the heaps

  /** How those who work at the heaps stand there, and what each of the heaps is going to be. */
  private sitesOf(quay: Quay, hold: Hold, { rail }: Plank): void {
    const { boat, cargo, bank, gang, town } = this;
    const { landed, ready } = quay;
    const deck = (plan: readonly Slot[]): Site => {
      const edge = bank > 0 ? hold.right : -hold.left;
      const room = { from: hold.from - 0.05, to: Math.min(hold.to, rail.ahead) };
      return {
        ...{ heap: cargo, front: bank, plan },
        lane: bank * (edge + PAST.onDeck),
        columns: columnsAt(plan, gang.length, 1, room),
        // On deck there is no room for getting past one another: there the whole row of them goes to what is left.
        row: (at) => columnsAt(at, gang.length, 1, room),
        along: (me) => (me.ashore ? null : me.deckX),
        goes: (me, { ahead, side }, turn, act, seconds, why, until) =>
          aboard(boat, { ahead, side, height: deckAt(boat, ahead), turn }, act, seconds, why, {
            on: () => deckAt(boat, me.deckX),
            ...this.walks(me),
            until,
          }),
      };
    };
    // From one heap to the other they go in the order in which they come, so that nobody gets past another there: the
    // first of them stands at that end of the first heap where the second is, and at the far end of the second.
    const first = firstAt(quay);
    const mats = (heap: Pile, plan: readonly Slot[]): Site => {
      const { from, to } = heap.room;
      const reaches = plan.map((slot) => slot.side + roomOf(this.boxOf(slot.good), slot.turn)[1] / 2);
      return {
        ...{ heap, front: 1 as const, plan },
        lane: Math.max(...reaches, 0) + PAST.ashore,
        columns: columnsAt(plan, gang.length, first, { from, to }),
        row: (at, men) => columnsAt(at, men, first, { from, to }),
        along: (me) => (me.ashore ? heap.along(me) : null),
        goes: (me, at, turn, act, seconds, why, until) =>
          ashore(boat, heap.at(at, turn), act, seconds, why, { ...this.walks(me), until }),
      };
    };
    const old = [...cargo.pieces];
    const numbers = countOf(old);
    const some = (good: Good): number => numbers.get(good) ?? 0;
    const load = loadFrom(numbers, quay);
    const comes = this.toLand > 0 ? planned(town.ids, landed.room, load, some, old[0]?.seed ?? 0) : [];
    this.onDeck = deck(old);
    this.aboardNext = deck(this.next);
    this.onLanded = mats(landed, comes);
    this.onReady = mats(ready, [...ready.pieces]);
  }

  /** How they go while they carry: all at one pace, and up and down with the plank. */
  private walks(me: Being): { over: () => number | null; pace: number } {
    return { over: () => this.plank?.under(me) ?? null, pace: PACE };
  }

  private boxOf(good: Good): BodyRef['box'] {
    return this.town.ids.bodyOf(good, 'stand')?.box ?? [0, 0, 0];
  }

  /** Whether somebody's feet have room beside a place in a heap once it is filled, and the way back out of the heap is free. */
  private isBeside(slot: Slot, { ahead, side }: Spot, front: 1 | -1): boolean {
    const [long, broad] = roomOf(this.boxOf(slot.good), slot.turn);
    return Math.abs(slot.ahead - ahead) > long / 2 + FEET || front * (side - slot.side) > broad / 2 + FEET;
  }

  /**
   * The places of a heap that can be filled now with a thing of a sort: what lies under them is there, and nobody stands
   * where it would come to lie.
   */
  private emptyIn({ heap, plan, front }: Site, good: Good, me?: Being): Slot[] {
    const { filled } = this;
    const box = this.boxOf(good);
    const others = this.others(me);
    return plan.filter(
      (slot) =>
        slot.good === good &&
        !filled.has(slot) &&
        others.every((other) => other.slot !== slot) &&
        others.every(({ stands }) => stands?.heap !== heap || this.isBeside(slot, stands.at, front)) &&
        plan.every((other) => filled.has(other) || !liesOn(slot, other, box)),
    );
  }

  /** What the others have in hand. */
  private others(me?: Being): Porter[] {
    return [...this.porters].flatMap(([other, porter]) => (other === me ? [] : porter));
  }

  /** Things that can be taken away now: nothing lies on them, and nobody bends down for them. */
  private looseIn({ heap }: Site): Piece[] {
    const kept = new Set([...this.porters.values()].map(({ piece }) => piece));
    return freeIn(heap.pieces).filter((piece) => !kept.has(piece));
  }

  /** Where he stands who reaches for a place in a heap: he goes in as far as what lies there lets him, or until he is at it. */
  private standsAt(
    me: Being,
    { heap, front, lane }: Site,
    column: number,
    { side }: Spot,
    but?: Piece,
  ): Spot {
    // Where another is just about to put something down there will be no room either.
    const slots = this.others(me).flatMap(({ slot, stands }) => (slot && stands?.heap === heap ? slot : []));
    const near = front * side + REACH;
    let at = { ahead: column, side: lane };
    while (front * at.side > near) {
      const next = { ahead: column, side: front * Math.max(near, front * at.side - 0.02) };
      if (!heap.isClear(column, next.side, FEET, but)) break;
      if (!slots.every((slot) => this.isBeside(slot, next, front))) break;
      at = next;
    }
    return at;
  }

  // ---------------------------------------------------------------- the men

  /** One of the hands has something else to do now. What he carried is where he was going to put it. */
  drops(me: Being): void {
    const { porters } = this;
    const porter = porters.get(me);
    if (!porter) return;
    porters.delete(me);
    if (porter.bears) me.empties();
  }

  /** What one of the men does from the first round to the last. */
  *carries(me: Being, why: Why): Row {
    const { boat, gang, plank, onDeck } = this;
    const k = gang.indexOf(me.n);
    if (!this.isOn || !plank || !onDeck || k < 0 || k >= this.men) {
      yield aboard(
        boat,
        { ahead: me.deckX, side: me.deckY, height: deckAt(boat, me.deckX), turn: 0 },
        'stand',
        0.5,
        why,
      );
      return;
    }
    const column = onDeck.columns[k] ?? 0;
    const porter: Porter = {
      ...{ does: '', bears: null, piece: null, slot: null, stands: null, site: onDeck, column },
    };
    this.porters.set(me, porter);
    const isOver = (): boolean => !this.isOn;
    const first = { ahead: column, side: onDeck.lane };
    yield* goesOver(me, boat, { ...first, height: deckAt(boat, first.ahead), turn: 0 }, why, isOver);
    if (k === 0 && !plank.isOut) yield* this.hauls(me, porter, why, true);
    let round = 0;
    while (this.isOn) {
      if (k === 0) yield* this.begins(me, porter, why);
      // The others wait at the heap until the first of them has looked what there is to do.
      yield this.waits(me, porter, 0, why, () => !this.isOn || this.round > round);
      round = this.round;
      if (!this.isOn || k >= this.men) break;
      const { lands, brings, men, onLanded, onReady, aboardNext } = this;
      if (!onLanded || !onReady || !aboardNext) break;
      porter.does = k < lands ? 'unloads' : 'loads';
      if (k < lands) yield* this.takes(me, porter, k, onDeck, why);
      // Whoever has nothing to carry ashore follows those who have, once they are done there.
      const isFree = (): boolean => this.out === k && (k < lands || this.over === k);
      yield this.waits(me, porter, 0, why, () => !this.isOn || this.isNext(isFree()));
      this.out++;
      this.wentAt = this.town.seconds;
      porter.site = null;
      yield* this.goesAshore(me, why, onDeck.lane);
      if (porter.bears) {
        // His place is his as soon as he is on his way to it: the one behind him may be at his own before he is there.
        this.comesTo(porter, onLanded, k);
        yield* this.walksTo(me, onLanded, porter.column, why);
        yield* this.puts(me, porter, k, onLanded, why);
      }
      if (k < brings) {
        porter.does = 'loads';
        if (porter.site) yield this.waits(me, porter, -Math.PI / 2, why, () => !this.isOn || this.over === k);
        this.over++;
        yield* this.changesOver(me, porter, onLanded, onReady, k, why);
        this.there++;
        yield* this.takes(me, porter, k, onReady, why);
      } else this.there++;
      const isNext = (): boolean =>
        this.there === men && this.back === men - 1 - k && this.isBehind(me, k + 1);
      yield this.waits(me, porter, -Math.PI / 2, why, () => !this.isOn || isNext());
      const isFirst = this.back === 0;
      if (isFirst) {
        yield* this.stepsBack(me, porter, why);
        yield* this.sets(me, why);
      }
      this.back++;
      this.wentAt = this.town.seconds;
      if (!isFirst) yield* this.stepsBack(me, porter, why);
      porter.site = null;
      yield* this.comesAboard(me, why, onDeck.lane);
      this.comesTo(porter, aboardNext, k);
      if (porter.bears) yield* this.puts(me, porter, k, aboardNext, why);
      porter.does = '';
    }
    if (k === 0 && this.isOn) {
      yield* this.hauls(me, porter, why, false);
      this.isOn = false;
      this.isDone = true;
    }
    this.porters.delete(me);
  }

  /** Whether one of the men is ashore, or on the plank, and has nothing more to do there. */
  isAway(me: Being): boolean {
    return me.ashore && (this.plank?.isOut ?? false) && this.gang.includes(me.n) && me.role === 'hand';
  }

  /** Over the plank he goes back on board. */
  *comesBack(me: Being, why: Why): Row {
    yield* this.comesAboard(me, why, this.onDeck?.lane ?? 0);
  }

  /** Whether it is his turn to go: the one before him has a start of a few steps. */
  private isNext(isHe: boolean): boolean {
    return isHe && this.town.seconds - this.wentAt >= AFTER;
  }

  /** Whether he who goes back before him has got so far that he comes to the plank before him too, whichever way each has to it. */
  private isBehind(me: Being, k: number): boolean {
    const { boat, gang, plank } = this;
    const { members } = boat.company;
    const other = k < this.men ? members.find(({ role, n }) => role === 'hand' && n === gang[k]) : undefined;
    if (!plank || !other?.ashore || plank.under(other) !== null) return true;
    const { end } = plank;
    return apart(other, end) + AFTER * PACE <= apart(me, end);
  }

  /** He has his place before a heap from now on. */
  private comesTo(porter: Porter, site: Site, k: number): void {
    porter.site = site;
    porter.column = site.columns[k] ?? 0;
  }

  /** He stands at his place, turned so much, until something is so. */
  private waits(me: Being, { site, column }: Porter, turn: number, why: Why, until: () => boolean): Ride {
    if (!site)
      return ashore(this.boat, { x: me.x, y: me.y }, 'stand', Number.POSITIVE_INFINITY, why, { until });
    const at = { ahead: column, side: site.lane };
    return site.goes(me, at, turn, 'stand', Number.POSITIVE_INFINITY, why, until);
  }

  /** The first of them sees what there is to do in the next round; and whether the plank still lies well. */
  private *begins(me: Being, porter: Porter, why: Why): Row {
    const { gang, plank, quay } = this;
    const n = gang.length;
    this.isBetween = true;
    yield this.waits(me, porter, 0, why, () => !this.isOn || !this.isAtRope());
    this.isBetween = false;
    const isDry = this.isLow && quay?.landed.isDry && quay.ready.isDry;
    if (this.round > 0) {
      this.toLand -= this.lands;
      this.toBring -= this.brings;
    }
    this.lands = Math.min(n, this.toLand);
    this.brings = this.toLand <= n ? Math.min(n, this.toBring) : 0;
    if (!isDry) this.lands = this.brings = 0;
    const isGood = !plank || !quay || this.isGood(plank, plank.at, quay);
    const foot = isGood || !plank || !quay ? null : this.footOf(plank, quay);
    // Nowhere can one step off it with dry feet any more.
    if (!isGood && !foot) this.lands = this.brings = 0;
    this.men = Math.max(this.lands, this.brings);
    this.out = 0;
    this.over = 0;
    this.back = 0;
    this.there = 0;
    this.wentAt = this.town.seconds;
    this.round++;
    this.linesUp();
    if (this.men === 0 || !plank || !foot) return;
    plank.comesOut(foot, false);
    const { boat } = this;
    const at = { ahead: me.deckX, side: me.deckY, height: deckAt(boat, me.deckX), turn: 0 };
    yield aboard(boat, at, 'stand', MOVES + 0.1, why, { ...this.walks(me) });
  }

  /** Where each of them stands in this round: before what is left to take, and ashore before what is still empty. */
  private linesUp(): void {
    const { gang, onDeck, onLanded, onReady, filled, lands, brings, cargo } = this;
    if (onDeck && lands > 0) {
      const left = onDeck.plan.filter((slot) => (cargo.pieces as readonly Slot[]).includes(slot));
      onDeck.columns = onDeck.row(left, lands);
    }
    for (const [{ n }, porter] of this.porters) if (onDeck) this.comesTo(porter, onDeck, gang.indexOf(n));
    if (onLanded)
      onLanded.columns = onLanded.row(
        onLanded.plan.filter((slot) => !filled.has(slot)),
        lands,
      );
    if (onReady) onReady.columns = onReady.row(onReady.heap.pieces, brings);
  }

  /**
   * How far along a heap he can step towards a thing: until he stands before it, or as far as the others leave him room:
   * those who are there, those who are still to come, and those who have nothing to do in this round and have not gone yet.
   */
  private stepsTo(k: number, { heap, columns, along }: Site, column: number, ahead: number): number {
    const { gang, men, boat, porters, cargo } = this;
    const { members } = boat.company;
    let [from, to] = [-9, 9];
    gang.forEach((number, j) => {
      const other = members.find(({ role, n }) => role === 'hand' && n === number);
      if (j === k || !other) return;
      const porter = porters.get(other);
      // On deck the last of them comes back first, and ashore the first comes first.
      const comes = !porter || (heap === cargo ? j < k : j > k);
      let at = j < men ? (comes ? columns[j] : null) : along(other);
      if (porter?.site?.heap === heap) at = porter.column;
      if (typeof at !== 'number') return;
      if (at < column) from = Math.max(from, at + APART.least);
      else to = Math.min(to, at - APART.least);
    });
    return from > to ? column : within(ahead, from, to);
  }

  /** Before the first of them goes back he moves the foot of the plank, if the water has come there meanwhile. */
  private *sets(me: Being, why: Why): Row {
    const { plank, quay, boat } = this;
    if (!plank || !quay || this.isGood(plank, plank.at, quay)) return;
    const foot = this.footOf(plank, quay);
    if (!foot) return;
    const [a, b] = [plank.end, pointOf(boat, plank.rail)];
    const heading = Math.atan2(b.y - a.y, b.x - a.x);
    const at = { x: a.x - Math.cos(heading) * REACH, y: a.y - Math.sin(heading) * REACH, face: heading };
    for (const point of this.wayAshore({ x: me.x, y: me.y }, at).slice(0, -1))
      yield ashore(boat, point, 'stand', 0, why, this.walks(me));
    yield ashore(boat, at, 'lift', DOWN, why, this.walks(me));
    plank.comesOut(foot, false);
    yield ashore(boat, at, 'lift', MOVES + 0.1, why, this.walks(me));
  }

  /** The point behind his place at a heap on the dock where one gets past those who stand there, and off its mats. */
  private behind(heap: Pile, lane: number, column: number): Point {
    const { x, y } = heap.at({ ahead: column, side: Math.max(lane + BACK, heap.room.right + FEET) });
    return { x, y };
  }

  /** Behind those who still stand at a heap. */
  private *stepsBack(me: Being, { site, column }: Porter, why: Why): Row {
    if (!(site?.heap instanceof Pile)) return;
    yield ashore(this.boat, this.behind(site.heap, site.lane, column), 'stand', 0, why, this.walks(me));
  }

  /** He hauls the head of the plank up to her rail by its rope, or lets it down. */
  private *hauls(me: Being, porter: Porter, why: Why, out: boolean): Row {
    const { boat, plank, onDeck, quay, bank } = this;
    if (!plank || !onDeck || !quay) return;
    const at = { ahead: plank.rail.ahead, side: onDeck.lane };
    porter.does = 'plank';
    const turn = (bank * Math.PI) / 2;
    yield onDeck.goes(me, at, turn, 'stand', 0.4, why);
    if (out) {
      const foot = this.footOf(plank, quay);
      if (!foot) {
        this.isOn = false;
        this.notBefore = this.town.seconds + LATER;
        porter.does = '';
        yield onDeck.goes(me, at, turn, 'stand', 1, why);
        return;
      }
      plank.comesOut(foot, false);
    } else plank.goesIn();
    plank.hauler = me;
    yield onDeck.goes(me, at, turn, 'haul', HAULS + 0.1, why, () => plank.isOut || plank.isIn);
    plank.hauler = null;
    porter.does = '';
    if (out) yield aboard(boat, { ...at, height: deckAt(boat, at.ahead), turn: 0 }, 'stand', 0, why);
  }

  /** Along the deck, up on the plank and down over it to its foot. */
  private *goesAshore(me: Being, why: Why, lane: number): Row {
    const { boat, plank } = this;
    if (!plank) return;
    const { rail } = plank;
    const on = (): number => deckAt(boat, me.deckX);
    yield aboard(boat, { ahead: rail.ahead, side: lane, height: 0, turn: 0 }, 'stand', 0, why, {
      on,
      ...this.walks(me),
    });
    yield aboard(boat, rail, 'stand', 0, why, { on, ...this.walks(me) });
    yield ashore(boat, plank.end, 'stand', 0, why, this.walks(me));
  }

  private *comesAboard(me: Being, why: Why, lane: number): Row {
    const { boat, plank } = this;
    if (!plank?.at) return;
    const { rail, end } = plank;
    const on = (): number => deckAt(boat, me.deckX);
    for (const point of this.wayAshore({ x: me.x, y: me.y }, end).slice(0, -1))
      yield ashore(boat, point, 'stand', 0, why, this.walks(me));
    yield ashore(boat, end, 'stand', 0, why, this.walks(me));
    yield aboard(boat, rail, 'stand', 0, why, { on, ...this.walks(me) });
    yield aboard(boat, { ahead: rail.ahead, side: lane, height: 0, turn: 0 }, 'stand', 0, why, {
      on,
      ...this.walks(me),
    });
  }

  /** From where he is on the bank to a heap on the dock, up to the point behind his place there. */
  private *walksTo(me: Being, { heap, lane }: Site, column: number, why: Why): Row {
    for (const { x, y } of this.wayAshore({ x: me.x, y: me.y }, this.behind(heap as Pile, lane, column)))
      yield ashore(this.boat, { x, y }, 'stand', 0, why, this.walks(me));
  }

  /** From one heap on the dock to the other, behind those who still stand there; also he who comes from the plank with empty hands. */
  private *changesOver(me: Being, porter: Porter, from: Site, to: Site, k: number, why: Why): Row {
    if (porter.site) yield* this.stepsBack(me, porter, why);
    else yield* this.walksTo(me, from, 0, why);
    this.comesTo(porter, to, k);
    yield* this.stepsBack(me, porter, why);
  }

  /** Bends down for a thing of a heap, and comes up with it on his shoulder or on his head. */
  private *takes(me: Being, porter: Porter, k: number, site: Site, why: Why): Row {
    const inward = (-site.front * Math.PI) / 2;
    const { heap, front, lane } = site;
    const aside = ({ ahead }: Spot): number => Math.abs(ahead - this.stepsTo(k, site, porter.column, ahead));
    let piece: Piece | undefined;
    for (let n = 0; n < TRIES; n++) {
      // What he can step to first, of that what lies at his feet, and of that what is nearest to him.
      const cost = (at: Spot): number =>
        4 * aside(at) + 0.3 * Math.abs(at.ahead - porter.column) - 0.6 * front * at.side;
      [piece] = this.looseIn(site).sort((a, b) => cost(a) - cost(b));
      // Whoever stands in his way there will soon be gone, or has just bent down for what lies on something nearer.
      const isBusy = this.others(me).some((other) => other.piece && other.stands?.heap === heap);
      if (piece && (aside(piece) < SIDEWAYS || (this.men === this.gang.length && !isBusy))) break;
      yield site.goes(me, { ahead: porter.column, side: lane }, inward, 'stand', LOOKS, why);
    }
    if (!piece) return;
    porter.column = this.stepsTo(k, site, porter.column, piece.ahead);
    const { column } = porter;
    porter.piece = piece;
    const at = this.standsAt(me, site, column, piece, piece);
    porter.stands = { heap, at };
    const turn = Math.atan2(piece.side - at.side, piece.ahead - column);
    yield site.goes(me, at, turn, 'lift', DOWN, why);
    heap.removes(piece);
    porter.piece = null;
    porter.bears = piece;
    me.carry(...BORNE[piece.good]);
    yield site.goes(me, at, turn, 'lift', UP, why);
    yield site.goes(me, { ahead: column, side: lane }, inward, 'stand', 0, why);
    porter.stands = null;
  }

  /** Bends down with what he carries and puts it in its place in a heap. */
  private *puts(me: Being, porter: Porter, k: number, site: Site, why: Why): Row {
    const { bears } = porter;
    if (!bears) return;
    const { heap, front, lane } = site;
    const inward = (-front * Math.PI) / 2;
    const aside = ({ ahead }: Spot): number => Math.abs(ahead - this.stepsTo(k, site, porter.column, ahead));
    let slot: Slot | undefined;
    for (let n = 0; n < TRIES; n++) {
      // Of those to which he can step the farthest first, so that nobody has to reach over what stands there already.
      const cost = (at: Slot): number =>
        4 * aside(at) + 0.3 * Math.abs(at.ahead - porter.column) + 1.5 * front * at.side + 9 * at.up;
      [slot] = this.emptyIn(site, bears.good, me).sort((a, b) => cost(a) - cost(b));
      // Perhaps one of the others is just putting down what the next thing can lie on, nearer to him.
      const isBusy = this.others(me).some((other) => other.slot && other.stands?.heap === heap);
      if (slot && (aside(slot) < SIDEWAYS || !isBusy)) break;
      yield site.goes(me, { ahead: porter.column, side: lane }, inward, 'stand', LOOKS, why);
    }
    slot ??= site.plan.find((other) => other.good === bears.good && !this.filled.has(other));
    if (slot) {
      porter.slot = slot;
      porter.column = this.stepsTo(k, site, porter.column, slot.ahead);
      const { column } = porter;
      const at = this.standsAt(me, site, column, slot);
      porter.stands = { heap, at };
      const turn = Math.atan2(slot.side - at.side, slot.ahead - column);
      yield site.goes(me, { ahead: column, side: lane }, inward, 'stand', 0, why);
      yield site.goes(me, at, turn, 'lift', DOWN, why);
      heap.adds({ ...slot, seed: bears.seed });
      this.filled.add(slot);
      me.putDown();
      porter.bears = null;
      porter.slot = null;
      yield site.goes(me, at, turn, 'lift', UP, why);
      yield site.goes(me, { ahead: column, side: lane }, inward, 'stand', 0, why);
      porter.stands = null;
    }
    porter.bears = null;
    me.putDown();
  }
}
