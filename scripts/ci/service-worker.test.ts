// SPDX-License-Identifier: GPL-3.0-or-later
// The service worker of the web version, run against a pretended browser: what it keeps and when, that
// it never uses a file of another version, and that a new version leaves the old one in peace. The
// same in real browsers is tests/e2e/engines.spec.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SCOPE = 'https://example.org/CityOfTheNile/';
const PICTURES = Array.from({ length: 13 }, (_, i) => `art/b/picture-${i}.webp`);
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

/** The part of the browser that belongs to the website: its kept files, and what the network answers. */
class Browser {
  readonly kept = new Map<string, Response>();
  /** What the website holds just now; null without the internet. */
  website: Files | null = null;
  asked: string[] = [];
  windows = [`${SCOPE}index.html`];

  readonly fetch = async (address: string): Promise<Response> => {
    if (!this.website) throw new TypeError('no internet');
    const path = address.slice(SCOPE.length).split('?', 1)[0];
    this.asked.push(address.slice(SCOPE.length));
    const contents = this.website[path || 'index.html'];
    return new Response(contents ?? 'Not found', { status: contents === undefined ? 404 : 200 });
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
    runInNewContext(source, { self, fetch, caches, crypto, Response });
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
    expect(await one.keep([`${PICTURES[0]}?v=abc`, 'https://elsewhere.example/'])).toBe(3);
    expect(browser.asked).toHaveLength(10);
    expect(browser.asked).toContain(`${PICTURES[0]}?v=abc`);
    expect(await one.keep()).toBe(0);
    expect(await one.keep()).toBe(0);
    browser.website = null;
    for (const path of PICTURES) expect(await one.get(`${path}?v=abc`)).toBe(`${path}, first`);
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
    // Nothing of the old version is left lying about: 3 files of the core and 13 pictures.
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
