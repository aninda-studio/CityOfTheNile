// SPDX-License-Identifier: GPL-3.0-or-later
//
// Tones for the ground layers. Every one is mixed from the shared palette, so that terrain, crops and
// water stay in the same key as the buildings; nothing here introduces a new pigment.
import { PAL } from './palette';

/** Mixes two '#rrggbb' colours: t = 0 gives `a`, t = 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const channel = (shift: number): number => {
    const from = (pa >> shift) & 255;
    const to = (pb >> shift) & 255;
    return Math.round(from + (to - from) * t);
  };
  const rgb = (channel(16) << 16) | (channel(8) << 8) | channel(0);
  return '#' + (0x1000000 | rgb).toString(16).slice(1);
}

/** A '#rrggbb' colour as a translucent rgba() string. */
export function alpha(hex: string, a: number): string {
  const p = Number.parseInt(hex.slice(1), 16);
  return 'rgba(' + ((p >> 16) & 255) + ',' + ((p >> 8) & 255) + ',' + (p & 255) + ',' + a + ')';
}

/**
 * The basin, the black land of Egypt, from dried out (index 0) to soaked (last index): the wetter, the
 * darker. Even bone dry it is dark silt, a clear step darker than the river bank beside it, so that the
 * low ground can be told from the high in every season.
 */
export const SOIL_TONES: readonly string[] = [
  mix(PAL.siltDry, PAL.silt, 0.1),
  mix(PAL.siltDry, PAL.silt, 0.28),
  mix(PAL.siltDry, PAL.silt, 0.46),
  mix(PAL.siltDry, PAL.silt, 0.64),
  mix(PAL.siltDry, PAL.silt, 0.82),
  PAL.silt,
  mix(PAL.silt, PAL.black, 0.35),
];

/** The dry earth of the river bank's crest: warmer and paler than any silt, darker than any sand. */
export const BANK_EARTH = mix(PAL.mudbrickLight, PAL.siltPale, 0.5);
/** Rises and settlement mounds stand a little higher than the crest and are a little sandier. */
const RISE_EARTH = mix(BANK_EARTH, PAL.sandDark, 0.3);

/**
 * High soil that only a great flood covers: the crest of the river bank, the rises in the basin and a
 * settlement's mound. Pairs of crest and rise, from dry to soaked: see `bankTone`.
 */
export const BANK_TONES: readonly string[] = [
  BANK_EARTH,
  RISE_EARTH,
  mix(BANK_EARTH, PAL.siltDry, 0.45),
  mix(RISE_EARTH, PAL.siltDry, 0.45),
  mix(BANK_EARTH, PAL.silt, 0.55),
  mix(RISE_EARTH, PAL.silt, 0.55),
];

/** The lit lip of high ground, on its north and west edges. */
export const BANK_RIM = mix(BANK_EARTH, PAL.sandLight, 0.6);
/** The soft shade at the foot of high ground, laid twice: wide and faint, then narrower. */
export const FOOT_SHADE = alpha(PAL.ink, 0.1);

/** The bank's landward fall, between the crest's earth and the basin's silt. */
const SLOPE_EARTH = mix(BANK_EARTH, PAL.siltDry, 0.55);

/** The fall of the bank from dry to soaked. */
export const SLOPE_TONES: readonly string[] = [
  SLOPE_EARTH,
  mix(SLOPE_EARTH, PAL.silt, 0.32),
  mix(SLOPE_EARTH, PAL.silt, 0.62),
];

/**
 * The skirt of earth round high soil (see the ground art): the fall's dry tone, with which it runs on
 * into the fall, and, on soil that is soaked through, a tone two thirds of the way from the soaked fall
 * to the soaked basin, which all but disappears under flood water.
 */
export const SKIRT_TONES: readonly string[] = [
  SLOPE_EARTH,
  mix(mix(SLOPE_EARTH, PAL.silt, 0.62), mix(PAL.silt, PAL.black, 0.35), 0.65),
];

/** Low desert from its foot (index 0) to its top: higher is lighter. */
export const SAND_TONES: readonly string[] = [
  mix(PAL.sand, PAL.sandDark, 0.35),
  PAL.sand,
  mix(PAL.sand, PAL.sandLight, 0.5),
  mix(PAL.sand, PAL.sandLight, 0.9),
];

/** High desert: pale stone, paler with height. */
export const ROCK_TONES: readonly string[] = [
  mix(PAL.rockLight, PAL.limestone, 0.3),
  mix(PAL.rockLight, PAL.limestone, 0.5),
  mix(PAL.rockLight, PAL.limestone, 0.7),
];

/** Marsh: the wetter hollows are darker. */
export const MARSH_TONES: readonly string[] = [PAL.marsh, mix(PAL.marsh, PAL.marshDark, 0.55)];

/** The middle of the channel, away from both banks. */
export const WATER_DEEP = mix(PAL.river, PAL.riverDeep, 0.75);

/** The wet line where land meets the river. */
export const BANK_LINE = mix(PAL.silt, PAL.ink, 0.4);

/** The damp bed of an old flood channel, and the thread of standing water and green along its middle. */
export const CHANNEL_BED = mix(PAL.marshDark, PAL.silt, 0.55);
export const CHANNEL_DAMP = mix(PAL.marshDark, PAL.riverDeep, 0.5);

/** Tone index for a soil tile: the wetter the soil, the darker (moisture 0 to 100). */
export function soilTone(wet: number): number {
  const dampness = wet / 100;
  return Math.max(0, Math.min(SOIL_TONES.length - 1, Math.round(dampness * (SOIL_TONES.length - 1))));
}

/**
 * How damp high ground looks, in three steps (0 dry, 1 damp, 2 soaked). It is a coarser reading of
 * `soilTone`, so whatever watches that for a change of look (the renderer's cache) sees these change too.
 */
export function dampStep(wet: number): number {
  const tone = soilTone(wet);
  return tone < 3 ? 0 : tone < 5 ? 1 : 2;
}

/** Tone index for a tile of the bank's crest, or of a rise or mound (`rise`). */
export function bankTone(wet: number, rise: boolean): number {
  return dampStep(wet) * 2 + (rise ? 1 : 0);
}
