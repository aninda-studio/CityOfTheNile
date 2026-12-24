// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes screenshots of the menus and of the flow of a mission at three phone sizes, driving the app
// by touch as a player would: the title, the missions, a briefing, the history card, the tutorial
// card over the play screen, the pause menu with saving, loading and leaving, the settings, the end
// of a mission won and lost, and "About and sources". The pictures are for looking at: is everything
// readable, aligned, uncrowded and within reach of a thumb?
//
//   node scripts/dev/shot-menus.mjs                      every picture at every size
//   node scripts/dev/shot-menus.mjs --size landscape     one size only (small, portrait or landscape)
//   node scripts/dev/shot-menus.mjs --only title,pause   some pictures only
//
//   node scripts/dev/shot-menus.mjs 5300                 the same, with the server on port 5300
//   node scripts/dev/shot-menus.mjs --out /tmp/shots     where the pictures go
//
// The pictures must not change with the campaign, so the page's missions are replaced by samples
// with sample words (below): three of a campaign (one won, one open, one locked, the first with a
// tutorial, mastery goals and a history card) and three valleys for free building, every one a copy
// of the development mission. They exist in this script alone, to judge the layout with; none of it
// is shipped.
//
// It starts the Vite development server itself (port 5191 unless told otherwise), opens the app
// with `?hooks=1`, writes PNGs to test-results/menus/ and stops the server again.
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
const OUT = resolve(ROOT, option('out') ?? 'test-results/menus');
const PORT = Number(option('port') ?? barePort() ?? 5191);
const PAGE = `http://localhost:${PORT}/index.html?hooks=1`;

/** Sample words for the sample missions: layout only. They follow the designer's rulings in substance. */
const SAMPLE_TEXT = {
  'mission.sample1.title': 'The first fields',
  'mission.sample1.place': 'The edge of the Delta',
  'mission.sample1.date': 'c. 4800 BC',
  'mission.sample1.line': 'Settle a few families on the river bank and bring in a first harvest.',
  'mission.sample1.brief':
    'A handful of families have come down to the river. The flood has just drawn back and the low ground behind the bank is black and wet. Sow it before it dries, keep the people fed until the grain is ripe, and put enough by for a lean year.',
  'mission.sample1.known':
    'The earliest farming settlements found in the north have hearths and storage pits. Their people grew grain on the land the flood had watered, fished the river and kept animals.',
  'mission.sample1.unsure':
    'No houses of this time have been found, so the reed huts are a reasoned guess. Nobody knows what these people called their seasons or their river.',
  'mission.sample1.changed':
    "The game uses the later words for the seasons and for ma'at throughout, for the sake of one clear set of words. The forecast of the flood is the game's own device.",
  'mission.sample1.after':
    'Villages like this one grew along the whole valley over the next thousand years. From them came the towns, and in time the kings.',
  'mission.sample2.title': 'The town of the falcon',
  'mission.sample2.place': 'Nekhen',
  'mission.sample2.date': 'c. 3500 BC',
  'mission.sample2.line': "Make a village into a town, and raise the town's great shrine.",
  'mission.sample2.brief':
    'Nekhen is growing. Potters and brewers work beside the farmers, and the town wants a shrine worthy of it.',
  'mission.sample3.title': 'White Walls',
  'mission.sample3.place': 'White Walls (Inebu-hedj, later Memphis)',
  'mission.sample3.date': 'c. 3100 BC',
  'mission.sample3.line': 'Found the city where the valley meets the Delta.',
  'mission.sample3.brief': 'The Two Lands are one, and the king wants a city where they meet.',
  'mission.samplefree.title': 'Free building',
  'mission.samplefree.place': 'A valley of your own',
  'mission.samplefree.date': 'no set time',
  'mission.samplefree.brief':
    'A valley with no task set. Build what you like, at your own pace, with everything the game has to offer.',
  'tutorial.sample.first.title': 'Homes first',
  'tutorial.sample.first.text':
    'People need a roof before anything else. Tap Homes to see what you can build.',
  'tutorial.sample.second':
    'Now watch the food chip: it shows for how many days the stores will feed everyone.',
};

