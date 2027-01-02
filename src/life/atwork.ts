// SPDX-License-Identifier: GPL-3.0-or-later
//
// Somebody at a place of work: each at the place that the picture of the building has for them, with the tool in the
// hand, and whoever carries goes to and fro. What is done there, handwork.ts says; who works where, hands.ts.
import type { Building } from '../core/types';
import type { Being } from './being';
import { across } from './floors';
import { handsOf } from './hands';
import { type Hand, handAt, handOutside, suppliesFor } from './handwork';
import { setsDown, takesUp, type Work } from './loads';
import type { WorkPlace } from './places';
import { carriesOne } from './porters';
import { type Quayside, quaysidesOf } from './quayside';
import { go, goInto, type Point, stay } from './steps';
import type { Town } from './town';
import type { Wear } from './wardrobe';

/** Nobody works where the water stands deeper than this, in tiles: over the knee. */
const KNEE = 0.1;
/** A load is taken up so many tiles behind the door, each a little farther in than the one before; and carried so far at least. */
const TAKEN_UP = { from: 0.3, apart: 0.13 };
const LEAST = 0.55;
/** Where the workshop knows of no floor, as on a building site, nobody carries farther than this right across it. */
const ACROSS = 3;
/** Higher than this one works on a wall or a ramp, and no load is taken to and fro over the edge of it. */
const LEVEL = 0.05;
/** So much of the usual pace has whoever only goes to look. */
const STROLL = 0.7;
/** On a building site everything is fetched from at least so far off, and at most. */
const STORE = { least: 0.9, most: 1.9 };

/** Those of a dock's men who carry, by what the picture has them do. */
const CARRIERS: ReadonlySet<string> = new Set(['shoulder', 'lift']);

const isSite = (b: Building): boolean => b.built < 1 || b.stage !== undefined;

/**
 * Works at a place for as long as `on` says. It ends with `nothing` when the water stands there or before its door: the
 * river is coming, and one has other things to see to.
 */
export function* atWork(town: Town, me: Being, b: Building, on: () => boolean): Work {
  const { places, land } = town;
  const { outX, outY } = places.door(b);
  if (!town.dry(outX, outY) || !town.reaches(me, outX, outY)) return 'nothing';
  const hands = handsOf(town);
  const quay = b.type === 'dock' && !isSite(b) ? quaysidesOf(town).of(b.id) : null;
  let did = false;
  while (on()) {
    const { place, beyond } = hands.seatOf(me, b);
    const still = (): boolean => on() && hands.seatOf(me, b).place === place;
    const hand = place
      ? handAt(b.type, place.act, place.thing, town.age, me.role === 'woman')
      : isSite(b)
        ? null
        : handOutside(b.type);
    const at = place ?? (hand ? places.within(b, beyond) : null);
    const drowned = (): boolean => at !== null && land.depthAt(at.x, at.y) > KNEE;
    if (drowned()) return did ? 'done' : 'nothing';
    if (place && quay && CARRIERS.has(place.act)) {
      if ((yield* tends(town, me, b, place, quay, () => still() && !drowned())) !== 'done') return 'cutOff';
    } else if (place && hand?.walks) {
      if ((yield* carries(town, me, b, place, hand, () => still() && !drowned())) !== 'done') return 'cutOff';
    } else if (at && hand) {
      if (!(yield go(at, 'work', { into: b }))) return 'cutOff';
      me.hold(hand.tool);
      const { face } = at;
      while (still() && !drowned()) yield stay(hand.act, me.dice.between(8, 20), 'work', { face });
    } else if (isSite(b)) {
      if ((yield* supplies(town, me, b, still)) !== 'done') return 'cutOff';
    } else {
      // Under a roof, where the picture does not look.
      if (!(yield goInto(b, 'work'))) return 'cutOff';
      while (still()) yield stay('stand', me.dice.between(8, 20), 'work');
    }
    me.empties();
    did = true;
  }
  return 'done';
}

/**
 * To a place in the picture and back again, with one load after another or with free hands. Where there is no room to go
 * to and fro one stands there with the load.
 */
