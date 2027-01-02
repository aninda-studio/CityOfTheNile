// SPDX-License-Identifier: GPL-3.0-or-later
//
// The hours of the living town. The calendar of the game runs far too fast for a man to walk by (a year in
// five and a half minutes), so the days that are shown are days of their own: about three minutes long,
// and every household and herd is at another hour of its day. The town is thus at all hours at once.
//
// Two things make a shown day read as a true one:
//  - The night, when there is little to see, goes by three times as fast.
//  - A clock goes slowly while its people are on their way. A walk of fourteen tiles is 64 metres and takes
//    48 seconds in life and on the map; in a day of three minutes that would be five hours. So the way
//    there costs about half an hour, and the work at its end gets its time.
import { scatter } from './scatter';

/** Seconds that a day of the calendar takes at the calm pace (`DAY_MS` in src/app/session.ts). */
export const A_DAY = 0.9;
/** Seconds of the town's time that a day lasts if nobody goes far. */
export const DAY_SECONDS = 180;
/** Hours between which people are asleep and the clock runs faster, and how much faster. */
const NIGHT_FROM = 20.5;
const NIGHT_TO = 4.5;
const NIGHT_PACE = 3;
/** Hours a second, so that by day and night together the day has its length. */
const DAY_HOURS = NIGHT_FROM - NIGHT_TO;
const PACE = (DAY_HOURS + (24 - DAY_HOURS) / NIGHT_PACE) / DAY_SECONDS;
/** How much of its pace a clock keeps while its people walk to where they have something to do. */
export const WALKING_PACE = 0.12;

/** The seconds of the town's time that so many hours take by day: for steps that are given in hours. */
export function secondsOf(hours: number): number {
  return hours / PACE;
}

export class Clock {
  /** 0 to 24; 12 is noon. */
  hour: number;
  /** Shown days that have passed. */
  day = 0;

  constructor(hour: number) {
    this.hour = hour;
  }

  /**
   * The clock of a household or herd. Its hour when the town is opened comes from its seed and from the day of the
   * game, so that whoever opens the town again another day does not find everybody where they were.
   */
  static of(seed: number, day: number): Clock {
    // Evenly over the day's length in seconds, so that as few are asleep as the short night allows.
    const at = scatter(seed, 77, day) * DAY_SECONDS * PACE;
    return new Clock(NIGHT_TO + (at < DAY_HOURS ? at : DAY_HOURS + (at - DAY_HOURS) * NIGHT_PACE));
  }

  /** Lets time pass. `walking` is the share of its people who are on their way, 0 to 1; `keeps` is what is left of its pace then. */
  advance(seconds: number, walking: number, keeps = WALKING_PACE): void {
    const night = this.hour >= NIGHT_FROM || this.hour < NIGHT_TO;
    const pace = night ? PACE * NIGHT_PACE : PACE;
    this.hour += seconds * pace * (1 - (1 - keeps) * walking);
    if (this.hour < 24) return;
    this.hour -= 24;
    this.day++;
  }

  /** Whether the hour lies between two others; `between(20, 5)` is the night. */
  between(from: number, to: number): boolean {
    return from <= to ? this.hour >= from && this.hour < to : this.hour >= from || this.hour < to;
  }

  /** `06:40`, for diaries. */
  get text(): string {
    const minutes = Math.floor(this.hour * 60);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }
}
