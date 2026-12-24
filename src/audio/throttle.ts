// SPDX-License-Identifier: GPL-3.0-or-later
//
// Which sound goes with which happening in the valley, and the limit that keeps many sounds at once
// from piling up. At the fastest speed a dozen fields can be reaped on one day; the player should hear
// one harvest, not twelve on top of each other. Nothing here makes a sound.
import type { SoundId } from '../app/contract';
import type { Fx } from '../core/types';

/** The least time, in seconds, between two starts of the same sound. */
export const MIN_GAP: Record<SoundId, number> = {
  tap: 0.04,
  open: 0.1,
  close: 0.1,
  place: 0.08,
  paint: 0.09,
  refuse: 0.25,
  demolish: 0.12,
  built: 0.5,
  upgrade: 0.7,
  harvest: 0.9,
  flood: 5,
  card: 0.5,
  goal: 1,
  won: 3,
  lost: 3,
  alert: 1.2,
};

/** No more than this many sounds may start within the window, whatever they are. */
export const CROWD_MOST = 4;
export const CROWD_WINDOW = 0.4;

/** The end of a mission is always heard, however much else is sounding. */
const ALWAYS: readonly SoundId[] = ['won', 'lost'];

/**
 * The sound for an effect from the simulation, or null for those that pass in silence: people
 * arriving and homes declining happen too often, and the flood's peak and end are told by the river.
 */
export function soundFor(fx: Fx): SoundId | null {
  switch (fx.k) {
    case 'built':
    case 'stage':
      return 'built';
    case 'upgraded':
      return 'upgrade';
    case 'destroyed':
      return 'demolish';
    case 'harvest':
      return 'harvest';
    case 'floodStart':
      return 'flood';
    case 'card':
      return 'card';
    case 'goal':
    case 'monument':
      return 'goal';
    case 'won':
      return 'won';
    case 'lost':
      return 'lost';
    default:
      return null;
  }
}

export interface Throttle {
  /** True if the sound may start at this time (in seconds); a true answer counts it as started. */
  allow(sound: SoundId, now: number): boolean;
}

export function createThrottle(): Throttle {
  const lastStart = new Map<SoundId, number>();
  let recent: number[] = [];
  let latest = Number.NEGATIVE_INFINITY;
  return {
    allow(sound, now) {
      // A clock that has gone backwards is a new clock: forget what was heard on the old one.
      if (now < latest) {
        lastStart.clear();
        recent = [];
      }
      latest = now;
      const last = lastStart.get(sound);
      if (last !== undefined && now - last < MIN_GAP[sound]) return false;
      recent = recent.filter((t) => now - t < CROWD_WINDOW);
      if (recent.length >= CROWD_MOST && !ALWAYS.includes(sound)) return false;
      lastStart.set(sound, now);
      recent.push(now);
      return true;
    },
  };
}
