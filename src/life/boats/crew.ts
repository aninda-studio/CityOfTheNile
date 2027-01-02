// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the crews of all boats share: their places on board, the time in which they row or paddle, the step over her
// rail to the bank and back, and the way from one place on a deck to another.
import { outOf } from '../afloat';
import type { Being } from '../being';
import { type Hull, hullOf } from '../kinds/boats';
import { aboard, type Deck, type Point, type Row, type Step } from '../steps';
import type { BodyRef, Seat } from '../types';
import type { Why } from '../whys';

/** A stroke with paddles takes so many seconds; that with oars is the boat's own act, and her crew goes by it. */
const PADDLES = 1.7;
/** Over the stem of a boat whose list of places says nothing of it: so far before the middle, as a share of her length, and that high above the water. */
const STEM = 0.44;
const RAIL = 0.16;
/** Places that do not lie on her deck: on the roof of the house, and on her rail. */
const OFF_DECK: ReadonlySet<string> = new Set(['roof', 'tie', 'over', 'plank']);

const NONE: readonly Seat[] = [];
/** Lists of places, kept for each hull: they are asked for at every look, and the same place is always the same object. */
const PLACES = new WeakMap<BodyRef, Map<string, readonly Seat[]>>();

function placesOf(
  { body }: Being,
  name: string,
  among: (seats: readonly Seat[]) => readonly Seat[],
): readonly Seat[] {
  if (!body) return NONE;
  let kept = PLACES.get(body);
  if (!kept) {
    kept = new Map();
    PLACES.set(body, kept);
  }
  let places = kept.get(name);
  if (!places) {
    places = among(body.seats ?? NONE);
    kept.set(name, places);
  }
  return places;
}

/** The places that a boat has for certain roles (art/blender/live/boats.py), in the order in which they are listed there. */
export const seatsOf = (boat: Being, ...roles: string[]): readonly Seat[] =>
  placesOf(boat, roles.join(' '), (seats) => seats.filter(({ role }) => roles.includes(role)));

/** The places of those who drive her with oars or with paddles, that nearest to the bow first. */
export function driversOf(boat: Being, by: Hull['by'] = hullOf(boat.kind).by): readonly Seat[] {
  const roles = by === 'row' ? ['row'] : ['paddle', 'paddle-left'];
  return placesOf(boat, `driven by ${by}`, (seats) =>
    seats.filter(({ role }) => roles.includes(role)).sort((a, b) => b.ahead - a.ahead),
  );
}

/** The places of those who steer her. What each does there is called like the place. */
export const steersOf = (boat: Being): readonly Seat[] =>
  seatsOf(boat, 'steer', 'steer-left', 'helm', 'helms');

/** What a man has in his hands for that: an oar of his own; one that lies on a post belongs to the boat. */
export const oarFor = (act: string): string =>
  act === 'steer' ? 'oar' : act === 'steer-left' ? 'oar-left' : '';

/** Which bank is on which side of a boat that points up the river: the west (-1) on her right (1). */
export const sideTo = (bank: -1 | 1): -1 | 1 => (bank < 0 ? 1 : -1);

/**
 * Where the long pole is put down to the bed of the river: on her right side (1) or on her left (-1), at the bow or at
 * the stern. A small boat has one such place on each side.
 */
export function poleAt(boat: Being, side: -1 | 1, atStern: boolean): Seat | undefined {
  const poles = seatsOf(boat, 'pole');
  const k = side > 0 ? 0 : 1;
  return (atStern ? poles[k + 2] : undefined) ?? poles[k];
}

/** Where somebody stands or sits for whom she has no place of his own. */
export const AMIDSHIPS: Deck = { ahead: 0, side: 0, height: 0.06, turn: 0 };

/**
 * The place on a boat's rail over which one comes on board of her when she lies with her bow on the bank. Where the prow
 * curls up high there is one on either side of it: 1 is on her right.
 */
