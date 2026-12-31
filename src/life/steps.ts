// SPDX-License-Identifier: GPL-3.0-or-later
//
// The plain steps of which every life is made: go there, stay and do this, follow that one, fly over to
// there. A company writes a life as a row of them, in the order in which they happen:
//
//   *live(dog) {
//     yield goInto(home, 'home');
//     yield stayTill('sleep', 5.5);
//     yield go(bank, 'water');
//     yield stay('drink', 4);
//   }
//
// Each `yield` comes back when the step is done, with true if it went as wanted and false if not (the
// way was closed, the one to be followed has gone).
import type { Building } from '../core/types';
import type { Being } from './being';
import type { Door, Spot } from './places';
import type { WayOf } from './ways';
import type { Why } from './whys';

/** A life, or a part of one. */
export type Row = Generator<Step, void, boolean>;

interface Told {
  /** One word for what it is about: `water`, `home`, `graze`. The diary and the card are made of it. */
  why: Why;
}

export interface Go extends Told {
  do: 'go';
  x: number;
  y: number;
  /** Height at the end, for a place on a roof or a stair. */
  z: number;
  /** Turns so when it has come there; null: stays as it came. */
  face: number | null;
  /** Share of its own pace; above 1 it hurries, trots, runs. */
  pace: number;
  /** Near enough: tiles from the goal at which the step is done. */
  near: number;
  /** Which ways it may take, when not those of its kind. */
  by: WayOf | null;
  /** The building in which the goal lies: it is entered by its door. */
  into: Building | null;
  /** The same for a pen or a post between the houses, which is no building: the way in. */
  gate: Door | null;
  /** Out of sight at the end: indoors. */
  hide: boolean;
  /** Whoever leads others stands still on the way as long as this is so. */
  waits: (() => boolean) | null;
  /** On the way out through a yard and its gate no faster than this, in tiles a second: another is right before it. */
  atMost: (() => number) | null;
  /** The act of going when it is not that of its speed: `creep`. */
  gait: string;
  /** Goes round whoever stands in its way. If not, it lets itself be held up there: the step ends, and it thinks again. */
  insists: boolean;
  /** The way there, where it is known already: the ends of its straight stretches. */
  way: readonly Point[] | null;
  /** That way is trodden into the ground: it keeps to it and to no side of its own, also over the dry bed of the river. */
  trodden: boolean;
  /** At the brink of water that is deeper than this, in tiles, it stops. */
  deep: number;
}

export interface Stay extends Told {
  do: 'stay';
  act: string;
  /** Ends when the first of these is so: seconds of the town's time, an hour of its clock, or the test. */
  seconds: number;
  hour: number;
  until: (() => boolean) | null;
  face: number | null;
}

export interface Follow extends Told {
  do: 'follow';
  whom: Being;
  /** Where it keeps, seen from the one it follows: so far behind, and so far to the right. */
  behind: number;
  side: number;
  /** Where the one it follows is going, if that and not the way it faces tells what is behind. */
  towards: Point | null;
  /** The quickest it goes to keep up, tiles a second, as long as it is within three tiles. */
  most: number;
  seconds: number;
  until: (() => boolean) | null;
}

export interface Fly extends Told {
  do: 'fly';
  x: number;
  y: number;
  /** Height at which it settles: 0 the ground, a bough, a roof. */
  z: number;
  /** Height at which it travels; 0: as its kind does. */
  high: number;
  /** Straight down onto the point, as a kingfisher into the water, and not round against the wind. */
  plunge: boolean;
  /** Only through the point and on, without settling: it is still on the wing when the step is done. */
  through: boolean;
}

/** How a bird keeps to the air: in slow circles, darting to and fro, or hanging on one spot against the wind. */
export type AirWay = 'round' | 'dart' | 'hang';

export interface Soar extends Told {
  do: 'soar';
  /** The middle of its rounds, their height above the ground, and how wide they are. */
  x: number;
  y: number;
  z: number;
  radius: number;
  way: AirWay;
  /** Whom it goes with instead of a fixed point: a kite over a cart, swallows round a herd. */
  over: Being | null;
  /** Which way round: 1 or -1, for a flock that goes round together; 0: each its own way. */
  side: number;
  seconds: number;
  until: (() => boolean) | null;
}

/** On somebody's back or deck, borne along: a bird on a cow, a rower in his boat. */
export interface Ride extends Told {
  do: 'ride';
  whom: Being;
  act: string;
  /**
   * Its seat, seen from the middle of whoever bears it: tiles before that and to the right of it, and the
   * height of the back or deck, all for a bearer as large as its model.
   */
  ahead: number;
  side: number;
  height: () => number;
  /** The way it faces, against that of its bearer; and how steeply the deck rises to the bow under whoever lies there. */
  turn: number;
  rise: number;
  seconds: number;
  until: (() => boolean) | null;
  /** On the deck of a boat: it walks to its seat, and its seconds begin when it is there. */
  walks: boolean;
  /** Its place is in the deck house, where nobody sees it. */
  inside: boolean;
  /** How far on in its act it is, 0 to 1, for a crew that rows as one; null: each in its own time. */
  beat: (() => number) | null;
  /** Its place is a point of the bank beside the boat, and stays there when the river moves her; null: it is on board. */
  ashore: Point | null;
  /** Where the water between her and the bank is too deep to stand in it swims; whoever is only taken over does not. */
  swims: boolean;
  /** How high the plank is that leads from the bank to her rail, where he is on it; null: he is not. */
  over: (() => number | null) | null;
  /** How fast he goes there, in tiles a second, for those who go one behind the other; 0: each as he does. */
  pace: number;
}

