// SPDX-License-Identifier: GPL-3.0-or-later
//
// Takes pictures of the land and the water alone (dev-land.html): real mission maps in every season, the
// flood day by day, and fields in every state, at three zooms and at the sharpness of a telephone.
//
//   node scripts/dev/shot-land.mjs                    every picture in the list below
//   node scripts/dev/shot-land.mjs --only m1,flood    those whose names begin so
//   node scripts/dev/shot-land.mjs --out DIR          where to put them (default test-results/land)
//   node scripts/dev/shot-land.mjs --quality 0.5      as a slow telephone would paint them
//   node scripts/dev/shot-land.mjs --look '{"mission":"m2","years":1}' 20,30,1.5   one view, as look.png
//   node scripts/dev/shot-land.mjs --times            the time a frame takes here, and nothing else
//   node scripts/dev/shot-land.mjs --lost             the chip's context lost and given back
//
// The browser here has no graphics chip: all is computed by the processor, so times are many times
// longer than on a telephone. They are printed for comparing one version of the shaders with another.
//
// It starts the Vite development server itself and stops it again. Nothing here is part of the app.
import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const option = (name, otherwise) => {
  const k = args.indexOf(name);
  return k < 0 ? otherwise : args[k + 1];
};
const PORT = Number(option('--port', 5241));
const OUT = resolve(ROOT, option('--out', 'test-results/land'));
const QUALITY = option('--quality', '1');
const pageUrl = `http://localhost:${PORT}/dev-land.html?still=1&quality=${QUALITY}`;

const SIZES = {
  phone: { width: 412, height: 800 },
  wide: { width: 800, height: 412 },
};

/**
 * Each picture: the valley (`scene`), the tile in the middle, the zoom, and what is done first. `river`
 * sets the day of the year for the water alone, `days` lets the game go on by so many days.
 */
const SHOTS = [
  { name: 'm1-start-far', scene: { mission: 'm1' }, at: [28, 32], zoom: 0.45 },
  { name: 'm1-start', scene: { mission: 'm1' }, at: [24, 30], zoom: 1 },
  { name: 'm1-near', scene: { mission: 'm1' }, at: [24, 30], zoom: 2.4 },
  { name: 'town-test', scene: { town: 'test' }, at: [18, 52], zoom: 1 },
  { name: 'town-test-north', scene: { town: 'test' }, at: [18, 14], zoom: 1 },
  { name: 'town-growing', scene: { town: 'growing' }, at: [18, 14], zoom: 1 },
  { name: 'town-harvest', scene: { town: 'harvest' }, at: [18, 14], zoom: 1 },
  { name: 'town-dry', scene: { town: 'dry' }, at: [18, 14], zoom: 1 },
  { name: 'town-flood', scene: { town: 'flood' }, at: [18, 14], zoom: 1 },
  { name: 'river-low', scene: { town: 'growing' }, at: [27, 34], zoom: 1 },
  { name: 'river-near', scene: { town: 'growing' }, at: [24, 40], zoom: 2.4 },
  { name: 'fields-near', scene: { town: 'growing' }, at: [18, 14], zoom: 2.4 },
  { name: 'all-far', scene: { town: 'growing' }, at: [27, 32], zoom: 0.45 },
  { name: 'm2-far', scene: { mission: 'm2' }, at: [30, 40], zoom: 0.45 },
  { name: 'm5-far', scene: { mission: 'm5' }, at: [18, 50], zoom: 0.45 },
  { name: 'm5-cliff', scene: { mission: 'm5' }, at: [12, 50], zoom: 1 },
  { name: 'm7-far', scene: { mission: 'm7' }, at: [44, 50], zoom: 0.45 },
  { name: 'm8-far', scene: { mission: 'm8' }, at: [20, 40], zoom: 0.45 },
  ...[16, 24, 32, 40, 52, 72, 88, 100, 112, 125].map((day) => ({
    name: `flood-${String(day).padStart(3, '0')}`,
    scene: { mission: 'm2' },
    at: [18, 38],
    zoom: 1,
    river: [day],
  })),
  { name: 'm8-east', scene: { mission: 'm8' }, at: [70, 40], zoom: 0.45 },
  { name: 'm5-stone', scene: { mission: 'm5' }, at: [15, 66], zoom: 1 },
];

/**
 * The server runs inside this script and keeps its own store of prepared libraries, so that it neither
 * disturbs nor is disturbed by other people's servers for the same checkout. It watches no files: other
 * people are saving some, and a reload in the middle of a picture would lose it.
 */
async function serve() {
  const server = await createServer({
    root: ROOT,
    configFile: resolve(ROOT, 'vite.config.ts'),
    cacheDir: resolve(ROOT, 'node_modules/.cache/vite-land'),
    logLevel: 'error',
    server: { port: PORT, strictPort: true, hmr: false, watch: null },
    optimizeDeps: { entries: ['dev-land.html'], include: ['pixi.js', 'pixi.js/mesh', 'pixi.js/unsafe-eval'] },
  });
  await server.listen();
  return server;
}

async function openPage(browser, size) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('  page error:', e.message));
  page.on('console', (m) => {
    // The browser remarks on every wait for the chip, and Pixi on the missing stencil: both are meant.
    if (/ReadPixels|stencil/.test(m.text())) return;
    if (m.type() === 'error' || m.type() === 'warning') console.log(`  ${m.type()}:`, m.text().slice(0, 500));
  });
  await page.goto(pageUrl);
  await page.waitForFunction(() => window.__landDev !== undefined, null, { timeout: 60_000 });
  return page;
}

async function take(page, shot) {
  await page.evaluate(async ({ scene, at, zoom, reduced, river, days, wait }) => {
    const dev = window.__landDev;
    await dev.show(scene ?? null, { at, zoom, reduced });
    if (days) dev.days(days);
    if (river) dev.river(...river);
    if (days || river) await dev.settle();
    if (wait) dev.advance(wait);
  }, shot);
  const file = resolve(OUT, `${shot.name}.png`);
  await page.screenshot({ path: file });
  console.log(shot.name);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await openPage(browser, SIZES[option('--size', 'phone')]);
    const single = args.indexOf('--look');
    if (args.includes('--times')) {
      await take(page, SHOTS[1]);
      const pace = await page.evaluate(() => window.__landDev.pace(4));
      console.log('milliseconds a frame, computed by the processor, no graphics chip:', JSON.stringify(pace));
    } else if (args.includes('--lost')) {
      await take(page, SHOTS[1]);
      await page.evaluate(() => window.__landDev.loseContext());
      await page.screenshot({ path: resolve(OUT, 'after-loss.png') });
    } else if (single >= 0) {
      const [x, y, zoom] = args[single + 2].split(',').map(Number);
      const extra = JSON.parse(option('--do', '{}'));
      await take(page, {
        name: option('--name', 'look'),
        scene: JSON.parse(args[single + 1]),
        at: [x, y],
        zoom,
        ...extra,
      });
      console.log(JSON.stringify(await page.evaluate(() => window.__landDev.figures())));
    } else {
      const only = option('--only', '');
      const names = only ? only.split(',') : [''];
      for (const shot of SHOTS) if (names.some((n) => shot.name.startsWith(n))) await take(page, shot);
    }
  } finally {
    await browser.close();
    await server.close();
  }
}

await main();