export function stemOf(boat: Being, side: -1 | 1 = 1): Deck {
  const [right, left] = seatsOf(boat, 'over');
  const over = side < 0 ? (left ?? right) : right;
  return over ?? { ahead: boat.length * STEM, side: 0, height: RAIL, turn: 0 };
}

/** The place on her deck where somebody is, and the way he faces. */
export const whereOn = (boat: Being, { deckX, deckY, heading }: Being): Deck => ({
  ahead: deckX,
  side: deckY,
  height: deckAt(boat, deckX),
  turn: heading - boat.heading,
});

/** Before somebody steps over her bow he stands so far behind it, and so far beside the rail where he goes over that, in tiles. */
const BEHIND = 0.15;
const ASIDE = 0.115;

/** The place on deck just behind one of those on her rail. */
export function behindRail(boat: Being, { ahead: at, side: over, turn }: Deck): Deck {
  // Where one goes over her side the rail is beside him and not before him.
  const ahead = Math.abs(over) > 0.05 ? at : at - BEHIND;
  const side = Math.sign(over) * Math.max(0, Math.abs(over) - ASIDE);
  return { ahead, side, height: deckAt(boat, ahead), turn };
}

/** Goes over the deck to the place behind her rail, and stands there. */
export function* toTheRail(me: Being, boat: Being, rail: Deck, why: Why): Row {
  const behind = behindRail(boat, rail);
  yield* goesOver(me, boat, behind, why, () => false);
  yield aboard(boat, behind, 'stand', 0, why);
}

/** Over her rail to go ashore, or back on board from there: he steps up on it where it is, and not before. */
export function* overRail(me: Being, boat: Being, rail: Deck, why: Why, out: boolean): Row {
  const behind = behindRail(boat, rail);
  const on = (): number => {
    const far = Math.hypot(me.deckX - rail.ahead, me.deckY - rail.side);
    return me.ashore || outOf(boat, me.deckX, me.deckY) > -0.06 || far < 0.08 ? rail.height : behind.height;
  };
  yield aboard(boat, rail, 'stand', 0, why, { on, swims: true });
  if (!out) yield aboard(boat, behind, 'stand', 0, why, { on });
}

/** A place on the bank, seen from a boat. */
export function onTheBank(
  boat: Pick<Being, 'x' | 'y' | 'heading'>,
  { x, y }: Pick<Point, 'x' | 'y'>,
): Pick<Deck, 'ahead' | 'side'> {
  const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
  const [dx, dy] = [x - boat.x, y - boat.y];
  return { ahead: dx * c + dy * s, side: dy * c - dx * s };
}

/** Where a place on board is on the map, and how high over the ground: she turns, pitches and rolls with it. */
export function pointOf(
  boat: Being,
  { ahead, side, height }: Pick<Deck, 'ahead' | 'side' | 'height'>,
): { x: number; y: number; z: number } {
  const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
  const lifts = ahead * Math.sin(boat.pitch) - side * Math.sin(boat.roll);
  return {
    x: boat.x + c * ahead - s * side,
    y: boat.y + s * ahead + c * side,
    z: boat.z - boat.sunk + height + lifts,
  };
}

/** Puts somebody new on board at once, at a place on her deck. */
export function putAboard(me: Being, boat: Being, { ahead, side, height, turn }: Deck): void {
  const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
  me.x = boat.x + c * ahead - s * side;
  me.y = boat.y + s * ahead + c * side;
  me.z = height;
  me.deckX = ahead;
  me.deckY = side;
  me.heading = boat.heading + turn;
  me.bearer = boat;
}

/** How far on in their stroke a crew is, 0 to 1. */
export const strokeOf = (boat: Being, act: string): number =>
  act === 'row' ? boat.phase : (boat.company.town.seconds / PADDLES) % 1;

// ---------------------------------------------------------------- the way over the deck

/** A point of a deck, as one sees it from above. */
type Spot = Pick<Deck, 'ahead' | 'side'>;

/** The deck house, or two one behind the other: the lane beside it has its corners there, on the right; and one goes in at the doors. */
interface House {
  readonly front: Seat;
  readonly back: Seat;
  readonly doors: readonly Seat[];
}

