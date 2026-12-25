// SPDX-License-Identifier: GPL-3.0-or-later
//
// Photographs a saved town in the real game, at the size of a phone and of a desk computer, for looking at.
//
//   node scripts/dev/shot-town.mjs                         the town of m5, both sizes, its middle, in the built game
//   node scripts/dev/shot-town.mjs --town m8 --at 60,40    another saved town (tests/unit/life/towns/), another place
//   node scripts/dev/shot-town.mjs --zoom 2 --seconds 30   nearer, and after the town has lived for so long
//   node scripts/dev/shot-town.mjs --find beasts           the place where most beasts are (or people, boats)
//   node scripts/dev/shot-town.mjs --find ibis,goat,cow    one picture after another, each where most of that body are
//   node scripts/dev/shot-town.mjs --find cow --tap        the same, and tap on the one in the middle: its card is open
//   node scripts/dev/shot-town.mjs --panel stores          a panel from the bar's last menu, open over the map
//   (--panel beasts --met cow,ibis --line ibis             with these kinds met before, and the line of one opened)
//   node scripts/dev/shot-town.mjs --day 300               play on to this day of the year first
//   node scripts/dev/shot-town.mjs --size phone            phone, tall, wide (a phone held sideways) or desk
//   node scripts/dev/shot-town.mjs --only map              the map without the bars round it
//   node scripts/dev/shot-town.mjs --dev                   the development server instead of the last build
//   (also: --name FILE, --out DIR, default test-results/town; --port 5290; --quality 1; --live 4)
//
// This browser has no graphics chip, so the finest quality is fixed: a player's device chooses for itself.
import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const option = (name, otherwise) => (has(name) ? args[args.indexOf(name) + 1] : otherwise);

const SIZES = {
  phone: { width: 412, height: 915, dpr: 2 },
  tall: { width: 412, height: 915, dpr: 2 },
  wide: { width: 915, height: 412, dpr: 2 },
  desk: { width: 1440, height: 900, dpr: 1 },
};
const TOWN = option('--town', 'm5');
const PORT = Number(option('--port', 5290));
const OUT = resolve(ROOT, option('--out', 'test-results/town'));
const sizes = option('--size', 'phone,desk').split(',');

const serve = has('--dev') ? ['vite', '--port', String(PORT)] : ['vite', 'preview', '--port', String(PORT)];
const server = spawn('npx', [...serve, '--strictPort', '--host', '127.0.0.1'], {
  cwd: ROOT,
  detached: true,
  stdio: 'ignore',
});

async function answered(url) {
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('The server did not start.');
}

/** What the game itself would have written into its first slot. */
async function saved() {
  const game = await readFile(resolve(ROOT, `tests/unit/life/towns/${TOWN}.json`), 'utf8');
  const s = JSON.parse(game);
  s.tutorial = -1; // the guide has been read
  const info = {
    slot: 'slot1',
    missionId: s.missionId,
    difficulty: s.difficulty,
    day: s.day,
    people: Math.floor(s.people),
    savedAt: 1_700_000_000_000,
  };
  return JSON.stringify({ app: 'nile', format: 1, info, game: JSON.stringify(s) });
}

const url = `http://127.0.0.1:${PORT}/index.html?hooks=1&quality=${option('--quality', 1)}&live=${option('--live', 4)}`;
const record = await saved();
await mkdir(OUT, { recursive: true });
try {
  await answered(url);
  const browser = await chromium.launch();
  for (const size of sizes) {
    const { width, height, dpr } = SIZES[size];
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      hasTouch: size !== 'desk',
      serviceWorkers: 'block',
    });
    const page = await context.newPage();
    page.on('pageerror', (e) => console.log('page error:', String(e)));
    page.on('console', (m) => m.type() === 'error' && console.log('error:', m.text()));
    await page.addInitScript(
      ([game, kinds]) => {
        localStorage.setItem('nile.save.slot1', game);
        if (kinds) localStorage.setItem('nile.beasts', JSON.stringify({ kinds: kinds.split(',') }));
      },
      [record, option('--met', '')],
    );
    await page.goto(url);
    await page.waitForFunction(() => window.__nileApp !== undefined);
    await page.evaluate(() => {
      window.__nileApp.start('dev', 'gentle');
      if (!window.__nileApp.services.session.load('slot1')) throw new Error('The town could not be opened.');
    });
    await page.waitForFunction(
      () => document.querySelector('.map-veil')?.classList.contains('is-lifted'),
      null,
      { timeout: 170_000 },
    );
    if (option('--only', '') === 'map') {
      await page.addStyleTag({ content: 'body *:not(:has(canvas)):not(canvas) { visibility: hidden }' });
    }
    const finds = option('--find', '').split(',');
    for (const [i, find] of finds.entries()) {
      const told = await page.evaluate(look, {
        at: option('--at', null)?.split(',').map(Number) ?? null,
        zoom: Number(option('--zoom', 1)),
        day: i ? -1 : Number(option('--day', -1)),
        find,
        seconds: i ? 1 : Number(option('--seconds', 6)),
      });
      const file = resolve(OUT, `${option('--name', TOWN)}${finds.length > 1 ? `-${find}` : ''}-${size}.png`);
      if (find && !told.found) console.log(`nobody of the kind ${find} is there`);
      else {
        if (find && has('--tap')) {
          const { x, y } = await page.evaluate(spotOf, find);
          await (size === 'desk' ? page.mouse.click(x, y) : page.touchscreen.tap(x, y));
          await page.waitForTimeout(900);
          told.card = await page.evaluate(
            () => document.querySelector('[data-sheet]')?.innerText ?? 'no card',
          );
        }
        if (has('--panel')) {
          await page.evaluate(standStill);
          await page.click('[data-point="more"]');
          await page.click(`[data-panel="${option('--panel')}"]`);
          if (has('--line')) await page.click(`[data-beast="${option('--line')}"] button`);
          await page.waitForTimeout(500);
        }
        await page.screenshot({ path: file });
        console.log(file, JSON.stringify(told));
      }
    }
    await context.close();
  }
  await browser.close();
} finally {
  if (server.pid) process.kill(-server.pid, 'SIGTERM');
}

