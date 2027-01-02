// SPDX-License-Identifier: GPL-3.0-or-later
//
// What the air does to a voice on its way: it swallows high tones much sooner than low ones. How much, says the
// international standard for it (ISO 9613-1), here for a day in the valley with 25 degrees and 40 % damp. The full
// formula has a dozen terms; this short form follows it to a twentieth from one to nine kilohertz, which is where
// animals call.

/** Decibels that a tone of so many kilohertz loses on every metre. */
export const swallowed = (khz: number): number => (LEAST + BY_TONE * khz * khz) / 100;
const LEAST = 0.4;
const BY_TONE = 0.16;

/** The tone, in kilohertz, of which so many decibels are gone after so many metres; 0 when that goes for every tone. */
export const toneThatLost = (decibels: number, metres: number): number =>
  Math.sqrt(Math.max(0, (100 * decibels) / metres - LEAST) / BY_TONE);
