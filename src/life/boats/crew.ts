// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the crews of all boats share: their places on board, the time in which they row or paddle, and the step from
// the bank over the stem.
import type { Being } from '../being';
import { type Hull, hullOf } from '../kinds/boats';
import type { Deck, Point } from '../steps';
import type { Seat } from '../types';

/** A stroke with paddles takes so many seconds; that with oars is the boat's own act, and her crew goes by it. */
const PADDLES = 1.7;
/** Over the stem one gets on board: so far before the middle, as a share of her length, and that high above the water. */
const STEM = 0.44;
const RAIL = 0.16;

/** The places that a boat has for certain roles (art/blender/live/boats.py). */
export const seatsOf = (boat: Being, ...roles: string[]): readonly Seat[] =>
  (boat.body?.seats ?? []).filter(({ role }) => roles.includes(role));

/** The places of those who drive her with oars or with paddles, that nearest to the bow first. */
export const driversOf = (boat: Being, by: Hull['by'] = hullOf(boat.kind).by): readonly Seat[] =>
  [...seatsOf(boat, ...(by === 'row' ? ['row'] : ['paddle', 'paddle-left']))].sort(
    (a, b) => b.ahead - a.ahead,
  );

/** Where somebody stands or sits for whom she has no place of his own. */
export const AMIDSHIPS: Deck = { ahead: 0, side: 0, height: 0.06, turn: 0 };

/** The point of a boat over which one comes on board of her when she lies with her bow on the bank. */
export const stemOf = (boat: Being): Deck => ({ ahead: boat.length * STEM, side: 0, height: RAIL, turn: 0 });

/** A place on the bank, seen from a boat: for whoever steps ashore, or stands there and holds her. */
export function onTheBank(boat: Being, { x, y, face = boat.heading }: Point): Deck {
  const [c, s] = [Math.cos(boat.heading), Math.sin(boat.heading)];
  const [dx, dy] = [x - boat.x, y - boat.y];
  return { ahead: dx * c + dy * s, side: dy * c - dx * s, height: 0, turn: face - boat.heading };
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
