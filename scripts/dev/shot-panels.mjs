// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes screenshots of the panels of the play screen, the decision card and the flood report on a
// game some years in, at phone sizes, for looking at: is everything readable, aligned, uncrowded and
// within reach of a thumb?
//
//   node scripts/dev/shot-panels.mjs                     every picture at every size
//   node scripts/dev/shot-panels.mjs --size small        one size only (small, portrait, landscape, long)
//   node scripts/dev/shot-panels.mjs --only labour,trade some pictures only
//   node scripts/dev/shot-panels.mjs --years 3           how long the settlement has stood (5 if left out)
//
// The size "long" is not a phone: it is a very tall screen of a small phone's width, on which a
// panel shows from top to bottom in one picture. It is taken only when asked for by name.
//
// The script starts the Vite development server itself (port 5189), opens the app with `?hooks=1`,
// starts free building, lets the steward (src/bots) play some years, adds what the panels have to
// show (a dock, an expedition office, orders, a request, a decision), writes PNGs to
// test-results/panels/ and stops the server again. Nothing here is part of the shipped app.
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'test-results/panels');
const PORT = 5189;
const PAGE = `http://localhost:${PORT}/index.html?hooks=1`;

const SIZES = [
  { name: 'small', width: 360, height: 740 },
  { name: 'portrait', width: 412, height: 915 },
  { name: 'landscape', width: 915, height: 412 },
  { name: 'long', width: 360, height: 2800, onlyByName: true },
];

/** The pictures taken with the phone on its side: three are enough to judge the side sheet. */
const LANDSCAPE_SHOTS = ['labour', 'trade', 'card'];

function option(name) {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? (process.argv[at + 1] ?? '') : null;
}

const ONLY = option('only')?.split(',') ?? null;
const SIZE = option('size');
const YEARS = Number(option('years') ?? 5);

// ---------------------------------------------------------------- the development server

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

/** Stops the server this script started, and no other. */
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

// ---------------------------------------------------------------- a game some years in

/** From the title to the play screen: free building if the title offers it, else the first mission. */
async function startMission(page) {
  await page.goto(PAGE);
  const mission = page.locator('[data-mission]').first();
  const missions = page.locator('[data-act="missions"]');
  await mission.or(missions).first().waitFor();
  if (!(await mission.isVisible())) await missions.tap();
  await mission.tap();
  const start = page.locator('[data-act="start"]');
  const play = page.locator('[data-screen="play"]');
  await play.or(start).first().waitFor();
  if (!(await play.isVisible())) await start.tap();
  await play.waitFor();
  await settle(page, 600);
}

/**
 * Lets the steward play for so many years, then adds what it may not have built and what no steward
 * does: a dock and an expedition office, two standing orders, some knowledge, a request. Runs in the
 * page, on the modules the app itself has loaded. Returns a few words on what came of it.
 */
function growTown(page, years) {
  return page.evaluate(async (yearsToPlay) => {
    const { session } = window.__nileApp.services;
    const { fastForward } = await import('/src/app/session.ts');
    const s = session.state();
    const notes = [];
    let steward = null;
    try {
      steward = (await import('/src/bots/steward.ts')).createSteward();
    } catch (error) {
      notes.push(`no steward: ${error.message}`);
    }
    const answerCards = () => {
      while (s.events.cards.length > 0) {
        const uid = s.events.cards[0].uid;
        const done = [0, 1, 2].some((option) => session.command({ t: 'card', uid, option }).ok);
        if (!done) break;
      }
    };
    const days = Math.round(yearsToPlay * 365);
    for (let d = 0; d < days && s.outcome !== 'lost'; d++) {
      if (steward) {
        try {
          for (const cmd of steward.step(s, session.ctx())) session.command(cmd);
        } catch (error) {
          notes.push(`the steward stopped on day ${s.day}: ${error.message}`);
          steward = null;
        }
      }
      answerCards();
      fastForward(session, 1);
    }

    // A building the panels need, on the first spot near the town that takes it.
    const place = (b) => {
      if (s.buildings.some((x) => x.type === b)) return true;
      const town = s.buildings.find((x) => x.type === 'townCentre') ?? s.buildings[0];
      for (let r = 1; r < 40; r++) {
        for (let y = town.y - r; y <= town.y + r; y++) {
          for (let x = town.x - r; x <= town.x + r; x++) {
            if (Math.max(Math.abs(x - town.x), Math.abs(y - town.y)) !== r) continue;
            if (session.command({ t: 'place', b, x, y }).ok) return true;
          }
        }
      }
      notes.push(`no place for ${b}`);
      return false;
    };
    s.stock.mudbrick += 200;
    s.stock.wood += 120;
    s.stock.reeds += 120;
    for (const b of ['dock', 'expeditionOffice', 'shrine', 'scribes', 'nilometer']) place(b);
    for (let d = 0; d < 80; d++) {
      answerCards();
      fastForward(session, 1);
    }
    answerCards();

    session.command({ t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 200 });
    session.command({ t: 'order', partner: 'delta', good: 'wood', mode: 'import', amount: 30 });
    s.knowledge.points = Math.max(s.knowledge.points, 70);
    s.stock.rations = Math.max(s.stock.rations, 80);
    s.events.requests.push({ id: 'residenceGrain', good: 'grain', n: 120, dueDay: s.day + 46, state: 'open' });
    session.command({ t: 'callUp', mode: s.labour.callUp });
    return {
      notes,
      year: Math.floor(s.day / 365) + 1,
      people: Math.floor(s.people),
      buildings: s.buildings.length,
      dock: s.buildings.some((b) => b.type === 'dock' && b.built >= 1),
      office: s.buildings.some((b) => b.type === 'expeditionOffice' && b.built >= 1),
    };
  }, years);
}

