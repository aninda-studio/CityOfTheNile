// SPDX-License-Identifier: GPL-3.0-or-later
//
// The effects: one short sound for each thing the player does or is told. Each is built from the
// same tones, hisses and instruments as the rest, so that they belong to the same world; each has a
// shape of its own, so that the player comes to know them without looking. None is harsh: a refusal
// is two low soft notes, not a buzzer.
import type { SoundId } from '../app/contract';
import { hiss, type Kit, tone } from './kit';
import { midiToHz } from './phrases';
import { drum, flute, pluck, shimmer } from './voices';

type Effect = (kit: Kit, out: AudioNode, t: number) => void;

/** Notes used by the effects, as MIDI numbers: D is the home note of them all. */
const D3 = 50;
const A3 = 57;
const CS4 = 61;
const D4 = 62;
const E4 = 64;
const F4 = 65;
const FS4 = 66;
const G4 = 67;
const A4 = 69;
const B4 = 71;
const D5 = 74;
const E5 = 76;
const FS5 = 78;
const A5 = 81;
const E6 = 88;

/** In an effect the strings are damped, so that the sound is over in about a second. */
const DAMPED = 0.36;

/** Plucks the notes one after another, `gap` seconds apart. */
function run(
  kit: Kit,
  out: AudioNode,
  t: number,
  notes: readonly number[],
  gap: number,
  level: number,
): void {
  notes.forEach((midi, i) => {
    pluck(kit, out, t + i * gap, midiToHz(midi), level, (i % 2 === 0 ? -1 : 1) * 0.15, DAMPED);
  });
}

/** A soft tap: a small wooden tick. */
const tap: Effect = (kit, out, t) => {
  tone(kit, out, t, {
    hz: 620,
    to: 480,
    glide: 0.03,
    wave: 'triangle',
    attack: 0.002,
    fall: 0.022,
    level: 0.3,
  });
  hiss(kit, out, t, { hz: 2200, q: 1.5, attack: 0.001, fall: 0.008, level: 0.15 });
};

/** A sheet opening: a breath of air upwards and two rising notes. */
const open: Effect = (kit, out, t) => {
  hiss(kit, out, t, { hz: 500, to: 1700, q: 1.4, attack: 0.03, hold: 0.05, release: 0.09, level: 0.4 });
  tone(kit, out, t + 0.02, { hz: midiToHz(A4), attack: 0.01, fall: 0.06, level: 0.16 });
  tone(kit, out, t + 0.09, { hz: midiToHz(E5), attack: 0.01, fall: 0.07, level: 0.16 });
};

/** A sheet closing: the same, downwards. */
const close: Effect = (kit, out, t) => {
  hiss(kit, out, t, { hz: 1700, to: 500, q: 1.4, attack: 0.02, hold: 0.04, release: 0.09, level: 0.4 });
  tone(kit, out, t + 0.02, { hz: midiToHz(E5), attack: 0.01, fall: 0.06, level: 0.16 });
  tone(kit, out, t + 0.09, { hz: midiToHz(A4), attack: 0.01, fall: 0.07, level: 0.16 });
};

/** A building set down: a low thud and a knock of wood. */
const place: Effect = (kit, out, t) => {
  tone(kit, out, t, {
    hz: 230,
    to: 115,
    glide: 0.09,
    wave: 'triangle',
    attack: 0.003,
    fall: 0.05,
    level: 0.16,
  });
  tone(kit, out, t, { hz: 430, to: 300, glide: 0.05, attack: 0.003, fall: 0.03, level: 0.22 });
  hiss(kit, out, t, { hz: 800, q: 3, attack: 0.002, fall: 0.025, level: 1.1 });
};

/** A stroke painted: one soft pass of a brush. It is heard many times in a row, so it is the quietest. */
const paint: Effect = (kit, out, t) => {
  hiss(kit, out, t, { hz: 1300, to: 2100, q: 1.2, attack: 0.02, hold: 0.03, release: 0.07, level: 0.45 });
};

/** A gentle refusal: two low soft notes, the second lower. */
const refuse: Effect = (kit, out, t) => {
  tone(kit, out, t, { hz: midiToHz(E4), wave: 'triangle', attack: 0.008, fall: 0.05, level: 0.3 });
  tone(kit, out, t + 0.12, { hz: midiToHz(CS4), wave: 'triangle', attack: 0.008, fall: 0.07, level: 0.3 });
};

/** A building pulled down: a fall, dust, and a few bricks after it. */
const demolish: Effect = (kit, out, t) => {
  tone(kit, out, t, {
    hz: 220,
    to: 120,
    glide: 0.15,
    wave: 'triangle',
    attack: 0.004,
    fall: 0.08,
    level: 0.15,
  });
  hiss(kit, out, t, { hz: 1000, to: 400, q: 0.8, attack: 0.005, hold: 0.05, release: 0.3, level: 0.5 });
  for (let i = 0; i < 4; i++) {
    const at = t + 0.06 + i * 0.07 + kit.dice.between(0, 0.03);
    hiss(kit, out, at, { hz: kit.dice.between(500, 1100), q: 3, attack: 0.002, fall: 0.02, level: 0.6 });
  }
};

