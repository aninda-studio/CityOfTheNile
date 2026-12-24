// SPDX-License-Identifier: GPL-3.0-or-later
//
// The background: the river, the wind in the reeds, a few birds and, when the view is close, faint
// sounds of work. All of it sits far below the music. The river and the wind are standing layers of
// filtered noise that slow waves keep moving; birds and work are small sounds strewn by chance.
import type { Dice } from './dice';
import { filter, hiss, type Kit, noiseSource, oscillator, placed, swell, tone } from './kit';
import type { BackgroundMix } from './mood';

export interface Background {
  /** Sets the levels. Changes are heard over a few seconds, or at once if `atOnce`. */
  setMix(mix: BackgroundMix, atOnce: boolean): void;
  /** When false no birds or work are made at all. */
  setHeard(heard: boolean): void;
  /** Hands the audio clock every bird call and bout of work that starts before `horizon`. */
  scheduleUntil(horizon: number, now: number): void;
}

/** Full level of each standing layer; see the notes for the measured mix. */
const RIVER_LEVEL = 0.075;
const RIPPLE_LEVEL = 0.04;
const WIND_LEVEL = 0.07;
const REEDS_LEVEL = 0.03;
const BIRD_LEVEL = 0.028;
const WORK_LEVEL = 0.16;
/** Seconds over which the layers follow a new mix. */
const MIX_EASE = 1.5;
/** The standing layers are cut off above this many hertz. */
const HISS_ABOVE = 3000;
/** Work fainter than this is not made at all. */
const WORK_HEARD_FROM = 0.03;

/** A standing layer: its level, and the filter that gives it its colour. */
interface Layer {
  level: GainNode;
  colour: BiquadFilterNode;
}

/** A slow wave added to a setting, so that a standing sound is never still. */
function sway(kit: Kit, hz: number, depth: number, target: AudioParam): void {
  const amount = kit.ctx.createGain();
  amount.gain.value = depth;
  oscillator(kit, 'sine', hz, kit.ctx.currentTime, Number.POSITIVE_INFINITY).connect(amount).connect(target);
}

/**
 * One standing layer of noise: source, colour, a breathing loudness, its level, its place. `breath`
 * is how fast and how deeply the loudness rises and falls.
 */
function layer(
  kit: Kit,
  source: AudioNode,
  colour: BiquadFilterNode,
  breath: [number, number],
  pan: number,
  out: AudioNode,
) {
  const breathing = kit.ctx.createGain();
  sway(kit, breath[0], breath[1], breathing.gain);
  const level = kit.ctx.createGain();
  level.gain.value = 0;
  source
    .connect(colour)
    .connect(breathing)
    .connect(level)
    .connect(placed(kit, pan, out));
  return { level, colour };
}

/** A few quick falling cheeps, as of a sparrow or a wagtail. */
function cheeps(kit: Kit, out: AudioNode, t: number, level: number, pan: number): void {
  const count = 2 + kit.dice.int(4);
  let at = t;
  for (let i = 0; i < count; i++) {
    const hz = kit.dice.between(2300, 3500);
    tone(kit, out, at, { hz: hz * 1.15, to: hz * 0.85, glide: 0.05, attack: 0.008, fall: 0.018, level, pan });
    at += kit.dice.between(0.09, 0.15);
  }
}

/** Three soft low hoots: the hoopoe, which the Egyptians painted often. */
function hoots(kit: Kit, out: AudioNode, t: number, level: number, pan: number): void {
  const hz = kit.dice.between(500, 560);
  for (let i = 0; i < 3; i++)
    tone(kit, out, t + i * 0.22, {
      hz,
      to: hz * 0.94,
      glide: 0.1,
      attack: 0.02,
      fall: 0.04,
      level: level * 1.4,
      pan,
    });
}

/** One note that rises and falls: a swallow over the water. */
function warble(kit: Kit, out: AudioNode, t: number, level: number, pan: number): void {
  const shape = swell(kit, t, 0.02, 0.1, 0.09, level);
  const voice = oscillator(kit, 'sine', kit.dice.between(1900, 2300), t, shape.end);
  voice.frequency.linearRampToValueAtTime(kit.dice.between(2900, 3300), t + 0.09);
  voice.frequency.linearRampToValueAtTime(kit.dice.between(2300, 2600), t + 0.2);
  voice.connect(shape.node).connect(placed(kit, pan, out));
}

function birdCall(kit: Kit, out: AudioNode, t: number): void {
  // Some birds are near and some far.
  const level = BIRD_LEVEL * kit.dice.between(0.35, 1);
  const pan = kit.dice.between(-0.8, 0.8);
  const kind = kit.dice.next();
  if (kind < 0.55) cheeps(kit, out, t, level, pan);
  else if (kind < 0.75) hoots(kit, out, t, level, pan);
  else warble(kit, out, t, level, pan);
}

/** A wooden mallet: a few even knocks. */
function mallet(kit: Kit, out: AudioNode, t: number, level: number, pan: number): void {
  const count = 3 + kit.dice.int(4);
  const gap = kit.dice.between(0.26, 0.4);
  const hz = kit.dice.between(700, 1200);
  for (let i = 0; i < count; i++) {
    const at = t + i * gap + kit.dice.between(0, 0.015);
    hiss(kit, out, at, { hz, q: 5, attack: 0.002, fall: 0.022, level: level * 2.2, pan });
    tone(kit, out, at, { hz: 170, to: 120, glide: 0.04, attack: 0.002, fall: 0.03, level: level * 0.5, pan });
  }
}

