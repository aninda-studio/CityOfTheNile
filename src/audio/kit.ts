// SPDX-License-Identifier: GPL-3.0-or-later
//
// The few building blocks every sound is made of: a tone, a hiss, and a loudness that rises and dies
// away without a click. A tone is one oscillator; a hiss is a stretch of stored random noise played
// through a filter. Everything is scheduled ahead on the audio clock and runs on the browser's audio
// thread; no sample is ever computed on the main thread while the game runs.
import { type Dice, makeDice } from './dice';

/** What the voices share: the audio context, the stored noise, the instruments' wave shapes. */
export interface Kit {
  ctx: BaseAudioContext;
  dice: Dice;
  noise: AudioBuffer;
  /** A plucked string: a strong first partial with a falling row above it. */
  harp: PeriodicWave;
  /** A flute: almost a pure tone. */
  pipe: PeriodicWave;
  ledger: Ledger;
}

/** Counts the sources started and the most that ever sounded together, to keep an eye on the cost. */
export interface Ledger {
  started: number;
  mostTogether: number;
  note(start: number, end: number): void;
}

/** A loudness shape, and the time at which it has fallen silent. */
export interface Shape {
  node: GainNode;
  end: number;
}

const NOISE_SECONDS = 4;
const HARP_PARTIALS = [0, 1, 0.42, 0.26, 0.13, 0.08, 0.045, 0.025];
const PIPE_PARTIALS = [0, 1, 0.3, 0.1, 0.035];
/** After this many time constants a dying sound is under a thousandth of its peak: it may be stopped. */
const FALLS_TO_SILENCE = 7;
/** Sources run on a moment after their loudness has reached nothing. */
const STOP_MARGIN = 0.03;

function makeLedger(): Ledger {
  let ends: number[] = [];
  return {
    started: 0,
    mostTogether: 0,
    note(start, end) {
      ends = ends.filter((e) => e > start);
      ends.push(end);
      this.started++;
      if (ends.length > this.mostTogether) this.mostTogether = ends.length;
    },
  };
}

function makeNoise(ctx: BaseAudioContext, dice: Dice): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * NOISE_SECONDS), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = dice.next() * 2 - 1;
  return buffer;
}

function makeWave(ctx: BaseAudioContext, partials: readonly number[]): PeriodicWave {
  return ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
}

export function makeKit(ctx: BaseAudioContext, seed: number): Kit {
  const dice = makeDice(seed);
  return {
    ctx,
    dice,
    noise: makeNoise(ctx, dice),
    harp: makeWave(ctx, HARP_PARTIALS),
    pipe: makeWave(ctx, PIPE_PARTIALS),
    ledger: makeLedger(),
  };
}

/** A loudness that rises quickly to its peak and then dies away, as a struck or plucked thing does. */
export function strike(kit: Kit, t: number, attack: number, peak: number, fall: number): Shape {
  const node = kit.ctx.createGain();
  node.gain.setValueAtTime(0, t);
  node.gain.linearRampToValueAtTime(peak, t + attack);
  node.gain.setTargetAtTime(0, t + attack, fall);
  return { node, end: t + attack + fall * FALLS_TO_SILENCE };
}

/** A loudness that rises, holds and falls in straight lines, as breath or a brush stroke does. */
export function swell(
  kit: Kit,
  t: number,
  attack: number,
  hold: number,
  release: number,
  peak: number,
): Shape {
  const node = kit.ctx.createGain();
  node.gain.setValueAtTime(0, t);
  node.gain.linearRampToValueAtTime(peak, t + attack);
  node.gain.setValueAtTime(peak, t + attack + hold);
  node.gain.linearRampToValueAtTime(0, t + attack + hold + release);
  return { node, end: t + attack + hold + release };
}

