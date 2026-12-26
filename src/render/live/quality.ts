// SPDX-License-Identifier: GPL-3.0-or-later
//
// How finely the living are drawn, and how many of them there may be, on this device. It is measured while
// the player plays, never guessed from the device's name: when pictures take too long, first the edges
// become less smooth, then there are fewer figures. It only ever goes down, so that the town does not fill
// and empty before the player's eyes, and the choice is kept while the program runs.
import type { Crowd } from '../../life/types';

/** Samples for each point of the picture: 4 for smooth edges, 0 for plain ones. */
export type Samples = 0 | 2 | 4;

export interface Quality {
  readonly samples: Samples;
  readonly crowd: Crowd;
}

/** From the best downwards. */
export const STEPS: readonly Quality[] = [
  { samples: 4, crowd: 'all' },
  { samples: 2, crowd: 'all' },
  { samples: 0, crowd: 'all' },
  { samples: 0, crowd: 'fewer' },
  { samples: 0, crowd: 'few' },
];

/** A picture should take less than this from the page's call to the chip's answer, in milliseconds. */
export const SLOW_MS = 42;
/** So many pictures are timed before anything is decided. */
export const ENOUGH = 24;
/** After a change the first pictures are not counted: the chip has new pictures to make room for. */
const SETTLE = 6;

const CROWDS: readonly Crowd[] = ['all', 'fewer', 'few', 'none'];

/** The smaller of two crowds: what the player has chosen, and what the device can draw. */
export function smaller(a: Crowd, b: Crowd): Crowd {
  return CROWDS[Math.max(CROWDS.indexOf(a), CROWDS.indexOf(b))] ?? 'all';
}

export class Measure {
  private step = 0;
  private skip = SETTLE;
  private readonly times: number[] = [];

  /** Holds one quality and measures nothing; for pictures taken by a script. */
  fixed: Quality | null = null;

  get quality(): Quality {
    return this.fixed ?? (STEPS[this.step] as Quality);
  }

  /** Notes how long one picture with living figures took. True when the quality has just been lowered. */
  note(ms: number): boolean {
    if (this.fixed || this.step >= STEPS.length - 1) return false;
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.times.push(ms);
    if (this.times.length < ENOUGH) return false;
    const middle = this.times.sort((a, b) => a - b)[ENOUGH >> 1] as number;
    this.times.length = 0;
    if (middle <= SLOW_MS) return false;
    this.step++;
    this.skip = SETTLE;
    return true;
  }
}

/** One choice for as long as the program runs, whatever maps are opened. */
export const MEASURE = new Measure();
