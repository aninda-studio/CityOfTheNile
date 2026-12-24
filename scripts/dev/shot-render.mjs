// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes screenshots of the map renderer's test scene (dev-render.html) at a phone's size, upright and
// on its side, and measures the time a frame takes. Run it with:  node scripts/dev/shot-render.mjs
//
// It starts the Vite development server itself, drives the page through the hooks in
// src/dev/render-page.ts, writes PNGs and frame-times.json to test-results/render/, and stops the
// server again. Nothing here is part of the shipped app.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'test-results/render');
const PORT = 5179;
const PAGE = `http://localhost:${PORT}/dev-render.html`;

const SIZES = [
  { name: 'portrait', width: 412, height: 915 },
  { name: 'landscape', width: 915, height: 412 },
];

/**
 * Each picture: the tile to centre on, the zoom, and what to switch on. The allowed ghost stands on
 * open desert; the refused one overlaps a house and the town centre.
 */
const SHOTS = [
  { name: 'overview', at: [24, 32], zoom: 0.45 },
  { name: 'town', at: [11, 40], zoom: 1 },
  { name: 'zoomed-in', at: [10, 36], zoom: 2.4 },
  { name: 'great-works', at: [8, 14], zoom: 0.8 },
  { name: 'river', at: [25, 42], zoom: 1.4 },
  { name: 'lens-flood', at: [24, 32], zoom: 0.6, lens: ['flood', 16] },
  { name: 'lens-fertility', at: [24, 40], zoom: 0.6, lens: ['fertility'] },
  { name: 'lens-water', at: [18, 36], zoom: 0.8, lens: ['water'] },
  { name: 'lens-reach', at: [14, 42], zoom: 0.6, lens: ['reach', 16, 'market'] },
  { name: 'ghost-allowed', at: [40, 22], zoom: 1.5, ghost: ['building', 41, 22] },
  { name: 'ghost-refused', at: [9, 35], zoom: 1.5, ghost: ['building', 9, 34] },
  { name: 'marks', at: [12, 37], zoom: 1.5, ghost: ['paint', 10, 38], marks: true },
  { name: 'reduced-motion', at: [16, 56], zoom: 1, reduced: true },
];

/**
 * Starts the development server in its own process group, so that the whole of it can be stopped.
 * `extra` holds further arguments for Vite.
 */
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
 * Starts the server and waits for it. Vite refuses to start while another development server runs for
 * the same checkout (someone else's, on another port); it is then started again with the flag Vite
 * itself names for that case. This script only reads from the server, so the two do not clash.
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
export const updateStyle = () => {};
export const removeStyle = () => {};
export const injectQuery = (url) => url;
export class ErrorOverlay {}
`;

/** Waits until the ground is fully painted and pictures have been remade at the present zoom. */
async function settle(page) {
  await page.waitForTimeout(350);
  await page.waitForFunction(() => window.__renderDev?.renderer.stats.chunksPending === 0);
  await page.waitForTimeout(150);
}

async function takeShot(page, size, shot) {
  await page.evaluate((sh) => {
    const dev = window.__renderDev;
    dev.lens(...(sh.lens ?? ['none']));
    dev.ghost(...(sh.ghost ?? ['off']));
    dev.reducedMotion(sh.reduced === true);
    dev.look(sh.at[0], sh.at[1], sh.zoom);
    if (sh.marks) {
      const map = dev.state.map;
      const granary = dev.state.buildings.find((b) => b.type === 'granary');
      dev.select(granary?.id ?? 0, 35 * map.w + 8);
    } else {
      dev.select(0);
    }
  }, shot);
  await settle(page);
  if (shot.marks) {
    await page.evaluate(() => {
      const dev = window.__renderDev;
      dev.effect('sparkle', 9, 34);
      dev.effect('dust', 12, 34);
      dev.effect('rise', 15, 34);
    });
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: resolve(OUT, `${size.name}-${shot.name}.png`) });
}

/** Frame times in milliseconds for a view: issuing the drawing only, and with each frame carried out. */
async function measure(page, shot) {
  await page.evaluate((sh) => {
    const dev = window.__renderDev;
    dev.lens('none');
    dev.ghost('off');
    dev.select(0);
    dev.reducedMotion(false);
    dev.look(sh.at[0], sh.at[1], sh.zoom);
  }, shot);
  await settle(page);
  return page.evaluate(async () => {
    const dev = window.__renderDev;
    await dev.measure(20, true);
    return { issued: await dev.measure(240, false), finished: await dev.measure(240, true) };
  });
}

/** One frame caught in the middle of a zoom, when cached drawings are shown stretched. */
async function takeMidZoom(page, size) {
  await page.evaluate(() => {
    const dev = window.__renderDev;
    dev.lens('none');
    dev.ghost('off');
    dev.select(0);
    dev.look(16, 36, 1);
  });
  await settle(page);
  const url = await page.evaluate(() => window.__renderDev.midZoom(1.31));
  await writeFile(resolve(OUT, `${size.name}-mid-zoom.png`), Buffer.from(url.split(',')[1], 'base64'));
}

/** Taps the middle of the granary and checks that the page picked the granary. */
async function checkPicking(page, size, problems) {
  const want = await page.evaluate(() => {
    const dev = window.__renderDev;
    dev.look(15, 36, 1.3);
    const granary = dev.state.buildings.find((b) => b.type === 'granary');
    const at = dev.renderer.screenOf(granary.x + 1, granary.y + 1);
    return { id: granary.id, x: at.x, y: at.y };
  });
  await page.touchscreen.tap(want.x, want.y);
  const got = await page.evaluate(() => window.__renderDev.options.selectedId);
  if (got !== want.id) problems.push(`${size.name}: a tap on the granary picked ${got}, not ${want.id}`);
  await page.evaluate(() => window.__renderDev.select(0));
}

async function runSize(browser, size, problems) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.on('pageerror', (err) => problems.push(`${size.name}: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`${size.name}: ${msg.text()}`);
  });
  await page.route('**/@vite/client', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: QUIET_CLIENT }),
  );
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__renderDev?.ready === true);
  for (const shot of SHOTS) await takeShot(page, size, shot);
  await takeMidZoom(page, size);
  await checkPicking(page, size, problems);
  const times = {};
  for (const shot of SHOTS.slice(0, 3)) times[shot.name] = await measure(page, shot);
  await context.close();
  return times;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const problems = [];
  const times = {};
  let browser;
  try {
    browser = await chromium.launch();
    for (const size of SIZES) times[size.name] = await runSize(browser, size, problems);
  } finally {
    await browser?.close();
    stopServer(server);
  }
  await writeFile(resolve(OUT, 'frame-times.json'), `${JSON.stringify(times, null, 2)}\n`);
  for (const [size, views] of Object.entries(times)) {
    for (const [view, t] of Object.entries(views)) {
      const f = (v) => v.toFixed(2).padStart(6);
      const row = (t2) => `mean ${f(t2.mean)}  p95 ${f(t2.p95)}  worst ${f(t2.worst)}`;
      console.log(
        `${size.padEnd(9)} ${view.padEnd(10)} issued: ${row(t.issued)}   finished: ${row(t.finished)}`,
      );
    }
  }
  if (problems.length > 0) {
    console.error(`Problems on the page:\n${problems.join('\n')}`);
    process.exitCode = 1;
  }
  console.log(`Screenshots are in ${OUT}`);
}

await main();
