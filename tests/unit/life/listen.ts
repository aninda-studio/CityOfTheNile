// SPDX-License-Identifier: GPL-3.0-or-later
//
// Listening to a town as the game does: a picture as large as a phone's stands over some place at some zoom, and
// after every step of the town somebody asks who is heard (src/life/voices.ts). Those who live here have the bodies
// and the coats of the game, since a dove is heard by its coat.
import type { Being } from '../../../src/life/being';
import type { CompanyKind } from '../../../src/life/company';
import { Ids } from '../../../src/life/ids';
import type { Call, Ear, LifeView } from '../../../src/life/index';
import { TownLife } from '../../../src/life/index';
import type { Town } from '../../../src/life/town';
import { fabricOf } from '../../../src/render/scenery';
import { openTown, type TestTown, type TownName } from './towns';

/** A phone held upright, in CSS pixels, and its device pixels to each of them; a tile has 32 at zoom 1. */
const PHONE = { w: 390, h: 844, sharp: 3 } as const;
const TILE = 32;
/** The ear stands a hundred metres above the picture at zoom 1, as in src/render/index.ts. */
const HIGH = 100 / 4.6;

export interface Heard extends Call {
  /** Seconds since one began to listen. */
  readonly at: number;
  /** Who it was; null for those that nobody sees. */
  readonly being: Being | null;
  readonly hour: number;
}

export interface Listening {
  readonly t: TestTown;
  readonly life: TownLife;
  readonly town: Town;
  /** Listens for so many seconds and says what was heard. `seen` is called after every step. */
  listen(seconds: number, seen?: (now: readonly Call[]) => void): Heard[];
  /** Holds the hour of everybody's day; -1 lets it run again. */
  hold(hour: number): void;
  /** Looks at another place, or from nearer. */
  look(x: number, y: number, zoom?: number): void;
}

export interface ListeningWish {
  day?: number;
  before?: (t: TestTown) => void;
  /** The middle of the picture; where the houses stand closest when nothing is said. */
  at?: readonly [x: number, y: number];
  zoom?: number;
  /** How many seconds of the town pass in one of the player's: 1, 1.8 or 3. */
  pace?: number;
}

/** Among the houses, there where most of them are round about; the middle of the map where there are none. */
function middleOf({ state }: TestTown): readonly [x: number, y: number] {
  const homes = state.buildings.filter((b) => b.type === 'house');
  let most = 0;
  let at: readonly [number, number] = [state.map.w / 2, state.map.h / 2];
  for (const { x, y } of homes) {
    const n = homes.filter((b) => Math.hypot(b.x - x, b.y - y) < 10).length;
    if (n <= most) continue;
    most = n;
    at = [x + 1, y + 1];
  }
  return at;
}

export function listenTo(
  name: TownName,
  companies: readonly CompanyKind[] | null,
  wish: ListeningWish = {},
): Listening {
  const t = openTown(name);
  const { state } = t;
  if (wish.day !== undefined) state.day += wish.day - (state.day % 365);
  wish.before?.(t);
  const life = new TownLife({ ids: new Ids(), fabric: fabricOf, ...(companies ? { companies } : {}) });
  const { town } = life;
  const view: LifeView = { x0: 0, y0: 0, x1: 0, y1: 0, tile: 0 };
  const ear: Ear = { x: 0, y: 0, high: 0, halfW: 0, halfH: 0 };
  let held = -1;
  const pace = wish.pace ?? 1;

  function look(x: number, y: number, zoom = 1): void {
    ear.x = x;
    ear.y = y;
    ear.high = HIGH / zoom;
    ear.halfW = PHONE.w / (TILE * zoom) / 2;
    ear.halfH = PHONE.h / (TILE * zoom) / 2;
    view.x0 = x - ear.halfW;
    view.x1 = x + ear.halfW;
    view.y0 = y - ear.halfH;
    view.y1 = y + ear.halfH;
    view.tile = TILE * zoom * PHONE.sharp;
  }

  const [x, y] = wish.at ?? middleOf(t);
  look(x, y, wish.zoom);
  life.update(state, t.ctx, view, 0);

  let now = 0;
  return {
    t,
    life,
    town,
    look,
    hold(hour) {
      held = hour;
    },
    listen(seconds, seen) {
      const out: Heard[] = [];
      const dt = 1 / 30;
      for (const until = now + seconds; now < until; now += dt) {
        if (held >= 0) for (const c of town.companies) c.clock.hour = held;
        life.update(state, t.ctx, view, dt * pace);
        const calls = life.hear(dt, ear);
        for (const call of calls) {
          const being = town.being(call.who) ?? null;
          const water = town.companies.find((c) => c.sort.name === 'waters');
          out.push({ ...call, at: now, being, hour: (being ?? water)?.clock.hour ?? 0 });
        }
        seen?.(calls);
      }
      return out;
    },
  };
}