/**
 * Run in the page: replaces the missions of the content by the samples (the development mission
 * stays, hidden as shipped, and is the pattern for every sample), marks the first as won and gives
 * the first a tutorial. Three valleys for free building follow the campaign.
 */
function addSampleMissions() {
  const { session, progress } = window.__nileApp.services;
  const missions = session.content.missions;
  if (missions.some((m) => m.id === 'sample1')) return;
  const pattern = missions.find((m) => m.id === 'dev');
  if (!pattern) throw new Error('the development mission is missing from the content');
  missions.splice(0, missions.length, pattern);
  const valley = (n, size) => ({
    ...pattern,
    hidden: false,
    id: `free-${size}`,
    order: 100 + n,
    // The words are shared; the interface has a word for each size under the valley's id.
    text: 'mission.samplefree',
    goals: [],
    mastery: [],
    tutorial: [],
    lastYear: 0,
  });
  const sample = (n, more) => ({
    ...pattern,
    hidden: false,
    id: `sample${n}`,
    order: n,
    text: `mission.sample${n}`,
    ...more,
  });
  missions.push(
    sample(1, {
      goals: [
        { k: 'population', n: 60 },
        { k: 'foodDays', n: 120 },
      ],
      mastery: [
        { k: 'population', n: 120 },
        { k: 'noFamine', years: 5 },
        { k: 'before', year: 6, goal: { k: 'homes', level: 2, n: 8 } },
      ],
      lastYear: 12,
      tutorial: [
        { id: 'tutorial.sample.first', done: { k: 'tap' }, point: 'cat.housing' },
        { id: 'tutorial.sample.second', done: { k: 'built', b: 'house', n: 99 }, point: 'chip.food' },
      ],
      historyCards: ['note.land', 'b.granary.h', 'note.sources.river'],
    }),
    sample(2, { goals: [{ k: 'have', b: 'temple', n: 1 }], mastery: [{ k: 'population', n: 400 }] }),
    sample(3, { goals: [{ k: 'population', n: 800 }] }),
    valley(1, 'small'),
    valley(2, 'medium'),
    valley(3, 'large'),
  );
  progress.recordWin('sample1', { difficulty: 'standard', mastery: [true, false, true], years: 7 });
}

/** Run in the page: ends the mission in play at the next day, won or lost. */
function endMission(won) {
  const { session } = window.__nileApp.services;
  const s = session.state();
  for (const goal of s.goals) {
    if (won) goal.done = true;
    // The core's mark for a goal that can no longer be reached.
    else goal.count = -1;
  }
  session.setSpeed(8);
}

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

const settle = (page, ms = 400) => page.waitForTimeout(ms);
const back = (page) => page.evaluate(() => window.__nile.onBack());

async function openPage(browser, size, problems) {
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
  // The menus' own text table is served with the sample words added to it.
  await page.route('**/src/content/text/ui.en.ts*', async (route) => {
    const response = await route.fetch();
    const body = `${await response.text()}\nObject.assign(TEXT, ${JSON.stringify(SAMPLE_TEXT)});\n`;
    await route.fulfill({ response, body });
  });
  return { context, page };
}

/**
 * The pictures in the order they are taken; each step leaves the app where the next one expects it.
 * `shoot(name)` takes the picture if it was asked for.
 */
