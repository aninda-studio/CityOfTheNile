// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes pictures of the map with the photographed buildings on it, and measures how long a frame takes.
// The scene is the renderer's test valley (dev-render.html) with its old quarter filled up: homes, granaries
// and temples stand between buildings of every other kind, so that new pictures and old drawings are seen
// side by side. It is shown in peace, under a great flood and damaged, at three zooms, on a screen with
// two pixels to the point.
//
//   node scripts/dev/shot-pictures.mjs                        every picture, then the frame times
//   node scripts/dev/shot-pictures.mjs --only flood,hurt      some states only (peace, flood, hurt)
//   node scripts/dev/shot-pictures.mjs --zoom 1               one zoom only
//   node scripts/dev/shot-pictures.mjs --look 9,45,2.4        another place: tile x, tile y, zoom
//   node scripts/dev/shot-pictures.mjs --size landscape       the telephone on its side
//   node scripts/dev/shot-pictures.mjs --shots                pictures only
//   node scripts/dev/shot-pictures.mjs --times                frame times only
//   node scripts/dev/shot-pictures.mjs --still                with reduced motion
//   node scripts/dev/shot-pictures.mjs --old                  the old painting, as where there is no WebGL 2
//   node scripts/dev/shot-pictures.mjs --out DIR --port 5300  where the pictures go, and the server's port
//
// It starts a Vite development server of its own and stops it again. The frame times are those of the
// browser drawing in software on this machine, with no graphics chip: good for comparing two versions
// of the code on one machine, and nothing else.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const SIZES = { portrait: { width: 412, height: 915 }, landscape: { width: 915, height: 412 } };

/** The states of the town: the season of the valley, and what is done to the old quarter. */
const STATES = {
  peace: { season: 'growing' },
  flood: { season: 'flood', flooded: true },
  hurt: { season: 'dry', hp: 40 },
};

/** The middle of the old quarter, and the zooms at which it is looked at. */
const TOWN = [8.5, 45];
const ZOOMS = [0.45, 1, 2.4];

function readArguments(argv) {
  const opts = {
    out: resolve(ROOT, 'test-results/pictures'),
    port: 5242,
    states: Object.keys(STATES),
    zooms: ZOOMS,
    at: TOWN,
    size: 'portrait',
    shots: true,
    times: true,
    still: false,
    old: false,
  };
  const next = (i) => {
    if (argv[i + 1] === undefined) throw new Error(`${argv[i]} needs a value.`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i];
    if (name === '--out') opts.out = resolve(next(i++));
    else if (name === '--port') opts.port = Number(next(i++));
    else if (name === '--size') opts.size = next(i++);
    else if (name === '--zoom') opts.zooms = next(i++).split(',').map(Number);
    else if (name === '--still') opts.still = true;
    else if (name === '--old') opts.old = true;
    else if (name === '--times') opts.shots = false;
    else if (name === '--shots') opts.times = false;
    else if (name === '--only') opts.states = next(i++).split(',');
    else if (name === '--look') {
      const [x, y, zoom] = next(i++).split(',').map(Number);
      opts.at = [x, y];
      opts.zooms = [zoom];
      opts.times = false;
    } else throw new Error(`Unknown argument: ${name}`);
  }
  if (!SIZES[opts.size]) throw new Error(`Unknown size: ${opts.size}`);
  for (const state of opts.states) if (!STATES[state]) throw new Error(`Unknown state: ${state}`);
  return opts;
}

// ---------------------------------------------------------------- the server

function startServer(port, extra = []) {
  // A group of its own, so that the whole of it can be stopped.
  const child = spawn('npx', ['vite', '--port', String(port), '--strictPort', ...extra], {
    cwd: ROOT,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (d) => {
      log += d;
    });
  }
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

/** True once the page is being served, false if the server stopped instead. */
async function answers(server, url) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) return false;
    const ok = await fetch(url).then(
      (r) => r.ok,
      () => false,
    );
    if (ok) return true;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`The server did not answer within a minute:\n${server.log()}`);
}

