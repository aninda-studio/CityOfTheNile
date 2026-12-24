// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes screenshots of the map renderer's test scene (dev-render.html) at a phone's size, upright and
// on its side, measures the time a frame takes, draws the land of generated valleys in three states of
// the year, and makes the pictures for the project page.
//
//   node scripts/dev/shot-render.mjs                     every test picture, both sizes, and frame times
//   node scripts/dev/shot-render.mjs 5300                the same, with the server on port 5300
//   node scripts/dev/shot-render.mjs --land              the land only: see LANDS below
//   node scripts/dev/shot-render.mjs --land dev,wide     the land of some valleys only
//   node scripts/dev/shot-render.mjs --only town,river   some pictures only (no frame times)
//   node scripts/dev/shot-render.mjs --size portrait     one size only
//   node scripts/dev/shot-render.mjs --scene season=harvest,works=1   another state of the valley
//   node scripts/dev/shot-render.mjs --look 12,40,3      one view (tile x, tile y, zoom) as look.png
//   node scripts/dev/shot-render.mjs --times             frame times only
//   node scripts/dev/shot-render.mjs --media             the pictures in docs/media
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
const MEDIA = resolve(ROOT, 'docs/media');
/** The development server's port unless the command line names another. */
const PORT_DEFAULT = 5211;
let port = PORT_DEFAULT;
const pageUrl = () => `http://localhost:${port}/dev-render.html`;

const SIZES = [
  { name: 'portrait', width: 412, height: 915 },
  { name: 'landscape', width: 915, height: 412 },
];

/**
 * Each picture: the tile to centre on, the zoom, and what to switch on. The allowed ghost stands on
 * open desert; the refused one overlaps a house and the town centre. `far` and `near` are the two ends
 * of the zoom: a tile of about 14 and of 96 CSS pixels.
 */
const SHOTS = [
  { name: 'overview', at: [27, 32], zoom: 0.45 },
  { name: 'town', at: [11, 40], zoom: 1 },
  { name: 'zoomed-in', at: [10, 36], zoom: 2.4 },
  { name: 'great-works', at: [8, 14], zoom: 0.8 },
  { name: 'river', at: [25, 36], zoom: 1.4 },
  { name: 'fields', at: [17, 57], zoom: 1.2 },
  { name: 'far', at: [17, 44], zoom: 0.45 },
  { name: 'near', at: [22, 34], zoom: 3 },
  { name: 'lens-flood', at: [27, 32], zoom: 0.6, lens: ['flood', 16] },
  { name: 'lens-water', at: [18, 36], zoom: 0.8, lens: ['water'] },
  { name: 'lens-reach', at: [14, 42], zoom: 0.6, lens: ['reach', 16, 'market'] },
  { name: 'ghost-allowed', at: [45, 22], zoom: 1.5, ghost: ['building', 45, 22] },
  { name: 'ghost-refused', at: [9, 35], zoom: 1.5, ghost: ['building', 9, 34] },
  { name: 'marks', at: [21, 36], zoom: 1.5, ghost: ['paint', 20, 40], marks: true },
  { name: 'reduced-motion', at: [16, 56], zoom: 1, reduced: true },
];

/**
 * The land: each valley in three states of the year, whole and close up on the edge between the river
 * bank and the basin, and with the flood lens at two heights. `dev` is the development mission's
 * generated valley, `wide` a generated valley with plains 22 and 16 tiles wide, `town` the test scene.
 * A whole picture is one map tile to 16 pixels; a close one is 48 pixels to the tile.
 */
const LANDS = ['dev', 'wide', 'town'];
const LAND_STATES = [
  { name: 'flood', season: 'flood' },
  { name: 'growing', season: 'growing' },
  { name: 'dry', season: 'dry' },
];
const LAND_LENS_LEVELS = [13, 16];
const LAND_TILE = 16;
const LAND_CLOSE = { zoom: 1.5, width: 960, height: 720 };

/** The views whose frame time is measured. */
const TIMED = ['overview', 'town', 'zoomed-in'];

/** No picture for the project page may be longer than this on its long side, or heavier than this. */
const MEDIA_LONG_SIDE = 1200;
const MEDIA_BYTES_MAX = 600_000;

/**
 * The pictures for the project page. Each is one or more panels set side by side; a panel is a view
 * of the valley in one state (`scene` is the page's query: the season, how far the great works are).
 * `w` and `h` are the panel's size in pixels and `tile` the size of a ground tile in it.
 */
