// SPDX-License-Identifier: GPL-3.0-or-later
// The service worker of the web version, run against a pretended browser: what it keeps and when, that
// it never uses a file of another version, that a new version leaves the old one in peace, and what it
// does on a slow line and on a dead one. The same in real browsers is tests/e2e/engines.spec.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCOPE = 'https://example.org/CityOfTheNile/';
/** Three more than one lot. */
const PICTURES = Array.from({ length: 43 }, (_, i) => `art/b/picture-${i}.webp`);
const VERSION_1 = {
  'index.html': 'page 1',
  'assets/index-one.js': 'script 1',
  'assets/lists.json': 'lists',
  'licences-of-libraries.md': 'licences',
  'licences/MIT.txt': 'a licence',
  ...Object.fromEntries(PICTURES.map((path) => [path, `${path}, first`])),
};
const VERSION_2 = {
  ...VERSION_1,
  'index.html': 'page 2',
  'assets/index-one.js': 'script 2',
  [PICTURES[0]]: 'another picture',
};
type Files = Record<string, string>;

/** The contents of a file on a bad line: its quarters, each so many seconds after the one before. */
function inQuarters(
  contents: string,
  pause: number,
  signal?: AbortSignal | null,
): ReadableStream<Uint8Array> {
  const long = Math.ceil(contents.length / 4);
  return new ReadableStream({
    async start(pipe) {
      signal?.addEventListener('abort', () => pipe.error(signal.reason));
      for (let from = 0; from < contents.length; from += long) {
        await new Promise((done) => setTimeout(done, pause * 1000));
        if (signal?.aborted) return;
        pipe.enqueue(new TextEncoder().encode(contents.slice(from, from + long)));
      }
      pipe.close();
    },
  });
}

/** The part of the browser that belongs to the website: its kept files, and what the network answers. */
class Browser {
  readonly kept = new Map<string, Response>();
  /** What the website holds just now; null without the internet. */
  website: Files | null = null;
  asked: string[] = [];
  /** Files the browser has loaded lately and may give out again without asking the website. */
  readonly own = new Map<string, string>();
  /** Files that come a quarter at a time with so many seconds in between, or not at all. */
  readonly pauses = new Map<string, number>();
  windows = [`${SCOPE}index.html`];

  readonly fetch = async (address: string, { cache, signal }: RequestInit = {}): Promise<Response> => {
    const path = address.slice(SCOPE.length).split('?', 1)[0] || 'index.html';
    const held = cache ? undefined : this.own.get(path);
    if (held !== undefined) return new Response(held);
    if (!this.website) throw new TypeError('no internet');
    this.asked.push(address.slice(SCOPE.length));
    const contents = this.website[path];
    const pause = this.pauses.get(path);
    const body = pause === undefined ? (contents ?? 'Not found') : inQuarters(contents, pause, signal);
    return new Response(body, { status: contents === undefined ? 404 : 200 });
  };

  readonly caches = {
    open: async () => ({
      match: async (key: string) => this.kept.get(key)?.clone(),
      put: async (key: string, response: Response) => void this.kept.set(key, response),
      keys: async () => [...this.kept.keys()].map((url) => ({ url })),
      delete: async ({ url }: { url: string }) => this.kept.delete(url),
    }),
  };
}

/** One version of the worker at work in a browser. */
class Worker {
  readonly #listeners = new Map<string, (event: unknown) => void>();
  changedOver = false;

  constructor(browser: Browser, source: string) {
    const self = {
      registration: { scope: SCOPE },
      clients: { matchAll: async () => browser.windows.map((url) => ({ url })) },
      skipWaiting: async () => {
        this.changedOver = true;
      },
      addEventListener: (name: string, listener: (event: unknown) => void) =>
        this.#listeners.set(name, listener),
    };
    const { fetch, caches } = browser;
    const known = { crypto, Response, Blob, AbortController, setInterval, clearInterval };
    runInNewContext(source, { self, fetch, caches, ...known });
  }

