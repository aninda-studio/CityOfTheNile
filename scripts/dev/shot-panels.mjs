// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes screenshots of the panels of the play screen, the decision card and the flood report on a
// game some years in, at phone sizes, for looking at: is everything readable, aligned, uncrowded and
// within reach of a thumb?
//
//   node scripts/dev/shot-panels.mjs                     every picture at every size
//   node scripts/dev/shot-panels.mjs 5300                the same, with the server on port 5300
//   node scripts/dev/shot-panels.mjs --size small        one size only (small, portrait, landscape, long)
//   node scripts/dev/shot-panels.mjs --only labour,trade some pictures only
//   node scripts/dev/shot-panels.mjs --years 5           how long the settlement has stood (3 if left out)
//   node scripts/dev/shot-panels.mjs --out /tmp/shots    where the pictures go
//
// The size "long" is not a phone: it is a very tall screen of a small phone's width, on which a
// panel shows from top to bottom in one picture. It is taken only when asked for by name.
//
// The script starts the Vite development server itself (port 5189 unless told otherwise), opens the
// app with `?hooks=1`, starts the development mission by its id, lets the steward (src/bots) play
// some years, adds what the panels have to show (a dock, an expedition office, orders, a request, a
// decision), writes PNGs to test-results/panels/ and stops the server again. A panel with history
// notes gets a picture with the first of them opened ("-note"). Nothing here is part of the shipped app.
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
  { name: 'long', width: 360, height: 2800, onlyByName: true },
];

/** The pictures taken with the phone on its side: a few are enough to judge the side sheet. */
const LANDSCAPE_SHOTS = ['labour', 'trade', 'stores', 'card'];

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
const YEARS = Number(option('years') ?? 3);
const OUT = resolve(ROOT, option('out') ?? 'test-results/panels');
const PORT = Number(option('port') ?? barePort() ?? 5189);
const PAGE = `http://localhost:${PORT}/index.html?hooks=1`;
/** The mission the pictures are taken in: the development mission, a fixture no menu shows. */
const MISSION = 'dev';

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

/**
 * From the title to the play screen of the development mission, started by its id through the
 * page's hook as the briefing's Start button would: no picture depends on what the campaign holds.
 */
async function startMission(page) {
  await page.goto(PAGE);
  await page.locator('[data-screen="title"]').waitFor();
  const refusal = await page.evaluate((id) => window.__nileApp.start(id, 'standard'), MISSION);
  if (refusal) throw new Error(`The mission "${MISSION}" did not start: ${refusal}`);
  await page.locator('[data-screen="play"]').waitFor();
  await settle(page, 600);
}

/**
 * Lets the settlement grow for so many years, then adds what the panels have to show and what no
 * player script does: a dock and an expedition office, two standing orders, some knowledge, a
 * request. The steward (src/bots) plays if it can; if it cannot, a plain keeper puts up homes, food
 * and the usual buildings on the first ground that takes them, which is enough for a picture.
 * Runs in the page, on the modules the app itself has loaded. Returns a few words on what came of it.
 */
function growTown(page, years) {
  return page.evaluate(async (yearsToPlay) => {
    const { session } = window.__nileApp.services;
    const { fastForward } = await import('/src/app/session.ts');
    const s = session.state();
    const notes = [];

    // Tiles in rings round the town centre, nearest first, until `visit` says it has enough.
    const ring = (visit) => {
      const c = s.buildings.find((x) => x.type === 'townCentre') ?? s.buildings[0];
      for (let r = 1; r < 45; r++) {
        for (let y = c.y - r; y <= c.y + r; y++) {
          for (let x = c.x - r; x <= c.x + r; x++) {
            if (Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) !== r) continue;
            if (x < 0 || y < 0 || x >= s.map.w || y >= s.map.h) continue;
            if (visit(x, y)) return true;
          }
        }
      }
      return false;
    };
    const build = (b, n = 1) => {
      let left = n;
      ring((x, y) => {
        if (session.command({ t: 'place', b, x, y }).ok) left -= 1;
        return left <= 0;
      });
      if (left > 0) notes.push(`no place for ${b}`);
    };
    const ensure = (b) => {
      if (!s.buildings.some((x) => x.type === b)) build(b);
    };
    const sow = (n) => {
      const tiles = [];
      ring((x, y) => {
        const tile = y * s.map.w + x;
        if (s.map.crop[tile] === 0 && session.check({ t: 'paint', tool: 'grain', tiles: [tile] }).ok)
          tiles.push(tile);
        return tiles.length >= n;
      });
      if (tiles.length > 0) session.command({ t: 'paint', tool: 'grain', tiles });
    };
    const supply = () => {
      s.stock.mudbrick += 120;
      s.stock.wood += 60;
      s.stock.reeds += 120;
    };
    const LATER = [
      'storehouse',
      'reedCutter',
      'brickyard',
      'market',
      'shrine',
      'potter',
      'scribes',
      'cemetery',
    ];
    const keep = (d) => {
      if (d === 0) {
        supply();
        build('house', 6);
        build('fishery', 2);
        build('garden', 1);
        ensure('granary');
        ensure('well');
        sow(60);
      } else if (d % 120 === 0) {
        supply();
        build('house', 2);
        ensure(LATER[(d / 120 - 1) % LATER.length]);
        if (d % 360 === 0) {
          build('fishery', 1);
          sow(30);
        }
      }
    };
    const answerCards = () => {
      while (s.events.cards.length > 0) {
        const uid = s.events.cards[0].uid;
        if (![0, 1, 2].some((option) => session.command({ t: 'card', uid, option }).ok)) break;
      }
    };

    let steward = null;
    try {
      steward = (await import('/src/bots/steward.ts')).createSteward();
    } catch (error) {
      notes.push(`no steward: ${error.message}`);
    }
    let kept = -1;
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
      if (!steward) {
        kept += 1;
        keep(kept);
      }
      answerCards();
      fastForward(session, 1);
    }

    supply();
    // Two discoveries are learnt, so that the knowledge panel shows what is known beside what is not.
    s.knowledge.points = Math.max(s.knowledge.points, 110);
    session.command({ t: 'research', d: 'nilometer' });
    session.command({ t: 'research', d: 'recordKeeping' });
    for (const b of ['dock', 'shrine', 'scribes', 'nilometer']) ensure(b);
    for (let d = 0; d < 80 && s.outcome !== 'lost'; d++) {
      answerCards();
      fastForward(session, 1);
    }
    answerCards();

    session.command({ t: 'order', partner: 'abu', good: 'grain', mode: 'export', amount: 200 });
    session.command({ t: 'order', partner: 'delta', good: 'wood', mode: 'import', amount: 30 });
    s.knowledge.points = Math.max(s.knowledge.points, 34);
    s.stock.rations = Math.max(s.stock.rations, 80);
    s.events.requests.push({
      id: 'residenceGrain',
      good: 'grain',
      n: 120,
      dueDay: s.day + 46,
      state: 'open',
    });
    // Any command makes the session tell the screen that the game has changed.
    session.command({ t: 'callUp', mode: s.labour.callUp });
    return {
      notes,
      outcome: s.outcome,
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

/**
 * An expedition office needs the standing of a town, which takes longer than this script plays. So
 * that the expeditions can be seen with their buttons, the last picture is taken with the shrine
 * or another spare building renamed an expedition office in the game's state. No day is played after it: the game is thrown
 * away with the page.
 */
function giveOffice() {
  const { session } = window.__nileApp.services;
  const s = session.state();
  if (!s.buildings.some((b) => b.type === 'expeditionOffice')) {
    const spare = ['shrine', 'cemetery', 'market', 'potter', 'brickyard', 'reedCutter', 'storehouse'];
    const stand = s.buildings.find((b) => spare.includes(b.type) && b.built >= 1);
    if (stand) stand.type = 'expeditionOffice';
  }
  s.stock.rations = Math.max(s.stock.rations, 70);
  session.command({ t: 'callUp', mode: s.labour.callUp });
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
    if (body && target)
      body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
  }, selector);
}

