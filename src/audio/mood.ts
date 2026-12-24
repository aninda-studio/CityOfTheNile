// SPDX-License-Identifier: GPL-3.0-or-later
//
// From the scene's dials (season, flood, closeness, ma'at) to what the music and the background do.
// Nothing here makes a sound. Every value is held inside the limits below whatever the dials say, so
// that a wrong number from elsewhere can never make the sound loud or shrill.
import type { AudioScene } from '../app/contract';
import type { Season } from '../core/types';
import { clamp } from './dice';
import type { ModeName, MusicMood } from './phrases';

/** How loud each layer of the background is (0 to 1 of its own full level) and how often things happen. */
export interface BackgroundMix {
  river: number;
  /** Where the river's hiss is cut off, in hertz: higher is a fuller, nearer river. */
  riverTone: number;
  wind: number;
  reeds: number;
  birdsPerMinute: number;
  /** The sounds of work: 0 when the view is far, the game paused or a menu shown. */
  work: number;
  workPerMinute: number;
}

/** The limits of each number of the music's mood. */
export const MOOD_LIMITS = {
  tonic: [46, 58],
  tempo: [40, 76],
  density: [0.1, 0.8],
  leap: [0, 1],
  flute: [0, 1],
  drum: [0, 1],
  shimmer: [0, 0.5],
  brightness: [1500, 5000],
  level: [0.6, 1],
} as const;

/** The limits of each number of the background. */
export const MIX_LIMITS = {
  river: [0.1, 1],
  riverTone: [400, 1100],
  wind: [0.2, 1],
  reeds: [0.1, 1],
  birdsPerMinute: [1, 10],
  work: [0, 1],
  workPerMinute: [6, 20],
} as const;

type Colour = Pick<
  MusicMood,
  'mode' | 'tonic' | 'tempo' | 'density' | 'leap' | 'flute' | 'drum' | 'shimmer' | 'brightness'
>;

const FLOOD: Season = 0;
const GROWING: Season = 1;

/** The music of each season when ma'at is high. */
const COLOURS: Record<Season, Colour> = {
  // The flood: wide steps, slow, low, mostly flute over a few strings.
  0: {
    mode: 'open',
    tonic: 50,
    tempo: 50,
    density: 0.3,
    leap: 0.55,
    flute: 0.75,
    drum: 0.2,
    shimmer: 0.08,
    brightness: 3200,
  },
  // The growing season: higher, lighter, small steps.
  1: {
    mode: 'light',
    tonic: 57,
    tempo: 62,
    density: 0.5,
    leap: 0.25,
    flute: 0.5,
    drum: 0.3,
    shimmer: 0.18,
    brightness: 4600,
  },
  // The harvest: busier and warmer, with the drum most of the time.
  2: {
    mode: 'warm',
    tonic: 55,
    tempo: 72,
    density: 0.72,
    leap: 0.3,
    flute: 0.4,
    drum: 0.7,
    shimmer: 0.3,
    brightness: 3800,
  },
  // The five days outside the year: feast days, with the sistrum.
  3: {
    mode: 'light',
    tonic: 55,
    tempo: 58,
    density: 0.45,
    leap: 0.3,
    flute: 0.6,
    drum: 0.45,
    shimmer: 0.45,
    brightness: 4200,
  },
};

/** Wind, reeds, birds a minute and bouts of work a minute, by season. */
const AIR: Record<Season, readonly [number, number, number, number]> = {
  0: [0.5, 0.35, 4, 10],
  1: [0.6, 0.8, 9, 14],
  2: [0.85, 0.6, 6, 20],
  3: [0.7, 0.6, 6, 8],
};

/** Below this ma'at the music is at its thinnest and darkest; above the second it is fully at ease. */
const MAAT_THIN = 20;
const MAAT_EASY = 70;
/** Below this share of ease the music moves to the dark scale, a tone lower. */
const DARK_BELOW = 0.35;
/** The view must be at least this close before work is heard at all; at the second it is at its fullest. */
const WORK_FROM = 0.3;
const WORK_FULL = 0.9;

/** A dial as a share from 0 to 1; a value that is not a number counts as `otherwise`. */
function share(value: number, otherwise = 0): number {
  return Number.isFinite(value) ? clamp(value, 0, 1) : otherwise;
}

function seasonOf(scene: AudioScene): Season {
  return scene.season in COLOURS ? scene.season : GROWING;
}

function within(value: number, limits: readonly [number, number]): number {
  return clamp(value, limits[0], limits[1]);
}

/** 0 when ma'at is very low, 1 when it is high. */
export function easeOf(maat: number): number {
  return share((maat - MAAT_THIN) / (MAAT_EASY - MAAT_THIN), 1);
}

export function musicMood(scene: AudioScene): MusicMood {
  const colour = COLOURS[seasonOf(scene)];
  const ease = easeOf(scene.maat);
  const dark = ease < DARK_BELOW;
  const mode: ModeName = dark ? 'dark' : colour.mode;
  // On the menus the music keeps the season's colour but steps back a little.
  const calm = scene.playing ? 1 : 0.85;
  const L = MOOD_LIMITS;
  return {
    mode,
    tonic: within(colour.tonic - (dark ? 2 : 0), L.tonic),
    tempo: within(colour.tempo * (0.84 + 0.16 * ease), L.tempo),
    density: within(colour.density * (0.45 + 0.55 * ease) * calm, L.density),
    leap: within(colour.leap, L.leap),
    flute: within(colour.flute, L.flute),
    drum: within(colour.drum * ease * (scene.playing ? 1 : 0.5), L.drum),
    shimmer: within(colour.shimmer * ease * ease, L.shimmer),
    brightness: within(L.brightness[0] + (colour.brightness - L.brightness[0]) * ease, L.brightness),
    level: within((0.8 + 0.2 * ease) * (scene.paused ? 0.85 : 1), L.level),
  };
}

export function backgroundMix(scene: AudioScene): BackgroundMix {
  const season = seasonOf(scene);
  const [wind, reeds, birds, bouts] = AIR[season];
  const flood = share(scene.flood);
  const near = share((share(scene.closeness) - WORK_FROM) / (WORK_FULL - WORK_FROM));
  const here = scene.playing ? 1 : 0.6;
  const L = MIX_LIMITS;
  return {
    river: within((0.3 + 0.7 * flood) * here, L.river),
    riverTone: within(420 + 620 * flood, L.riverTone),
    // High water covers the reed beds and stills the banks a little.
    wind: within(wind * (season === FLOOD ? 1 : 1 - 0.2 * flood), L.wind),
    reeds: within(reeds * (1 - 0.4 * flood), L.reeds),
    birdsPerMinute: within(birds * here, L.birdsPerMinute),
    // Smooth at both ends, so that work comes and goes gently as the player zooms.
    work: scene.playing && !scene.paused ? near * near * (3 - 2 * near) : 0,
    workPerMinute: within(bouts, L.workPerMinute),
  };
}