/** A chisel on stone: quicker, lighter, higher taps. */
function chisel(kit: Kit, out: AudioNode, t: number, level: number, pan: number): void {
  const count = 4 + kit.dice.int(4);
  const gap = kit.dice.between(0.2, 0.3);
  const hz = kit.dice.between(2200, 2800);
  for (let i = 0; i < count; i++) {
    const at = t + i * gap + kit.dice.between(0, 0.012);
    hiss(kit, out, at, { hz, q: 9, attack: 0.001, fall: 0.012, level: level * 2.4, pan });
  }
}

/** A grindstone pushed and pulled over grain. */
function grinding(kit: Kit, out: AudioNode, t: number, level: number, pan: number): void {
  const strokes = 2 + kit.dice.int(2);
  for (let i = 0; i < strokes; i++) {
    const from = i % 2 === 0 ? 600 : 900;
    hiss(kit, out, t + i * 0.45, {
      hz: from,
      to: 1500 - from,
      q: 1.2,
      attack: 0.12,
      hold: 0.1,
      release: 0.18,
      level: level * 0.9,
      pan,
    });
  }
}

function workBout(kit: Kit, out: AudioNode, t: number): void {
  const level = WORK_LEVEL * kit.dice.between(0.5, 1);
  const pan = kit.dice.between(-0.7, 0.7);
  const kind = kit.dice.next();
  if (kind < 0.45) mallet(kit, out, t, level, pan);
  else if (kind < 0.75) chisel(kit, out, t, level, pan);
  else grinding(kit, out, t, level, pan);
}

/** The wait until the next of something that happens so many times a minute: never even, never long. */
function waitFor(dice: Dice, perMinute: number): number {
  return (60 / Math.max(perMinute, 0.5)) * dice.between(0.35, 1.65);
}

export function createBackground(kit: Kit, out: AudioNode): Background {
  const t0 = kit.ctx.currentTime;
  // Two noise sources feed the four layers; each layer takes a different band of them. Both lose
  // their top first: the layers' own filters are gentle, and what they let through up there is hiss.
  const water = noiseSource(kit, t0, Number.POSITIVE_INFINITY).connect(filter(kit, 'lowpass', HISS_ABOVE));
  const air = noiseSource(kit, t0, Number.POSITIVE_INFINITY).connect(filter(kit, 'lowpass', HISS_ABOVE));

  const river: Layer = layer(kit, water, filter(kit, 'lowpass', 600, 0.5), [0.13, 0.22], -0.2, out);
  const ripple: Layer = layer(kit, water, filter(kit, 'bandpass', 1100, 0.8), [0.31, 0.4], 0.25, out);
  const wind: Layer = layer(kit, air, filter(kit, 'bandpass', 520, 0.7), [0.05, 0.45], 0.15, out);
  sway(kit, 0.07, 180, wind.colour.frequency);
  // The rustle of reeds is the highest sound of the background; it is kept under 4 kHz so as not to hiss.
  const reeds: Layer = layer(kit, air, filter(kit, 'bandpass', 2300, 1.6), [0.21, 0.6], -0.4, out);

  // Work has a level of its own, so that bouts already under way fade as the player zooms out.
  const work = kit.ctx.createGain();
  work.gain.value = 0;
  work.connect(out);

  let mix: BackgroundMix | null = null;
  let heard = true;
  let nextBird = t0 + kit.dice.between(0.5, 3);
  let nextWork = t0 + kit.dice.between(0.3, 2);

  function set(param: AudioParam, value: number, atOnce: boolean): void {
    const t = kit.ctx.currentTime;
    if (atOnce) param.setValueAtTime(value, t);
    else param.setTargetAtTime(value, t, MIX_EASE);
  }

  return {
    setMix(next, atOnce) {
      const now = atOnce || mix === null;
      set(river.level.gain, next.river * RIVER_LEVEL, now);
      set(river.colour.frequency, next.riverTone, now);
      set(ripple.level.gain, next.river * RIPPLE_LEVEL, now);
      set(wind.level.gain, next.wind * WIND_LEVEL, now);
      set(reeds.level.gain, next.reeds * REEDS_LEVEL, now);
      set(work.gain, next.work, now);
      mix = next;
    },
    setHeard(next) {
      heard = next;
    },
    scheduleUntil(horizon, now) {
      if (mix === null) return;
      // After a stall, begin again from now instead of making up what was missed.
      if (nextBird < now) nextBird = now + kit.dice.between(0.2, 2);
      if (nextWork < now) nextWork = now + kit.dice.between(0.2, 2);
      while (nextBird < horizon) {
        if (heard) birdCall(kit, out, nextBird);
        nextBird += waitFor(kit.dice, mix.birdsPerMinute);
      }
      while (nextWork < horizon) {
        if (heard && mix.work > WORK_HEARD_FROM) workBout(kit, work, nextWork);
        nextWork += waitFor(kit.dice, mix.workPerMinute);
      }
    },
  };
}
