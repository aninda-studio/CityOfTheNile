// SPDX-License-Identifier: GPL-3.0-or-later
//
// Drives the desktop program itself, before it is packed, as a player would: a saved game is still
// there after a restart, a game goes to a file and comes back, the window is where it was, only one
// copy runs, and the page can reach nothing but the game. It wants a built page in dist/ and the
// Playwright of the main project:   npm run build && npm --prefix desktop test
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { _electron } from '@playwright/test';

const DESKTOP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ELECTRON = createRequire(import.meta.url)('electron');
const PAGE = 'nile://game/index.html';
const folder = mkdtempSync(join(tmpdir(), 'nile-desktop-test-'));
const ARGS = [DESKTOP, `--user-data-dir=${join(folder, 'player')}`];

let program;
let page;

async function open() {
  program = await _electron.launch({ executablePath: ELECTRON, args: ARGS, chromiumSandbox: true });
  page = await program.firstWindow();
  await page.locator('[data-screen="title"]').waitFor();
}

/** Closes the window as the player does, and waits until the program has ended. */
async function closeWindow() {
  const ended = program.waitForEvent('close');
  await (await program.browserWindow(page)).evaluate((window) => window.close());
  await ended;
}

/** Starts the mission made for tests, with the page's hooks. */
async function play() {
  await page.goto(`${PAGE}?hooks=1`);
  await page.locator('[data-screen="title"]').waitFor();
  assert.equal(await page.evaluate(() => window.__nileApp.start('dev', 'standard')), null);
  await page.locator('[data-screen="play"]').waitFor();
}

const day = () => page.evaluate(() => window.__nileApp.services.session.state()?.day);

before(open);
after(async () => {
  await program.close().catch(() => undefined);
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

test('the page is the game in its own secure origin, without any of Electron or Node', async () => {
  assert.equal(page.url(), PAGE);
  const seen = await page.evaluate(() => ({
    secure: window.isSecureContext,
    origin: window.origin,
    node: ['process', 'require', 'module', 'electron', 'Buffer', 'global'].filter((name) => name in window),
    workers: 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null,
  }));
  assert.deepEqual(seen, { secure: true, origin: 'nile://game', node: [], workers: null });
  const settings = await (await program.browserWindow(page)).evaluate((window) => {
    const { sandbox, contextIsolation, nodeIntegration, webSecurity } =
      window.webContents.getLastWebPreferences();
    return { sandbox, contextIsolation, nodeIntegration, webSecurity };
  });
  assert.deepEqual(settings, {
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
  });
  assert.equal(await program.evaluate(({ session }) => session.defaultSession.isSpellCheckerEnabled()), false);
});

test('every permission is refused and nothing outside the game can be reached', async () => {
  const answers = await page.evaluate(async () => {
    const reach = (address) => fetch(address).then(
      () => 'reached',
      () => 'refused',
    );
    return {
      notifications: await Notification.requestPermission(),
      place: await new Promise((done) =>
        navigator.geolocation.getCurrentPosition(
          () => done('told'),
          () => done('refused'),
        ),
      ),
      microphone: await navigator.mediaDevices.getUserMedia({ audio: true }).then(
        () => 'heard',
        () => 'refused',
      ),
      web: await reach('https://example.com/'),
      disk: await reach('file:///etc/hostname'),
      above: await reach('nile://game/%2e%2e/package.json').then(() =>
        fetch('nile://game/..%2fpackage.json').then((r) => r.status),
      ),
    };
  });
  assert.deepEqual(answers, {
    notifications: 'denied',
    place: 'refused',
    microphone: 'refused',
    web: 'refused',
    disk: 'refused',
    above: 404,
  });
  // The page's own rule stops these first; the program must stop them on its own as well.
  const byProgram = await program.evaluate(({ net }) =>
    net.fetch('https://example.com/').then(
      () => 'reached',
      (error) => error.message,
    ),
  );
  assert.match(byProgram, /ERR_BLOCKED_BY_CLIENT/);
});

test('the window stays with the game; a link to the web goes to the browser, and only after a click', async () => {
  await program.evaluate(({ shell }) => {
    globalThis.opened = [];
    shell.openExternal = async (address) => void globalThis.opened.push(address);
  });
  const opened = () => program.evaluate(() => globalThis.opened);
  await page.evaluate(() => window.open('https://example.com/unasked'));
  await page.waitForTimeout(300);
  assert.deepEqual(await opened(), []);

  await page.evaluate(() => {
    for (const address of ['https://example.com/asked', 'http://example.com/', 'file:///etc/passwd']) {
      const link = Object.assign(document.createElement('a'), { href: address, target: '_blank' });
      link.textContent = address;
      link.style.cssText = 'position:fixed;left:0;z-index:9999;background:#fff';
      link.style.top = `${document.querySelectorAll('.test-link').length * 30}px`;
      link.className = 'test-link';
      document.body.append(link);
    }
  });
  for (const link of await page.locator('.test-link').all()) await link.click();
  await page.waitForTimeout(300);
  assert.deepEqual(await opened(), ['https://example.com/asked']);

  await page.evaluate(() => {
    window.location.href = 'https://example.com/';
  });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.location.href), PAGE);
  assert.equal(program.windows().length, 1);
});