/** Vite will not start beside another server of the same checkout without the flag it names itself. */
async function serve(port, url) {
  for (const extra of [[], ['--bypass-lock']]) {
    const server = startServer(port, extra);
    if (await answers(server, url)) return server;
    if (!server.log().includes('--bypass-lock'))
      throw new Error(`The server stopped early:\n${server.log()}`);
  }
  throw new Error('The server would not start beside the one that is running.');
}

/** In place of Vite's client, which reloads the page whenever somebody saves a file. */
const QUIET_CLIENT = `
const hot = { accept() {}, dispose() {}, prune() {}, on() {}, off() {}, invalidate() {}, send() {}, data: {} };
export const createHotContext = () => hot;
export const updateStyle = () => {};
export const removeStyle = () => {};
export const injectQuery = (url) => url;
export class ErrorOverlay {}
`;

// ---------------------------------------------------------------- in the page

/**
 * Lays the old quarter out anew and puts it into a state. Runs in the page. Homes that have a photograph
 * now (rank 2, first variant), granaries and temples stand among buildings of other kinds.
 */
function arrangeTown({ hp, flooded }) {
  const { state } = window.__renderDev;
  const { map } = state;
  const quarter = { x0: 2, y0: 28, x1: 15, y1: 60 };
  const inQuarter = (b) => b.x >= quarter.x0 && b.x < quarter.x1 && b.y >= quarter.y0 && b.y < quarter.y1;
  const models = new Map();
  for (const b of state.buildings) if (b.built >= 1 || !models.has(b.type)) models.set(b.type, b);
  for (const b of state.buildings) if (inQuarter(b)) mark(b, 0);
  state.buildings = state.buildings.filter((b) => !inQuarter(b));

  function mark(b, id) {
    for (let y = b.y; y < b.y + b.h; y++) map.bld.fill(id, y * map.w + b.x, y * map.w + b.x + b.w);
  }
  function free(x, y, w, h) {
    if (x + w > quarter.x1 || y + h > quarter.y1) return false;
    for (let ty = y; ty < y + h; ty++) {
      for (let tx = x; tx < x + w; tx++) {
        const i = ty * map.w + tx;
        if (map.bld[i] || map.feature[i] || map.terrain[i] === 0) return false;
      }
    }
    return true;
  }
  const home = { level: 2, variant: 0 };
  const plan = [
    ['temple', {}],
    ['house', home],
    ['granary', {}],
    ['house', home],
    ['bakery', {}],
    ['house', { level: 3, variant: 1 }],
    ['house', home],
    ['granary', { built: 0.6 }],
    ['potter', {}],
    ['house', home],
    ['weaver', {}],
    ['house', { level: 1, variant: 2 }],
    ['shrine', {}],
  ];
  let next = 0;
  for (let y = quarter.y0; y < quarter.y1; y++) {
    for (let x = quarter.x0; x < quarter.x1; x++) {
      // A few tiles stay open, as yards and lanes.
      if ((x * 7 + y * 3) % 10 === 0) continue;
      for (let k = 0; k < plan.length; k++) {
        const [type, patch] = plan[(next + k) % plan.length];
        const like = models.get(type);
        if (!like || !free(x, y, like.w, like.h)) continue;
        const b = { ...like, built: 1, hp: 100, active: true, ...patch, id: state.nextId++, x, y };
        if (b.built < 1) b.active = false;
        else if (hp !== undefined) b.hp = hp;
        state.buildings.push(b);
        mark(b, b.id);
        next = (next + k + 1) % plan.length;
        break;
      }
    }
  }
  if (flooded) {
    // A great flood: all but the west side of the quarter goes under.
    for (let y = quarter.y0; y < quarter.y1; y++) map.water.fill(1, y * map.w + 7, y * map.w + 24);
  }
  map.rev++;
  map.waterRev++;
}

/**
 * Milliseconds for a painted frame, carried out to its last pixel by reading one pixel back, and the part
 * of them that is the page's own work: what is left for the page to do where a graphics chip does the
 * rest. Once with the camera at rest (water, people and smoke move on), once with the map being pushed.
 */
