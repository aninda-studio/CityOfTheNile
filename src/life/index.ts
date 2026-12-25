// SPDX-License-Identifier: GPL-3.0-or-later
//
// The living town: people, beasts and boats with homes, days and habits, worked out from the state of the
// game and never changing it. See docs/design/notes/living-town.md and docs/design/notes/animals.md.
import type { Life } from './types';

export type { BeingCard, Crowd, Figure, Life, LifeView, Trace, Weather, Words } from './types';

/** A town in which nobody lives yet: the engine takes its place. */
export function createLife(): Life {
  const footfall = { cells: new Uint8Array(0), rev: 0 };
  return {
    figures: [],
    count: 0,
    traces: [],
    traceCount: 0,
    weather: { wind: 0.5, heading: Math.PI / 2, heat: 0, dust: 0, mist: 0, rain: 0, cloud: 0 },
    crowd: 'all',
    footfall,
    update: () => {},
    at: () => 0,
    where: () => null,
    describe: () => null,
    reset: () => {},
  };
}
