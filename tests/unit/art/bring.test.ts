// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the files of the game are fetched while it runs (src/art/bring.ts): a request that hangs is given up when the
// line is dead, and never while anything still comes. The network is played by the test, the clock too.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bring } from '../../../src/art/bring';

/** One request as the server sees it. */
interface Asked {
  address: string;
  /** Sends the beginning of an answer. */
  answer(status?: number): void;
  send(text: string): void;
  close(): void;
  readonly givenUp: boolean;
}

let asked: Asked[] = [];

/** A network on which nothing comes until the test says so. */
function network(address: string, { signal }: { signal: AbortSignal }): Promise<Response> {
  return new Promise((give, fail) => {
    let pipe: ReadableStreamDefaultController<Uint8Array> | null = null;
    const stop = () => {
      const error = new DOMException('given up', 'AbortError');
      pipe?.error(error);
      fail(error);
    };
    signal.addEventListener('abort', stop);
    asked.push({
      address,
      answer(status = 200) {
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            pipe = controller;
          },
        });
        give(new Response(body, { status, headers: { 'content-type': 'image/webp' } }));
      },
      send: (text) => pipe?.enqueue(new TextEncoder().encode(text)),
      close: () => pipe?.close(),
      get givenUp() {
        return signal.aborted;
      },
    });
  });
}

/** What became of a file: its text, 'none', 'failed', or still 'waiting'. */
function watch(file: Promise<Blob | null>): { now: string } {
  const seen = { now: 'waiting' };
  file.then(
    async (blob) => {
      seen.now = blob ? await blob.text() : 'none';
    },
    () => {
      seen.now = 'failed';
    },
  );
  return seen;
}

const seconds = (n: number) => vi.advanceTimersByTimeAsync(n * 1000);

beforeEach(() => {
  asked = [];
  vi.useFakeTimers();
  vi.stubGlobal('fetch', network);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a file of the game', () => {
  it('comes piece by piece and keeps what it is', async () => {
    const coming = bring('art/b/dock-w.webp');
    const file = watch(coming);
    expect(asked[0]?.address).toMatch(/art\/b\/dock-w\.webp$/);
    asked[0]?.answer();
    asked[0]?.send('one ');
    await seconds(5);
    expect(file.now).toBe('waiting');
    asked[0]?.send('two');
    asked[0]?.close();
    await seconds(1);
    expect(file.now).toBe('one two');
    expect((await coming)?.type).toBe('image/webp');
  });

  it('is told apart: there is none, or it did not come', async () => {
    const [none, broken] = [watch(bring('a')), watch(bring('b'))];
    asked[0]?.answer(404);
    asked[1]?.answer(503);
    await seconds(1);
    expect([none.now, broken.now]).toEqual(['none', 'failed']);
  });
});

describe('a request that hangs', () => {
  it('is given up when nothing has come for twenty seconds, with or without the beginning of an answer', async () => {
    const files = ['a', 'b', 'c'].map((path) => watch(bring(path)));
    asked[0]?.answer();
    asked[1]?.answer();
    asked[1]?.send('half of it');
    await seconds(18);
    expect(files.map((f) => f.now)).toEqual(['waiting', 'waiting', 'waiting']);
    await seconds(4);
    expect(files.map((f) => f.now)).toEqual(['failed', 'failed', 'failed']);
    expect(asked.every((a) => a.givenUp)).toBe(true);
    // Whoever asks again gets a line that is listened to anew.
    const again = watch(bring('a'));
    await seconds(15);
    asked[3]?.answer();
    asked[3]?.send('a');
    asked[3]?.close();
    await seconds(1);
    expect(again.now).toBe('a');
  });

  it('is not given up while anything comes for anybody: on a slow line it may only be waiting its turn', async () => {
    const [slow, behind] = [watch(bring('large')), watch(bring('small'))];
    asked[0]?.answer();
    for (let k = 0; k < 12; k++) {
      await seconds(15);
      asked[0]?.send('.');
    }
    expect([slow.now, behind.now]).toEqual(['waiting', 'waiting']);
    asked[0]?.close();
    asked[1]?.answer();
    asked[1]?.send('here');
    asked[1]?.close();
    await seconds(1);
    expect([slow.now, behind.now]).toEqual(['.'.repeat(12), 'here']);
  });

  it('is left to the service worker where there is one, which alone knows whether anything comes', async () => {
    vi.stubGlobal('navigator', { serviceWorker: { controller: {} } });
    const file = watch(bring('large'));
    await seconds(300);
    expect(file.now).toBe('waiting');
    asked[0]?.answer();
    asked[0]?.send('all of it');
    asked[0]?.close();
    await seconds(1);
    expect(file.now).toBe('all of it');
  });
});
