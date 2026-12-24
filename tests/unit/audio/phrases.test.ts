// SPDX-License-Identifier: GPL-3.0-or-later
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AudioScene } from '../../../src/app/contract';
import { musicMood } from '../../../src/audio/mood';
import {
  createComposer,
  degreeToMidi,
  type Exchange,
  MODES,
  type MusicMood,
  midiToHz,
  type NoteEvent,
} from '../../../src/audio/phrases';
import type { Season } from '../../../src/core/types';

const SEASONS: readonly Season[] = [0, 1, 2, 3];

function sceneOf(season: Season, maat: number): AudioScene {
  return { playing: true, paused: false, season, flood: 0.5, closeness: 0.5, maat };
}

type Pitched = Extract<NoteEvent, { voice: 'pluck' | 'flute' }>;

function pitched(exchange: Exchange): Pitched[] {
  return exchange.events.filter((e): e is Pitched => e.voice === 'pluck' || e.voice === 'flute');
}

function part(exchange: Exchange, role: Pitched['role']): Pitched[] {
  return pitched(exchange).filter((e) => e.role === role);
}

function run(seed: number, moods: readonly MusicMood[], count: number): Exchange[] {
  const composer = createComposer(seed);
  return Array.from({ length: count }, (_, i) => composer.next(moods[i % moods.length] as MusicMood));
}

describe('the scales', () => {
  it('have five notes each, rising within one octave, with no semitone steps', () => {
    for (const steps of Object.values(MODES)) {
      expect(steps).toHaveLength(5);
      expect(steps[0]).toBe(0);
      const ring = [...steps, 12];
      for (let i = 1; i < ring.length; i++)
        expect((ring[i] as number) - (ring[i - 1] as number)).toBeGreaterThanOrEqual(2);
    }
  });

  it('place step 5 an octave above step 0 and step -5 an octave below', () => {
    expect(degreeToMidi('light', 57, 0)).toBe(57);
    expect(degreeToMidi('light', 57, 5)).toBe(69);
    expect(degreeToMidi('light', 57, -5)).toBe(45);
    expect(degreeToMidi('open', 50, -1)).toBe(48);
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(57)).toBeCloseTo(220, 9);
  });
});

describe('the composer', () => {
  const moods = SEASONS.flatMap((season) => [musicMood(sceneOf(season, 80)), musicMood(sceneOf(season, 5))]);

  it('writes the same music for the same seed', () => {
    expect(run(1234, moods, 40)).toEqual(run(1234, moods, 40));
  });

  it('writes different music for another seed', () => {
    expect(run(1234, moods, 8)).not.toEqual(run(1235, moods, 8));
  });

  it('does not repeat itself', () => {
    const mood = moods[2] as MusicMood;
    const texts = run(77, [mood], 60).map((exchange) => JSON.stringify(exchange.events));
    // A phrase may return now and then, but the run as a whole must not go round in a circle.
    expect(new Set(texts).size).toBeGreaterThan(55);
  });

  it('keeps every note to the scale of the mood, for any seed', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.constantFrom(...moods), (seed, mood) => {
        const allowed = new Set(MODES[mood.mode]);
        for (const exchange of run(seed, [mood], 6)) {
          for (const note of pitched(exchange)) {
            const above = (((note.midi - mood.tonic) % 12) + 12) % 12;
            if (!allowed.has(above)) return false;
          }
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('keeps the strings and the flute inside what they can play', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.constantFrom(...moods), (seed, mood) =>
        run(seed, [mood], 6).every((exchange) =>
          pitched(exchange).every((note) =>
            note.voice === 'flute' ? note.midi >= 60 && note.midi <= 84 : note.midi >= 43 && note.midi <= 81,
          ),
        ),
      ),
      { numRuns: 200 },
    );
  });

  it('leaves a rest after the call and a long rest after the answer', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.constantFrom(...moods), (seed, mood) => {
        for (const exchange of run(seed, [mood], 6)) {
          const call = part(exchange, 'call');
          const answer = part(exchange, 'answer');
          if (call.length < 3 || answer.length !== call.length) return false;
          const callEnd = Math.max(...call.map((n) => n.beat + n.beats));
          const answerEnd = Math.max(...answer.map((n) => n.beat + n.beats));
          const sounding = [...call, ...answer].reduce((sum, n) => sum + n.beats, 0);
          // At least two beats of rest in the middle, three at the end, and rests for a third of the whole.
          if ((answer[0] as Pitched).beat - callEnd < 2) return false;
          if (exchange.beats - answerEnd < 3) return false;
          if (sounding > exchange.beats * (2 / 3)) return false;
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('ends the call in the air and brings the answer home to the key note', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 0xffffffff }), fc.constantFrom(...moods), (seed, mood) => {
        for (const exchange of run(seed, [mood], 6)) {
          const lastOfCall = part(exchange, 'call').at(-1) as Pitched;
          const lastOfAnswer = part(exchange, 'answer').at(-1) as Pitched;
          if ((lastOfCall.midi - mood.tonic) % 12 === 0) return false;
          if ((lastOfAnswer.midi - mood.tonic) % 12 !== 0) return false;
        }
        return true;
      }),
      { numRuns: 200 },
    );
  });

  it('keeps every event inside the exchange, in order, at a level between 0 and 1', () => {
    for (const exchange of run(9, moods, 80)) {
      let before = 0;
      for (const event of exchange.events) {
        expect(event.beat).toBeGreaterThanOrEqual(before);
        expect(event.beat).toBeLessThan(exchange.beats);
        expect(event.level).toBeGreaterThan(0);
        expect(event.level).toBeLessThanOrEqual(1);
        before = event.beat;
      }
    }
  });

  it("thins out when ma'at is low: fewer notes a minute, hardly any drum, no sistrum", () => {
    const perMinute = (mood: MusicMood, voice?: NoteEvent['voice']) => {
      const exchanges = run(5, [mood], 300);
      const events = exchanges
        .flatMap((e) => e.events)
        .filter((e) => voice === undefined || e.voice === voice);
      const minutes = exchanges.reduce((sum, e) => sum + e.beats, 0) / mood.tempo;
      return events.length / minutes;
    };
    for (const season of SEASONS) {
      const easy = musicMood(sceneOf(season, 90));
      const thin = musicMood(sceneOf(season, 0));
      expect(perMinute(thin)).toBeLessThan(perMinute(easy) * 0.75);
      expect(perMinute(thin, 'drum')).toBe(0);
      expect(perMinute(thin, 'shimmer')).toBe(0);
    }
  });

  it('is busiest at the harvest and stillest in the flood', () => {
    const notesPerMinute = (season: Season) => {
      const mood = musicMood(sceneOf(season, 90));
      const exchanges = run(11, [mood], 300);
      const count = exchanges.reduce((sum, e) => sum + e.events.length, 0);
      return count / (exchanges.reduce((sum, e) => sum + e.beats, 0) / mood.tempo);
    };
    expect(notesPerMinute(0)).toBeLessThan(notesPerMinute(1));
    expect(notesPerMinute(1)).toBeLessThan(notesPerMinute(2));
  });
});
