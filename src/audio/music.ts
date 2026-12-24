// SPDX-License-Identifier: GPL-3.0-or-later
//
// The music: it asks the composer for one exchange at a time and gives each note to its instrument.
// Notes are handed to the audio clock a little ahead of time, so nothing here has to run on time.
import { clamp } from './dice';
import { filter, type Kit } from './kit';
import {
  createComposer,
  type Exchange,
  type MusicMood,
  midiToHz,
  type NoteEvent,
  type Role,
} from './phrases';
import { drum, flute, pluck, shimmer } from './voices';

export interface Music {
  /** Sets what the music follows. Changes are heard over a few seconds, or at once if `atOnce`. */
  setMood(mood: MusicMood, atOnce: boolean): void;
  /** When false the composer rests: no notes are made at all, which costs nothing. */
  setHeard(heard: boolean): void;
  /** Hands the audio clock every note that starts before `horizon`. */
  scheduleUntil(horizon: number, now: number): void;
}

/** Peak loudness of one note of each instrument before the music's own level; see the notes for the measured mix. */
const PLUCK_LEVEL = 0.12;
const FLUTE_LEVEL = 0.06;
const DRUM_LEVEL = 0.12;
const SHIMMER_LEVEL = 0.02;
/** Seconds over which the music's level and brightness follow a new mood. */
const MOOD_EASE = 1.5;
/** Seconds of quiet before the first note, and after the clock has run on without us. */
const LEAD_IN = 0.4;
/** Players are never exactly on the beat: each note may be this many seconds late. */
const LOOSENESS = 0.012;
/** The call sits a little to the left and the answer a little to the right, like two players. */
const PLACE: Record<Role, number> = { call: -0.3, answer: 0.3, ground: 0 };

export function createMusic(kit: Kit, out: AudioNode, seed: number): Music {
  const composer = createComposer(seed);
  const tone = filter(kit, 'lowpass', 4000, 0.5);
  const level = kit.ctx.createGain();
  tone.connect(level).connect(out);

  let mood: MusicMood | null = null;
  let heard = true;
  let nextAt = kit.ctx.currentTime + LEAD_IN;
  /** The exchange being played: its notes, when it began, the length of its beat, the next note to hand over. */
  let playing: { exchange: Exchange; start: number; beat: number; next: number } | null = null;

  function playNote(event: NoteEvent, t: number, beat: number): void {
    switch (event.voice) {
      case 'pluck':
        pluck(kit, tone, t, midiToHz(event.midi), event.level * PLUCK_LEVEL, PLACE[event.role]);
        break;
      case 'flute': {
        const seconds = event.beats * beat;
        flute(
          kit,
          tone,
          t,
          midiToHz(event.midi),
          seconds,
          event.level * FLUTE_LEVEL,
          PLACE[event.role] * 0.6,
        );
        break;
      }
      case 'drum':
        drum(kit, tone, t, event.level * DRUM_LEVEL, event.deep);
        break;
      default:
        shimmer(kit, tone, t, event.level * SHIMMER_LEVEL, kit.dice.between(-0.5, 0.5));
    }
  }

  /** Hands over the notes of the present exchange that start before `horizon`; true when all are given. */
  function playUpTo(horizon: number, now: number): boolean {
    if (playing === null) return true;
    const { exchange, start, beat } = playing;
    while (playing.next < exchange.events.length) {
      const event = exchange.events[playing.next] as NoteEvent;
      const t = start + event.beat * beat;
      if (t >= horizon) return false;
      playing.next++;
      // A note whose time has passed (a stalled page) is left out; so is every note while unheard.
      if (heard && t >= now) playNote(event, t + kit.dice.between(0, LOOSENESS), beat);
    }
    return true;
  }

  return {
    setMood(next, atOnce) {
      const t = kit.ctx.currentTime;
      const bright = clamp(next.brightness, 200, 12000);
      if (atOnce || mood === null) {
        tone.frequency.setValueAtTime(bright, t);
        level.gain.setValueAtTime(next.level, t);
      } else {
        tone.frequency.setTargetAtTime(bright, t, MOOD_EASE);
        level.gain.setTargetAtTime(next.level, t, MOOD_EASE);
      }
      mood = next;
    },
    setHeard(next) {
      heard = next;
    },
    scheduleUntil(horizon, now) {
      if (mood === null) return;
      while (playUpTo(horizon, now)) {
        // If the clock ran on while nobody called (a stalled page), start afresh instead of catching up.
        if (nextAt < now) nextAt = now + LEAD_IN;
        if (nextAt >= horizon) break;
        const beat = 60 / mood.tempo;
        const exchange = composer.next(mood);
        playing = { exchange, start: nextAt, beat, next: 0 };
        nextAt += exchange.beats * beat;
      }
    },
  };
}
