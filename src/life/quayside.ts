// SPDX-License-Identifier: GPL-3.0-or-later
//
// What there is to do on the mats of a dock for men of the town: they carry into its stores what a ship has landed, and
// bring out what the next one takes on board. What lies on the mats the ship knows (boats/loading.ts); how the men go about
// it stands in porters.ts.
import type { Being } from './being';
import type { Point } from './steps';
import type { Town } from './town';

/** One thing that is to be taken off the mats, or put down on them. */
export interface Chore {
  /** The name of it among the loads, and where on him he bears it. */
  readonly load: string;
  readonly bears: string;
  /** The point from which one gets to it, landward of all that stands there; and where his hands reach it. As it is now. */
  readonly via: Point;
  readonly at: Point;
  /** Asked at `via`: there is room for him in between the things, and nobody else gets into his way until it `ends`. */
  readonly enters: () => boolean;
  /** His hands are at it: it is his now, or lies in its place. False: a crew is at work there, or it is out of date. */
  readonly does: () => boolean;
  /** He has nothing more to do with it. */
  readonly ends: () => void;
}

/** The mats of one dock. */
export interface Quayside {
  /** It is day, no crew is at work there, and there is something to do that nobody has taken in hand yet. */
  readonly calls: boolean;
  /** Something that has been landed and can be taken away. */
  offers(me: Being): Chore | null;
  /** A place for something that the next ship takes on board. */
  awaits(me: Being): Chore | null;
}

/** The mats of all docks at which ships are unloaded. */
export class Quaysides {
  private readonly all = new Map<number, Quayside>();

  of(dock: number): Quayside | null {
    return this.all.get(dock) ?? null;
  }

  opens(dock: number, quayside: Quayside): void {
    this.all.set(dock, quayside);
  }

  closes(dock: number, quayside: Quayside): void {
    if (this.all.get(dock) === quayside) this.all.delete(dock);
  }
}

export const quaysidesOf = (town: Town): Quaysides => town.inCommon(Quaysides);