/**
 * What the helm of a boat asks for at one moment. The company that has her keeps one of these for her, and writes it
 * anew at every look.
 */
export interface Helm {
  /** The point that she makes for. */
  x: number;
  y: number;
  /** How fast she is driven through the water, tiles a second; 0: she drifts. */
  through: number;
  /** What is seen of her: `row`, or `stand` with the oars shipped, also under sail; and what is done with her sail. */
  act: string;
  /** Her crew works oars, paddles or poles: only then can they help to stop her. */
  driven: boolean;
  /** How the water runs where she is, tiles a second. */
  streamX: number;
  streamY: number;
  /** Poles and ropes bring her to that point and hold her there, turned so; null: she is under way. */
  berth: number | null;
  /** How her crew holds her in the stream, whichever way that carries her; null: she points so that she comes to her point. */
  points: number | null;
}

/** A boat goes where her helm says, for as long as that is wanted. */
export interface Sail extends Told {
  do: 'sail';
  helm: (me: Being, dt: number) => Helm;
  seconds: number;
  until: (() => boolean) | null;
}

/** One leap under the pull of the earth: a fish out of the water, a cat up on to a wall. */
export interface Leap extends Told {
  do: 'leap';
  /** Where it comes down, and how high that is. */
  x: number;
  y: number;
  z: number;
  /** The top of its way, in tiles above the higher of the two ends. */
  high: number;
  act: string;
  /** Where it sprang from, and how deep it was in the water there: filled in when it springs. */
  from: { x: number; y: number; z: number; sunk: number };
}

export type Step = Go | Stay | Follow | Fly | Soar | Ride | Sail | Leap;

export interface Point {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly face?: number;
  /** The way there from where one stands, for whoever has looked for it already. */
  readonly way?: readonly Point[];
}

export interface StayWish {
  face?: number;
  until?: () => boolean;
}

export type GoWish = Partial<
  Pick<
    Go,
    | 'pace'
    | 'near'
    | 'by'
    | 'into'
    | 'gate'
    | 'face'
    | 'waits'
    | 'atMost'
    | 'gait'
    | 'insists'
    | 'trodden'
    | 'deep'
  >
>;

/** Goes to a point or place. With `into` the place lies in a building, with `gate` in a pen: it goes in by the door. */
export function go(to: Point, why: Why, wish: GoWish = {}): Go {
  return {
    do: 'go',
    why,
    x: to.x,
    y: to.y,
    z: to.z ?? 0,
    face: wish.face === undefined ? (to.face ?? null) : wish.face,
    pace: wish.pace ?? 1,
    near: wish.near ?? 0.05,
    by: wish.by ?? null,
    into: wish.into ?? null,
    gate: wish.gate ?? null,
    hide: false,
    waits: wish.waits ?? null,
    atMost: wish.atMost ?? null,
    gait: wish.gait ?? '',
    insists: wish.insists ?? true,
    way: to.way ?? null,
    trodden: wish.trodden ?? false,
    deep: wish.deep ?? Number.POSITIVE_INFINITY,
  };
}

/** Goes into a building and out of sight. Whatever step comes next begins at its door. */
export function goInto(building: Building, why: Why, pace = 1): Go {
  const middle = { x: building.x + building.w / 2, y: building.y + building.h / 2 };
  return { ...go(middle, why, { into: building, pace }), hide: true };
}

/**
 * Does something on the spot for so many seconds of the town's time. An hour of its day is about ten. The act tells
 * what it is about where it is itself one of the words for that (whys.ts); where not, that has to be said.
 */
export function stay(act: Why, seconds: number, why?: Why, more?: StayWish): Stay;
export function stay(act: string, seconds: number, why: Why, more?: StayWish): Stay;
export function stay(act: string, seconds: number, why = act as Why, more: StayWish = {}): Stay {
  return { do: 'stay', why, act, seconds, hour: -1, until: more.until ?? null, face: more.face ?? null };
}

/** Does something on the spot until its clock shows an hour: `stayTill('sleep', 5.5)`. */
export function stayTill(act: Why, hour: number, why?: Why): Stay;
export function stayTill(act: string, hour: number, why: Why): Stay;
export function stayTill(act: string, hour: number, why = act as Why): Stay {
  return { do: 'stay', why, act, seconds: Number.POSITIVE_INFINITY, hour, until: null, face: null };
}

/** Waits until something is so, but no longer than so many seconds. */
export function waitFor(until: () => boolean, most: number, act = 'stand', why: Why = 'wait'): Stay {
  return { do: 'stay', why, act, seconds: most, hour: -1, until, face: null };
}