/** A building finished: three rising plucked notes and a touch of the sistrum. */
const built: Effect = (kit, out, t) => {
  run(kit, out, t, [D4, A4, D5], 0.09, 0.26);
  shimmer(kit, out, t + 0.2, 0.05);
};

/** A home improved: two rising notes with a small clear bell on the second. */
const upgrade: Effect = (kit, out, t) => {
  run(kit, out, t, [A4, E5], 0.1, 0.26);
  tone(kit, out, t + 0.1, { hz: midiToHz(E6), attack: 0.004, fall: 0.12, level: 0.05 });
};

/** A harvest: the sweep of a sickle and two warm notes. */
const harvest: Effect = (kit, out, t) => {
  hiss(kit, out, t, { hz: 2200, to: 900, q: 2, attack: 0.02, hold: 0.03, release: 0.1, level: 0.4 });
  run(kit, out, t + 0.1, [G4, B4], 0.12, 0.24);
};

/** The flood arriving: water swelling over a low note. */
const flood: Effect = (kit, out, t) => {
  hiss(kit, out, t, {
    kind: 'lowpass',
    hz: 300,
    to: 1300,
    q: 0.7,
    attack: 0.45,
    hold: 0.2,
    release: 0.5,
    level: 0.36,
  });
  hiss(kit, out, t + 0.1, { hz: 1400, q: 1, attack: 0.5, hold: 0.1, release: 0.4, level: 0.3 });
  tone(kit, out, t, { hz: midiToHz(D3), attack: 0.35, fall: 0.2, level: 0.14 });
  tone(kit, out, t, { hz: midiToHz(A3), attack: 0.35, fall: 0.2, level: 0.1 });
};

/** A card: the flick of papyrus and two notes of the flute. */
const card: Effect = (kit, out, t) => {
  hiss(kit, out, t, { hz: 3000, to: 1500, q: 1.5, attack: 0.004, fall: 0.02, level: 0.25 });
  flute(kit, out, t + 0.03, midiToHz(A4), 0.14, 0.17);
  flute(kit, out, t + 0.21, midiToHz(D5), 0.2, 0.17);
};

/** A goal met: four rising notes and the sistrum. */
const goal: Effect = (kit, out, t) => {
  run(kit, out, t, [D4, FS4, A4, D5], 0.085, 0.22);
  shimmer(kit, out, t + 0.3, 0.06);
};

/** A mission won: the strings climb, the drum marks it, the flute holds the high note. */
const won: Effect = (kit, out, t) => {
  drum(kit, out, t, 0.22, true);
  run(kit, out, t + 0.05, [D4, FS4, A4, B4, D5, FS5, A5], 0.13, 0.17);
  drum(kit, out, t + 0.5, 0.16, false);
  drum(kit, out, t + 1.0, 0.22, true);
  for (const [i, midi] of [D4, A4, D5, FS5].entries())
    pluck(kit, out, t + 1.05 + i * 0.035, midiToHz(midi), 0.11);
  flute(kit, out, t + 1.1, midiToHz(D5), 0.5, 0.12);
  flute(kit, out, t + 1.65, midiToHz(FS5), 0.9, 0.12);
  shimmer(kit, out, t + 1.1, 0.06);
  shimmer(kit, out, t + 1.9, 0.05);
};

/** A mission lost: the flute comes slowly down to the low note, alone but for a soft drum. */
const lost: Effect = (kit, out, t) => {
  drum(kit, out, t, 0.2, true);
  flute(kit, out, t + 0.05, midiToHz(A4), 0.5, 0.13);
  flute(kit, out, t + 0.6, midiToHz(F4), 0.45, 0.12);
  flute(kit, out, t + 1.1, midiToHz(E4), 0.45, 0.115);
  flute(kit, out, t + 1.6, midiToHz(D4), 0.9, 0.12);
  drum(kit, out, t + 1.6, 0.16, true);
  pluck(kit, out, t + 1.6, midiToHz(D3), 0.15, 0, 0.5);
};

/** An alert: the same clear note twice. It asks for a look; it does not alarm. */
const alert: Effect = (kit, out, t) => {
  for (const at of [t, t + 0.17]) {
    tone(kit, out, at, { hz: midiToHz(E5), attack: 0.008, fall: 0.07, level: 0.26 });
    tone(kit, out, at, { hz: midiToHz(E5) * 2, attack: 0.008, fall: 0.04, level: 0.04 });
  }
};

const EFFECTS: Record<SoundId, Effect> = {
  tap,
  open,
  close,
  place,
  paint,
  refuse,
  demolish,
  built,
  upgrade,
  harvest,
  flood,
  card,
  goal,
  won,
  lost,
  alert,
};

/** How long, in seconds, the music steps back for the two long effects. */
export const LONG_EFFECT_SECONDS = 3;

export function isLongEffect(sound: SoundId): boolean {
  return sound === 'won' || sound === 'lost';
}

/** Starts the effect at time `t` on the audio clock. */
export function playEffect(kit: Kit, out: AudioNode, sound: SoundId, t: number): void {
  EFFECTS[sound](kit, out, t);
}