async function tour(page, shoot) {
  const tap = (selector) => page.locator(selector).first().tap();
  const title = page.locator('[data-screen="title"]');
  const play = page.locator('[data-screen="play"]');

  await page.goto(PAGE);
  await title.waitFor();
  // The valley paints its ground over the first frames.
  await settle(page, 1500);
  await page.evaluate(addSampleMissions);
  // The title was drawn before the samples came: leave it and come back, so that it is drawn again.
  await tap('[data-act="about"]');
  await back(page);
  await title.waitFor();
  await settle(page, 1500);
  await shoot('title');

  // Free building: the valleys as a choice of size beside the difficulty.
  await tap('[data-act="free"]');
  await settle(page);
  await shoot('free');
  await page.locator('.m-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await settle(page, 200);
  await shoot('free-end');
  await tap('[data-size="free-large"]');
  await settle(page, 200);
  await shoot('free-large');
  await back(page);
  await title.waitFor();

  await tap('[data-act="missions"]');
  await settle(page);
  await shoot('missions');
  await page.locator('.m-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await settle(page, 200);
  await shoot('missions-end');

  await tap('[data-mission="sample1"]');
  await settle(page);
  await shoot('briefing');
  await page.locator('.m-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await settle(page, 200);
  await shoot('briefing-end');
  await tap('[data-act="history"]');
  await settle(page);
  await shoot('history');
  await page.locator('[data-sheet="history"] .sheet-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await settle(page, 200);
  await shoot('history-end');
  await back(page);

  await tap('[data-act="start"]');
  await play.waitFor();
  await page.locator('[data-speed="0"]').tap();
  await settle(page, 900);
  await shoot('tutorial');
  await tap('[data-act="tutorial-next"]');
  await settle(page);
  await shoot('tutorial-second');

  await tap('[data-point="menu"]');
  await settle(page);
  await shoot('pause');
  await tap('[data-act="save"]');
  await settle(page);
  await tap('[data-slot="slot1"]');
  await settle(page);
  await shoot('save-done');
  await tap('[data-slot="slot1"]');
  await settle(page);
  await shoot('save-ask');
  await back(page);
  await tap('[data-act="load"]');
  await settle(page);
  await shoot('load');
  await tap('[data-slot="slot1"]');
  await settle(page);
  await shoot('load-ask');
  await back(page);
  await tap('[data-act="history"]');
  await settle(page);
  await shoot('pause-history');
  await back(page);
  await tap('[data-act="leave"]');
  await settle(page);
  await shoot('leave');
  await tap('[data-act="stay"]');

  await tap('[data-act="settings"]');
  await settle(page);
  await shoot('settings');
  await page.locator('.m-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await settle(page, 200);
  await shoot('settings-end');
  await tap('[data-setting="largeText"]');
  await settle(page);
  await shoot('settings-large');
  await back(page);
  await play.waitFor();
  await settle(page);
  await shoot('tutorial-large');
  await tap('[data-point="menu"]');
  await settle(page);
  await shoot('pause-large');
  await tap('[data-act="settings"]');
  await tap('[data-setting="largeText"]');
  await back(page);
  await play.waitFor();

  await page.evaluate(endMission, true);
  await page.locator('[data-screen="end"]').waitFor();
  await settle(page);
  await shoot('end-won');
  await page.locator('.m-body').evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await settle(page, 200);
  await shoot('end-won-end');

  await tap('[data-act="next"]');
  await settle(page);
  await tap('[data-act="start"]');
  await play.waitFor();
  await page.evaluate(endMission, false);
  await page.locator('[data-screen="end"]').waitFor();
  await settle(page);
  await shoot('end-lost');

  await tap('[data-act="title"]');
  await title.waitFor();
  await settle(page, 1500);
  // A mission that has ended is not a game in progress: the title offers no Continue for it.
  await shoot('title-after');

  await tap('[data-act="about"]');
  await settle(page);
  await shoot('about');
  await page.locator('.m-fold-title').first().scrollIntoViewIfNeeded();
  await tap('.m-fold-title');
  await page.locator('[data-part="sources"] .m-fold-title').first().tap();
  await page.locator('[data-part="sources"]').evaluate((el) => el.scrollIntoView());
  await settle(page, 200);
  await shoot('about-sources');
}

async function runSize(browser, size, problems) {
  const { context, page } = await openPage(browser, size, problems);
  const shoot = async (name) => {
    if (ONLY && !ONLY.includes(name)) return;
    await page.screenshot({ path: resolve(OUT, `${size.name}-${name}.png`) });
  };
  try {
    await tour(page, shoot);
  } catch (error) {
    problems.push(`${size.name}: ${error.message.split('\n')[0]}`);
    await page.screenshot({ path: resolve(OUT, `${size.name}-stopped-here.png`) });
  }
  await context.close();
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const problems = [];
  let browser = null;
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
    console.log(`Problems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`Pictures are in ${OUT}`);
  }
}

await main();
