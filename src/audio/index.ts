// SPDX-License-Identifier: GPL-3.0-or-later
//
// The audio engine the app uses. The music (music.ts, phrases.ts), the river, the wind and the work
// (background.ts) and the short sounds (effects.ts) are made in code with the Web Audio API; the animals are
// recordings of real ones (calls.ts). soundscape.ts joins them. This file adds what belongs to a running
// app: waiting for the first touch, keeping time, and going quiet when the app is put away.
import { type AudioEngine, type AudioScene, DEFAULT_SETTINGS, type SoundId } from '../app/contract';
import type { Fx } from '../core/types';
import { createSoundscape, type Soundscape } from './soundscape';
import { createThrottle, soundFor } from './throttle';

export { createSoundscape, type Soundscape, type SoundscapeOptions } from './soundscape';

/** How often, in milliseconds, the engine hands the audio clock what comes next. */
const TICK_MS = 250;
/**
 * How far ahead, in seconds, it does so. More than four ticks, so that a late timer on a busy phone
 * never leaves a gap; the music is slow, so nothing is lost by deciding its notes a second early.
 */
const LOOK_AHEAD = 1.2;
/** Seconds for the sound to come up at the first touch, to go when the app is put away, and to return. */
const FIRST_FADE_IN = 1.5;
const FADE_OUT = 0.06;
const FADE_BACK = 0.4;

/** What is assumed until the app says otherwise: a menu, low water, a calm valley. */
const MENU_SCENE: AudioScene = { playing: false, paused: false, season: 0, flood: 0, closeness: 0, maat: 60 };

type ContextMaker = new (options?: AudioContextOptions) => AudioContext;

/** The browser's audio, under either of its names, or null where there is none (as in the tests). */
function contextMaker(): ContextMaker | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: ContextMaker; webkitAudioContext?: ContextMaker };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** A seed that differs at every start, so that the music is never the same twice. */
function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

/** The device's audio once the player has touched the screen. */
interface Live {
  ctx: AudioContext;
  scape: Soundscape;
}

export function createAudio(): AudioEngine {
  const throttle = createThrottle();
  let live: Live | null = null;
  let ticker: ReturnType<typeof setInterval> | null = null;
  let sleeper: ReturnType<typeof setTimeout> | null = null;
  let asleep = false;
  let musicVolume = DEFAULT_SETTINGS.music;
  let soundVolume = DEFAULT_SETTINGS.sound;
  let scene = MENU_SCENE;
  let sceneIsNew = false;

  /** Starts the device's audio. Returns null where there is none or the browser refuses. */
  function start(): Live | null {
    const Maker = contextMaker();
    if (Maker === null) return null;
    try {
      const ctx = new Maker({ latencyHint: 'interactive' });
      const scape = createSoundscape(ctx, { seed: freshSeed(), fadeIn: FIRST_FADE_IN });
      scape.setVolumes(musicVolume, soundVolume, true);
      scape.setScene(scene, true);
      return { ctx, scape };
    } catch {
      // A game without sound is still a game.
      return null;
    }
  }

  function tick(): void {
    if (live === null) return;
    // The scene may be set on every frame while the player zooms; it is taken up here, at an easy pace.
    if (sceneIsNew) live.scape.setScene(scene);
    sceneIsNew = false;
    live.scape.scheduleUntil(live.ctx.currentTime + LOOK_AHEAD);
  }

  function wake(): void {
    if (live === null) return;
    if (live.ctx.state !== 'running') live.ctx.resume().catch(() => {});
    if (ticker === null) ticker = setInterval(tick, TICK_MS);
    tick();
  }

  function play(sound: SoundId): void {
    // A context that is not running would keep the sound and play it late: better not at all.
    if (live === null || asleep || live.ctx.state !== 'running') return;
    if (throttle.allow(sound, live.ctx.currentTime)) live.scape.play(sound);
  }

  function cancelSleep(): void {
    if (sleeper !== null) clearTimeout(sleeper);
    sleeper = null;
  }

  return {
    get listening() {
      return live !== null && !asleep && soundVolume > 0 && live.ctx.state === 'running';
    },
    call(call) {
      if (this.listening) live?.scape.call(call);
    },
    unlock() {
      if (live === null) live = start();
      if (!asleep) wake();
    },
    setVolumes(music, sound) {
      musicVolume = music;
      soundVolume = sound;
      live?.scape.setVolumes(music, sound);
    },
    setScene(next) {
      scene = next;
      sceneIsNew = true;
    },
    play,
    fx(fx: Fx) {
      const sound = soundFor(fx);
      if (sound !== null) play(sound);
    },
    suspend() {
      asleep = true;
      if (live === null) return;
      if (ticker !== null) clearInterval(ticker);
      ticker = null;
      // Fade first, then stop the audio clock: stopping in the middle of a wave would click.
      live.scape.fade(0, FADE_OUT);
      const { ctx } = live;
      cancelSleep();
      sleeper = setTimeout(
        () => {
          sleeper = null;
          if (asleep) ctx.suspend().catch(() => {});
        },
        FADE_OUT * 1000 + 30,
      );
    },
    resume() {
      asleep = false;
      cancelSleep();
      if (live === null) return;
      live.scape.fade(1, FADE_BACK);
      wake();
    },
  };
}
