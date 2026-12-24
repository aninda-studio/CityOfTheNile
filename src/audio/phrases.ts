// SPDX-License-Identifier: GPL-3.0-or-later
//
// The composer: it writes the music a little at a time and never the same way twice. Nothing here
// makes a sound; it only decides which notes fall on which beats, so it can be tested on its own.
//
// The music is built from exchanges. In an exchange one voice plays a short phrase that ends in the
// air (the call), there is a rest, another voice answers with the same phrase turned about and brought
// home to the key note, and then there is a long rest. All four scales have five notes and no
// semitone steps, so any two notes sound well together, whatever chance chooses.
//
// No melody of ancient Egypt has come down to us. This is an evocation with the kinds of instrument
// the paintings show (harp and lute, end-blown flute, frame drum, sistrum), not a reconstruction.
import { clamp, type Dice, makeDice } from './dice';

export type ModeName = 'open' | 'light' | 'warm' | 'dark';

/** Each scale as semitones above the key note. */
export const MODES: Record<ModeName, readonly number[]> = {
  /** No third at all: wide and still, for the flood. */
  open: [0, 2, 5, 7, 10],
  /** The major five-note scale: light, for the growing season. */
  light: [0, 2, 4, 7, 9],
  /** Fourth and sixth without a third: full and warm, for the harvest. */
  warm: [0, 2, 5, 7, 9],
  /** The minor five-note scale: for a valley that has lost its balance. */
  dark: [0, 3, 5, 7, 10],
};

const NOTES_IN_SCALE = 5;

/** What the composer is told about the moment; see mood.ts for how the scene sets it. */
export interface MusicMood {
  mode: ModeName;
  /** The low key note, as a MIDI note number (60 is middle C). */
  tonic: number;
  /** Beats a minute. */
  tempo: number;
  /** 0 to 1: more notes and shorter rests as it rises. */
  density: number;
  /** 0 to 1: how often the line moves by a wide step. */
  leap: number;
  /** 0 to 1: how often the flute gives the answer. */
  flute: number;
  /** 0 to 1: how often the frame drum plays under a phrase. */
  drum: number;
  /** 0 to 1: how often the sistrum is shaken. */
  shimmer: number;
  /** Where the music's high notes are cut off, in hertz: lower is darker. */
  brightness: number;
  /** 0 to 1: how loud the music is as a whole. */
  level: number;
}

/** Which part a note belongs to: the call, the answer, or the low strings under them. */
export type Role = 'call' | 'answer' | 'ground';

export type NoteEvent =
  | { voice: 'pluck' | 'flute'; role: Role; beat: number; beats: number; midi: number; level: number }
  | { voice: 'drum'; beat: number; deep: boolean; level: number }
  | { voice: 'shimmer'; beat: number; level: number };

/** A call, its answer and the rests around them. Beats count from the start of the exchange. */
export interface Exchange {
  beats: number;
  events: NoteEvent[];
}

export interface Composer {
  next(mood: MusicMood): Exchange;
}

/** A phrase before it is given to a voice: steps of the scale, and how long each lasts in half-beats. */
interface Motif {
  degrees: number[];
  lengths: number[];
}

/** The lowest and highest step of the scale a phrase may reach, counted from the key note. */
const LOWEST_DEGREE = -2;
const HIGHEST_DEGREE = 8;
/** Steps a phrase may begin on: the key note, its fifth, the octave, and the step between. */
const OPENINGS: readonly number[] = [0, 0, 2, 3, 5];
const LONG_LENGTHS: readonly number[] = [2, 2, 3, 4];
/** Half-beats that the last note of a phrase is given. */
const CALL_LAST_LENGTH = 4;
const ANSWER_LAST_LENGTH = 6;

/** Drum figures over four beats: [half-beat, deep stroke?, level]. */
const DRUM_FIGURES: readonly (readonly [number, boolean, number])[][] = [
  [
    [0, true, 1],
    [3, false, 0.5],
    [4, true, 0.6],
    [6, false, 0.5],
  ],
  [
    [0, true, 1],
    [4, false, 0.55],
  ],
  [
    [0, true, 1],
    [3, true, 0.55],
    [6, false, 0.5],
  ],
];

