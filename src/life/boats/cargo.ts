// SPDX-License-Identifier: GPL-3.0-or-later
//
// What a ship or a boat carries: jars, sacks of grain, bales of linen, baskets, beams, a block of white stone. Loads lie on
// the open deck and not below it (docs/research/visual/town-boats.md, "boats"); how much room each boat has for them she
// says herself (`hold` in art/blender/live/boats.py). They are things without life (../laid.ts) that go with her
// wherever she goes, and she gets others only where nobody sees it. What a ship has on board on one voyage, how it is
// stowed and how much there is of it are guesses.
import type { Being } from '../being';
import { type Laid, thingAt } from '../laid';
import { scatter } from '../scatter';
import { counted, line } from '../telling';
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
}

const WAYS: Readonly<Record<Good, Way>> = {
  jar: { layers: 1, settles: 1, close: [1.07, 1.07], turns: 0.4 },
  sack: { layers: 3, settles: 0.8, close: [0.9, 0.76], turns: 0.09 },
  bale: { layers: 2, settles: 1, close: [1.06, 1.06], turns: 0.04 },
  basket: { layers: 1, settles: 1, close: [1.05, 1.05], turns: Math.PI },
  beam: { layers: 3, settles: 1, close: [1, 1.1], turns: 0.005 },
  'stone-block': { layers: 1, settles: 1, close: [1.08, 1.08], turns: 0.02 },
};

/** One row lies even where its things reach over the edges of the room by so much. */
const OVER = 1.25;
/** So far one stands out of its row at most: as a share of its size, and in tiles. */
const STRAYS = { share: 0.05, most: 0.008 };
/** No deck has more on it than so many things. */
const MOST = 20;

/** A sort of thing, and which part of the room for goods it takes, seen from the stern. */
type Load = readonly (readonly [Good, number])[];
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
/** A beam is longer than the room that small boats have: it needs so many tiles. */
const BEAMS = 0.45;
/** One voyage in so many is made with hardly anything on board; else at least so much of the room is taken. */
const EMPTY = { share: 0.1, holds: 0.2 };
const FULL = 0.55;

/** One thing on board: where it stands on the deck, how it is turned there, and how the deck rises under it. */
interface Piece {
  readonly good: Good;
  readonly thing: Laid;
  readonly ahead: number;
  readonly side: number;
  readonly height: number;
  readonly turn: number;
  readonly rises: number;
}

/** The place of one thing among the others: from the middle of the boat, and how high over the deck. */
interface Stowed {
  readonly ahead: number;
  readonly side: number;
  readonly up: number;
  readonly turn: number;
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
  { layers, settles, close }: Way,
  most: number,
  at = 0,
): Stowed[] {
  const [length, breadth] = [room.to - room.from, room.right - room.left];
  const [along, across] = [long * close[0], broad * close[1]];
  const turned = fits(length, across) * fits(breadth, along) > fits(length, along) * fits(breadth, across);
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

export class Cargo {
  /** What is on board, from the lowest to the uppermost. */
  readonly pieces: Piece[] = [];
  private voyages = 0;

  /** `laid` is where the boat's company keeps what belongs to it and has no life. */
  constructor(
    private readonly boat: Being,
    private readonly laid: Laid[],
    private readonly seed: number,
  ) {}

  /** For another voyage up the river (1) or down it (-1): where nobody sees it. */
  changes(bound: 1 | -1): void {
    const { boat, seed } = this;
    this.empties();
    const hold = holdOf(boat);
    if (!hold) return;
    const voyage = seed + ++this.voyages;
    const draw = scatter(voyage, 101);
    const full =
      draw < EMPTY.share ? EMPTY.holds : FULL + ((1 - FULL) * (draw - EMPTY.share)) / (1 - EMPTY.share);
    let { from } = hold;
    for (const [good, part] of this.loadFor(bound, hold, voyage)) {
      const to = from + (hold.to - hold.from) * part;
      this.takes(good, { ...hold, from, to }, MOST * part, full, voyage);
      from = to;
    }
  }

  private loadFor(bound: 1 | -1, hold: Hold, voyage: number): Load {
    const { age, day } = this.boat.company.town;
    const isLong = hold.to - hold.from >= BEAMS;
    const isTime = age === STONE.age && day >= STONE.from && day < STONE.till;
    if (isLong && isTime && bound < 0 && scatter(voyage, 102) < STONE.share) return STONE.load;
    const loads = (bound > 0 ? UP : DOWN).filter(([[good]]) => isLong || good !== 'beam');
    return loads[Math.floor(scatter(voyage, 103) * loads.length)] ?? [];
  }

  private takes(good: Good, room: Hold, most: number, full: number, voyage: number): void {
    const { boat, laid } = this;
    const { ids, age } = boat.company.town;
    const body = ids.bodyOf(good, 'stand');
    if (!body) return;
    const way = WAYS[good];
    const all = stow(room, body.box, way, most).length;
    const some = Math.max(1, Math.round(all * full));
    for (const place of stow(room, body.box, way, some, 2 * scatter(voyage, 107) - 1)) {
      const seed = voyage * 32 + this.pieces.length;
      const [long, broad] = place.turn ? [body.box[1], body.box[0]] : body.box;
      const strays = (n: number, size: number): number =>
        (2 * scatter(seed, n) - 1) * Math.min(STRAYS.share * size, STRAYS.most);
      const [ahead, side] = [place.ahead + strays(104, long), place.side + strays(105, broad)];
      const half = body.box[0] / 2;
      const rises = Math.atan((deckAt(boat, ahead + half) - deckAt(boat, ahead - half)) / (2 * half));
      const turn = place.turn + (2 * scatter(seed, 106) - 1) * way.turns;
      const height = deckAt(boat, ahead) + place.up;
      const thing = thingAt(ids, good, age, boat.x, boat.y, seed, (it) => this.stands(piece, it));
      if (!thing) return;
      const piece: Piece = { good, thing, ahead, side, height, turn, rises };
      this.pieces.push(piece);
      laid.push(thing);
    }
  }

  private empties(): void {
    const { pieces, laid } = this;
    for (const { thing } of pieces) {
      const k = laid.indexOf(thing);
      if (k >= 0) laid.splice(k, 1);
    }
    pieces.length = 0;
  }

  /** Puts a thing where it stands on her deck just now. False: nothing is seen of her. */
  private stands(piece: Piece, thing: Laid): boolean {
    const { boat } = this;
    if (boat.gone || !boat.company.town.isSeen(boat)) return false;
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
