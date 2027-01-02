// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes screenshots of the app itself at three phone sizes, driving it by touch as a player would:
// the title, the play screen at rest, a build sheet, placing a home (allowed and refused), painting
// fields, a building card, the ground card, the lens menu with the flood lens on, a panel and the
// pause menu. The pictures are for looking at: is everything readable, aligned and within reach?
//
//   node scripts/dev/shot-app.mjs                      every picture at every size
//   node scripts/dev/shot-app.mjs 5300                 the same, with the server on port 5300
//   node scripts/dev/shot-app.mjs --size landscape     one size only (small, portrait or landscape)
//   node scripts/dev/shot-app.mjs --only rest,build    some pictures only
//   node scripts/dev/shot-app.mjs --years 0            the town as the mission begins (default 2.5)
//   node scripts/dev/shot-app.mjs --out /tmp/shots     where the pictures go
//   node scripts/dev/shot-app.mjs --quality 0.5        the land as a slow telephone paints it (default 1)
//
// It starts the Vite development server itself (port 5187 unless told otherwise), opens the app
// with `?hooks=1`, starts the development mission by its id through the page's hook (no picture
// depends on which mission the campaign begins with), lets the test player keep the town for some
// years, writes PNGs to test-results/app/ and stops the server again. Nothing here is part of the
// shipped app.
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const SIZES = [
  { name: 'small', width: 360, height: 740 },
  { name: 'portrait', width: 412, height: 915 },
  { name: 'landscape', width: 915, height: 412 },
];

function option(name) {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? (process.argv[at + 1] ?? '') : null;
}

/** A number standing alone on the command line (not the value of an option) is the server's port. */
function barePort() {
  const args = process.argv.slice(2);
  return args.find((arg, i) => /^\d+$/.test(arg) && !args[i - 1]?.startsWith('--')) ?? null;
}

const ONLY = option('only')?.split(',') ?? null;
const SIZE = option('size');
const YEARS = Number(option('years') ?? 2.5);
const OUT = resolve(ROOT, option('out') ?? 'test-results/app');
const PORT = Number(option('port') ?? barePort() ?? 5187);
/** The land as a good telephone paints it: this browser, without a graphics chip, would choose the coarsest. */
const PAGE = `http://localhost:${PORT}/index.html?hooks=1&quality=${option('quality') ?? 1}`;
/** The mission the pictures are taken in: the development mission, a fixture no menu shows. */
const MISSION = 'dev';

/** Starts the development server in its own process group, so that the whole of it can be stopped. */
function startServer(extra = []) {
  const child = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', ...extra], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => {
    log += d;
  });
  child.stderr.on('data', (d) => {
    log += d;
  });
  return { child, log: () => log };
}

function stopServer(server) {
  if (server.child.exitCode !== null || !server.child.pid) return;
  try {
    process.kill(-server.child.pid, 'SIGTERM');
  } catch {
    server.child.kill('SIGTERM');
  }
}

/** Resolves to true once the page is being served, or to false if the server stopped instead. */
async function waitForServer(server) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) return false;
    try {
      const res = await fetch(PAGE);
      if (res.ok) return true;
    } catch {
      // Not listening yet.
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`The server did not answer within a minute:\n${server.log()}`);
}

/**
 * Starts the server and waits for it. Vite refuses to start while another development server runs
 * for the same checkout (someone else's, on another port); it is then started again with the flag
 * Vite itself names for that case. This script only reads from the server, so the two do not clash.
 */
async function serve() {
  let server = startServer();
  if (await waitForServer(server)) return server;
  if (!server.log().includes('--bypass-lock')) throw new Error(`The server stopped early:\n${server.log()}`);
  console.log('Another Vite server is running for this checkout; starting beside it.');
  server = startServer(['--bypass-lock']);
  if (await waitForServer(server)) return server;
  throw new Error(`The server stopped early:\n${server.log()}`);
}

/**
 * Vite's browser client reloads the page whenever a source file is saved. Other people are saving
 * files while this runs, and a reload in the middle of a picture loses it, so the page is given a
 * client that does nothing.
 */
