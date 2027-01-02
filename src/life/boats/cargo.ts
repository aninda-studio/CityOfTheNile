// SPDX-License-Identifier: GPL-3.0-or-later
//
// What a ship or a boat carries: jars, sacks of grain, bales of linen, baskets, beams, a block of white stone. Loads lie on
// the open deck and not below it (docs/research/visual/town-boats.md, "boats"); how much room each boat has for them she
// says herself (`hold` in art/blender/live/boats.py). They are things without life (../laid.ts) that go with her
// wherever she goes, and she gets others only where nobody sees it, or at a dock over the shoulders of her crew
// (loading.ts). What a ship has on board on one voyage, how it is stowed and how much there is of it are guesses.
import type { GoodId } from '../../core/types';
import type { Being } from '../being';
import type { Ids } from '../ids';
import { type Laid, thingAt } from '../laid';
import { scatter } from '../scatter';
import { counted, line } from '../telling';
import type { Town } from '../town';
import type { BodyRef, Words } from '../types';
import { deckAt, type Hold, holdOf, pointOf } from './crew';

export type Good = 'jar' | 'sack' | 'bale' | 'basket' | 'beam' | 'stone-block';

/** How things of a sort are stowed. */
interface Way {
  /** In so many layers at most, each lifted by so much of a thing's height over the one below. */
  readonly layers: number;
  readonly settles: number;
  /** By which share of its size, along it and across it, one lies from the next: what is soft gives way. */
  readonly close: readonly [number, number];
  /** Radians by which one is turned at most, to either side. */
  readonly turns: number;
  /** It always lies along the heap, also where more of them would have room across it: so men can get at it from the side. */
  readonly isLong?: true;
}

const WAYS: Readonly<Record<Good, Way>> = {
  jar: { layers: 1, settles: 1, close: [1.07, 1.07], turns: 0.4 },
  sack: { layers: 3, settles: 0.8, close: [0.9, 0.76], turns: 0.09 },
  bale: { layers: 2, settles: 1, close: [1.06, 1.06], turns: 0.04 },
  basket: { layers: 1, settles: 1, close: [1.05, 1.05], turns: Math.PI },
  beam: { layers: 3, settles: 1, close: [1, 1.1], turns: 0.005, isLong: true },
  'stone-block': { layers: 1, settles: 1, close: [1.08, 1.08], turns: 0.02 },
};

/** One row lies even where its things reach over the edges of the room by so much. */
const OVER = 1.25;
/** So far one stands out of its row at most: as a share of its size, and in tiles. */
const STRAYS = { share: 0.05, most: 0.008 };
/** No deck has more on it than so many things. */
const MOST = 20;

/** A sort of thing, and which part of the room for goods it takes, seen from the stern. */
export type Load = readonly (readonly [Good, number])[];
/** What comes up the river, and what goes down it. */
const UP: readonly Load[] = [
  [['jar', 1]],
  [['sack', 1]],
  [
    ['basket', 0.5],
    ['jar', 0.5],
  ],
  [['beam', 1]],
];
const DOWN: readonly Load[] = [
  [['sack', 1]],
  [
    ['bale', 0.4],
    ['jar', 0.6],
  ],
  [['jar', 1]],
  [
    ['basket', 0.5],
    ['bale', 0.5],
  ],
];
/**
 * White stone for the Great Pyramid came down the river from the quarries at Tura in the months from July to November:
 * docs/research/visual/religion-works.md, "pyramid". The boats made for it were twice as long as this ship: she has room
 * for a block or two. How many ships carry stone is a guess.
 */
const STONE = { load: [['stone-block', 1]] as Load, age: 5, from: 6, till: 158, share: 0.35 };
/**
 * As what the goods of the game's trade are seen on deck; the others are left out, because nobody has made them yet.
 * Rations are bread and beer, and fish comes dried.
 */