function* carries(
  town: Town,
  me: Being,
  b: Building,
  place: WorkPlace,
  { load, bears }: Hand,
  on: () => boolean,
): Work {
  const { face } = place;
  const from = whereTakenUp(town, me, b, place);
  if (!from) {
    if (!(yield go(place, 'work', { into: b }))) return 'cutOff';
    if (load) me.carry(load, bears);
    while (on()) yield stay('stand', me.dice.between(8, 20), load ? 'carry' : 'work', { face });
    return 'done';
  }
  if (!load) {
    if (!(yield go(place, 'work', { into: b }))) return 'cutOff';
    while (on()) {
      yield stay('stand', me.dice.between(4, 12), 'work', { face });
      if (on()) yield go(from, 'work', { into: b, pace: STROLL });
      if (on())
        yield stay('stand', me.dice.between(2, 8), 'work', { face: me.dice.between(-Math.PI, Math.PI) });
      if (on()) yield go(place, 'work', { into: b, pace: STROLL });
    }
    return 'done';
  }
  if (!(yield go(from, 'work', { into: b }))) return 'cutOff';
  while (on()) {
    yield* takesUp(me, load, bears, 'fetch');
    yield go(place, 'carry', { into: b });
    yield* setsDown(me, 'carry');
    yield stay('stand', me.dice.between(1, 4), 'carry', { face });
    if (!on()) break;
    yield go(from, 'fetch', { into: b });
  }
  return 'done';
}

/** At a dock: what a ship has landed goes into the stores, and what the next one takes on board comes from there. Else he sits by. */
function* tends(
  town: Town,
  me: Being,
  b: Building,
  place: WorkPlace,
  quay: Quayside,
  on: () => boolean,
): Work {
  const { face } = place;
  me.empties();
  while (on()) {
    const ended = yield* carriesOne(town, me, b, quay);
    if (ended === 'cutOff') return ended;
    if (ended === 'done') continue;
    if (!(yield go(place, 'work', { into: b }))) return 'cutOff';
    yield stay(me.dice.pick(['stand', 'squat']), me.dice.between(6, 14), 'work', { face });
  }
  return 'done';
}

/** A little way in from the door, on the way to a place; null where that is too near, too high, or has no way on foot. */
function whereTakenUp(town: Town, me: Being, b: Building, place: WorkPlace): Point | null {
  if (place.z > LEVEL) return null;
  const { x, y, yard } = town.places.door(b);
  if (yard && !yard.floor.joined(x - yard.x, y - yard.y, place.x - yard.x, place.y - yard.y)) return null;
  const way: Point[] = [{ x, y }, ...(yard ? across(yard, { x, y }, place) : []), place];
  const first = TAKEN_UP.from + (me.who % 3) * TAKEN_UP.apart;
  let from: Point | null = null;
  let far = 0;
  for (let k = 1; k < way.length; k++) {
    const [a, z] = [way[k - 1], way[k]];
    const d = Math.hypot(z.x - a.x, z.y - a.y);
    if (!from && far + d >= first) {
      const t = (first - far) / d;
      from = { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t };
    }
    far += d;
  }
  return far - first >= LEAST && (yard || far <= ACROSS) ? from : null;
}

/** Brings to a building site what is needed there, and goes for more. */
function* supplies(town: Town, me: Being, b: Building, on: () => boolean): Work {
  const door = town.places.door(b);
  const list = suppliesFor(b.type, town.age);
  let did = false;
  while (on()) {
    let from: Point | null = null;
    for (let k = 0; k < 4 && !from; k++) {
      const spot = town.spotAround(me, door.outX, door.outY, STORE.most, 0.06);
      if (spot && Math.hypot(spot.x - door.outX, spot.y - door.outY) >= STORE.least) from = spot;
    }
    if (!from || !(yield go(from, did ? 'fetch' : 'build', { near: 0.12 }))) return did ? 'done' : 'cutOff';
    did = true;
    const { load, bears } = me.dice.pick(list);
    yield* takesUp(me, load, bears, 'fetch');
    const to = town.spotAround(me, door.outX, door.outY, 0.5, 0.03) ?? { x: door.outX, y: door.outY };
    yield go(to, 'carry', { near: 0.12 });
    yield* setsDown(me, 'carry');
    const face = Math.atan2(b.y + b.h / 2 - me.y, b.x + b.w / 2 - me.x);
    yield stay(me.dice.pick(['stand', 'talk']), me.dice.between(2, 6), 'build', { face });
  }
  return 'done';
}

/** What one puts on for the figure that stands in the picture. */
const AS: Readonly<Record<string, Wear>> = {
  official: 'office',
  noble: 'office',
  priest: 'temple',
  guard: 'guard',
  man: 'town',
  elder: 'town',
  boy: 'town',
};
/** Where women are at the grain and the flour. */
const DUSTY: ReadonlySet<string> = new Set(['bakery', 'granary']);

/** What somebody wears who goes to work at a building. */
export function wornAt(town: Town, me: Being, b: Building): Wear {
  if (me.role === 'woman') return DUSTY.has(b.type) ? 'dust' : 'town';
  const { place } = handsOf(town).seatOf(me, b);
  if (place?.act === 'pull') return 'ropes';
  return (place && AS[place.who]) ?? 'toil';
}
