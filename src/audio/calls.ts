// SPDX-License-Identifier: GPL-3.0-or-later
//
// The voices of the animals: short recordings of real ones (art/voices/README.md says whose and from where),
// played one call at a time. Who calls, and when, is decided by the living town (src/life/voices.ts); here a call
// is given its place. The farther off it is, the softer and the duller it arrives, because the air swallows the
// high tones first (air.ts); and it comes from the side of the picture on which the animal stands.
//
// The recordings are the only sound files of the game. Each kind has one small file, fetched when somebody of
// that kind calls for the first time. A call whose file is not there in time is left out: a bark that comes after
// the dog has closed its mouth is worse than none.
import { bring } from '../art/bring';
import type { Call } from '../life/types';
import { toneThatLost } from './air';
import table from './calls.json';
import { clamp } from './dice';
import { filter, type Kit, placed } from './kit';

/** For each voice where its calls lie in the file: beginning and length in seconds; then the middle tone in kilohertz. */
const CALLS = table as unknown as Readonly<
  Record<string, readonly (readonly [start: number, long: number, khz: number])[]>
>;

/** Fetches the bytes of a file; the tests and the page that measures bring their own. */
export type FetchVoice = (voice: string) => Promise<ArrayBuffer>;

export interface Calls {
  play(call: Call): void;
  /** Resolves when nothing is on its way any more (for the page that measures). */
  settled(): Promise<void>;
}

/** So many voices are kept ready; whoever has been silent longest goes first. */
const KEPT = 12;
/** A call may start so many seconds late, and no later. */
const LATE = 0.4;
/** Never more than so many at a time. */
const TOGETHER = 9;
/** A call asked for now starts so many seconds on, so that its first instant is not lost. */
const DELAY = 0.005;
/**
 * From decibels out of doors to the loudness of the mix: a call that arrives with 60 dB, a donkey a hundred and
 * thirty metres off, is played 6 dB below its recording. All recordings are equally loud. Between the loudest and
 * the softest the game keeps less than half of the distance, or a sparrow would be lost on the speaker of a phone.
 */
const AT = { heard: 60, played: -6, share: 0.45 } as const;
const PLAYED_MOST = -3;
const PLAYED_LEAST = -22;
/**
 * The filter that stands for the air: set to the tone of which the air has taken 6 dB, it takes 6 dB of that one
 * and more of every higher one. (Of a lowpass the Web Audio API gives the sharpness in decibels, not as a number.)
 */
const TAKES = 6;
const DULLEST = 1800;
const CLEAREST = 14000;
/** A call from the very edge of a wide window still comes a little from the other side too. */
const ASIDE = 0.85;

const voiceFile: FetchVoice = async (voice) => {
  const file = await bring(`art/voices/${voice}.mp3`);
  if (!file) throw new Error(`${voice}: no such recording`);
  return file.arrayBuffer();
};

/** How much a call is turned down, as a factor for its samples. */
export function loudnessOf(call: Pick<Call, 'heard'>): number {
  const db = clamp(AT.played + (call.heard - AT.heard) * AT.share, PLAYED_LEAST, PLAYED_MOST);
  return 10 ** (db / 20);
}

/** The highest tones that still arrive over a distance, in hertz. */
export function clearnessOf(call: Pick<Call, 'far'>): number {
  return clamp(1000 * toneThatLost(TAKES, Math.max(1, call.far)), DULLEST, CLEAREST);
}

export function createCalls(kit: Kit, out: AudioNode, bring: FetchVoice = voiceFile): Calls {
  const { ctx } = kit;
  /** Ready voices, the one that was heard last at the end; null for a file that cannot be had. */
  const ready = new Map<string, AudioBuffer | null>();
  const coming = new Map<string, Promise<AudioBuffer | null>>();
  let ends: number[] = [];

  function keep(voice: string, sound: AudioBuffer | null): AudioBuffer | null {
    ready.delete(voice);
    ready.set(voice, sound);
    for (const oldest of ready.keys()) {
      if (ready.size <= KEPT) break;
      ready.delete(oldest);
    }
    return sound;
  }

  function fetched(voice: string): Promise<AudioBuffer | null> {
    const under = coming.get(voice);
    if (under) return under;
    const promise = bring(voice)
      // The older form with two callbacks is the one that every browser knows.
      .then(
        (bytes) =>
          new Promise<AudioBuffer>((ok, bad) => void ctx.decodeAudioData(bytes, ok, bad)?.catch(bad)),
      )
      .catch((error: unknown) => {
        console.warn('An animal stays silent.', error);
        return null;
      })
      .then((sound) => {
        coming.delete(voice);
        return keep(voice, sound);
      });
    coming.set(voice, promise);
    return promise;
  }

  function sing(call: Call, sound: AudioBuffer): void {
    const span = CALLS[call.voice]?.[call.nth];
    if (!span) return;
    const t = ctx.currentTime + DELAY;
    ends = ends.filter((end) => end > t);
    if (ends.length >= TOGETHER) return;
    const [start, long] = span;
    const end = t + long / call.pitch;
    ends.push(end);
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.playbackRate.value = call.pitch;
    const level = ctx.createGain();
    level.gain.value = loudnessOf(call);
    source
      .connect(filter(kit, 'lowpass', clearnessOf(call), -TAKES))
      .connect(level)
      .connect(placed(kit, clamp(call.aside, -1, 1) * ASIDE, out));
    source.start(t, start, long);
    kit.ledger.note(t, end);
  }

  return {
    play(call) {
      const { voice } = call;
      if (!CALLS[voice]) return;
      const sound = ready.get(voice);
      if (sound === null) return;
      if (sound) {
        keep(voice, sound);
        sing(call, sound);
        return;
      }
      const asked = ctx.currentTime;
      void fetched(voice).then((come) => {
        if (come && ctx.currentTime - asked <= LATE) sing(call, come);
      });
    },
    async settled() {
      while (coming.size > 0) await Promise.all(coming.values());
    },
  };
}