const SEEN: Readonly<Partial<Record<GoodId, Good>>> = {
  grain: 'sack',
  wood: 'beam',
  linen: 'bale',
  pottery: 'jar',
  rations: 'basket',
  fish: 'basket',
};
/** What a ship brings to a town that trades, what she takes from there, and how many things of it her crew can carry. */
export interface Trade {
  readonly brings: readonly Good[];
  readonly takes: readonly Good[];
  readonly most: number;
}

/** What goods look like on deck, each sort once. */
export function seenAs(goods: Partial<Record<GoodId, number>>): Good[] {
  const seen = (Object.keys(goods) as GoodId[]).flatMap((good) => SEEN[good] ?? []);
  return seen.filter((good, k) => seen.indexOf(good) === k);
}

/** A beam is longer than the room that small boats have: it needs so many tiles. */
const BEAMS = 0.45;
/** One voyage in so many is made with hardly anything on board; else at least so much of the room is taken. */
const EMPTY = { share: 0.1, holds: 0.2 };
const FULL = 0.55;

/** The place of one thing among the others: from the middle of the boat or of the mats, and how high over the floor. */
interface Stowed {
  readonly ahead: number;
  readonly side: number;
  readonly up: number;
  readonly turn: number;
}

/** A place in a heap, and what belongs there. Of the same seed comes the same thing. */
export interface Slot extends Stowed {
  readonly good: Good;
  readonly seed: number;
}

/** One thing in a heap: how high it stands there, and how the floor rises under it. */
export interface Piece extends Slot {
  readonly thing: Laid;
  readonly height: number;
  readonly rises: number;
}

/** How many things of a size there is room for one after another. */
const fits = (room: number, size: number): number =>
  Math.max(Math.floor(room / size), size <= room * OVER ? 1 : 0);

/** Rows and files of each layer of a heap: each lies in the gaps of the one below. */
function layersOf(rows: number, files: number, most: number): [number, number][] {
  const layers: [number, number][] = [];
  for (let k = 0; k < most && (k < rows || k < files); k++)
    layers.push([Math.max(1, rows - k), Math.max(1, files - k)]);
  return layers;
}

/**
 * The places of so many things in a room, or of as many as it holds: from the lowest to the uppermost, and from the stern
 * to the bow. Where there is less the heap is smaller, and not lower. `at` is where it lies in a room that is longer than
 * the heap, from the stern (-1) to the bow (1).
 */
export function stow(
  room: Hold,
  [long, broad, high]: BodyRef['box'],
  { layers, settles, close, isLong }: Way,
  most: number,
  at = 0,
): Stowed[] {
  const [length, breadth] = [room.to - room.from, room.right - room.left];
  const [along, across] = [long * close[0], broad * close[1]];
  const turned =
    !isLong && fits(length, across) * fits(breadth, along) > fits(length, along) * fits(breadth, across);
  const [step, wide] = turned ? [across, along] : [along, across];
  let [rows, files] = [fits(length, step), fits(breadth, wide)];
  if (rows === 0 || files === 0) return [];
  const holds = (r: number, f: number): number => layersOf(r, f, layers).reduce((n, [a, b]) => n + a * b, 0);
  for (;;) {
    const [r, f] = files > rows ? [rows, files - 1] : [rows - 1, files];
    if (r === 0 || f === 0 || holds(r, f) < most) break;
    [rows, files] = [r, f];
  }
  const middle = (room.from + room.to + at * Math.max(0, length - rows * step)) / 2;
  const side = (room.left + room.right) / 2;
  const places: Stowed[] = [];
  layersOf(rows, files, layers).forEach(([r, f], k) => {
    for (let i = 0; i < r; i++)
      for (let j = 0; j < f; j++)
        places.push({
          ahead: middle + (i - (r - 1) / 2) * step,
          side: side + (j - (f - 1) / 2) * wide,
          up: k * high * settles,
          turn: turned ? Math.PI / 2 : 0,
        });
  });
  return places.slice(0, most);
}

