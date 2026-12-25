// SPDX-License-Identifier: GPL-3.0-or-later
// The icons are made from one drawing by a script. This tells when somebody has changed the drawing
// and forgotten the script, and that the web version's manifest and page point at files that exist.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

/** Width and height of a PNG file, which begin at its 17th byte. */
function sizeOf(path: string): string {
  const data = readFileSync(join(ROOT, path));
  expect(data.toString('latin1', 1, 4), path).toBe('PNG');
  return `${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`;
}

describe('the icons', () => {
  it('were made from the drawing as it is now (if not: npm run icons)', () => {
    const drawing = createHash('sha256').update(read('public/icon.svg')).digest('hex');
    expect(read('desktop/icons/made-from.txt')).toBe(`public/icon.svg ${drawing}\n`);
  });

  it('have the sizes that the systems ask for', () => {
    expect(sizeOf('public/icons/apple-touch-icon.png')).toBe('180x180');
    expect(sizeOf('desktop/icons/icon.png')).toBe('1024x1024');
    expect(sizeOf('desktop/icons/icon-mac.png')).toBe('1024x1024');
    for (const size of [16, 24, 32, 48, 64, 128, 256, 512]) {
      expect(sizeOf(`desktop/icons/linux/${size}x${size}.png`)).toBe(`${size}x${size}`);
    }
  });
});

describe('the web version', () => {
  interface Manifest {
    id: string;
    name: string;
    start_url: string;
    scope: string;
    display: string;
    icons: { src: string; sizes: string; purpose: string }[];
  }
  const manifest = JSON.parse(read('public/manifest.webmanifest')) as Manifest;

  it('has what browsers ask for before they offer to install it, and works below any address', () => {
    expect(manifest.name).toBe('Civilization of the Nile');
    expect(manifest).toMatchObject({ start_url: './', scope: './', display: 'fullscreen' });
    // Installed apps are told apart by this: a change would make a second app of the same game.
    expect(manifest.id).toBe('/civilization-of-the-nile');
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
    for (const { src, sizes } of manifest.icons) expect(sizeOf(join('public', src))).toBe(sizes);
  });

  it('is linked from the page, whose security rule allows it and nothing more', () => {
    const page = read('index.html');
    for (const [, path] of page.matchAll(/<link rel="[^"]+"(?: type="[^"]+")? href="\.\/([^"]+)"/g)) {
      expect(existsSync(join(ROOT, 'public', path)), path).toBe(true);
    }
    expect(page).toContain('<link rel="manifest" href="./manifest.webmanifest" />');
    expect(page).toContain('<link rel="apple-touch-icon" href="./icons/apple-touch-icon.png" />');
    const [, policy] = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(page) ?? [];
    expect(policy.split('; ').sort()).toEqual([
      "base-uri 'none'",
      "connect-src 'self'",
      "default-src 'none'",
      "form-action 'none'",
      "img-src 'self'",
      "manifest-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "worker-src 'self'",
    ]);
  });
});