test('a game goes to a file and comes back from it', async () => {
  await play();
  const file = join(folder, 'carried.json');
  // The system's own dialog cannot be driven by a test, so the place is given beforehand.
  await program.evaluate(({ session }, path) => {
    session.defaultSession.once('will-download', (_event, item) => item.setSavePath(path));
  }, file);
  await page.locator('[data-point="menu"]').click();
  await page.locator('[data-act="save"]').click();
  await page.locator('[data-act="save-file"]').click();
  await page.locator('[data-said="good"]').waitFor();
  await page.waitForTimeout(500);
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).app, 'nile');

  await page.locator('.sheet-close').last().click();
  await page.locator('[data-act="load"]').click();
  const choosing = page.waitForEvent('filechooser');
  await page.locator('[data-act="load-file"]').click();
  await (await choosing).setFiles(file);
  await page.locator('[data-screen="play"]').waitFor();
  assert.ok((await day()) >= 0);
});

test('a game in play is kept when the window is closed at once, and the window comes back as it was', async () => {
  await play();
  await page.locator('[data-speed="8"]').click();
  await page.waitForFunction(() => window.__nileApp.services.session.state().day >= 10);
  const window = await program.browserWindow(page);
  await window.evaluate((w) => w.setBounds({ x: 60, y: 40, width: 1010, height: 690 }));
  await page.waitForTimeout(1000);
  const reached = await day();
  await closeWindow();

  await open();
  const bounds = await (await program.browserWindow(page)).evaluate((w) => w.getBounds());
  assert.deepEqual([bounds.width, bounds.height], [1010, 690]);
  await page.goto(`${PAGE}?hooks=1`);
  await page.locator('[data-act="continue"]').click();
  await page.locator('[data-screen="play"]').waitFor();
  assert.ok((await day()) >= reached, `day ${reached} was reached, day ${await day()} was kept`);
});

test('F11 fills the screen and gives it back', { skip: process.platform === 'darwin' }, async () => {
  const window = await program.browserWindow(page);
  const isFull = () => window.evaluate((w) => w.isFullScreen());
  const until = async (wanted) => {
    for (let i = 0; i < 40 && (await isFull()) !== wanted; i++) await page.waitForTimeout(50);
    assert.equal(await isFull(), wanted);
  };
  // Keys that a test makes in the page never pass through the program, so this one comes from outside.
  const press = () => window.evaluate((w) => w.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'F11' }));
  await press();
  await until(true);
  await press();
  await until(false);
});

test('a second copy ends at once and leaves the first alone', async () => {
  const second = spawnSync(ELECTRON, ARGS, { timeout: 20_000 });
  assert.equal(second.status, 0);
  assert.equal(await page.evaluate(() => document.visibilityState), 'visible');
});
