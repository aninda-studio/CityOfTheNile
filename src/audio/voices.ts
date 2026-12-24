// SPDX-License-Identifier: GPL-3.0-or-later
//
// The four instruments of the music, each a handful of audio nodes that are made for one note and
// let go when it has died away. The effects borrow them too, so that a building finished or a goal
// met sounds as if the same players had marked it.
import { clamp } from './dice';
import { filter, type Kit, noiseSource, oscillator, placed, strike, swell } from './kit';

/** Seconds for the flute's breath to bring a note in, and to let it go. */
const FLUTE_ATTACK = 0.09;
const FLUTE_RELEASE = 0.16;
/** How far the flute's pitch wavers, in hundredths of a semitone, once a note has settled. */
const VIBRATO_CENTS = 9;
/** A drum skin's second way of ringing lies this far above its lowest note (it is not a whole multiple). */
const SKIN_OVERTONE = 2.3;

/**
 * A plucked string, harp or lute: a tone rich at the instant of the pluck that mellows as it rings.
 * Low strings ring longer than high ones; `ring` below 1 damps the string, as a hand laid on it would.
 */
export function pluck(kit: Kit, out: AudioNode, t: number, hz: number, level: number, pan = 0, ring = 1) {
  const fall = clamp(0.75 - Math.log2(hz / 110) * 0.14, 0.22, 0.8) * ring;
  const shape = strike(kit, t, 0.004, level, fall);
  const string = oscillator(kit, kit.harp, hz, t, shape.end);
  string.detune.value = kit.dice.between(-5, 5);
  const mellow = filter(kit, 'lowpass', hz * 2, 0.7);
  mellow.frequency.setValueAtTime(Math.min(hz * 7, 7000), t);
  mellow.frequency.setTargetAtTime(hz * 1.8, t, fall * 0.35);
  string
    .connect(mellow)
    .connect(shape.node)
    .connect(placed(kit, pan, out));
  return shape.end;
}

/**
 * An end-blown flute: a nearly pure tone that the breath brings in softly, with the breath itself
 * heard around it (most at the start of the note) and a slow waver once the note has settled.
 */
export function flute(
  kit: Kit,
  out: AudioNode,
  t: number,
  hz: number,
  seconds: number,
  level: number,
  pan = 0,
) {
  const hold = Math.max(0.05, seconds - FLUTE_ATTACK);
  const shape = swell(kit, t, FLUTE_ATTACK, hold, FLUTE_RELEASE, level);
  const tube = oscillator(kit, kit.pipe, hz, t, shape.end);

  const waver = oscillator(kit, 'sine', kit.dice.between(4.3, 5), t, shape.end);
  const depth = kit.ctx.createGain();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(VIBRATO_CENTS, t + 0.4);
  waver.connect(depth).connect(tube.detune);

  const breath = kit.ctx.createGain();
  breath.gain.setValueAtTime(1.2, t);
  breath.gain.setTargetAtTime(0.45, t + 0.03, 0.06);
  noiseSource(kit, t, shape.end)
    .connect(filter(kit, 'bandpass', hz * 2.1, 1.2))
    .connect(breath)
    .connect(shape.node);

  tube.connect(shape.node).connect(placed(kit, pan, out));
  return shape.end;
}

/**
 * A frame drum. The deep stroke is the hand on the middle of the skin: a low tone that drops as it
 * sounds. The light stroke is the fingers at the rim: a short dry tap.
 */
export function drum(kit: Kit, out: AudioNode, t: number, level: number, deep: boolean): number {
  if (!deep) {
    const tap = strike(kit, t, 0.002, level * 1.6, 0.03);
    noiseSource(kit, t, tap.end)
      .connect(filter(kit, 'bandpass', 1050, 2.5))
      .connect(tap.node)
      .connect(out);
    const ring = strike(kit, t, 0.002, level * 0.4, 0.04);
    const rim = oscillator(kit, 'sine', 300, t, ring.end);
    rim.frequency.exponentialRampToValueAtTime(240, t + 0.06);
    rim.connect(ring.node).connect(out);
    return ring.end;
  }
  const body = strike(kit, t, 0.003, level, 0.12);
  const skin = oscillator(kit, 'sine', 150, t, body.end);
  skin.frequency.exponentialRampToValueAtTime(85, t + 0.1);
  skin.connect(body.node).connect(out);
  // A skin also rings above its lowest note; without this a phone's small speaker would give no drum at all.
  const over = strike(kit, t, 0.003, level * 0.4, 0.05);
  const ringing = oscillator(kit, 'sine', 150 * SKIN_OVERTONE, t, over.end);
  ringing.frequency.exponentialRampToValueAtTime(85 * SKIN_OVERTONE, t + 0.1);
  ringing.connect(over.node).connect(out);
  const hand = strike(kit, t, 0.002, level * 0.6, 0.025);
  noiseSource(kit, t, hand.end)
    .connect(filter(kit, 'lowpass', 600))
    .connect(hand.node)
    .connect(out);
  return body.end;
}

/** A sistrum, the sacred rattle: a few quick shakes of small metal discs, high and very soft. */
export function shimmer(kit: Kit, out: AudioNode, t: number, level: number, pan = 0): number {
  const shakes = 4 + kit.dice.int(3);
  const end = t + shakes * 0.075 + 0.2;
  const loudness = kit.ctx.createGain();
  loudness.gain.setValueAtTime(0, t);
  for (let i = 0; i < shakes; i++) {
    const at = t + i * 0.07 + kit.dice.between(0, 0.012);
    // Each shake swells and dies by itself; none is cut off, so there is nothing to click.
    loudness.gain.setTargetAtTime(level * kit.dice.between(0.6, 1), at, 0.003);
    loudness.gain.setTargetAtTime(0, at + 0.012, 0.02);
  }
  noiseSource(kit, t, end)
    .connect(filter(kit, 'bandpass', 4600, 2))
    .connect(filter(kit, 'highpass', 2500))
    .connect(loudness)
    .connect(placed(kit, pan, out));
  return end;
}