/** Puts a decision before the player: a trader's offer, one answer of which the credit cannot pay. */
function raiseCard(page) {
  return page.evaluate(() => {
    const { session } = window.__nileApp.services;
    const s = session.state();
    s.trade.deben = 20;
    s.stock.grain = Math.max(s.stock.grain, 80);
    s.events.cards.push({ uid: s.events.nextUid++, id: 'copperTrader', day: s.day });
    session.command({ t: 'callUp', mode: s.labour.callUp });
  });
}

/** Runs the days on until the next flood report comes; the play screen then shows it of itself. */
function runToFloodReport(page) {
  return page.evaluate(async () => {
    const { session } = window.__nileApp.services;
    const { fastForward } = await import('/src/app/session.ts');
    const s = session.state();
    const before = s.flood.lastReport?.year ?? 0;
    for (let d = 0; d < 400 && (s.flood.lastReport?.year ?? 0) === before; d++) {
      while (s.events.cards.length > 0) {
        const uid = s.events.cards[0].uid;
        if (![0, 1, 2].some((option) => session.command({ t: 'card', uid, option }).ok)) break;
      }
      fastForward(session, 1);
    }
  });
}

/** Closes whatever sheet is open. */
async function clear(page) {
  for (let i = 0; i < 3; i++) {
    const open = await page.evaluate(() => !!document.querySelector('.sheet:not([data-sheet="decision"])'));
    if (!open) return;
    await page.evaluate(() => window.__nile.onBack());
    await settle(page, 200);
  }
}

const more = async (page, panel) => {
  await page.locator('[data-point="more"]').tap();
  await page.locator(`[data-panel="${panel}"]`).tap();
};

/** Moves the body of the open sheet so that the element sits near its top. */
async function scrollTo(page, selector) {
  await page.evaluate((sel) => {
    const body = document.querySelector('.sheet-body');
    const target = body?.querySelector(sel);
    if (body && target) body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
  }, selector);
}

/**
 * The pictures, in the order they are taken. Each opens a sheet; an entry of `then` takes a second
 * picture after scrolling to a part further down, since a panel is longer than a phone.
 */
const SHOTS = {
  calendar: { open: (page) => page.locator('[data-point="chip.season"]').tap(), then: '.p-floods' },
  labour: { open: (page) => page.locator('[data-point="chip.people"]').tap(), then: '[data-call-up]' },
  stores: { open: (page) => page.locator('[data-point="chip.food"]').tap(), then: '[data-store="goods"]' },
  maat: { open: (page) => page.locator('[data-point="chip.maat"]').tap(), then: '[data-act="festival"]' },
  knowledge: { open: (page) => more(page, 'knowledge'), then: '[data-discovery]:nth-child(3)' },
  trade: { open: (page) => more(page, 'trade'), then: '[data-expedition]' },
  goals: { open: (page) => page.locator('[data-point="chip.goals"]').tap() },
  log: { open: (page) => more(page, 'log') },
  card: {
    open: raiseCard,
    // The card is answered by touch, as a player answers it; that also clears it away.
    after: (page) => page.locator('[data-option]:not([disabled])').last().tap(),
  },
  flood: { open: runToFloodReport },
};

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
  await startMission(page);
  const town = await growTown(page, YEARS);
  console.log(`${size.name}: ${JSON.stringify(town)}`);
  await settle(page, 600);

  const shoot = (name) => page.screenshot({ path: resolve(OUT, `${size.name}-${name}.png`) });
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    if (!ONLY && size.name === 'landscape' && !LANDSCAPE_SHOTS.includes(name)) continue;
    try {
      await shot.open(page);
      await settle(page, 500);
      await shoot(name);
      if (shot.then && size.name !== 'long') {
        await scrollTo(page, shot.then);
        await settle(page, 250);
        await shoot(`${name}-2`);
      }
      if (shot.after) await shot.after(page);
    } catch (error) {
      problems.push(`${size.name}: ${name}: ${error.message.split('\n')[0]}`);
    }
    await clear(page);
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
      if (SIZE ? SIZE !== size.name : size.onlyByName) continue;
      await runSize(browser, size, problems);
      console.log(`${size.name}: done`);
    }
  } catch (error) {
    // What the page itself complained of usually explains a picture that could not be taken.
    problems.push(String(error.message).split('\n')[0]);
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