/** An oscillator that runs from `t` until just after `end`. */
export function oscillator(
  kit: Kit,
  wave: OscillatorType | PeriodicWave,
  hz: number,
  t: number,
  end: number,
) {
  const osc = kit.ctx.createOscillator();
  if (typeof wave === 'object') osc.setPeriodicWave(wave);
  else osc.type = wave;
  osc.frequency.setValueAtTime(hz, t);
  osc.start(t);
  // An oscillator with no end is one of the slow waves that keep the background moving.
  if (Number.isFinite(end)) osc.stop(end + STOP_MARGIN);
  kit.ledger.note(t, end);
  return osc;
}

/** The stored noise, playing from a chance place in it from `t` until just after `end`. */
export function noiseSource(kit: Kit, t: number, end: number): AudioBufferSourceNode {
  const source = kit.ctx.createBufferSource();
  source.buffer = kit.noise;
  source.loop = true;
  source.start(t, kit.dice.next() * (NOISE_SECONDS - 0.1));
  // A source with no end is one of the background's standing layers.
  if (Number.isFinite(end)) source.stop(end + STOP_MARGIN);
  kit.ledger.note(t, end);
  return source;
}

export function filter(kit: Kit, type: BiquadFilterType, hz: number, q = 0.7): BiquadFilterNode {
  const node = kit.ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = hz;
  node.Q.value = q;
  // A filter that is being moved is worked out afresh for every sample unless told otherwise; once
  // every few milliseconds is as good to the ear and far cheaper. (Old browsers lack the setting.)
  if ('automationRate' in node.frequency) node.frequency.automationRate = 'k-rate';
  return node;
}

/** Sends a sound to its place between the left (-1) and the right (1) and on to `out`. */
export function placed(kit: Kit, pan: number, out: AudioNode): AudioNode {
  if (pan === 0) return out;
  const node = kit.ctx.createStereoPanner();
  node.pan.value = pan;
  node.connect(out);
  return node;
}

export interface ToneSpec {
  hz: number;
  /** Where the pitch slides to, and in how many seconds. */
  to?: number;
  glide?: number;
  wave?: OscillatorType | PeriodicWave;
  attack?: number;
  /** How fast it dies away: the time, in seconds, to fall to about a third. */
  fall: number;
  level: number;
  pan?: number;
}

/** A single struck tone. Returns the time at which it is over. */
export function tone(kit: Kit, out: AudioNode, t: number, spec: ToneSpec): number {
  const shape = strike(kit, t, spec.attack ?? 0.005, spec.level, spec.fall);
  const osc = oscillator(kit, spec.wave ?? 'sine', spec.hz, t, shape.end);
  if (spec.to !== undefined) osc.frequency.exponentialRampToValueAtTime(spec.to, t + (spec.glide ?? 0.05));
  osc.connect(shape.node).connect(placed(kit, spec.pan ?? 0, out));
  return shape.end;
}

export interface HissSpec {
  kind?: BiquadFilterType;
  hz: number;
  /** Where the filter slides to over the length of the sound. */
  to?: number;
  q?: number;
  attack: number;
  /** Either `fall` (a struck sound) or `hold` and `release` (a breath or a stroke). */
  fall?: number;
  hold?: number;
  release?: number;
  level: number;
  pan?: number;
}

/** A burst or a stroke of filtered noise. Returns the time at which it is over. */
export function hiss(kit: Kit, out: AudioNode, t: number, spec: HissSpec): number {
  const shape =
    spec.fall !== undefined
      ? strike(kit, t, spec.attack, spec.level, spec.fall)
      : swell(kit, t, spec.attack, spec.hold ?? 0, spec.release ?? 0.05, spec.level);
  const band = filter(kit, spec.kind ?? 'bandpass', spec.hz, spec.q ?? 1);
  if (spec.to !== undefined) {
    band.frequency.setValueAtTime(spec.hz, t);
    band.frequency.exponentialRampToValueAtTime(spec.to, shape.end);
  }
  noiseSource(kit, t, shape.end)
    .connect(band)
    .connect(shape.node)
    .connect(placed(kit, spec.pan ?? 0, out));
  return shape.end;
}