const MEDIA_SHOTS = [
  { name: 'valley-portrait', panels: [{ scene: 'season=growing', w: 540, h: 1200, at: [23, 32], tile: 19 }] },
  { name: 'valley-landscape', panels: [{ scene: 'season=flood', w: 1200, h: 540, at: [27, 36], tile: 23 }] },
  { name: 'town-street', panels: [{ scene: 'season=harvest', w: 1200, h: 760, at: [11.5, 39.5], tile: 64 }] },
  {
    name: 'fields-three-seasons',
    panels: ['flood', 'growing', 'harvest'].map((season) => ({
      scene: `season=${season}`,
      w: 396,
      h: 700,
      at: [20.5, 9.5],
      tile: 34,
    })),
  },
  {
    name: 'great-work-half-and-finished',
    panels: [0.5, 1].map((works) => ({
      scene: `season=flood&works=${works}`,
      w: 596,
      h: 760,
      at: [8.8, 11.2],
      tile: 34,
    })),
  },
  {
    name: 'flood-lens',
    panels: [{ scene: 'season=growing', w: 1200, h: 620, at: [27, 38], tile: 23, lens: ['flood', 16] }],
  },
];

/**
 * Starts the development server in its own process group, so that the whole of it can be stopped.
 * `extra` holds further arguments for Vite.
 */
