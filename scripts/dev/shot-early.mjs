// SPDX-License-Identifier: GPL-3.0-or-later
//
// Pictures of what mission 1 shows in place of later things: the store pit (for the granary) and the
// fishing place (for the fishing wharf). They are for looking at: does each read as what it is at
// the size of a phone, and does the screen say "Store pit", "Fishing place" and "dried mud"?
//
//   node scripts/dev/shot-early.mjs                  every picture
//   node scripts/dev/shot-early.mjs 5300             the same, with the server on port 5300
//   node scripts/dev/shot-early.mjs --only sheets    the two sheets of drawings only
//   node scripts/dev/shot-early.mjs --only app       the pictures of the app only
//   node scripts/dev/shot-early.mjs --years 1.5      how long the test player keeps the village (default 0.9)
//
// The sheets (sheet-32.png, sheet-64.png) show both drawings in every state at 32 and at 64 pixels
// to the tile, enlarged without smoothing so that single pixels can be judged, beside the later
// building each stands for, and their icons. The app pictures show mission 1 itself: the village
// after the test player has kept it for most of a year, the same closer up, the Food sheet with the
// two icons, the cards of the pit and of the fishing place, and the stores. The last picture is the
// Food sheet of the development mission, started straight after mission 1: it must show the brick
// granary and the wharf again, or a kept picture has outlived its mission.
//
// It starts the Vite development server itself (port 5251 unless told otherwise), opens the app with
// `?hooks=1`, writes PNGs to test-results/early/ and stops the server again. Nothing here is part of
// the shipped app.
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'test-results/early');

function option(name) {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? (process.argv[at + 1] ?? '') : null;
}

/** A number standing alone on the command line (not the value of an option) is the server's port. */
function barePort() {
  const args = process.argv.slice(2);
  return args.find((arg, i) => /^\d+$/.test(arg) && !args[i - 1]?.startsWith('--')) ?? null;
}

const ONLY = option('only');
const YEARS = Number(option('years') ?? 0.9);
const PORT = Number(barePort() ?? 5251);
const PAGE = `http://localhost:${PORT}/index.html?hooks=1`;
const PHONE = { width: 412, height: 915 };

/** The sheets: the size of a tile in pixels, and how much the finished sheet is enlarged for looking. */
const SHEETS = [
  { tile: 32, zoom: 3 },
  { tile: 64, zoom: 2 },
];

// ---------------------------------------------------------------- the server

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
 * client that does nothing but put style sheets in place.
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

// ---------------------------------------------------------------- the sheets

/**
 * Draws one sheet in the page, with the art the app itself has loaded, and returns it as a PNG data
 * URL. Rows: the store pit, the granary it stands for, the fishing place, the wharf it stands for.
 * Columns: the states the renderer asks for, then the icon at two sizes.
 */