/** The places of a load in a room, sort by sort: `some` says how many there are of one, where there is room for so many. */
export function planned(
  ids: Ids,
  room: Hold,
  load: Load,
  some: (good: Good, all: number) => number,
  voyage: number,
): Slot[] {
  const slots: Slot[] = [];
  let { from } = room;
  for (const [good, part] of load) {
    const to = from + (room.to - room.from) * part;
    const space = { ...room, from, to };
    from = to;
    const box = ids.bodyOf(good, 'stand')?.box;
    if (!box) continue;
    const way = WAYS[good];
    const number = some(good, stow(space, box, way, MOST * part).length);
    for (const place of stow(space, box, way, number, 2 * scatter(voyage, 107) - 1)) {
      const seed = voyage * 32 + slots.length;
      const [long, broad] = place.turn ? [box[1], box[0]] : box;
      const strays = (n: number, size: number): number =>
        (2 * scatter(seed, n) - 1) * Math.min(STRAYS.share * size, STRAYS.most);
      slots.push({
        ...{ good, seed, up: place.up },
        ahead: place.ahead + strays(104, long),
        side: place.side + strays(105, broad),
        turn: place.turn + (2 * scatter(seed, 106) - 1) * way.turns,
      });
    }
  }
  return slots;
}

/** How much room a thing takes up that has been turned so, along a heap and across it. */
export const roomOf = ([long, broad]: BodyRef['box'], turn: number): readonly [number, number] =>
  Math.abs(Math.sin(turn)) > 0.7 ? [broad, long] : [long, broad];

/** Whether one thing of a heap lies on another. */
export function liesOn(above: Slot, below: Slot, box: BodyRef['box']): boolean {
  const [long, broad] = roomOf(box, below.turn);
  if (above.good !== below.good || above.up <= below.up + 1e-6) return false;
  return Math.abs(above.ahead - below.ahead) < long && Math.abs(above.side - below.side) < broad;
}

/** Those of a heap on which nothing lies. */
export const freeIn = (pieces: readonly Piece[]): Piece[] =>
  pieces.filter((piece) => !pieces.some((other) => liesOn(other, piece, piece.thing.body.box)));

/** Goods in one place: on the deck of a boat, or on the mats of a dock. */
export abstract class Heap {
  /** What is there. As long as nobody has carried anything away it goes from the lowest to the uppermost. */
  readonly pieces: Piece[] = [];

  /** `laid` is where a company keeps what belongs to it and has no life. */
  constructor(
    protected readonly town: Town,
    private readonly laid: Laid[],
  ) {}

  /** How high the floor is there, and how it rises under a thing that reaches so far to either side. */
  protected abstract floorAt(ahead: number, half: number): Pick<Piece, 'height' | 'rises'>;
  /** Puts a thing where it stands just now. False: nothing is seen of it. */
  protected abstract stands(piece: Piece, thing: Laid): boolean;

  adds(slot: Slot): void {
    const { ids, age } = this.town;
    const thing = thingAt(ids, slot.good, age, 0, 0, slot.seed, (it) => this.stands(piece, it));
    if (!thing) return;
    const { height, rises } = this.floorAt(slot.ahead, thing.body.box[0] / 2);
    const piece: Piece = { ...slot, thing, height: height + slot.up, rises };
    this.pieces.push(piece);
    this.laid.push(thing);
  }

  removes(piece: Piece): void {
    const { pieces, laid } = this;
    const [k, n] = [pieces.indexOf(piece), laid.indexOf(piece.thing)];
    if (k >= 0) pieces.splice(k, 1);
    if (n >= 0) laid.splice(n, 1);
  }

  empties(): void {
    for (const piece of [...this.pieces]) this.removes(piece);
  }

  /** Whether nothing of it but that one thing lies nearer than so many tiles to a point. */
  isClear(ahead: number, side: number, near: number, but?: Piece): boolean {
    return this.pieces.every((piece) => {
      if (piece === but) return true;
      const [long, broad] = roomOf(piece.thing.body.box, piece.turn);
      return (
        Math.abs(piece.ahead - ahead) > long / 2 + near || Math.abs(piece.side - side) > broad / 2 + near
      );
    });
  }
}