const QUIET_CLIENT = `
const hot = { accept() {}, dispose() {}, prune() {}, on() {}, off() {}, invalidate() {}, send() {}, data: {} };
export const createHotContext = () => hot;
export const updateStyle = (id, css) => {
  let el = document.querySelector('style[data-vite-dev-id="' + id + '"]');
  if (!el) {
    el = document.createElement('style');
    el.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(el);
  }
  el.textContent = css;
};
export const removeStyle = () => {};
export const injectQuery = (url) => url;
export class ErrorOverlay {}
`;

const settle = (page, ms = 350) => page.waitForTimeout(ms);

/** Starts a mission by its id through the page's hook, as the briefing's Start button would. */
async function startMission(page, id) {
  const refusal = await page.evaluate((missionId) => window.__nileApp.start(missionId, 'standard'), id);
  if (refusal) throw new Error(`The mission "${id}" did not start: ${refusal}`);
  await page.locator('[data-screen="play"]').waitFor();
}

/**
 * Lets the test player (src/bots) keep the town for so many years, so that the pictures show a town
 * and not a camp. Runs in the page, on the modules the app itself has loaded; if the test player
 * cannot be loaded the days simply pass. Returns a few words on what came of it.
 */
function growTown(page, years) {
  return page.evaluate(async (yearsToPlay) => {
    const { session } = window.__nileApp.services;
    const { fastForward } = await import('/src/app/session.ts');
    const s = session.state();
    let steward = null;
    let note = '';
    try {
      steward = (await import('/src/bots/steward.ts')).createSteward();
    } catch (error) {
      note = `no test player: ${error.message}`;
    }
    const days = Math.round(yearsToPlay * 365);
    for (let d = 0; d < days && s.outcome !== 'lost'; d++) {
      try {
        for (const cmd of steward?.step(s, session.ctx()) ?? []) session.command(cmd);
      } catch (error) {
        note = `the test player stopped on day ${s.day}: ${error.message}`;
        steward = null;
      }
      // A decision holds the clock: take the first answer that can be paid.
      while (s.events.cards.length > 0) {
        const uid = s.events.cards[0].uid;
        if (![0, 1, 2].some((option) => session.command({ t: 'card', uid, option }).ok)) break;
      }
      fastForward(session, 1);
    }
    const year = Math.floor(s.day / 365) + 1;
    return `year ${year}, ${Math.floor(s.people)} people, ${s.buildings.length} buildings, ${s.outcome}${note ? `; ${note}` : ''}`;
  }, years);
}

/**
 * Back to the play screen at rest after the years just played: a town that did well has met the
 * mission's goals, so the end screen may be up (play goes on), and a flood may have left its report.
 */
async function backToPlay(page) {
  const playOn = page.locator('[data-act="play-on"]');
  if (await playOn.isVisible()) await playOn.tap();
  await page.locator('[data-screen="play"]').waitFor();
  await settle(page, 400);
  const close = page.locator('[data-sheet="flood-report"] .sheet-close');
  if (await close.isVisible()) await close.tap();
}

/** Where a tile's centre is on the screen. */
function screenOf(page, tile) {
  return page.evaluate(([x, y]) => window.__nileApp.map().screenOf(x, y), [tile.x, tile.y]);
}

/**
 * Tiles near the town, nearest first, that pass a test run in the page. `test` is the body of a
 * function of (session, s, x, y) returning true or false.
 */
function findTiles(page, test, count = 1) {
  return page.evaluate(
    ([body, n]) => {
      const { session } = window.__nileApp.services;
      const s = session.state();
      const check = new Function('session', 's', 'x', 'y', body);
      const town = s.buildings.find((b) => b.type === 'townCentre') ?? s.buildings[0];
      const cx = town ? town.x + 1 : Math.floor(s.map.w / 2);
      const cy = town ? town.y + 1 : Math.floor(s.map.h / 2);
      const found = [];
      for (let r = 1; r < 30 && found.length < n; r++) {
        for (let y = cy - r; y <= cy + r && found.length < n; y++) {
          for (let x = cx - r; x <= cx + r && found.length < n; x++) {
            const onRing = Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r;
            if (onRing && x >= 0 && y >= 0 && x < s.map.w && y < s.map.h && check(session, s, x, y)) {
              found.push({ x, y });
            }
          }
        }
      }
      return found;
    },
    [test, count],
  );
}

const HOME_FITS = `return session.check({ t: 'place', b: 'house', x, y }).ok;`;
const HOME_AT_THE_RIVER = `
  const water = (tx, ty) => s.map.terrain[ty * s.map.w + tx] === 0;
  return session.check({ t: 'place', b: 'house', x, y }).ok && (water(x + 2, y) || water(x - 1, y));`;
