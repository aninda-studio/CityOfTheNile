// SPDX-License-Identifier: GPL-3.0-or-later
//
// The whole sound of the game as one set of audio nodes: music, background, effects and the voices of the
// animals, each with its volume, a little shared room echo, and a guard at the end that no burst of sounds
// can push into distortion. It works on any audio context: the engine gives it the device's, and the development
// page gives it one that renders to memory so that the result can be measured.
//
//   music ──────► step back ► music volume ──┬──────────────► master ► guard ► out
//   effects ────► sound volume ──────────────┼──────────────►   ▲
//   animals ────► sound volume ──────────────┼──────────────►   │
//   background ─► sound volume ──────────────│──────────────►   │
//                                            └► room echo ──────┘
import type { AudioScene, SoundId } from '../app/contract';
import type { Call } from '../life/types';
import { type Background, createBackground } from './background';
import { type Calls, createCalls, type FetchVoice } from './calls';
import { clamp } from './dice';
import { isLongEffect, LONG_EFFECT_SECONDS, playEffect } from './effects';
import { type Kit, type Ledger, makeKit } from './kit';
import { backgroundMix, musicMood } from './mood';
import { createMusic, type Music } from './music';

export interface SoundscapeOptions {
  /** The same seed gives the same music and work. */
  seed: number;
  /** Leave a layer out by passing false; the development page does so to measure one layer alone. */
  music?: boolean;
  background?: boolean;
  /** Seconds over which the whole comes up from silence at the start. */
  fadeIn?: number;
  /** Where the recordings of the animals come from, when not from the game's own files. */
  voices?: FetchVoice;
}

export interface Soundscape {
  /** Both from 0 to 1. `sound` governs the effects and the background alike. */
  setVolumes(music: number, sound: number, atOnce?: boolean): void;
  setScene(scene: AudioScene, atOnce?: boolean): void;
  /** Starts an effect now, or at a given time on the audio clock. */
  play(sound: SoundId, at?: number): void;
  /** Lets an animal be heard now. */
  call(call: Call): void;
  /** Resolves when no recording is on its way any more. */
  settled(): Promise<void>;
  /** Hands the audio clock everything that starts before `horizon`. Call it a few times a second. */
  scheduleUntil(horizon: number): void;
  /** Brings the whole output to a level (0 or 1) over about `seconds`. */
  fade(level: number, seconds: number): void;
  readonly ledger: Ledger;
}

/** Seconds for a volume to follow its slider: quick, but never a jump. */
const VOLUME_EASE = 0.05;
/** How much of the music and of the effects is sent to the room echo. */
const MUSIC_TO_ROOM = 0.3;
const EFFECTS_TO_ROOM = 0.12;
/** Out of doors hardly anything comes back: only from walls and from the cliff. */
const CALLS_TO_ROOM = 0.05;
/** The echo: its length in seconds and how fast it dies (the time to fall to about a third). */
const ROOM_SECONDS = 0.9;
const ROOM_FALL = 0.15;
/** The music's level while a mission's last sound plays. */
const STEPPED_BACK = 0.3;
/** Up to this level the guard leaves the sound untouched; nothing ever passes the second. */
const GUARD_KNEE = 0.5;
const GUARD_CEILING = 0.9;
/** A sound asked for "now" starts this many seconds on, so that its first instant is not lost. */
const PLAY_DELAY = 0.005;

/**
 * The echo of an open courtyard, as the sound a single click would leave there: noise dying away,
 * duller than it began. Made once, from the seed. It is the costliest node of all, so it is kept
 * short and single: what is sent to it is first folded to one channel, which halves the work and is
 * no loss on a phone's speaker.
 */
function makeRoom(kit: Kit): { input: AudioNode; output: AudioNode } {
  const { ctx, dice } = kit;
  const length = Math.floor(ctx.sampleRate * ROOM_SECONDS);
  const start = Math.floor(ctx.sampleRate * 0.012);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let dull = 0;
  let power = 0;
  for (let i = start; i < length; i++) {
    dull += 0.35 * (dice.next() * 2 - 1 - dull);
    const value = dull * Math.exp(-(i - start) / ctx.sampleRate / ROOM_FALL);
    data[i] = value;
    power += value * value;
  }
  // Scaled so that the echo of a steady sound is as loud as the sound sent in.
  const scale = 1 / Math.sqrt(power);
  for (let i = start; i < length; i++) data[i] = (data[i] as number) * scale;

  const input = ctx.createGain();
  input.channelCount = 1;
  input.channelCountMode = 'explicit';
  const room = ctx.createConvolver();
  room.normalize = false;
  room.buffer = buffer;
  input.connect(room);
  return { input, output: room };
}

