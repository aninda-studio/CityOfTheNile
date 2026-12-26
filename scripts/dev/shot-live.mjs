// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes pictures of the living bodies in "the stable" (dev-live.html), for those who make them.
//
//   node scripts/dev/shot-live.mjs --list                    what bodies there are, and their acts
//   node scripts/dev/shot-live.mjs --body ox                 the ox in every act, six moments of each and,
//                                                            at the right, at the size it has in the game
//   node scripts/dev/shot-live.mjs --body ox --acts walk,graze --size 160 --moments 8
//   node scripts/dev/shot-live.mjs --body ox --turns         the first moment from six sides
//   node scripts/dev/shot-live.mjs --body cow --coats        a different coat for each
//   node scripts/dev/shot-live.mjs --body ox --herd          forty among the buildings of the test valley
//   (with --herd: --count 40 --at 22,37 --zoom 1.5 --season flood --room 5 --seconds 2 --marked 3 --traces)
//   node scripts/dev/shot-live.mjs --lives --body ox --seconds 20 --zoom 3    the true living town, the first
//                                                            ox in the middle, after twenty seconds
//   node scripts/dev/shot-live.mjs --traces --wade 0.01      rings, wakes, splashes, dust and prints, by age
//
// Also: --face 25 (degrees, 0 east, 90 south), --moment 0.3 (added to every phase), --wade 0.1 (tiles of
// water), --shade (every second one in the shade), --wind 1.2, --coat 7, --name FILE, --out DIR (default
// test-results/live), --port 5263, --quality 4 or 0,few (samples and crowd), --size-of phone or wide.
// Several bodies: --body ox,cow,goat. A load or a tool is shown on the first body it fits.
//
// The browser here has no graphics chip: all is computed by the processor. The script starts a development
// server of its own and stops it again. Nothing here is part of the app.
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const has = (name) => args.includes(name);
const option = (name, otherwise) => {
  const k = args.indexOf(name);
  return k < 0 ? otherwise : args[k + 1];
};
const number = (name, otherwise) => Number(option(name, otherwise));
const list = (name) => option(name, '').split(',').filter(Boolean);

const PORT = number('--port', 5263);
const OUT = resolve(ROOT, option('--out', 'test-results/live'));
const VIEW =
  option('--size-of', 'phone') === 'wide' ? { width: 800, height: 450 } : { width: 412, height: 600 };
const url = (more) =>
  `http://localhost:${PORT}/dev-live.html?still=1&live=${option('--quality', '4')}${more}`;

/** The server keeps its own store of prepared libraries, and does not follow changes: others are saving files. */
async function serve() {
  const server = await createServer({
    root: ROOT,
    configFile: resolve(ROOT, 'vite.config.ts'),
    cacheDir: resolve(ROOT, `node_modules/.cache/vite-live-${PORT}`),
    logLevel: 'error',
    server: { port: PORT, strictPort: true, hmr: false, watch: null },
    optimizeDeps: { entries: ['dev-live.html'], include: ['pixi.js', 'pixi.js/mesh', 'pixi.js/unsafe-eval'] },
  });
  await server.listen();
  return server;
}

async function openPage(browser, scale) {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: scale });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  page.on('console', (m) => {
    if (/ReadPixels|stencil/.test(m.text())) return;
    if (m.type() === 'error' || m.type() === 'warning') console.log(`  ${m.type()}:`, m.text().slice(0, 900));
  });
  await page.goto(url(''));
  await page.waitForFunction(() => window.__liveDev !== undefined, null, { timeout: 60_000 });
  return page;
}

async function sheet(page, body) {
  const wish = {
    body,
    acts: list('--acts'),
    size: number('--size', 160),
    small: number('--small', 64),
    moments: number('--moments', 6),
    turns: has('--turns'),
    face: number('--face', 25),
    moment: number('--moment', 0),
    wade: number('--wade', 0),
    shade: has('--shade'),
    wind: number('--wind', 0.5),
    coat: number('--coat', 1),
    coats: has('--coats'),
    traces: has('--traces'),
  };
  const size = await page.evaluate((w) => window.__liveDev.sheet(w), wish);
  await page.setViewportSize({
    width: Math.ceil(size.width),
    height: Math.ceil(Math.min(size.height, 8000)),
  });
  await page.evaluate((w) => window.__liveDev.sheet(w), wish);
  const file = resolve(OUT, `${option('--name', body)}.png`);
  await page.locator('#yard').screenshot({ path: file });
  const cost = await page.evaluate(() => window.__liveDev.cost());
  console.log(file, JSON.stringify(cost.large));
}

async function herd(page, body) {
  const at = list('--at').map(Number);
  const found = await page.evaluate((w) => window.__liveDev.herd(w), {
    body,
    count: number('--count', 40),
    ...(at.length === 2 ? { at } : {}),
    room: number('--room', 5),
    zoom: number('--zoom', 1),
    season: option('--season', 'test'),
    acts: list('--acts'),
    sunk: number('--wade', 0),
    marked: number('--marked', 0),
    traces: has('--traces'),
    wind: number('--wind', 0.5),
    lives: has('--lives'),
  });
  const seconds = number('--seconds', 1);
  let stats = await page.evaluate((s) => window.__liveDev.go(s), seconds);
  if (has('--lives')) {
    console.log(JSON.stringify(await page.evaluate((b) => window.__liveDev.town().find(b), body)));
    stats = await page.evaluate(() => window.__liveDev.go(1));
    await page.evaluate((b) => window.__liveDev.town().find(b), body);
    stats = await page.evaluate(() => window.__liveDev.go(0.1));
  }
  const file = resolve(OUT, `${option('--name', `${has('--lives') ? 'lives' : 'herd'}-${body}`)}.png`);
  await page.screenshot({ path: file });
  console.log(file, JSON.stringify(found), JSON.stringify(stats));
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await openPage(browser, has('--herd') || has('--lives') ? 2 : 1);
    if (has('--list')) {
      for (const b of await page.evaluate(() => window.__liveDev.list()))
        console.log(
          `${b.set}/${b.name} (${b.kind}, ${b.triangles} triangles, ${b.box.join(' × ')}): ${b.acts.join(' ')}`,
        );
      return;
    }
    const all = list('--body');
    const bodies = all.length ? all : ['ox'];
    if (has('--herd') || has('--lives')) await herd(page, bodies[0]);
    else for (const body of bodies) await sheet(page, body);
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