/** The pitch of a step of the scale: step 0 is the key note, step 5 the same an octave higher. */
export function degreeToMidi(mode: ModeName, tonic: number, degree: number): number {
  const octave = Math.floor(degree / NOTES_IN_SCALE);
  const index = degree - octave * NOTES_IN_SCALE;
  return tonic + 12 * octave + (MODES[mode][index] as number);
}

export function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

function isKeyNote(degree: number): boolean {
  return degree % NOTES_IN_SCALE === 0;
}

/** The next step of a line: mostly to a neighbour, sometimes wide, leaning back from the edges. */
function stepFrom(dice: Dice, degree: number, leap: number): number {
  const size = dice.chance(leap) ? 2 + dice.int(2) : 1;
  const upShare = degree >= 6 ? 0.2 : degree <= 0 ? 0.8 : 0.5;
  return clamp(degree + (dice.chance(upShare) ? size : -size), LOWEST_DEGREE, HIGHEST_DEGREE);
}

function freshMotif(dice: Dice, mood: MusicMood): Motif {
  const count = 3 + Math.round(mood.density * 2) + dice.int(2);
  const degrees: number[] = [];
  const lengths: number[] = [];
  let degree = dice.pick(OPENINGS);
  for (let i = 0; i < count; i++) {
    degrees.push(degree);
    lengths.push(dice.chance(0.25 + 0.45 * mood.density) ? 1 : dice.pick(LONG_LENGTHS));
    degree = stepFrom(dice, degree, mood.leap);
  }
  return { degrees, lengths };
}

/** An earlier call come back a little changed, so that the ear finds something it knows. */
function vary(dice: Dice, motif: Motif, mood: MusicMood): Motif {
  const shift = dice.pick([-1, 0, 1]);
  const degrees = motif.degrees.map((d) => clamp(d + shift, LOWEST_DEGREE, HIGHEST_DEGREE));
  const changed = 1 + dice.int(Math.max(1, degrees.length - 2));
  degrees[changed] = stepFrom(dice, degrees[changed - 1] as number, mood.leap);
  return { degrees, lengths: [...motif.lengths] };
}

/** The answer keeps the call's rhythm and turns its line about: moved, mirrored or played backwards. */
function answerTo(dice: Dice, call: Motif): Motif {
  const first = call.degrees[0] as number;
  const kind = dice.int(3);
  const shift = dice.pick([-2, -1, 1, 2]);
  const turned =
    kind === 0
      ? call.degrees.map((d) => d + shift)
      : kind === 1
        ? call.degrees.map((d) => 2 * first - d)
        : [...call.degrees].reverse();
  return {
    degrees: turned.map((d) => clamp(d, LOWEST_DEGREE, HIGHEST_DEGREE)),
    lengths: [...call.lengths],
  };
}

/** A call must not end on the key note: it asks a question. */
function leftOpen(dice: Dice, motif: Motif): Motif {
  const last = motif.degrees.length - 1;
  const ending = motif.degrees[last] as number;
  if (isKeyNote(ending)) motif.degrees[last] = ending + (dice.chance(0.5) ? 1 : -1);
  motif.lengths[last] = CALL_LAST_LENGTH;
  return motif;
}

/** An answer ends on the key note nearest to where its line was, and rests there. */
function broughtHome(motif: Motif): Motif {
  const last = motif.degrees.length - 1;
  const before = motif.degrees[last - 1] as number;
  motif.degrees[last] = before >= 3 ? NOTES_IN_SCALE : 0;
  motif.lengths[last] = ANSWER_LAST_LENGTH;
  return motif;
}

/** Moves a note by octaves into the range a voice can play; the note stays in the scale. */
function fitRange(midi: number, low: number, high: number): number {
  let fitted = midi;
  while (fitted > high) fitted -= 12;
  while (fitted < low) fitted += 12;
  return fitted;
}

interface Part {
  voice: 'pluck' | 'flute';
  role: Role;
  /** The half-beat on which the phrase starts. */
  start: number;
  /** The MIDI note of step 0 for this voice. */
  base: number;
}

