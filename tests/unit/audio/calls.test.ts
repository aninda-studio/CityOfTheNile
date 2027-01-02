// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the recorded voices of the animals are played: the right piece of the right file, softer and duller from
// afar, from the side on which the animal stands, and never late. A context without sound stands in for the
// browser's; whether a real one plays the files is measured by scripts/dev/check-audio.mjs.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearnessOf, createCalls, loudnessOf } from '../../../src/audio/calls';
import table from '../../../src/audio/calls.json';
import type { Kit } from '../../../src/audio/kit';
import type { Call } from '../../../src/life/types';

const CALLS = table as unknown as Readonly<Record<string, readonly (readonly [number, number])[]>>;
const VOICES = Object.keys(CALLS);

interface Node {
  kind: string;
  to: Node | null;
  values: Record<string, { value: number }>;
  buffer?: { voice: string };
  started?: [when: number, from: number, long: number];
}

function setUp(answer: (voice: string) => Promise<ArrayBuffer> = async (v) => bytesOf(v)) {
  const nodes: Node[] = [];
  const fetched: string[] = [];
  const node = (kind: string, names: readonly string[]) => {
    const made: Node & { connect(to: Node): Node; start(a: number, b: number, c: number): void } = {
      kind,
      to: null,
      values: Object.fromEntries(names.map((n) => [n, { value: 0 }])),
      connect(to) {
        made.to = to;
        return to;
      },
      start(when, from, long) {
        made.started = [when, from, long];
      },
    };
    nodes.push(made);
    return Object.assign(made, made.values);
  };
  const ctx = {
    currentTime: 0,
    createGain: () => node('gain', ['gain']),
    createBufferSource: () => node('source', ['playbackRate']),
    createBiquadFilter: () => node('filter', ['frequency', 'Q']),
    createStereoPanner: () => node('pan', ['pan']),
    decodeAudioData(bytes: ArrayBuffer, ok: (sound: unknown) => void, bad: (e: Error) => void) {
      const voice = new TextDecoder().decode(bytes);
      if (voice === 'broken') bad(new Error('not a sound'));
      else ok({ voice });
    },
  };
  const out = node('out', []);
  const kit = { ctx, ledger: { note() {} } } as unknown as Kit;
  const calls = createCalls(kit, out as unknown as AudioNode, (voice) => {
    fetched.push(voice);
    return answer(voice);
  });
  const sources = (): Node[] => nodes.filter((n) => n.kind === 'source');
  /** What lies between a source and the way out. */
  const chain = (from: Node): Node[] => {
    const all: Node[] = [];
    for (let at: Node | null = from; at; at = at.to) all.push(at);
    return all;
  };
  return { ctx, calls, sources, chain, out, fetched };
}

const bytesOf = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer as ArrayBuffer;

const a = (voice: string, more: Partial<Call> = {}): Call => ({
  voice,
  nth: 0,
  pitch: 1,
  heard: 55,
  far: 100,
  aside: 0,
  who: 7,
  ...more,
});

afterEach(() => vi.restoreAllMocks());