  /** Sends an event and waits for the work it starts; `respondWith` gives the answer. */
  async #send(name: string, more: object = {}): Promise<Response | undefined> {
    const work: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    this.#listeners.get(name)?.({
      waitUntil: (promise: Promise<unknown>) => work.push(promise),
      respondWith: (response: Promise<Response>) => {
        answer = response;
      },
      ...more,
    });
    await Promise.all(work);
    return answer;
  }

  install = () => this.#send('install');
  activate = () => this.#send('activate');
  /** What the page gets for an address: its text, 'browser' if the worker leaves it alone, 'failed'. */
  async get(address: string, method = 'GET'): Promise<string> {
    const answer = await this.#send('fetch', { request: { url: SCOPE + address, method } });
    if (!answer) return 'browser';
    return answer.type === 'error' ? 'failed' : answer.text();
  }
  async change(): Promise<boolean> {
    await this.#send('message', { data: { ask: 'change' }, ports: [] });
    return this.changedOver;
  }
  async keep(seen: string[] = []): Promise<number> {
    let left = Number.NaN;
    const port = { postMessage: (count: number) => (left = count) };
    await this.#send('message', { data: { ask: 'keep', seen: seen.map((s) => SCOPE + s) }, ports: [port] });
    return left;
  }
}

describe('the service worker', () => {
  let dir: string;
  let browser: Browser;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'nile-worker-'));
    browser = new Browser();
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** Builds the worker for these files with the real script, and starts it in the browser. */
  function worker(files: Files): Worker {
    const build = mkdtempSync(join(dir, 'build-'));
    for (const [path, contents] of Object.entries(files)) {
      mkdirSync(dirname(join(build, path)), { recursive: true });
      writeFileSync(join(build, path), contents);
    }
    execFileSync(process.execPath, [join(ROOT, 'scripts/make-service-worker.mjs'), build]);
    return new Worker(browser, readFileSync(join(build, 'sw.js'), 'utf8'));
  }

  it('starts the game without the internet, and leaves everything else to the browser', async () => {
    const one = worker(VERSION_1);
    browser.website = VERSION_1;
    await one.install();
    await one.activate();
    expect(browser.asked.sort()).toEqual(['assets/index-one.js', 'assets/lists.json', 'index.html']);

    browser.website = null;
    expect(await one.get('')).toBe('page 1');
    expect(await one.get('?hooks=1')).toBe('page 1');
    expect(await one.get('index.html#top')).toBe('page 1');
    expect(await one.get('assets/index-one.js')).toBe('script 1');
    expect(await one.get('assets/index-one.js', 'POST')).toBe('browser');
    expect(await one.get('licences-of-libraries.md')).toBe('browser');
    expect(await one.get('constructor')).toBe('browser');
  });

  it('is not set up with a file missing or of another version', async () => {
    for (const website of [VERSION_2, { ...VERSION_1, 'assets/lists.json': undefined } as unknown as Files]) {
      browser = new Browser();
      browser.website = website;
      await expect(worker(VERSION_1).install()).rejects.toThrow('is not of this version');
    }
  });

  it('keeps the pictures in small lots, by the addresses the page has used', async () => {
    const one = worker(VERSION_1);
    browser.website = VERSION_1;
    await one.install();
    browser.asked = [];
    expect(await one.keep([`${PICTURES[42]}?v=abc`, 'https://elsewhere.example/'])).toBe(3);
    expect(browser.asked).toHaveLength(40);
    expect(browser.asked).toContain(`${PICTURES[42]}?v=abc`);
    expect(await one.keep()).toBe(0);
    expect(await one.keep()).toBe(0);
    browser.website = null;
    for (const path of PICTURES) expect(await one.get(`${path}?v=abc`)).toBe(`${path}, first`);
  });

  it('keeps first what the player has seen, then what every town shows, and last what nothing names', async () => {
    const files = {
      'index.html': 'a page with ./ui/frame.webp round it',
      'assets/index-one.js': 'script',
      'ui/frame.webp': 'the edge of a sheet',
      'ui/spare.webp': 'an edge for later',
      'art/b/house-v0.webp': 'a house',
      'art/b/house-v0-front.webp': 'its front',
      'art/b/house-v0-low.webp': 'its shadow',
      'art/b/house-v0-low2.webp': 'the shadow of its ruin',
      'art/b/house-v0-hurt.webp': 'its ruin',
      'art/b/house-v0-site2.webp': 'its walls half up',
      'art/land/mud.webp': 'mud',
      'art/live/beasts.bin': 'beasts',
      'art/voices/cow.mp3': 'a cow',
    };
    const one = worker(files);
    browser.website = files;
    await one.install();
    expect(browser.asked.sort()).toEqual(['assets/index-one.js', 'index.html', 'ui/frame.webp']);
    browser.asked = [];
    expect(await one.keep(['art/b/house-v0-hurt.webp?v=abc'])).toBe(0);
    expect(browser.asked).toEqual([
      'art/b/house-v0-hurt.webp?v=abc',
      'art/land/mud.webp',
      'art/live/beasts.bin',
      'art/b/house-v0-front.webp',
      'art/b/house-v0-low.webp',
      'art/b/house-v0.webp',
      'art/voices/cow.mp3',
      'art/b/house-v0-low2.webp',
      'art/b/house-v0-site2.webp',
      'ui/spare.webp',
    ]);
  });

  it('gives a picture that is not kept yet from the network, but never one of another version', async () => {
    const one = worker(VERSION_1);
    browser.website = VERSION_1;
    await one.install();
    browser.website = VERSION_2;
    expect(await one.get(`${PICTURES[1]}?v=abc`)).toBe(`${PICTURES[1]}, first`);
    expect(await one.get(`${PICTURES[0]}?v=abc`)).toBe('failed');
    expect(await one.keep()).toBe(-1);
    browser.website = null;
    expect(await one.get(`${PICTURES[2]}?v=abc`)).toBe('failed');
    expect(await one.keep()).toBe(-1);
  });

  it('asks the website itself where the browser still holds the file of the version before', async () => {
    const two = worker(VERSION_2);
    browser.website = VERSION_2;
    await two.install();
    browser.own.set(PICTURES[0], `${PICTURES[0]}, first`);
    browser.own.set(PICTURES[1], `${PICTURES[1]}, first`);
    browser.asked = [];
    expect(await two.get(PICTURES[0])).toBe('another picture');
    expect(await two.get(PICTURES[1])).toBe(`${PICTURES[1]}, first`);
    // The second one has not changed, so nobody needs to be asked for it.
    expect(browser.asked).toEqual([PICTURES[0]]);
  });

  it('gives a file up when nothing comes any more, but not one that only comes slowly', async () => {
    vi.useFakeTimers();
    try {
      const one = worker(VERSION_1);
      browser.website = VERSION_1;
      await one.install();
      browser.pauses.set(PICTURES[0], 15).set(PICTURES[1], 3600).set(PICTURES[2], 3600);
      const slow = one.get(PICTURES[0]);
      const behind = one.get(PICTURES[1]);
      const seen = { slow: '', behind: '' };
      slow.then((text) => (seen.slow = text));
      behind.then((text) => (seen.behind = text));
      // As long as anything comes for anybody, whoever still waits may only be waiting for its turn.
      await vi.advanceTimersByTimeAsync(59_000);
      expect(seen).toEqual({ slow: '', behind: '' });
      await vi.advanceTimersByTimeAsync(2_000);
      expect(await slow).toBe(`${PICTURES[0]}, first`);
      await vi.advanceTimersByTimeAsync(17_000);
      expect(seen.behind).toBe('');
      await vi.advanceTimersByTimeAsync(4_000);
      expect(await behind).toBe('failed');
      // Neither does a lot wait for ever, and the page hears of it.
      const lot = one.keep([PICTURES[2]]);
      await vi.advanceTimersByTimeAsync(21_000);
      expect(await lot).toBe(-1);
      // The two pretended files are all that still ticks: nobody listens to the line any more.
      expect(vi.getTimerCount()).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a new version fetches only what has changed and leaves the old one whole until it takes over', async () => {
    const one = worker(VERSION_1);
    browser.website = VERSION_1;
    await one.install();
    while ((await one.keep()) > 0);

    const two = worker(VERSION_2);
    browser.website = VERSION_2;
    browser.asked = [];
    await two.install();
    expect(browser.asked.sort()).toEqual(['assets/index-one.js', 'index.html']);
    expect(await one.get('')).toBe('page 1');
    expect(await one.get('assets/index-one.js')).toBe('script 1');

    await two.activate();
    browser.asked = [];
    expect(await two.keep()).toBe(0);
    expect(browser.asked).toEqual([PICTURES[0]]);
    browser.website = null;
    expect(await two.get('')).toBe('page 2');
    expect(await two.get('assets/index-one.js')).toBe('script 2');
    expect(await two.get(PICTURES[0])).toBe('another picture');
    // Nothing of the old version is left lying about: 3 files of the core and the pictures.
    expect(browser.kept.size).toBe(3 + PICTURES.length);
  });

  it('takes over at once only if no other page is playing', async () => {
    const two = worker(VERSION_2);
    browser.windows = [SCOPE, `${SCOPE}index.html`, 'https://example.org/another-project/'];
    expect(await two.change()).toBe(false);
    browser.windows = [SCOPE, 'https://example.org/another-project/'];
    expect(await two.change()).toBe(true);
  });
});
