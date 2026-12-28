// SPDX-License-Identifier: GPL-3.0-or-later
//
// The web version in the browsers that are not Chrome: Safari's engine as on an iPhone, and Firefox
// with a mouse. A short way through the game in each, then what the service worker promises: the game
// starts without the internet, and a new version takes the place of the old one as a whole.
//
// This file is not part of the usual run. It has projects of its own in playwright.config.ts:
//   ENGINES=1 npx playwright test
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { startById, TEST_MISSION } from './helpers';

const DIST = resolve('dist');

interface Hooks {
  __nileApp: {
    services: {
      session: {
        state(): { day: number; map: { w: number; h: number }; buildings: { type: string }[] };
        check(cmd: unknown): { ok: boolean };
      };
    };
    map(): { screenOf(x: number, y: number): { x: number; y: number }; showTile(x: number, y: number): void };
  };
}

/** A finger where the device has a touch screen, a mouse where it has none. */
const press = (at: Locator): Promise<void> => (test.info().project.use.hasTouch ? at.tap() : at.click());

const homes = (page: Page): Promise<number> =>
  page.evaluate(
    () =>
      (window as unknown as Hooks).__nileApp.services.session
        .state()
        .buildings.filter((b) => b.type === 'house').length,
  );
const day = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as Hooks).__nileApp.services.session.state().day);

/**
 * A place near the middle of the screen where a home fits and nothing lies over the map. A small
 * screen on its side shows little of the valley: then the map is moved, as a player would drag it.
 */
const freeSpot = (page: Page): Promise<{ x: number; y: number }> =>
  page.evaluate(async () => {
    const { services, map } = (window as unknown as Hooks).__nileApp;
    const { w, h } = services.session.state().map;
    const canvas = document.querySelector('.map-canvas');
    const isMap = (x: number, y: number) =>
      [-24, 0, 24].every((dx) =>
        [-24, 0, 24].every((dy) => document.elementFromPoint(x + dx, y + dy) === canvas),
      );
    const fromMiddle = (tile: { x: number; y: number }) => {
      const at = map().screenOf(tile.x, tile.y);
      return Math.hypot(at.x - window.innerWidth / 2, at.y - window.innerHeight / 2);
    };
    const fits = Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) }))
      .filter((tile) => services.session.check({ t: 'place', b: 'house', ...tile }).ok)
      .sort((one, other) => fromMiddle(one) - fromMiddle(other));
    for (const tile of fits) {
      const inView = fits.map(({ x, y }) => map().screenOf(x, y)).find((at) => isMap(at.x, at.y));
      if (inView) return inView;
      map().showTile(tile.x, tile.y);
      await new Promise((done) => setTimeout(done, 400));
    }
    throw new Error('no home fits anywhere');
  });

test('the first mission starts, takes a home, is saved, and goes on after the page is loaded again', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/?hooks=1');
  await expect(page).toHaveTitle('Civilization of the Nile');
  await press(page.locator('[data-act="missions"]'));
  await press(page.locator('[data-mission]').first());
  await press(page.locator('[data-act="start"]'));
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
  await page.waitForTimeout(500);

  const before = await homes(page);
  await press(page.locator('[data-point="cat.housing"]'));
  await press(page.locator('[data-building="house"]'));
  const placing = page.locator('[data-bar="placing"]');
  await expect(placing).toBeVisible();
  const spot = await freeSpot(page);
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(spot.x, spot.y);
  else await page.mouse.click(spot.x, spot.y);
  await press(placing.locator('[data-act="confirm"]'));
  await expect.poll(() => homes(page)).toBe(before + 1);
  await press(placing.locator('[data-act="cancel"]'));

  await press(page.locator('[data-point="menu"]'));
  await press(page.locator('[data-act="save"]'));
  await press(page.locator('[data-sheet="save"] [data-slot="slot1"]'));
  await expect(page.locator('[data-sheet="save"] [data-said="good"]')).toBeVisible();
  const saved = await day(page);

  await page.reload();
  await press(page.locator('[data-act="continue"]'));
  await expect(page.locator('[data-screen="play"]')).toBeVisible();
  expect(await day(page)).toBeGreaterThanOrEqual(saved);
  expect(await homes(page)).toBe(before + 1);
  expect(errors, 'errors the page reported').toEqual([]);
});