function drawSheet(page, sheet) {
  return page.evaluate(async ({ tile, zoom }) => {
    const art = await import('/src/art/index.ts');
    const { BUILDINGS } = await import('/src/content/buildings.ts');
    const EARLY = { granary: 'storePit', fishery: 'fishingPlace' };
    const ROWS = [
      { type: 'granary', early: true, label: 'store pit' },
      { type: 'granary', early: false, label: 'granary (later ages)' },
      { type: 'fishery', early: true, label: 'fishing place' },
      { type: 'fishery', early: false, label: 'fishing wharf (later ages)' },
    ];
    const STATES = [
      { label: 'at work', over: {} },
      { label: 'idle', over: { active: false } },
      { label: 'at work, turned', over: { variant: 1 } },
      { label: 'site 25%', over: { built: 0.25, active: false } },
      { label: 'site 75%', over: { built: 0.75, active: false } },
      { label: 'damaged', over: { hp: 40 } },
      { label: 'in flood', over: { flooded: true, active: false } },
    ];
    const ICONS = [40, 56];
    const cellW = 4 * tile;
    const cellH = 4.3 * tile;
    const labelH = 14;
    const left = 8;
    const sheet = document.createElement('canvas');
    sheet.width = left * 2 + (STATES.length + 1) * cellW;
    sheet.height = ROWS.length * (cellH + labelH) + 8;
    const c = sheet.getContext('2d');
    // The ground of a river bank, near enough: the drawings are judged against it, not against white.
    c.fillStyle = '#8f7a56';
    c.fillRect(0, 0, sheet.width, sheet.height);
    c.font = '11px sans-serif';
    c.textBaseline = 'top';
    ROWS.forEach((row, r) => {
      art.showDrawingsOf(row.early ? { drawAs: EARLY } : null);
      const def = BUILDINGS[row.type];
      const top = 4 + r * (cellH + labelH);
      STATES.forEach((state, k) => {
        const sprite = {
          type: row.type,
          w: def.w,
          h: def.h,
          level: 0,
          built: 1,
          stage: 0,
          progress: 1,
          hp: 100,
          variant: 0,
          active: true,
          season: 1,
          ...state.over,
        };
        const x = left + k * cellW + Math.round((cellW - def.w * tile) / 2);
        const y = top + labelH + Math.round(cellH - def.h * tile - tile * 0.3);
        c.save();
        c.translate(x, y);
        art.drawBuilding(c, sprite, tile, 0);
        c.restore();
        c.fillStyle = '#fbf7ea';
        c.fillText(k === 0 ? `${row.label}: ${state.label}` : state.label, left + k * cellW + 2, top);
      });
      let ix = left + STATES.length * cellW + 4;
      for (const px of ICONS) {
        const icon = document.createElement('canvas');
        icon.width = px;
        icon.height = px;
        art.drawIcon(icon.getContext('2d'), row.type, px);
        c.fillStyle = '#efe6cf';
        c.fillRect(ix - 2, top + labelH + 6, px + 4, px + 4);
        c.drawImage(icon, ix, top + labelH + 8);
        ix += px + 10;
      }
      c.fillStyle = '#fbf7ea';
      c.fillText('icons', left + STATES.length * cellW + 4, top);
    });
    art.showDrawingsOf(null);
    const big = document.createElement('canvas');
    big.width = sheet.width * zoom;
    big.height = sheet.height * zoom;
    const b = big.getContext('2d');
    b.imageSmoothingEnabled = false;
    b.drawImage(sheet, 0, 0, big.width, big.height);
    return big.toDataURL('image/png');
  }, sheet);
}

