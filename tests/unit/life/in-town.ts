// SPDX-License-Identifier: GPL-3.0-or-later
//
// Some sorts of company in one of the saved towns, with the pieces that stand between its houses, and an hour
// that can be held: a shown day takes three minutes, and without that the noon of a test would soon be evening.
import { floodReachAt } from '../../../src/core/flood';
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import type { Ids } from '../../../src/life/ids';
import { type LifeView, TownLife } from '../../../src/life/index';
import { standIns } from '../../../src/life/stand-in';
import type { Town } from '../../../src/life/town';
import { fabricOf } from '../../../src/render/scenery';
import { openTown, type TestTown, type TownName, wholeMap } from './towns';

export interface InTown {
  readonly t: TestTown;
  readonly life: TownLife;
  readonly town: Town;
  /** Lets so many seconds pass and calls `seen` after every step. */
  pass(seconds: number, seen?: () => void): void;
  /** From now on it is that hour for everybody; and so many seconds pass. */
  at(hour: number, seconds?: number): void;
  /** Tiles from the door of the building that somebody belongs to. */
  fromDoor(me: Being): number;
}

export interface InTownWish {
  /** The bodies, tools and loads: hand-made ones when nothing is said; `new Ids()` are the game's own. */
  ids?: Ids;
  /** The day of the year; day 0 is 25 June. Water and corn stay as they were saved. */
  day?: number;
  /** Another town of the same plan: which homes have what changes with it. */
  seed?: number;
  /** The hour at which it is opened for everybody. */
  hour?: number;
  /** Changes the town before anybody lives in it. */
  before?: (t: TestTown) => void;
  /** What of it one looks at, asked at every step; the whole map from afar when nothing is said. */
  view?: (t: TestTown) => LifeView;
}

/** Lets the river stand so high, in cubits, for as long as the test lasts. */
export const riverAt =
  (cubits: number) =>
  ({ state }: TestTown): void => {
    state.flood.level = cubits;
    state.map.water.set(floodReachAt(state.map, cubits));
    state.map.waterRev++;
  };

/** `companies`: which sorts live there; all of them when nothing is said. */
export function inTown(
  name: TownName,
  companies: readonly CompanyKind[] | undefined,
  wish: InTownWish = {},
): InTown {
  const t = openTown(name);
  if (wish.day !== undefined) t.state.day += wish.day - (t.state.day % 365);
  if (wish.seed !== undefined) t.state.seed = wish.seed;
  wish.before?.(t);
  const life = new TownLife({ ids: wish.ids ?? standIns(), fabric: fabricOf, companies, hour: wish.hour });
  let held = -1;
  const look = (dt: number): void =>
    life.update(t.state, t.ctx, wish.view ? wish.view(t) : wholeMap(t.state), dt);
  look(0);
  const pass = (seconds: number, seen?: () => void): void => {
    for (let s = 0; s < seconds; s += 1 / 30) {
      if (held >= 0) for (const c of life.town.companies) c.clock.hour = held;
      look(1 / 30);
      seen?.();
    }
  };
  return {
    t,
    life,
    town: life.town,
    pass,
    at(hour, seconds = 1) {
      held = hour;
      pass(seconds);
    },
    fromDoor(me) {
      const b = me.company.building;
      if (!b) return Number.POSITIVE_INFINITY;
      const { outX, outY } = life.town.places.door(b);
      return me.distanceTo(outX, outY);
    },
  };
}