function startServer(extra = []) {
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort', ...extra], {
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
      const res = await fetch(pageUrl());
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

/** Sets the page up for one view: lens, ghost, motion, camera and marks. */
async function arrange(page, shot) {
  await page.evaluate((sh) => {
    const dev = window.__renderDev;
    dev.lens(...(sh.lens ?? ['none']));
    dev.ghost(...(sh.ghost ?? ['off']));
    dev.reducedMotion(sh.reduced === true);
    dev.look(sh.at[0], sh.at[1], sh.zoom);
    if (sh.marks) {
      const map = dev.state.map;
      const granary = dev.state.buildings.find((b) => b.type === 'granary');
      dev.select(granary?.id ?? 0, 42 * map.w + 18);
    } else {
      dev.select(0);
    }
  }, shot);
  await settle(page);
}

/** Where a test picture goes; a picture of another state of the valley carries that state in its name. */
function shotPath(size, name, scene) {
  const tag = scene ? `-${scene.replace(/[^a-z0-9.]+/gi, '-')}` : '';
  return resolve(OUT, `${size.name}-${name}${tag}.png`);
}

async function takeShot(page, size, shot, scene) {
  await arrange(page, shot);
  if (shot.marks) {
    await page.evaluate(() => {
      const dev = window.__renderDev;
      dev.effect('sparkle', 19, 33);
      dev.effect('dust', 22, 33);
      dev.effect('rise', 25, 33);
    });
    await page.waitForTimeout(120);
  }
  await page.screenshot({ path: shotPath(size, shot.name, scene) });
}

/** Frame times in milliseconds for a view: issuing the drawing only, and with each frame carried out. */
async function measure(page, shot) {
  await arrange(page, { at: shot.at, zoom: shot.zoom });
  return page.evaluate(async () => {
    const dev = window.__renderDev;
    await dev.measure(20, true);
    return { issued: await dev.measure(240, false), finished: await dev.measure(240, true) };
  });
}

/** One frame caught in the middle of a zoom, when cached drawings are shown stretched. */
async function takeMidZoom(page, size) {
  await arrange(page, { at: [16, 36], zoom: 1 });
  const url = await page.evaluate(() => window.__renderDev.midZoom(1.31));
  await writeFile(resolve(OUT, `${size.name}-mid-zoom.png`), Buffer.from(url.split(',')[1], 'base64'));
}

/** Taps the middle of the granary and checks that the page picked the granary. */
async function checkPicking(page, size, problems) {
  const want = await page.evaluate(() => {
    const dev = window.__renderDev;
    const granary = dev.state.buildings.find((b) => b.type === 'granary');
    dev.look(granary.x, granary.y, 1.3);
    const at = dev.renderer.screenOf(granary.x + 1, granary.y + 1);
    return { id: granary.id, x: at.x, y: at.y };
  });
  await page.touchscreen.tap(want.x, want.y);
  const got = await page.evaluate(() => window.__renderDev.options.selectedId);
  if (got !== want.id) problems.push(`${size.name}: a tap on the granary picked ${got}, not ${want.id}`);
  await page.evaluate(() => window.__renderDev.select(0));
}

/** Opens the test scene in a window of the given size; `query` chooses the state of the valley. */
async function openPage(browser, size, scale, query, problems) {
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: scale,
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
  await page.goto(query ? `${pageUrl()}?${query}` : pageUrl());
  await page.waitForFunction(() => window.__renderDev?.ready === true);
  return { context, page };
}

/** The pictures (and, on a full run, the frame times) for one size of window. */
async function runSize(browser, size, opts, problems) {
  const { context, page } = await openPage(browser, size, 2, opts.scene, problems);
  const wanted = SHOTS.filter((shot) => !opts.only || opts.only.includes(shot.name));
  if (opts.look) {
    await arrange(page, { ...opts.look, lens: opts.lens });
    await page.screenshot({ path: shotPath(size, 'look', opts.scene) });
  } else if (!opts.timesOnly) {
    for (const shot of wanted) await takeShot(page, size, shot, opts.scene);
  }
  const full = !opts.only && !opts.look;
  if (full && !opts.timesOnly) {
    await takeMidZoom(page, size);
    await checkPicking(page, size, problems);
  }
  const times = {};
  if (full) {
    for (const shot of SHOTS.filter((sh) => TIMED.includes(sh.name)))
      times[shot.name] = await measure(page, shot);
  }
  await context.close();
  return times;
}

// ---------------------------------------------------------------- the land

/**
 * The tile to centre a close picture on: a tile of the west bank's landward slope about two thirds of
 * the way down the map, clear of the first settlement's mound, so that the picture holds the river, the
 * bank, the step down and the basin behind it.
 */
function bankEdge(page) {
  return page.evaluate(() => {
    const map = window.__renderDev.state.map;
    const slope = (x, y) => {
      const i = y * map.w + x;
      return map.terrain[i] === 2 && map.elev[i] >= 61 && map.elev[i] < 69;
    };
    for (let step = 0; step < map.h; step++) {
      const y = Math.round(map.h * 0.68) + (step % 2 ? -1 : 1) * Math.ceil(step / 2);
      if (y < 0 || y >= map.h) continue;
      let river = 0;
      while (river < map.w && map.terrain[y * map.w + river] !== 0) river++;
      for (let x = river - 1; x >= 0 && x > river - 12; x--) if (slope(x, y)) return [x - 1, y];
    }
    return [map.w / 2, map.h / 2];
  });
}

/** The pictures of one valley: every state whole and close up, and the flood lens over the growing season. */
async function shootLand(browser, land, problems) {
  for (const state of LAND_STATES) {
    const query = `land=${land}&season=${state.season}&bare=1`;
    // The window is sized once the map's own size is known: the first page only reads it.
    const probe = await openPage(browser, { name: land, width: 400, height: 400 }, 1, query, problems);
    const dims = await probe.page.evaluate(() => {
      const map = window.__renderDev.state.map;
      return [map.w, map.h];
    });
    await probe.context.close();
    const size = { name: land, width: dims[0] * LAND_TILE, height: dims[1] * LAND_TILE };
    const { context, page } = await openPage(browser, size, 1, query, problems);
    const whole = { at: [dims[0] / 2, dims[1] / 2], zoom: LAND_TILE / 32 };
    await arrange(page, whole);
    await page.screenshot({ path: resolve(OUT, `land-${land}-${state.name}-whole.png`) });
    if (state.season === 'growing') {
      for (const level of LAND_LENS_LEVELS) {
        await arrange(page, { ...whole, lens: ['flood', level] });
        await page.screenshot({ path: resolve(OUT, `land-${land}-lens-${level}.png`) });
      }
    }
    await arrange(page, { at: await bankEdge(page), zoom: LAND_CLOSE.zoom });
    const clip = {
      x: Math.max(0, Math.round((size.width - LAND_CLOSE.width) / 2)),
      y: Math.max(0, Math.round((size.height - LAND_CLOSE.height) / 2)),
      width: Math.min(size.width, LAND_CLOSE.width),
      height: Math.min(size.height, LAND_CLOSE.height),
    };
    await page.screenshot({ path: resolve(OUT, `land-${land}-${state.name}-close.png`), clip });
    await context.close();
    console.log(`land-${land}-${state.name}`);
  }
}

// ---------------------------------------------------------------- pictures for the project page

/** One panel as PNG bytes: its own window, the page stripped of its buttons, the view arranged. */
async function shootPanel(browser, panel, shrink, problems) {
  const size = { name: 'media', width: Math.round(panel.w * shrink), height: Math.round(panel.h * shrink) };
  const { context, page } = await openPage(browser, size, 1, `${panel.scene}&bare=1`, problems);
  const zoom = (panel.tile * shrink) / 32;
  await arrange(page, { at: panel.at, zoom, lens: panel.lens });
  const png = await page.screenshot();
  await context.close();
  return { png, width: size.width, height: size.height };
}

/** Sets panels side by side with a narrow dark gap between them and returns the PNG bytes. */
async function joinPanels(browser, panels) {
  if (panels.length === 1) return panels[0].png;
  const gap = 6;
  const width = panels.reduce((sum, p) => sum + p.width, 0) + gap * (panels.length - 1);
  const height = Math.max(...panels.map((p) => p.height));
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const urls = panels.map((p) => `data:image/png;base64,${p.png.toString('base64')}`);
  await page.setContent(
    `<body style="margin:0;background:#241b14;display:flex;gap:${gap}px">${urls
      .map((url) => `<img src="${url}" style="display:block">`)
      .join('')}</body>`,
  );
  await page.waitForFunction(() => [...document.images].every((img) => img.complete));
  const png = await page.screenshot();
  await context.close();
  return png;
}

/** Makes one picture for the project page, a little smaller each time until it is light enough. */
async function makeMedia(browser, shot, problems) {
  for (let shrink = 1; shrink > 0.5; shrink -= 0.08) {
    const panels = [];
    for (const panel of shot.panels) panels.push(await shootPanel(browser, panel, shrink, problems));
    const png = await joinPanels(browser, panels);
    if (png.length > MEDIA_BYTES_MAX) continue;
    await writeFile(resolve(MEDIA, `${shot.name}.png`), png);
    const width = panels.reduce((sum, p) => sum + p.width, 0) + 6 * (panels.length - 1);
    const height = Math.max(...panels.map((p) => p.height));
    if (Math.max(width, height) > MEDIA_LONG_SIDE) problems.push(`${shot.name} is ${width} by ${height}`);
    console.log(`${shot.name}.png  ${width} by ${height}  ${Math.round(png.length / 1024)} KB`);
    return;
  }
  problems.push(`${shot.name} could not be made lighter than ${MEDIA_BYTES_MAX} bytes`);
}

// ---------------------------------------------------------------- the run

/** Reads the command line (see the head of this file). */
function readArgs(argv) {
  const opts = {
    only: null,
    sizes: SIZES,
    scene: '',
    look: null,
    lens: undefined,
    timesOnly: false,
    media: false,
    land: null,
    landOnly: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => argv[++i] ?? '';
    if (arg === '--only') opts.only = value().split(',');
    else if (arg === '--size') {
      const name = value();
      opts.sizes = SIZES.filter((size) => size.name === name);
    } else if (arg === '--scene') opts.scene = value().split(',').join('&');
    else if (arg === '--lens')
      opts.lens = value()
        .split(',')
        .map((v) => (Number.isNaN(Number(v)) ? v : Number(v)));
    else if (arg === '--times') opts.timesOnly = true;
    else if (/^\d+$/.test(arg)) port = Number(arg);
    else if (arg === '--port') port = Number(value()) || PORT_DEFAULT;
    else if (arg === '--land') {
      // A list of valleys may follow; without one, all of them are drawn.
      const next = argv[i + 1] ?? '';
      const names = next.split(',').filter((name) => LANDS.includes(name));
      if (names.length > 0) i++;
      opts.land = names.length > 0 ? names : LANDS;
      opts.landOnly = true;
    } else if (arg === '--media') opts.media = true;
    else if (arg === '--look') {
      const [x, y, zoom] = value().split(',').map(Number);
      opts.look = { at: [x, y], zoom };
    } else throw new Error(`Unknown argument: ${arg}`);
  }
  return opts;
}

function printTimes(times) {
  for (const [size, views] of Object.entries(times)) {
    for (const [view, t] of Object.entries(views)) {
      const f = (v) => v.toFixed(2).padStart(6);
      const row = (t2) => `mean ${f(t2.mean)}  p95 ${f(t2.p95)}  worst ${f(t2.worst)}`;
      console.log(
        `${size.padEnd(9)} ${view.padEnd(10)} issued: ${row(t.issued)}   finished: ${row(t.finished)}`,
      );
    }
  }
}

async function main() {
  const opts = readArgs(process.argv.slice(2));
  await mkdir(opts.media ? MEDIA : OUT, { recursive: true });
  const server = await serve();
  const problems = [];
  const times = {};
  let browser;
  try {
    browser = await chromium.launch();
    if (opts.media) {
      const wanted = MEDIA_SHOTS.filter((shot) => !opts.only || opts.only.includes(shot.name));
      for (const shot of wanted) await makeMedia(browser, shot, problems);
    } else {
      if (!opts.landOnly) {
        for (const size of opts.sizes) times[size.name] = await runSize(browser, size, opts, problems);
      }
      // A full run draws the land too; a run for some pictures, one view or the frame times does not.
      const plain = !opts.only && !opts.look && !opts.timesOnly && !opts.scene;
      for (const land of opts.land ?? (plain ? LANDS : [])) await shootLand(browser, land, problems);
    }
  } finally {
    await browser?.close();
    stopServer(server);
  }
  if (Object.values(times).some((views) => Object.keys(views).length > 0)) {
    await writeFile(resolve(OUT, 'frame-times.json'), `${JSON.stringify(times, null, 2)}\n`);
    printTimes(times);
  }
  if (problems.length > 0) {
    console.error(`Problems on the page:\n${problems.join('\n')}`);
    process.exitCode = 1;
  }
  console.log(`Pictures are in ${opts.media ? MEDIA : OUT}`);
}

await main();