export class Cargo extends Heap {
  private voyages = 0;

  constructor(
    private readonly boat: Being,
    laid: Laid[],
    private readonly seed: number,
    /** For a ship that calls at the dock of a town. */
    private readonly trade: Trade | null = null,
  ) {
    super(boat.company.town, laid);
  }

  /** For another voyage up the river (1) or down it (-1): where nobody sees it. */
  changes(bound: 1 | -1): void {
    this.empties();
    for (const slot of this.plans(bound)) this.adds(slot);
  }

  /** What she might have on board next, up the river or down it, each thing at its place on her deck. */
  plans(bound: 1 | -1): Slot[] {
    const { boat, seed, trade } = this;
    const hold = holdOf(boat);
    if (!hold) return [];
    const voyage = seed + ++this.voyages;
    const draw = scatter(voyage, 101);
    const full =
      draw < EMPTY.share ? EMPTY.holds : FULL + ((1 - FULL) * (draw - EMPTY.share)) / (1 - EMPTY.share);
    const load = this.loadFor(bound, hold, voyage);
    const most = trade ? Math.ceil(trade.most / Math.max(1, load.length)) : MOST;
    const some = (_: Good, all: number): number => Math.max(1, Math.round(Math.min(all, most) * full));
    return planned(this.town.ids, hold, load, some, voyage);
  }

  private loadFor(bound: 1 | -1, hold: Hold, voyage: number): Load {
    const { trade } = this;
    const { age, day } = this.town;
    const isLong = hold.to - hold.from >= BEAMS;
    if (trade) {
      const goods = (bound > 0 ? trade.brings : trade.takes).filter((good) => isLong || good !== 'beam');
      const [first, second] = goods.filter((good) => good !== 'beam');
      const k = Math.floor(scatter(voyage, 103) * (goods.length + (second ? 1 : 0)));
      const one = goods[k];
      if (one) return [[one, 1]];
      if (first && second)
        return [
          [first, 0.5],
          [second, 0.5],
        ];
    }
    const isTime = age === STONE.age && day >= STONE.from && day < STONE.till;
    if (isLong && isTime && bound < 0 && scatter(voyage, 102) < STONE.share) return STONE.load;
    const loads = (bound > 0 ? UP : DOWN).filter(([[good]]) => isLong || good !== 'beam');
    return loads[Math.floor(scatter(voyage, 103) * loads.length)] ?? [];
  }

  protected floorAt(ahead: number, half: number): Pick<Piece, 'height' | 'rises'> {
    const { boat } = this;
    const rises = Math.atan((deckAt(boat, ahead + half) - deckAt(boat, ahead - half)) / (2 * half));
    return { height: deckAt(boat, ahead), rises };
  }

  protected stands(piece: Piece, thing: Laid): boolean {
    const { boat, town } = this;
    if (boat.gone || !town.isSeen(boat)) return false;
    const { x, y, z } = pointOf(boat, piece);
    const [c, s] = [Math.cos(piece.turn), Math.sin(piece.turn)];
    const rises = piece.rises + boat.pitch;
    thing.x = x;
    thing.y = y;
    thing.z = z;
    thing.heading = boat.heading + piece.turn;
    // As the deck slopes under it, whichever way it points.
    thing.pitch = rises * c - boat.roll * s;
    thing.roll = rises * s + boat.roll * c;
    return true;
  }

  /** What is told of it on her card: each sort with its number, or that there is nothing. */
  told(): Words[] {
    if (!holdOf(this.boat)) return [];
    const numbers = new Map<Good, number>();
    for (const { good } of this.pieces) numbers.set(good, (numbers.get(good) ?? 0) + 1);
    if (numbers.size === 0) return [line('load.none')];
    return [...numbers].map(([good, n], k) => counted(`load.${k > 0 ? 'also.' : ''}${good}`, n));
  }
}