/** Writes a phrase out as notes and returns its length in half-beats. */
function writeMelody(dice: Dice, motif: Motif, part: Part, mood: MusicMood, events: NoteEvent[]): number {
  const [low, high] = part.voice === 'flute' ? [60, 84] : [43, 81];
  let at = part.start;
  motif.degrees.forEach((degree, i) => {
    const length = motif.lengths[i] as number;
    const last = i === motif.degrees.length - 1;
    // The flute holds each note almost to the next one; a plucked string simply rings.
    const held = part.voice === 'flute' && !last ? 0.92 : 1;
    events.push({
      voice: part.voice,
      role: part.role,
      beat: at / 2,
      beats: (length / 2) * held,
      midi: fitRange(degreeToMidi(mood.mode, part.base, degree), low, high),
      level: (i === 0 ? 0.9 : last ? 0.8 : 0.7) + dice.between(-0.1, 0.1),
    });
    at += length;
  });
  return at - part.start;
}

/** The frame drum under a phrase: one figure, repeated for as long as the phrase lasts. */
function writeDrum(dice: Dice, start: number, length: number, events: NoteEvent[]): void {
  const figure = dice.pick(DRUM_FIGURES);
  for (let bar = 0; bar * 8 < length; bar++) {
    for (const [at, deep, level] of figure) {
      const half = bar * 8 + at;
      if (half < length) events.push({ voice: 'drum', beat: (start + half) / 2, deep, level });
    }
  }
}

/** Low strings under the phrases: the key note under the call, its fifth under the answer. */
function writeLowStrings(dice: Dice, mood: MusicMood, answerAt: number, events: NoteEvent[]): void {
  if (dice.chance(0.45 + 0.35 * mood.density))
    events.push({ voice: 'pluck', role: 'ground', beat: 0, beats: 2, midi: mood.tonic, level: 0.75 });
  if (dice.chance(0.4)) {
    const fifth = mood.tonic + 7;
    events.push({ voice: 'pluck', role: 'ground', beat: answerAt / 2, beats: 2, midi: fifth, level: 0.6 });
  }
}

function compose(dice: Dice, call: Motif, mood: MusicMood): Exchange {
  const events: NoteEvent[] = [];
  const answer = broughtHome(answerTo(dice, call));
  const fluteAnswers = dice.chance(mood.flute);
  const fluteCalls = !fluteAnswers && dice.chance(0.2);
  const high = mood.tonic + 12;

  const callPart: Part = { voice: fluteCalls ? 'flute' : 'pluck', role: 'call', start: 0, base: high };
  const callLength = writeMelody(dice, call, callPart, mood, events);
  const rest = 2 * (2 + dice.int(2) + Math.round((1 - mood.density) * 2));
  const answerAt = callLength + rest;
  // Strings that answer strings do so from the low octave half the time, like a second player.
  const answerBase = fluteAnswers || dice.chance(0.5) ? high : mood.tonic;
  const answerVoice = fluteAnswers ? 'flute' : 'pluck';
  const answerPart: Part = { voice: answerVoice, role: 'answer', start: answerAt, base: answerBase };
  const answerLength = writeMelody(dice, answer, answerPart, mood, events);
  // The long rest: longer when the music is thin, and never so short that rests are under a third of the whole.
  const wanted = 2 * (3 + dice.int(3) + Math.round((1 - mood.density) * 5));
  const longRest = Math.max(wanted, Math.ceil((callLength + answerLength) / 2) - rest);

  writeLowStrings(dice, mood, answerAt, events);
  if (dice.chance(mood.drum)) writeDrum(dice, answerAt, answerLength, events);
  if (dice.chance(mood.drum * mood.density)) writeDrum(dice, 0, callLength, events);
  if (dice.chance(mood.shimmer)) {
    const onLastNote = answerAt + answerLength - ANSWER_LAST_LENGTH;
    events.push({ voice: 'shimmer', beat: (dice.chance(0.6) ? onLastNote : 0) / 2, level: 1 });
  }
  events.sort((a, b) => a.beat - b.beat);
  return { beats: (answerAt + answerLength + longRest) / 2, events };
}

/**
 * A composer that gives one exchange after another. The same seed and the same moods give the same
 * music; in play the seed comes from the clock, so no two sittings sound alike.
 */
export function createComposer(seed: number): Composer {
  const dice = makeDice(seed);
  let remembered: Motif | null = null;
  return {
    next(mood) {
      const source = remembered && dice.chance(0.35) ? vary(dice, remembered, mood) : freshMotif(dice, mood);
      const call = leftOpen(dice, source);
      remembered = { degrees: [...call.degrees], lengths: [...call.lengths] };
      return compose(dice, call, mood);
    },
  };
}
