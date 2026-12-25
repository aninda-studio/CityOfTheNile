// SPDX-License-Identifier: GPL-3.0-or-later
//
// Draws every icon of the web version and of the desktop programs from one file, public/icon.svg.
// Run it after that drawing has changed and keep what it writes:   npm run icons
//
//   public/icons/icon-192.png, icon-512.png    the drawing as it is, with its rounded corners
//   public/icons/icon-maskable-512.png         full to the edges: Android phones cut their own shape
//   public/icons/apple-touch-icon.png          full to the edges: iPhone and iPad round the corners
//   desktop/icons/icon.png                     Windows
//   desktop/icons/icon-mac.png                 macOS, where an icon keeps a margin around it
//   desktop/icons/linux/<size>.png             Linux, in the sizes its menus look for
//   desktop/icons/made-from.txt                which drawing they were made from; a test compares
//
// The drawing must be square and begin with a background that fills it; the background's corners are
// rounded with the attribute rx and nothing else. Whatever matters belongs within the middle 80%.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DRAWING = readFileSync(resolve(ROOT, 'public/icon.svg'), 'utf8');
/** The same drawing with a square background, for the systems that cut the corners themselves. */
const SQUARE = DRAWING.replace(/(<rect\b[^>]*?)\s+rx="[^"]*"/, '$1');

const LINUX_SIZES = [16, 24, 32, 48, 64, 128, 256, 512];
const ICONS = [
  { file: 'public/icons/icon-192.png', size: 192, svg: DRAWING },
  { file: 'public/icons/icon-512.png', size: 512, svg: DRAWING },
  { file: 'public/icons/icon-maskable-512.png', size: 512, svg: SQUARE, full: true },
  { file: 'public/icons/apple-touch-icon.png', size: 180, svg: SQUARE, full: true },
  { file: 'desktop/icons/icon.png', size: 1024, svg: DRAWING },
  { file: 'desktop/icons/icon-mac.png', size: 1024, svg: DRAWING, margin: 100 },
  ...LINUX_SIZES.map((size) => ({ file: `desktop/icons/linux/${size}x${size}.png`, size, svg: DRAWING })),
];

/** Whether the picture shows no background of the page in any of its four corners. */
async function cornersAreFilled(page) {
  return page.evaluate(async () => {
    const image = document.querySelector('img');
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const last = canvas.width - 1;
    const corners = [0, last].flatMap((x) => [0, last].map((y) => context.getImageData(x, y, 1, 1)));
    return corners.every(({ data }) => data[3] === 255);
  });
}

const own = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const browser = await chromium.launch(existsSync(own) ? { executablePath: own } : {});
try {
  for (const { file, size, svg, margin = 0, full = false } of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const picture = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    const inner = size - 2 * margin;
    await page.setContent(
      `<style>body{margin:${margin}px}img{display:block}</style><img src="${picture}" width="${inner}" height="${inner}">`,
    );
    await page.waitForFunction(() => document.querySelector('img').complete);
    if (full && !(await cornersAreFilled(page))) {
      throw new Error(
        `${file}: the background of public/icon.svg does not reach the corners (see the top of this script).`,
      );
    }
    mkdirSync(dirname(resolve(ROOT, file)), { recursive: true });
    await page.screenshot({ path: resolve(ROOT, file), omitBackground: true });
    await page.close();
    console.log(`${file} (${size} x ${size})`);
  }
} finally {
  await browser.close();
}
const mark = createHash('sha256').update(DRAWING).digest('hex');
writeFileSync(resolve(ROOT, 'desktop/icons/made-from.txt'), `public/icon.svg ${mark}\n`);