/** So near to her middle line, in tiles, one is inside of it, or on its roof. */
const INDOORS = 0.1;
/** Points that are nearer to each other than that, in tiles, count as one; and so far along the lane one goes straight. */
const SAME = 0.04;
const NEXT = 0.12;
/** A place that is higher over the deck than that, in tiles, is on the roof of the house: one climbs up to it there. */
const CLIMBS = 0.05;
/** Nobody walks so near past the foot of the mast, in tiles: he goes round it that far from her middle line. */
const MAST = 0.06;
const ROUND = 0.1;
/** Seconds for which one is bent down at the door of the house before one is in, or upright again. */
const CREEPS = 0.8;
/** So far from the goods on the open deck one walks past them, and nearer than that nobody comes to them, in tiles. */
const BESIDE = 0.055;
const TOUCHES = 0.03;
/** In a small boat: how high an oarsman's bench is over the floor; and so far from her middle one goes past the others, in tiles. */
const BENCH = 0.0735;
const PAST = 0.075;

function houseOf(boat: Being): House | null {
  const [front, back] = seatsOf(boat, 'corner');
  const doors = seatsOf(boat, 'door');
  return front && back && doors.length > 0 ? { front, back, doors } : null;
}

/** The part of her open deck on which goods stand: from there to there along her, and from left to right. */
export interface Hold {
  readonly from: number;
  readonly to: number;
  readonly left: number;
  readonly right: number;
}

/** Null: what she is made for leaves no room for them. */
export function holdOf(boat: Being): Hold | null {
  const [a, b] = seatsOf(boat, 'cargo');
  return a && b ? { from: a.ahead, to: b.ahead, left: a.side, right: b.side } : null;
}

const apart = (a: Spot, b: Spot): number => Math.hypot(a.ahead - b.ahead, a.side - b.side);

const isIn = ({ front, back, doors }: House, at: Spot): boolean =>
  Math.abs(at.side) < INDOORS &&
  at.ahead < front.ahead - SAME &&
  at.ahead > back.ahead + SAME &&
  !doors.some((door) => apart(door, at) < SAME);

/** The door of the place in the house that is nearest to somebody. Of two houses each has its own, and two places. */
function doorOf(boat: Being, { doors }: House, at: Spot): Seat {
  let k = 0;
  let least = Number.POSITIVE_INFINITY;
  for (const [n, bed] of seatsOf(boat, 'cabin').entries()) {
    const far = apart(bed, at);
    if (far >= least) continue;
    least = far;
    k = n >> 1;
  }
  return doors[Math.min(doors.length - 1, k)];
}

/** On which side of her middle line a point is: 1 right, -1 left, 0 on it. */
const sideOf = ({ side }: Spot): number => (Math.abs(side) < SAME ? 0 : Math.sign(side));

/** How high her deck is so far before her middle: it rises to both ends. */
export function deckAt(boat: Being, ahead: number): number {
  const places = placesOf(boat, 'along her deck', (seats) =>
    seats.filter(({ role }) => !OFF_DECK.has(role)).sort((a, b) => a.ahead - b.ahead),
  );
  const k = places.findIndex((place) => place.ahead >= ahead);
  const next = places[k < 0 ? places.length - 1 : k];
  const last = places[Math.max(0, k - 1)] ?? next;
  if (!next || !last) return AMIDSHIPS.height;
  const long = next.ahead - last.ahead;
  const share = long > 1e-6 ? Math.max(0, Math.min(1, (ahead - last.ahead) / long)) : 1;
  return last.height + (next.height - last.height) * share;
}