async function timeFrames(n) {
  const { renderer, state, ctx, options } = window.__renderDev;
  const probe = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const pixel = new Uint8Array(4);
  const finish = () => {
    for (const c of document.querySelectorAll('canvas')) {
      if (c.classList.contains('map-scene')) {
        const gl = c.getContext('webgl2');
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      } else {
        probe.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1);
        probe.getImageData(0, 0, 1, 1);
      }
    }
  };
  const run = async (before) => {
    const times = [];
    const own = [];
    for (let i = 0; i < n; i++) {
      // At rest the scene is painted about thirty times a second: only frames it paints are timed.
      await new Promise((done) => setTimeout(done, 34));
      before(i);
      options.timeMs += 40;
      const start = performance.now();
      renderer.render(state, ctx, options);
      own.push(performance.now() - start);
      finish();
      times.push(performance.now() - start);
    }
    const at = (list, share) => {
      list.sort((a, b) => a - b);
      return Math.round((list[Math.floor((list.length - 1) * share)] ?? 0) * 10) / 10;
    };
    return { median: at(times, 0.5), p95: at(times, 0.95), own: at(own, 0.5) };
  };
  await run(() => {});
  const still = await run(() => {});
  const moving = await run((i) => renderer.panBy(i % 40 < 20 ? 6 : -6, i % 40 < 20 ? 4 : -4));
  return { still, moving };
}

/** Lets the pictures arrive and the ground be painted. */
async function settle(page) {
  await page.waitForTimeout(300);
  await page.waitForFunction(() => {
    const s = window.__renderDev.renderer.stats;
    return s.chunksPending === 0 && !s.picturesPending;
  });
  await page.waitForTimeout(400);
}

// ---------------------------------------------------------------- one state of the town

async function openTown(browser, opts, state, problems) {
  const context = await browser.newContext({
    viewport: SIZES[opts.size],
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  page.on('pageerror', (err) => problems.push(`${state}: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`${state}: ${msg.text()}`);
  });
  await page.route('**/@vite/client', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: QUIET_CLIENT }),
  );
  if (opts.old) {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        return kind === 'webgl2' || kind === 'webgl' ? null : real.call(this, kind, ...rest);
      };
    });
  }
  await page.goto(`http://localhost:${opts.port}/dev-render.html?bare=1&season=${STATES[state].season}`);
  await page.waitForFunction(() => window.__renderDev?.ready === true);
  await page.evaluate(arrangeTown, STATES[state]);
  if (opts.still) await page.evaluate(() => window.__renderDev.reducedMotion(true));
  return { context, page };
}

const look = (page, at, zoom) =>
  page.evaluate(([x, y, z]) => window.__renderDev.look(x, y, z), [at[0], at[1], zoom]);

async function main() {
  const opts = readArguments(process.argv.slice(2));
  await mkdir(opts.out, { recursive: true });
  const problems = [];
  const times = {};
  const server = await serve(opts.port, `http://localhost:${opts.port}/dev-render.html`);
  let browser = null;
  try {
    browser = await chromium.launch();
    for (const state of opts.states) {
      const { context, page } = await openTown(browser, opts, state, problems);
      for (const zoom of opts.zooms) {
        await look(page, opts.at, zoom);
        await settle(page);
        const name = `${state}-${zoom}${opts.size === 'portrait' ? '' : `-${opts.size}`}`;
        if (opts.shots) await page.screenshot({ path: resolve(opts.out, `${name}.png`) });
        if (opts.times) times[name] = await page.evaluate(timeFrames, 40);
      }
      await context.close();
    }
  } finally {
    await browser?.close();
    stopServer(server);
  }
  if (opts.times) {
    await writeFile(resolve(opts.out, 'frame-times.json'), `${JSON.stringify(times, null, 2)}\n`);
    console.log('Milliseconds for one painted frame, drawn in software without a graphics chip:');
    const say = (t) => `${t.median} (95%: ${t.p95}; the page's own work: ${t.own})`;
    for (const [name, t] of Object.entries(times)) {
      console.log(`  ${name.padEnd(12)} at rest ${say(t.still)}, moving ${say(t.moving)}`);
    }
  }
  if (opts.shots) console.log(`Pictures are in ${opts.out}`);
  for (const p of new Set(problems)) console.error(`Problem: ${p}`);
  if (problems.length > 0) process.exitCode = 1;
}

await main();