const IS_RIVER = `return s.map.terrain[y * s.map.w + x] === 0;`;
const FIELD_ROW = `
  for (let i = 0; i < 5; i++) {
    const t = y * s.map.w + x + i;
    if (x + i >= s.map.w || s.map.terrain[t] !== 2 || s.map.bld[t] !== 0 || s.map.feature[t] !== 0) return false;
  }
  return session.check({ t: 'paint', tool: 'grain', tiles: [y * s.map.w + x] }).ok;`;
const OPEN_GROUND = `
  const t = y * s.map.w + x;
  return s.map.terrain[t] === 2 && s.map.bld[t] === 0 && s.map.feature[t] === 0 && s.map.crop[t] === 0;`;

/** True if nothing of the interface lies over the tile's centre: a finger there touches the map. */
function onMap(page, tile) {
  return page.evaluate(
    ([x, y]) => {
      const at = window.__nileApp.map().screenOf(x, y);
      return document.elementFromPoint(at.x, at.y) === document.querySelector('.map-canvas');
    },
    [tile.x, tile.y],
  );
}

/**
 * A tap on a tile of the map, by touch. The tile is first brought into the clear part of the map;
 * if an alert still lies over it there, the map is dragged down a little, as a player would do.
 */
async function tapTile(page, tile) {
  await page.evaluate(([x, y]) => window.__nileApp.map().showTile(x, y), [tile.x, tile.y]);
  await settle(page);
  for (let tries = 0; tries < 3 && !(await onMap(page, tile)); tries++) {
    const view = page.viewportSize();
    const grip = { x: view.width / 2, y: view.height / 2 };
    await drag(page, [grip, { x: grip.x, y: grip.y + 40 }, { x: grip.x, y: grip.y + 90 }]);
    await settle(page);
  }
  const at = await screenOf(page, tile);
  await page.touchscreen.tap(at.x, at.y);
  await settle(page);
}

/** One finger drawn across the screen through the given points. */
async function drag(page, points) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, p) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y, id: 1 }] : [] });
  await touch('touchStart', points[0]);
  for (const p of points.slice(1)) {
    await touch('touchMove', p);
    await page.waitForTimeout(30);
  }
  await touch('touchEnd', null);
  await cdp.detach();
}

/** Closes whatever sheet is open and puts down whatever is in hand. */
async function clear(page) {
  for (let i = 0; i < 3; i++) {
    const busy = await page.evaluate(
      () => !!document.querySelector('.sheet') || !!document.querySelector('[data-bar="placing"]'),
    );
    if (!busy) return;
    await page.evaluate(() => window.__nile.onBack());
    await settle(page, 200);
  }
}

/** Switches the lens off again; a control that is not there is a problem to report, not a reason to stop. */
async function lensOff(page, problems, size) {
  try {
    await page.locator('[data-point="lens"]').tap({ timeout: 5000 });
    await page.locator('[data-lens="none"]').tap({ timeout: 5000 });
  } catch (error) {
    problems.push(`${size.name}: the lens could not be switched off: ${error.message.split('\n')[0]}`);
  }
  await clear(page);
}

