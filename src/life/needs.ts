// SPDX-License-Identifier: GPL-3.0-or-later
//
// Hunger, thirst, tiredness and heat, alike for people and beasts: how they grow with the hours, what
// stills them, and which presses most. 0 is none, 1 as much as can be borne. And the distances at which the
// shy lift their heads, go, and flee.
//
// The rates are chosen so that a day has the meals, drinks and rests that the sheets tell of
// (docs/research/life/day-and-year.md 1, weather-and-people.md 2.6 and 2.8) [guess].
import { scatter } from './scatter';

export type Need = 'hunger' | 'thirst' | 'tired' | 'hot';
const ALL: readonly Need[] = ['thirst', 'hot', 'hunger', 'tired'];

/** What an act does to each need in an hour. */
interface Effect {
  hunger?: number;
  thirst?: number;
  tired?: number;
}

const EATS: Effect = { hunger: -1.6 };
const RESTS: Effect = { tired: -0.18 };
const EFFECTS: Readonly<Record<string, Effect>> = {
  graze: { hunger: -0.3 },
  browse: { hunger: -0.35 },
  feed: { hunger: -0.35 },
  probe: { hunger: -0.35 },
  peck: { hunger: -0.35 },
  eat: EATS,
  drink: { thirst: -8 },
  lie: RESTS,
  chew: RESTS,
  sit: { tired: -0.1 },
  squat: { tired: -0.08 },
  sleep: { tired: -0.25 },
};

export class Needs {
  hunger: number;
  thirst: number;
  tired: number;
  hot = 0;

  constructor(seed: number) {
    this.hunger = scatter(seed, 11) * 0.5;
    this.thirst = scatter(seed, 12) * 0.5;
    this.tired = scatter(seed, 13) * 0.4;
  }

  /**
   * Lets hours pass. `heat` is that of the weather at this hour (-1 to 1), `effort` how hard it works or
   * walks (0 to 1), `shaded` whether it lies in shade, water or a house.
   */
  pass(hours: number, act: string, heat: number, effort: number, shaded: boolean): void {
    const effect = EFFECTS[act];
    const warm = Math.max(0, heat);
    this.hunger = level(this.hunger + hours * (0.1 + (effect?.hunger ?? 0)));
    this.thirst = level(this.thirst + hours * (0.09 + 0.16 * warm + 0.06 * effort + (effect?.thirst ?? 0)));
    this.tired = level(this.tired + hours * (0.035 + 0.05 * effort + (effect?.tired ?? 0)));
    const heating = shaded ? -0.9 : warm * 0.5 + effort * warm * 0.4 - 0.12;
    this.hot = level(this.hot + hours * heating);
  }

  /** The need that presses most, or null while none is above `from`. */
  pressing(from = 0.6): Need | null {
    let most = from;
    let found: Need | null = null;
    for (const need of ALL) {
      if (this[need] <= most) continue;
      most = this[need];
      found = need;
    }
    return found;
  }
}

const level = (v: number): number => Math.min(Math.max(v, 0), 1);

/** How warm an hour of the day feels against the weather of the season: cool at dawn, hottest from 13 to 16. */
export function heatAt(heat: number, hour: number): number {
  const share = Math.max(0, Math.sin(((hour - 6.5) / 15) * Math.PI));
  return Math.max(-1, Math.min(1, heat - 0.75 + share));
}

/** What a stranger's coming does: nothing, a lifted head, going away, flight. */
export const Alarm = { None: 0, Look: 1, Go: 2, Flee: 3 } as const;

/** How somebody strange goes about, as the shy see it. */
export interface Coming {
  /** Tiles a second; and whether it is at work on one spot and does not look up. */
  readonly speed: number;
  readonly busy: boolean;
  /** Where it goes: 1 straight towards the one who sees it, 0 past it, -1 away from it. */
  readonly towards: number;
}

/** What is left of the distances of a kind for those who have got used to people going by. */
const USED = 0.45;

/**
 * How alarmed somebody is by one who comes. The distances are those of its kind for a man who walks straight up.
 * They are shorter for the bold, for those who are used to people (`used`, 0 to 1), for whoever only goes past,
 * and most of all for people who are busy with their work and do not look up; longer for one who runs. How much
 * each of these does is a [guess].
 */
export function alarmAt(
  shy: readonly [number, number, number],
  distance: number,
  bold: number,
  used: number,
  coming: Coming,
): number {
  const past = 0.5 + 0.5 * Math.max(0, coming.towards) ** 4;
  const manner = coming.busy ? 0.45 : past * (coming.speed > 0.42 ? 1.5 : 1);
  const d = distance / ((1.4 - 0.8 * bold) * manner * (1 - (1 - USED) * used));
  if (d < shy[2]) return Alarm.Flee;
  if (d < shy[1]) return Alarm.Go;
  return d < shy[0] ? Alarm.Look : Alarm.None;
}
