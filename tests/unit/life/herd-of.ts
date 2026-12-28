// SPDX-License-Identifier: GPL-3.0-or-later
//
// A town with eight pastures more than it has, opened before the day begins, and one of its herds to look at.
import { HERDS, Herd } from '../../../src/life/beasts/herd';
import type { Being } from '../../../src/life/being';
import type { TownLife } from '../../../src/life/index';
import { addHerds } from './report';
import { lifeOf, openTown, type TownName, wholeMap } from './towns';

export interface HerdOf {
  readonly life: TownLife;
  /** The first herd of cattle in it, or the first flock of sheep and goats. */
  readonly herd: Herd;
  readonly herds: readonly Herd[];
  /** Lets so many seconds pass and calls `seen` after every step. */
  pass(seconds: number, seen?: () => void): void;
  /** From now on it is that hour for all herds; and so many seconds pass. */
  at(hour: number, seconds?: number): void;
  of(...roles: string[]): Being[];
}

/** Starts at which a day is looked at: what comes about by the fall of the dice must come about each time. */
export const STARTS = [0, 2, 5] as const;

/**
 * On that day of the year (day 0 is 25 June); water and corn stay as they were saved. Another `start` is the same
 * night some moments later: by the morning nobody stands and nothing falls as in the others.
 */
export function herdOf(name: TownName, cattle: boolean, day: number, start = 0): HerdOf {
  const t = openTown(name);
  t.state.day += day - (t.state.day % 365);
  addHerds(t, 8);
  const life = lifeOf([HERDS], 4);
  const look = (dt: number): void => life.update(t.state, t.ctx, wholeMap(t.state), dt);
  look(0);
  const herds = life.town.companies.filter((c): c is Herd => c instanceof Herd);
  const herd = herds.find((h) => h.ofCattle === cattle && h.members.length > 4) as Herd;
  let hour = -1;
  const pass = (seconds: number, seen?: () => void): void => {
    for (let s = 0; s < seconds; s += 1 / 30) {
      if (hour >= 0) for (const h of herds) h.clock.hour = hour;
      look(1 / 30);
      seen?.();
    }
  };
  pass(start * 0.7);
  return {
    life,
    herd,
    herds,
    pass,
    at(h, seconds = 1) {
      hour = h;
      pass(seconds);
    },
    of: (...roles) => herd.members.filter((m) => roles.includes(m.role) && !m.leaving),
  };
}