describe('a call', () => {
  it('is its own piece of its own file, at its own height of voice', async () => {
    const w = setUp();
    w.calls.play(a('goat', { nth: 2, pitch: 1.3 }));
    await w.calls.settled();
    const [source] = w.sources();
    expect(source.buffer?.voice).toBe('goat');
    expect(source.values.playbackRate.value).toBe(1.3);
    const [start, long] = CALLS.goat[2];
    expect(source.started?.slice(1)).toEqual([start, long]);
    const chain = w.chain(source);
    expect(chain[chain.length - 1]).toBe(w.out);
  });

  it('comes from the side on which the animal stands', async () => {
    const w = setUp();
    for (const aside of [-0.9, 0, 0.5]) w.calls.play(a('cow', { aside }));
    await w.calls.settled();
    const pans = w.sources().map((s) => w.chain(s).find((n) => n.kind === 'pan')?.values.pan.value ?? 0);
    expect(pans[0]).toBeLessThan(-0.6);
    expect(pans[1]).toBe(0);
    expect(pans[2]).toBeGreaterThan(0.3);
  });

  it('is softer and duller from afar, and never louder than its recording', () => {
    const near = { heard: 66, far: 30 };
    const far = { heard: 45, far: 340 };
    expect(loudnessOf(near)).toBeGreaterThan(loudnessOf(far) * 1.8);
    expect(clearnessOf(near)).toBeGreaterThan(clearnessOf(far) * 2.5);
    for (let heard = 20; heard <= 110; heard += 5) {
      expect(loudnessOf({ heard })).toBeLessThan(1);
      expect(loudnessOf({ heard })).toBeGreaterThan(0.05);
    }
    for (let metres = 1; metres < 2000; metres *= 2) {
      expect(clearnessOf({ far: metres })).toBeGreaterThanOrEqual(1800);
      expect(clearnessOf({ far: metres })).toBeLessThan(20000);
    }
  });
});

describe('the files', () => {
  it('are fetched once, when somebody of that kind calls for the first time', async () => {
    const w = setUp();
    expect(w.fetched).toEqual([]);
    w.calls.play(a('dog'));
    w.calls.play(a('dog', { nth: 1 }));
    await w.calls.settled();
    w.calls.play(a('dog', { nth: 2 }));
    expect(w.fetched).toEqual(['dog']);
    expect(w.sources().length).toBe(3);
  });

  it('that come too late are kept for the next time, and the call is left out', async () => {
    let arrive: () => void = () => {};
    const w = setUp(
      (voice) =>
        new Promise((ok) => {
          arrive = () => ok(bytesOf(voice));
        }),
    );
    w.calls.play(a('donkey'));
    w.ctx.currentTime = 1.5;
    arrive();
    await w.calls.settled();
    expect(w.sources()).toEqual([]);
    w.calls.play(a('donkey'));
    expect(w.sources().length).toBe(1);
    expect(w.fetched).toEqual(['donkey']);
  });

  it('that cannot be had, or are no sound, leave the animal silent and nothing else', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const w = setUp(async (voice) => {
      if (voice === 'cat') throw new Error('gone');
      return bytesOf(voice === 'pig' ? 'broken' : voice);
    });
    for (const voice of ['cat', 'pig', 'sheep']) w.calls.play(a(voice));
    await w.calls.settled();
    for (const voice of ['cat', 'pig', 'sheep']) w.calls.play(a(voice));
    expect(w.sources().map((s) => s.buffer?.voice)).toEqual(['sheep', 'sheep']);
    // Nor is it tried again and again.
    expect(w.fetched).toEqual(['cat', 'pig', 'sheep']);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('are let go of when many others have been heard since', async () => {
    const w = setUp();
    for (const voice of VOICES.slice(0, 20)) {
      w.ctx.currentTime += 10;
      w.calls.play(a(voice));
      await w.calls.settled();
    }
    w.ctx.currentTime += 10;
    w.calls.play(a(VOICES[19]));
    w.calls.play(a(VOICES[0]));
    await w.calls.settled();
    expect(w.fetched.filter((v) => v === VOICES[19]).length).toBe(1);
    expect(w.fetched.filter((v) => v === VOICES[0]).length).toBe(2);
  });
});

describe('many at once', () => {
  it('are no more than nine, and when they are over there is room again', async () => {
    const w = setUp();
    w.calls.play(a('goose'));
    await w.calls.settled();
    for (let k = 0; k < 20; k++) w.calls.play(a('goose', { nth: k % 3 }));
    expect(w.sources().length).toBe(9);
    w.ctx.currentTime += 5;
    w.calls.play(a('goose'));
    expect(w.sources().length).toBe(10);
  });

  it('and a voice that is not in the list is nothing', () => {
    const w = setUp();
    w.calls.play(a('camel'));
    expect(w.fetched).toEqual([]);
  });
});