/** The pictures, in the order they are taken. Each leaves the play screen as it found it. */
const SHOTS = {
  async rest() {},
  async build(page) {
    await page.locator('[data-point="cat.housing"]').tap();
  },
  async 'build-food'(page) {
    await page.locator('[data-point="cat.food"]').tap();
  },
  async 'placing-ok'(page) {
    await page.locator('[data-point="cat.housing"]').tap();
    await page.locator('[data-building="house"]').tap();
    const [spot] = await findTiles(page, HOME_FITS);
    await tapTile(page, spot);
  },
  async 'placing-refused'(page) {
    await page.locator('[data-point="cat.housing"]').tap();
    await page.locator('[data-building="house"]').tap();
    const [spot] = await findTiles(page, IS_RIVER);
    await tapTile(page, spot);
  },
  async 'placing-river'(page) {
    // At the water's edge the bar says at what flood the spot goes under and that no dike fits there.
    await page.locator('[data-point="cat.housing"]').tap();
    await page.locator('[data-building="house"]').tap();
    const [spot] = await findTiles(page, HOME_AT_THE_RIVER);
    await tapTile(page, spot);
  },
  async painting(page) {
    await page.locator('[data-point="tools"]').tap();
    await page.locator('[data-tool="grain"]').tap();
    const [row] = await findTiles(page, FIELD_ROW);
    await page.evaluate(([x, y]) => window.__nileApp.map().showTile(x, y), [row.x + 2, row.y]);
    await settle(page);
    const from = await screenOf(page, row);
    const to = await screenOf(page, { x: row.x + 4, y: row.y });
    const down = await screenOf(page, { x: row.x + 4, y: row.y + 2 });
    await drag(page, [from, { x: (from.x + to.x) / 2, y: from.y }, to, down]);
  },
  async tools(page) {
    await page.locator('[data-point="tools"]').tap();
  },
  async 'building-card'(page) {
    const town = await page.evaluate(() => {
      const s = window.__nileApp.services.session.state();
      const b = s.buildings.find((x) => x.type === 'house') ?? s.buildings[0];
      return { x: b.x, y: b.y };
    });
    await tapTile(page, town);
  },
  async 'building-history'(page) {
    // A history note opened on a card: does it push what it explains off the screen?
    const spot = await page.evaluate(() => {
      const s = window.__nileApp.services.session.state();
      const b = ['granary', 'well', 'house']
        .map((type) => s.buildings.find((x) => x.type === type))
        .find(Boolean);
      return { x: b.x, y: b.y };
    });
    await tapTile(page, spot);
    await page.locator('[data-sheet] [data-act="history-note"]').first().tap();
  },
  async 'ground-card'(page) {
    const [spot] = await findTiles(page, OPEN_GROUND);
    await tapTile(page, spot);
  },
  async 'lens-flood'(page) {
    await page.locator('[data-point="lens"]').tap();
    await page.locator('[data-lens="flood"]').tap();
  },
  async 'lens-reach'(page) {
    await page.locator('[data-point="lens"]').tap();
    await page.locator('[data-lens="reach"]').tap();
  },
  async panel(page) {
    await page.locator('[data-point="chip.goals"]').tap();
  },
  async more(page) {
    await page.locator('[data-point="more"]').tap();
  },
  async pause(page) {
    await page.locator('[data-point="menu"]').tap();
  },
};

async function runSize(browser, size, problems) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  // A control that is not there should fail a picture soon, not hold up the rest.
  page.setDefaultTimeout(10_000);
  page.on('pageerror', (err) => problems.push(`${size.name}: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`${size.name}: ${msg.text()}`);
  });
  await page.route('**/@vite/client', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: QUIET_CLIENT }),
  );
  await page.goto(PAGE);
  await page.locator('[data-screen="title"]').waitFor();
  const shoot = (name) => page.screenshot({ path: resolve(OUT, `${size.name}-${name}.png`) });
  if (!ONLY || ONLY.includes('title')) {
    // The valley paints its ground over the first frames.
    await settle(page, 1500);
    await shoot('title');
  }

  await startMission(page, MISSION);
  await settle(page, 900);
  // The town as the play screen opens: is its centre in the clear part of the map?
  if (!ONLY || ONLY.includes('first')) await shoot('first');
  if (YEARS > 0) {
    await page.locator('[data-speed="0"]').tap();
    console.log(`${size.name}: ${await growTown(page, YEARS)}`);
    await settle(page, 600);
    await backToPlay(page);
    await settle(page, 300);
  }
  for (const [name, arrange] of Object.entries(SHOTS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    try {
      await arrange(page);
      await settle(page, 500);
      await shoot(name);
    } catch (error) {
      problems.push(`${size.name}: ${name}: ${error.message.split('\n')[0]}`);
    }
    await clear(page);
    // The lens stays on after its menu closes: switch it off for the next picture.
    if (name.startsWith('lens')) await lensOff(page, problems, size);
  }
  await context.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const problems = [];
  let browser;
  try {
    browser = await chromium.launch();
    for (const size of SIZES) {
      if (SIZE && SIZE !== size.name) continue;
      await runSize(browser, size, problems);
      console.log(`${size.name}: done`);
    }
  } finally {
    await browser?.close();
    stopServer(server);
  }
  if (problems.length > 0) {
    console.error(`Problems:\n${problems.join('\n')}`);
    process.exitCode = 1;
  }
  console.log(`Pictures are in ${OUT}`);
}

await main();