/** The points on the way from one place of a deck to another: round the house, the goods and the mast, and in and out by the door. */
export function wayOver(boat: Being, from: Spot, to: Spot): Deck[] {
  const way = roundTheGoods(boat, from, roundTheHouse(boat, from, to), to);
  const { mast } = hullOf(boat.kind);
  if (mast === 0) return way;
  let last = from;
  for (let k = 0; k <= way.length; k++) {
    const next = way[k] ?? to;
    const share = (mast - last.ahead) / (next.ahead - last.ahead);
    if (share > 0 && share < 1) {
      const side = last.side + (next.side - last.side) * share;
      if (Math.abs(side) < MAST) {
        const beside = side || last.side || next.side || 1;
        way.splice(k++, 0, {
          ahead: mast,
          side: Math.sign(beside) * ROUND,
          height: deckAt(boat, mast),
          turn: 0,
        });
      }
    }
    last = next;
  }
  return way;
}

function roundTheHouse(boat: Being, from: Spot, to: Spot): Deck[] {
  const house = houseOf(boat);
  const way: Deck[] = [];
  if (!house) return way;
  const via = (ahead: number, side: number): void => {
    const point = { ahead, side };
    if (apart(way[way.length - 1] ?? from, point) >= SAME)
      way.push({ ...point, height: deckAt(boat, ahead), turn: 0 });
  };
  const a = isIn(house, from) ? doorOf(boat, house, from) : from;
  const b = isIn(house, to) ? doorOf(boat, house, to) : to;
  // From one bed to that beside it.
  if (a === b) return way;
  if (a !== from) via(a.ahead, a.side);
  round(house, a, b, via);
  if (b !== to) via(b.ahead, b.side);
  return way;
}

/** Whether the straight way from one point to another leads through a rectangle, or so near past it. */
function leadsThrough(a: Spot, b: Spot, { from, to, left, right }: Hold, near: number): boolean {
  let [first, last] = [0, 1];
  const sides = [
    [a.ahead, b.ahead - a.ahead, from - near, to + near],
    [a.side, b.side - a.side, left - near, right + near],
  ];
  for (const [at, goes, least, most] of sides) {
    if (Math.abs(goes) < 1e-9) {
      if (at <= least || at >= most) return false;
      continue;
    }
    const [s, t] = [(least - at) / goes, (most - at) / goes];
    first = Math.max(first, Math.min(s, t));
    last = Math.min(last, Math.max(s, t));
  }
  return first < last;
}

/**
 * On a large boat the way leads round the place of the goods too, whether there are any or not: past those of its
 * corners by which it is shortest. In a small one people sit there when nobody has goods with them.
 */
function roundTheGoods(boat: Being, from: Spot, way: readonly Deck[], to: Spot): Deck[] {
  const hold = houseOf(boat) && holdOf(boat);
  if (!hold) return [...way];
  const [back, front] = [hold.from - BESIDE, hold.to + BESIDE];
  const [left, right] = [hold.left - BESIDE, hold.right + BESIDE];
  const corners: readonly Spot[] = [
    { ahead: back, side: left },
    { ahead: front, side: left },
    { ahead: front, side: right },
    { ahead: back, side: right },
  ];
  const bars = (a: Spot, b: Spot): boolean => leadsThrough(a, b, hold, TOUCHES);
  const round: Deck[] = [];
  let last = from;
  for (const next of [...way, to]) {
    if (bars(last, next))
      for (const { ahead, side } of shortest(last, next, corners, bars))
        round.push({ ahead, side, height: deckAt(boat, ahead), turn: 0 });
    if (next !== to) round.push(next as Deck);
    last = next;
  }
  return round;
}

/** The corners past which one gets from one point to another on the shortest way, one way round or the other. */
function shortest(
  from: Spot,
  to: Spot,
  corners: readonly Spot[],
  bars: (a: Spot, b: Spot) => boolean,
): Spot[] {
  let best: Spot[] = [];
  let least = Number.POSITIVE_INFINITY;
  for (let first = 0; first < corners.length; first++)
    for (const step of [1, corners.length - 1]) {
      const path: Spot[] = [];
      let far = 0;
      let last = from;
      for (let n = 0; n < corners.length - 1; n++) {
        const corner = corners[(first + n * step) % corners.length];
        if (bars(last, corner)) break;
        far += apart(last, corner);
        path.push(corner);
        last = corner;
        if (bars(corner, to) || far + apart(corner, to) >= least) continue;
        least = far + apart(corner, to);
        best = [...path];
      }
    }
  return best;
}