/**
 * The guard: below the knee the sound passes exactly as it is; above it, peaks are bent over more and
 * more so that they can never reach full scale and crackle. In the ordinary mix nothing comes near
 * the knee; the guard is for the rare instant when many sounds fall together.
 */
function makeGuard(ctx: BaseAudioContext): WaveShaperNode {
  const points = 2049;
  const curve = new Float32Array(points);
  const room = GUARD_CEILING - GUARD_KNEE;
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    const size = Math.abs(x);
    const bent = size <= GUARD_KNEE ? size : GUARD_KNEE + room * Math.tanh((size - GUARD_KNEE) / room);
    curve[i] = Math.sign(x) * bent;
  }
  const guard = ctx.createWaveShaper();
  guard.curve = curve;
  return guard;
}

/** A slider's 0 to 1 as loudness: squared, because the ear hears steps of loudness, not of size. */
function sliderToGain(value: number): number {
  const v = Number.isFinite(value) ? clamp(value, 0, 1) : 0;
  return v * v;
}

function gainNode(ctx: BaseAudioContext, value: number, ...to: AudioNode[]): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  for (const target of to) node.connect(target);
  return node;
}

export function createSoundscape(ctx: BaseAudioContext, options: SoundscapeOptions): Soundscape {
  const kit = makeKit(ctx, options.seed);
  const master = gainNode(ctx, 1);
  master.connect(makeGuard(ctx)).connect(ctx.destination);
  if (options.fadeIn) {
    master.gain.setValueAtTime(0, ctx.currentTime);
    master.gain.setTargetAtTime(1, ctx.currentTime, options.fadeIn / 3);
  }
  const room = makeRoom(kit);
  room.output.connect(master);

  const musicVolume = gainNode(ctx, 0, master, gainNode(ctx, MUSIC_TO_ROOM, room.input));
  const stepBack = gainNode(ctx, 1, musicVolume);
  const effectsVolume = gainNode(ctx, 0, master, gainNode(ctx, EFFECTS_TO_ROOM, room.input));
  const callsVolume = gainNode(ctx, 0, master, gainNode(ctx, CALLS_TO_ROOM, room.input));
  const backgroundVolume = gainNode(ctx, 0, master);

  const music: Music | null = options.music === false ? null : createMusic(kit, stepBack, options.seed + 1);
  const background: Background | null =
    options.background === false ? null : createBackground(kit, backgroundVolume);
  const calls: Calls = createCalls(kit, callsVolume, options.voices);
  let effectsHeard = false;

  function ease(param: AudioParam, value: number, atOnce: boolean): void {
    if (atOnce) param.setValueAtTime(value, ctx.currentTime);
    else param.setTargetAtTime(value, ctx.currentTime, VOLUME_EASE);
  }

  return {
    ledger: kit.ledger,
    setVolumes(musicSlider, soundSlider, atOnce = false) {
      const musicGain = sliderToGain(musicSlider);
      const soundGain = sliderToGain(soundSlider);
      ease(musicVolume.gain, musicGain, atOnce);
      ease(effectsVolume.gain, soundGain, atOnce);
      ease(callsVolume.gain, soundGain, atOnce);
      ease(backgroundVolume.gain, soundGain, atOnce);
      // A layer turned right down is not made at all.
      music?.setHeard(musicGain > 0);
      background?.setHeard(soundGain > 0);
      effectsHeard = soundGain > 0;
    },
    setScene(scene, atOnce = false) {
      music?.setMood(musicMood(scene), atOnce);
      background?.setMix(backgroundMix(scene), atOnce);
    },
    play(sound, at) {
      if (!effectsHeard) return;
      const t = at ?? ctx.currentTime + PLAY_DELAY;
      playEffect(kit, effectsVolume, sound, t);
      if (isLongEffect(sound)) {
        stepBack.gain.setTargetAtTime(STEPPED_BACK, t, 0.08);
        stepBack.gain.setTargetAtTime(1, t + LONG_EFFECT_SECONDS, 0.6);
      }
    },
    call(call) {
      if (effectsHeard) calls.play(call);
    },
    settled: () => calls.settled(),
    scheduleUntil(horizon) {
      const now = ctx.currentTime;
      music?.scheduleUntil(horizon, now);
      background?.scheduleUntil(horizon, now);
    },
    fade(level, seconds) {
      master.gain.setTargetAtTime(clamp(level, 0, 1), ctx.currentTime, Math.max(seconds, 0.01) / 3);
    },
  };
}