/**
 * Keeps near somebody for so many seconds: `behind` and to the `side` of the way they face, or, with `towards`, of the way from them to
 * that point, whichever way they happen to look. `most`: how quickly it goes at most to keep up, unless it is left far behind.
 */
export function follow(
  whom: Being,
  seconds: number,
  why: Why = 'follow',
  more: { behind?: number; side?: number; until?: () => boolean; towards?: Point; most?: number } = {},
): Follow {
  const { behind = 0.4, side = 0, until = null, towards = null, most = Number.POSITIVE_INFINITY } = more;
  return { do: 'follow', why, whom, behind, side, towards, most, seconds, until };
}

/** Takes wing, and settles at a place, coming down against the wind. */
export function fly(
  to: Point,
  why: Why,
  how: { high?: number; plunge?: boolean; through?: boolean } = {},
): Fly {
  const { high = 0, plunge = false, through = false } = how;
  return { do: 'fly', why, x: to.x, y: to.y, z: to.z ?? 0, high, plunge, through };
}

/**
 * Keeps to the air over a point for so many seconds, `z` tiles high. When the step is done it is still on the
 * wing: the next one is another `soar`, or a `fly` that brings it down.
 */
export function soar(
  over: Point,
  seconds: number,
  why: Why = 'soar',
  how: { radius?: number; way?: AirWay; over?: Being; side?: number; until?: () => boolean } = {},
): Soar {
  const { radius = 3, way = 'round', side = 0, until = null } = how;
  const { x, y, z = 3 } = over;
  return { do: 'soar', why, x, y, z, radius, way, over: how.over ?? null, side, seconds, until };
}

/**
 * Sits or stands on somebody for so many seconds and is borne along. It has to be there already, or nearly:
 * it takes its seat with a step. `height`: tiles above the ground, which may change while the bearer lies down.
 */
export function ride(
  whom: Being,
  act: string,
  seconds: number,
  why: Why,
  seat: { ahead?: number; side?: number; height: () => number; turn?: number; until?: () => boolean },
): Ride {
  const { ahead = 0, side = 0, height, turn = 0, until = null } = seat;
  const on = {
    rise: 0,
    walks: false,
    inside: false,
    beat: null,
    ashore: null,
    swims: false,
    over: null,
    pace: 0,
  };
  return { do: 'ride', why, whom, act, ahead, side, height, turn, seconds, until, ...on };
}

/** Whoever does that has his whole length on the planks. */
const LIES: ReadonlySet<string> = new Set(['sleep']);

/** How somebody goes who changes from a boat to the bank, or back: see `Ride`. */
interface OnTheWay {
  swims?: boolean;
  over?: () => number | null;
  pace?: number;
}

/** A place on the deck of a boat (`BodyRef.seats`), or any other point of it. */
export type Deck = Readonly<Pick<Ride, 'ahead' | 'side' | 'turn'> & { height: number; rise?: number }>;

/**
 * Goes to a place on board of a boat and does something there for so many seconds, or until something is so. Whoever
 * comes from the bank walks to her rail and steps over it. `on`: how high the deck is where he is on his way there;
 * `inside`: the place is in the deck house, and he has crept in at its door before.
 */
export function aboard(
  boat: Being,
  { ahead, side, height, turn, rise = 0 }: Deck,
  act: string,
  seconds: number,
  why: Why,
  more: {
    until?: () => boolean;
    beat?: () => number;
    on?: () => number;
    inside?: boolean;
  } & OnTheWay = {},
): Ride {
  const { until = null, beat = null, on = (): number => height, inside = false } = more;
  const { swims = false, over = null, pace = 0 } = more;
  return {
    do: 'ride',
    why,
    whom: boat,
    act,
    ahead,
    side,
    height: on,
    turn,
    rise: LIES.has(act) ? rise : 0,
    seconds,
    until,
    walks: true,
    inside,
    beat,
    ashore: null,
    swims,
    over,
    pace,
  };
}

/**
 * Steps from a boat to a point of the bank beside her, or from there to another, and does something there. He belongs
 * to her all the while and goes straight there: the point has to be near, and nothing may stand in the way.
 */
export function ashore(
  boat: Being,
  to: Point,
  act: string,
  seconds: number,
  why: Why,
  more: { until?: () => boolean } & OnTheWay = {},
): Ride {
  const step = aboard(boat, { ahead: 0, side: 0, height: 0, turn: 0 }, act, seconds, why, more);
  step.ashore = to;
  return step;
}

/** Lets a boat go where her helm says, for so many seconds or until something is so. */
export function sail(
  helm: Sail['helm'],
  seconds: number,
  why: Why,
  until: (() => boolean) | null = null,
): Sail {
  return { do: 'sail', why, helm, seconds, until };
}

/** Springs to a point: `high` tiles above it, or above where it is now if that is higher, is the top of its way. */
export function leap(to: Point, high: number, why: Why, act = 'leap'): Leap {
  return { do: 'leap', why, x: to.x, y: to.y, z: to.z ?? 0, high, act, from: { x: 0, y: 0, z: 0, sunk: 0 } };
}

export type { Spot };
