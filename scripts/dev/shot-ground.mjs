// SPDX-License-Identifier: GPL-3.0-or-later
//
// Development only: photographs the ground sheet (dev-ground.html) section by section, so that the
// terrain, the ground cover and the water, and the trees, people, boats and icons that go with them, can
// be judged by eye. It starts its own Vite server and stops it again.
//
// Sections: terrain-low, terrain-high, soil, bend, bend-close, crops, works, flood, flood-sizes, valley,
// valley-close (the ground); trees, trees-sizes, people, boats, icons-goods, icons-24, life, life-close
// (the living things and the icons).
//
//   node scripts/dev/shot-ground.mjs [section-id ...]
//
// PNGs go to test-results/art-ground/. The sheet's own check of the drawing contract is printed.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const PORT = 5181;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(ROOT, 'test-results/art-ground');
const URL = `http://127.0.0.1:${PORT}/dev-ground.html`;

async function waitForServer(url, tries = 80) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`Vite did not answer on port ${PORT}`);
}

async function shoot(only) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1560, height: 1000 }, deviceScaleFactor: 1 });
    page.on('pageerror', (err) => console.error('PAGE ERROR', err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error('CONSOLE', msg.text());
    });
    await page.goto(URL);
    await page.waitForFunction(() => window.__groundSheet?.ready === true, null, { timeout: 60_000 });
    const sheet = await page.evaluate(() => window.__groundSheet);
    for (const id of sheet.sections) {
      if (only.length > 0 && !only.includes(id)) continue;
      const box = await page.locator(`#${id}`).boundingBox();
      await page.locator(`#${id}`).screenshot({ path: resolve(OUT, `${id}.png`) });
      console.log(`${id}.png ${Math.round(box?.width ?? 0)}x${Math.round(box?.height ?? 0)}`);
    }
    console.log(sheet.problems.length > 0 ? 'CONTRACT PROBLEMS' : 'contract: no problems');
    for (const line of sheet.problems) console.log(' ', line);
  } finally {
    await browser.close();
  }
}

mkdirSync(OUT, { recursive: true });
const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
  cwd: ROOT,
  stdio: 'ignore',
  detached: true,
});
try {
  await waitForServer(URL);
  await shoot(process.argv.slice(2));
} finally {
  // The server runs in its own process group, so that npx and Vite are both stopped.
  try {
    process.kill(-vite.pid, 'SIGTERM');
  } catch {
    vite.kill('SIGTERM');
  }
}