async function sheets(page) {
  for (const sheet of SHEETS) {
    const url = await drawSheet(page, sheet);
    const file = resolve(OUT, `sheet-${sheet.tile}.png`);
    await writeFile(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
}

// ---------------------------------------------------------------- the app

/** Starts a mission by its id through the page's hook, as the briefing's Start button would. */
async function startMission(page, id) {
  const refusal = await page.evaluate((missionId) => window.__nileApp.start(missionId, 'standard'), id);
  if (refusal) throw new Error(`The mission "${id}" did not start: ${refusal}`);
  await page.locator('[data-screen="play"]').waitFor();
}

/**
 * Lets the test player (src/bots) keep the village for so long, so that a store pit and a fishing
 * place stand in it. Runs in the page, on the modules the app itself has loaded. Returns a few words
 * on what came of it.
 */
function growVillage(page, years) {
  return page.evaluate(async (yearsToPlay) => {
    const { session } = window.__nileApp.services;
    const { fastForward } = await import('/src/app/session.ts');
    const steward = (await import('/src/bots/steward.ts')).createSteward();
    const s = session.state();
    const days = Math.round(yearsToPlay * 365);
    for (let d = 0; d < days && s.outcome !== 'lost'; d++) {
      for (const cmd of steward.step(s, session.ctx())) session.command(cmd);
      // A decision holds the clock: take the first answer that can be paid.
      while (s.events.cards.length > 0) {
        const uid = s.events.cards[0].uid;
        if (![0, 1, 2].some((choice) => session.command({ t: 'card', uid, option: choice }).ok)) break;
      }
      fastForward(session, 1);
    }
    const count = (type) => s.buildings.filter((b) => b.type === type && b.built >= 1).length;
    return `${Math.floor(s.people)} people, ${count('granary')} store pits, ${count('fishery')} fishing places, ${s.outcome}`;
  }, years);
}

/** Back to the play screen at rest: the end screen or a flood report may have come up meanwhile. */
async function backToPlay(page) {
  const playOn = page.locator('[data-act="play-on"]');
  if (await playOn.isVisible()) await playOn.tap();
  await page.locator('[data-screen="play"]').waitFor();
  await settle(page, 400);
  const close = page.locator('[data-sheet="flood-report"] .sheet-close');
  if (await close.isVisible()) await close.tap();
}

/** The first finished building of a type, as its top-left tile and its size; null if there is none. */
function findBuilding(page, type) {
  return page.evaluate((wanted) => {
    const s = window.__nileApp.services.session.state();
    const b = s.buildings.find((one) => one.type === wanted && one.built >= 1);
    return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null;
  }, type);
}

/** Brings a tile to the clear part of the map. */
async function show(page, tile) {
  await page.evaluate(([x, y]) => window.__nileApp.map().showTile(x, y), [tile.x, tile.y]);
  await settle(page);
}

/** How much closer the near picture is than the view the play screen opens with. */
const NEAR = 1.8;

/** Brings the map closer (or, below 1, further away) about the middle of the screen. */
async function zoom(page, factor) {
  await page.evaluate(
    ([x, y, k]) => window.__nileApp.map().renderer().zoomAt(x, y, k),
    [PHONE.width / 2, PHONE.height / 2, factor],
  );
  await settle(page);
}

/** A tap on the middle of a building, by touch. `screenOf` answers for the centre of the tile it is given. */
async function tapBuilding(page, b) {
  await show(page, { x: b.x + Math.floor(b.w / 2), y: b.y + Math.floor(b.h / 2) });
  const at = await page.evaluate(
    ([x, y]) => window.__nileApp.map().screenOf(x, y),
    [b.x + (b.w - 1) / 2, b.y + (b.h - 1) / 2],
  );
  await page.touchscreen.tap(at.x, at.y);
  await settle(page, 500);
}

/** Opens the history note on the card that is up, so that the picture shows its words. */
async function openHistory(page) {
  const note = page.locator('.sheet [data-act="history-note"]').first();
  if (await note.isVisible()) await note.tap();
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

async function app(page, problems) {
  const shoot = (name) => page.screenshot({ path: resolve(OUT, `${name}.png`) });
  /** One picture; a control that is not there is a problem to report, not a reason to stop. */
  const picture = async (name, arrange) => {
    try {
      await arrange();
      await settle(page, 500);
      await shoot(name);
    } catch (error) {
      problems.push(`${name}: ${error.message.split('\n')[0]}`);
    }
    await clear(page);
  };

  await startMission(page, 'm1');
  await settle(page, 900);
  await page.locator('[data-speed="0"]').tap();
  console.log(`mission 1 after ${YEARS} years: ${await growVillage(page, YEARS)}`);
  await settle(page, 600);
  await backToPlay(page);

  const pit = await findBuilding(page, 'granary');
  const fishing = await findBuilding(page, 'fishery');
  if (!pit) problems.push('No store pit stands yet: play for longer (--years).');
  if (!fishing) problems.push('No fishing place stands yet: play for longer (--years).');

  await picture('m1-village', async () => {
    if (pit) await show(page, { x: pit.x + 1, y: pit.y + 1 });
  });
  await picture('m1-village-near', async () => {
    await zoom(page, NEAR);
    if (fishing) await show(page, fishing);
    await settle(page, 700);
  });
  await zoom(page, 1 / NEAR);
  await picture('m1-build-food', () => page.locator('[data-point="cat.food"]').tap());
  await picture('m1-card-store-pit', async () => {
    if (pit) await tapBuilding(page, pit);
    await openHistory(page);
  });
  await picture('m1-card-fishing-place', async () => {
    if (fishing) await tapBuilding(page, fishing);
    await openHistory(page);
  });
  await picture('m1-stores', async () => {
    await page.locator('[data-point="chip.food"]').tap();
    await settle(page);
    // The dried mud is among the heavy materials, at the foot of the list.
    await page.evaluate(() => document.querySelector('.sheet-body')?.scrollTo(0, 100_000));
  });

  // Another mission straight after: every kept picture must be that mission's own again.
  await startMission(page, 'dev');
  await settle(page, 900);
  await picture('later-build-food', () => page.locator('[data-point="cat.food"]').tap());
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const problems = [];
  let browser;
  try {
    browser = await chromium.launch();
    const context = await browser.newContext({
      viewport: PHONE,
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(10_000);
    page.on('pageerror', (err) => problems.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') problems.push(msg.text());
    });
    await page.route('**/@vite/client', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: QUIET_CLIENT }),
    );
    await page.goto(PAGE);
    await page.locator('[data-screen="title"]').waitFor();
    if (!ONLY || ONLY === 'sheets') await sheets(page);
    if (!ONLY || ONLY === 'app') await app(page, problems);
    await context.close();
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