/**
 * Opens the first history note of the open sheet, brings it to the top and takes its picture: does
 * the note leave the thing it explains on the screen?
 */
async function shootNote(page, shoot) {
  // A good of the stores panel unfolds its note at a tap on its name; the other notes have a button.
  const button = page
    .locator('.sheet')
    .locator('[data-act="history-note"], [data-act="good-history"]')
    .first();
  if ((await button.count()) === 0) return;
  await page.evaluate(() => {
    document.querySelector('.sheet-body').scrollTop = 0;
  });
  await button.scrollIntoViewIfNeeded();
  await button.tap();
  await settle(page, 250);
  await shoot();
}

/**
 * The pictures, in the order they are taken. Each opens a sheet; an entry of `lower` takes a second
 * picture after scrolling to a part further down, since a panel is longer than a phone.
 */
const SHOTS = {
  calendar: {
    open: (page) => page.locator('[data-point="chip.season"]').tap(),
    lower: '.p-floods',
    note: true,
  },
  labour: { open: (page) => page.locator('[data-point="chip.people"]').tap(), lower: '[data-call-up]' },
  stores: {
    open: (page) => page.locator('[data-point="chip.food"]').tap(),
    lower: '[data-store="goods"]',
    note: true,
  },
  maat: { open: (page) => page.locator('[data-point="chip.maat"]').tap(), lower: '[data-act="festival"]' },
  knowledge: { open: (page) => more(page, 'knowledge'), lower: '[data-discovery]:nth-child(3)', note: true },
  trade: { open: (page) => more(page, 'trade'), lower: '[data-expedition]' },
  goals: { open: (page) => page.locator('[data-point="chip.goals"]').tap() },
  log: { open: (page) => more(page, 'log') },
  card: {
    open: raiseCard,
    // The card is answered by touch, as a player answers it; that also clears it away.
    after: (page) => page.locator('[data-option]:not([disabled])').last().tap(),
  },
  flood: { open: runToFloodReport },
  expeditions: {
    async open(page) {
      await page.evaluate(giveOffice);
      await more(page, 'trade');
      await scrollTo(page, '[data-expedition]');
    },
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
  await startMission(page);
  const town = await growTown(page, YEARS);
  console.log(`${size.name}: ${JSON.stringify(town)}`);
  if (town.outcome === 'lost')
    throw new Error('The settlement did not last: there is nothing to take pictures of.');
  await settle(page, 600);
  // A town that did well has met the mission's goals: the end screen comes up, and play goes on.
  const playOn = page.locator('[data-act="play-on"]');
  if (await playOn.isVisible()) {
    await playOn.tap();
    await settle(page, 400);
  }

  // On the tall screen only the sheet is of interest: the picture is cut to it.
  const shoot = (name) => {
    const path = resolve(OUT, `${size.name}-${name}.png`);
    return size.name === 'long'
      ? page.locator('.sheet').last().screenshot({ path })
      : page.screenshot({ path });
  };
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (ONLY && !ONLY.includes(name)) continue;
    if (!ONLY && size.name === 'landscape' && !LANDSCAPE_SHOTS.includes(name)) continue;
    try {
      await shot.open(page);
      await settle(page, 500);
      await shoot(name);
      if (shot.lower && size.name !== 'long') {
        await scrollTo(page, shot.lower);
        await settle(page, 250);
        await shoot(`${name}-2`);
      }
      if (shot.note && size.name !== 'long') await shootNote(page, () => shoot(`${name}-note`));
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
