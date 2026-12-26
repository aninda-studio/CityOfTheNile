// SPDX-License-Identifier: GPL-3.0-or-later
//
// The marks that the living leave for a moment (rings, wakes, splashes, dust, footprints) and the mark round
// somebody the player has tapped, as rows of numbers for the chip. They lie on the ground and the water,
// beneath all bodies.
import type { Trace, Weather } from '../../life/types';
import { TRACE } from './live-glsl';

/** Numbers for one mark. */
export const TRACE_ROW = 8;
/** More than this are not drawn. */
const MOST = 800;
/** The square a mark is drawn in is a little larger than the mark at its largest: soft edges need room. */
const ROOM = 1.25;
/** Smaller than this on the screen, in device pixels, a mark is not seen. */
const LEAST_PX = 1.5;

/** Where somebody is who is marked, and how much room they take. */
export interface Marked {
  x: number;
  y: number;
  z: number;
  /** Radius in tiles. */
  size: number;
}

export class TraceRows {
  numbers = new Float32Array(64 * TRACE_ROW);
  count = 0;

  fill(
    traces: readonly Trace[],
    count: number,
    tilePx: number,
    wind: Weather,
    marked: Marked | null,
    beat: number,
  ): void {
    this.count = 0;
    const n = Math.min(count, MOST);
    if ((n + 1) * TRACE_ROW > this.numbers.length) this.numbers = new Float32Array((n + 1) * 2 * TRACE_ROW);
    for (let i = 0; i < n; i++) {
      const t = traces[i] as Trace;
      // Those of an age below nothing have not begun yet.
      if (t.size * tilePx < LEAST_PX || t.age < 0 || t.age >= 1 || t.strength <= 0) continue;
      // Dust hangs in the air: it rises a little and goes with the wind.
      const flies = t.kind === 'dust' ? t.age : 0;
      const away = flies * wind.wind * 0.35;
      const x = t.x + Math.cos(wind.heading) * away;
      const y = t.y + Math.sin(wind.heading) * away;
      this.put(x, y, flies * 0.12, t.size, TRACE[t.kind], t.heading, t.age, t.strength);
    }
    // The mark breathes a little, so that it is found again in a crowd.
    if (marked)
      this.put(
        marked.x,
        marked.y,
        marked.z,
        marked.size,
        TRACE.mark,
        0,
        0,
        0.8 + 0.14 * Math.sin(beat * 2.6),
      );
  }

  private put(
    x: number,
    y: number,
    z: number,
    size: number,
    kind: number,
    heading: number,
    age: number,
    strength: number,
  ): void {
    this.numbers.set([x, y, z, size * ROOM, kind, heading, age, strength], this.count * TRACE_ROW);
    this.count++;
  }
}