/** Round the house from one point beside it, before it or behind it to another: past its corners. */
function round({ front, back }: House, a: Spot, b: Spot, via: (ahead: number, side: number) => void): void {
  const lane = front.side;
  const endOf = ({ ahead }: Spot): Seat | null =>
    ahead > front.ahead - SAME ? front : ahead < back.ahead + SAME ? back : null;
  const [from, to] = [endOf(a), endOf(b)];
  const [here, there] = [sideOf(a), sideOf(b)];
  if (from && from === to) {
    // Before a door there may be the mast.
    if ((here === 0) !== (there === 0)) via(from.ahead, lane * (here || there));
    return;
  }
  if (from) {
    const side = lane * (there || here || 1);
    via(from.ahead, side);
    via(to ? to.ahead : b.ahead, side);
    return;
  }
  if (to) {
    const side = lane * (here || there || 1);
    via(a.ahead, side);
    via(to.ahead, side);
    return;
  }
  if (here * there >= 0) {
    if (Math.abs(a.ahead - b.ahead) < NEXT) return;
    via(a.ahead, lane * (here || there || 1));
    via(b.ahead, lane * (here || there || 1));
    return;
  }
  const over = ({ ahead }: Seat): number => Math.abs(a.ahead - ahead) + Math.abs(b.ahead - ahead);
  const end = over(front) <= over(back) ? front : back;
  via(a.ahead, lane * here);
  via(end.ahead, lane * here);
  via(end.ahead, lane * there);
  via(b.ahead, lane * there);
}

/** Whether a place is a bed in the deck house: nobody sees who lies there. */
export const isInHouse = (at: Deck): boolean => (at as Partial<Seat>).role === 'cabin';

/**
 * Goes over the deck to one of her places, with empty hands, up and down with it as it rises to both ends. Whoever has
 * no wish to be there any more stops at the next corner. A deck house is lower than a man: one creeps in and out at its
 * door, and is out of sight inside.
 */
export function* goesOver(me: Being, boat: Being, to: Deck, why: Why, until: () => boolean): Row {
  if (me.bearer !== boat || me.skips > 0) return;
  const from = { ahead: me.deckX, side: me.deckY };
  if (apart(from, to) < SAME) return;
  me.hold('');
  const on = (): number => deckAt(boat, me.deckX);
  const way = wayOver(boat, from, to);
  /** Bent down at the door, on the way to a bed; whoever comes out of it looks the other way. */
  const creeps = (door: Deck, bed: Spot, out: boolean): Step => {
    const turn = bed.ahead < door.ahead === out ? 0 : Math.PI;
    return aboard(boat, { ...door, turn }, 'squat', CREEPS, why, { on });
  };
  if (me.hidden && way[0]) yield creeps(way[0], from, true);
  for (const point of isInHouse(to) ? way : [...way, to]) {
    const climbs = Math.abs(point.height - deckAt(boat, point.ahead)) > CLIMBS;
    yield aboard(boat, point, 'stand', 0, why, climbs ? {} : { on });
    if (until()) return;
  }
  const door = way[way.length - 1];
  if (isInHouse(to) && door) yield creeps(door, to, false);
}

/**
 * The points past which one gets from the stem of a small boat to a seat in her: over the place of the man who stands
 * ashore and holds her, and past the others of her crew, on the side where they do not sit.
 */
export function gangway(boat: Being, seat: Deck): Deck[] {
  const { height } = seat;
  const way: Deck[] = [];
  for (const [k, { role, ahead, side }] of driversOf(boat).entries()) {
    if (ahead < seat.ahead) break;
    // An oarsman's bench is a step higher than the floor.
    if (k === 0) way.push({ ahead, side, turn: 0, height: height + (role === 'row' ? BENCH : 0) });
    else if (way[0] && ahead < way[0].ahead - SAME)
      way.push({ ahead, side: side < 0 ? PAST : -PAST, turn: 0, height });
  }
  return way;
}