const TYPES: Record<string, string> = {
  '.bin': 'application/octet-stream',
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.md': 'text/markdown',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

/** The game on a website of the test's own, in a folder below the host's address as on GitHub Pages. */
class Website {
  readonly #server: Server;
  /** The build that is on show. */
  folder: string;
  /** What browsers have asked for since the list was last emptied. */
  asked: string[] = [];

  constructor(folder: string) {
    this.folder = folder;
    this.#server = createServer(({ url = '' }, answer) => {
      const path = url.split('?', 1)[0];
      const file = path.startsWith('/CityOfTheNile/') ? path.slice(15) || 'index.html' : '..';
      this.asked.push(file);
      try {
        const contents = readFileSync(join(this.folder, file));
        answer.writeHead(200, { 'content-type': TYPES[extname(file)] }).end(contents);
      } catch {
        answer.writeHead(404).end();
      }
    });
  }

  async open(): Promise<string> {
    await new Promise<void>((done) => this.#server.listen(0, '127.0.0.1', done));
    return `http://127.0.0.1:${(this.#server.address() as AddressInfo).port}/CityOfTheNile/`;
  }

  async close(): Promise<void> {
    this.#server.closeAllConnections();
    await new Promise((done) => this.#server.close(done));
  }
}

const title = (page: Page): Locator => page.locator('[data-screen="title"]');

/** Opens the game and waits until the service worker has everything it needs to start it alone. */
async function visit(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await expect(title(page)).toBeVisible();
  await page.evaluate(async () => {
    // "ready" is answered when the worker begins to take over. A page opened in that very moment is still
    // asked of the website as well by Safari's engine, so wait until the worker is in charge.
    const { active } = await navigator.serviceWorker.ready;
    while (active?.state !== 'activated') await new Promise((done) => setTimeout(done, 10));
  });
}

/**
 * Has the worker keep every picture, body and voice. The page asks for them a few at a time and with pauses,
 * once the game has been running for a while; here the lots follow one another at once.
 */
async function keepAll(page: Page): Promise<void> {
  const left = await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (!active) return Number.NaN;
    for (;;) {
      const { port1, port2 } = new MessageChannel();
      const answer = new Promise<number>((done) => {
        port1.onmessage = ({ data }: MessageEvent<number>) => done(data);
      });
      active.postMessage({ ask: 'keep', seen: [] }, [port2]);
      const count = await answer;
      if (count <= 0) return count;
    }
  });
  expect(left, 'pictures that could not be kept').toBe(0);
}

test('after one visit the game starts and plays without the internet, below any address', async ({
  page,
}) => {
  const website = new Website(DIST);
  const address = await website.open();
  await visit(page, address);
  await website.close();

  await page.goto(`${address}?hooks=1`);
  await expect(title(page)).toBeVisible();
  await startById(page, TEST_MISSION);
  await press(page.locator('[data-speed="8"]'));
  const from = await day(page);
  await expect.poll(() => day(page)).toBeGreaterThan(from + 5);
  await page.reload();
  await expect(title(page)).toBeVisible();
});

test('a new version waits for the next start and then replaces the old one as a whole', async ({ page }) => {
  const folder = mkdtempSync(join(tmpdir(), 'nile-website-'));
  const website = new Website(DIST);
  try {
    // The next version: another page and a script under another name; the old script is gone, as it
    // is on a website that has been replaced.
    cpSync(DIST, folder, { recursive: true });
    const script = readdirSync(join(folder, 'assets')).find((name) => /^index-.*\.js$/.test(name));
    if (!script) throw new Error('the build has no main script');
    renameSync(join(folder, 'assets', script), join(folder, 'assets', 'index-next.js'));
    const html = readFileSync(join(folder, 'index.html'), 'utf8');
    writeFileSync(
      join(folder, 'index.html'),
      html.replace(script, 'index-next.js').replace('Nile<', 'Nile, next<'),
    );
    execFileSync(process.execPath, [resolve('scripts/make-service-worker.mjs'), folder]);

    const address = await website.open();
    await visit(page, address);
    await keepAll(page);
    // The first page was opened before there was a worker, and it may still be fetching its pictures by itself.
    await page.goto('about:blank');
    website.folder = folder;
    website.asked = [];

    // The old version still starts, whole, while the new one is fetched beside it.
    await page.goto(address);
    await expect(title(page)).toBeVisible();
    await expect(page).toHaveTitle('Civilization of the Nile');
    await expect
      .poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting))
      .toBe(true);
    // What has not changed, the pictures too, is not fetched again. The worker's own file does not count: a browser looks at
    // it when a page is opened and again when the page registers it, and Firefox may do both.
    const fetched = website.asked.filter((file) => file !== 'sw.js');
    expect(fetched.sort()).toEqual(['assets/index-next.js', 'index.html']);

    // At the next start the new version takes over, and it needs no internet either.
    await page.reload();
    await expect(page).toHaveTitle('Civilization of the Nile, next');
    await website.close();
    await page.reload();
    await expect(page).toHaveTitle('Civilization of the Nile, next');
    await expect(title(page)).toBeVisible();
  } finally {
    await website.close().catch(() => undefined);
    rmSync(folder, { recursive: true, force: true });
  }
});
