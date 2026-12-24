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

/** Black land from exhausted and dry (index 0) to rich and wet (last index): the darker, the better. */
export const SOIL_TONES: readonly string[] = [
  PAL.siltPale,
  mix(PAL.siltPale, PAL.siltDry, 0.5),
  PAL.siltDry,
  mix(PAL.siltDry, PAL.silt, 0.36),
  mix(PAL.siltDry, PAL.silt, 0.7),
  PAL.silt,
  mix(PAL.silt, PAL.black, 0.35),
];

/** Rises inside the plain: the same soil, a little lighter and sandier so that safe ground shows. */
export const MOUND_TONES: readonly string[] = SOIL_TONES.map((tone) => mix(tone, PAL.sandDark, 0.3));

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

/** Tone index for a soil tile: fertility counts for most, moisture for the rest. */
export function soilTone(fert: number, wet: number): number {
  const richness = (fert * 0.62 + wet * 0.38) / 100;
  return Math.max(0, Math.min(SOIL_TONES.length - 1, Math.round(richness * (SOIL_TONES.length - 1))));
}