/** Runs in the page: the time stands, and no decision is left that would cover a panel. */
function standStill() {
  const { session } = window.__nileApp.services;
  session.setSpeed(0);
  const { cards } = session.state().events;
  for (const card of [...cards])
    for (let option = 0; option < 4; option++)
      if (session.command({ t: 'card', uid: card.uid, option }).ok) break;
}

/** Runs in the page: where on the screen the one of a kind of body stands that is nearest to the middle of it. */
function spotOf(find) {
  const renderer = window.__nileApp.map().renderer();
  const { life } = renderer.scene.living;
  const middle = { x: innerWidth / 2, y: innerHeight / 2 };
  const [at] = life.figures
    .slice(0, life.count)
    .filter((f) => [f.body.set, f.body.name].includes(find))
    .map((f) => renderer.screenOf(f.x - 0.5, f.y - 0.5 - 0.78 * (f.z + f.body.box[2] * f.size * 0.5)))
    .sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y));
  return at ?? middle;
}

/** Runs in the page: goes to the place, lets the town live, and says what is to be seen. */
async function look({ at, zoom, day, find, seconds }) {
  const app = window.__nileApp;
  const { session } = app.services;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const renderer = app.map().renderer();
  // A decision that waits for an answer would cover the map: it gets the first one that can be paid for.
  const answer = () => {
    const [card] = session.state().events.cards;
    for (let option = 0; card && option < 4; option++) {
      if (session.command({ t: 'card', uid: card.uid, option }).ok) return;
    }
  };
  const until = async (test, most) => {
    const end = performance.now() + most;
    while (!test() && performance.now() < end) {
      answer();
      await wait(100);
    }
  };
  if (day >= 0) {
    session.setSpeed?.(3);
    await until(() => session.state().day % 365 === day, 240_000);
    session.setSpeed?.(1);
  }
  const { camera } = renderer;
  const lived = performance.now();
  await until(() => performance.now() - lived > seconds * 1000, seconds * 1000 + 100);
  const living = renderer.scene?.living ?? renderer.living;
  let there = at;
  let found = 0;
  if (find && living?.life) {
    // Where most of them are, looking at the whole map once.
    const { map } = session.state();
    const { life } = living;
    life.update(
      session.state(),
      session.ctx?.() ?? app.ctx,
      { x0: 0, y0: 0, x1: map.w, y1: map.h, tile: 32 },
      0,
    );
    const all = life.figures.slice(0, life.count).filter((f) => [f.body.set, f.body.name].includes(find));
    const near = (a) => all.filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < 5).length;
    const best = all.map((a) => [near(a), a.x, a.y]).sort((a, b) => b[0] - a[0])[0];
    found = all.length;
    if (best) there = [best[1], best[2]];
  }
  if (camera) {
    camera.zoom = zoom;
    if (there) [camera.x, camera.y] = there.map((v) => v * 32); // tiles into the pixels of the world
  }
  await until(() => false, 1500);
  await until(() => renderer.stats.chunksPending === 0, 60_000);
  const { stats } = renderer;
  return { day: session.state().day, there, found, ms: Math.round(stats.meanMs), scene: stats.scene?.living };
}
