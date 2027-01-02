// SPDX-License-Identifier: GPL-3.0-or-later
//
// The game's own address inside the desktop program, and which file answers which address. The built
// page lies in the package and is served under nile://game/, an origin of its own, so that saved
// games stay where they are and 'self' in the page's security rule means these files and no others.
// Nothing here needs Electron: scripts/ci/desktop.test.ts tries it with plain Node.
import { readFile } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';

export const SCHEME = 'nile';
export const ORIGIN = `${SCHEME}://game`;
export const START_PAGE = `${ORIGIN}/index.html`;

/** The kinds of file a build holds. A file of any other kind is not served. */
const TYPES = /** @type {Readonly<Record<string, string>>} */ ({
  '.bin': 'application/octet-stream',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
});

/**
 * True for the game's own files and for the files the page itself puts together (a saved game on its
 * way to the disk has an address that begins with "blob:").
 * @param {string} address
 */
export function isOwnAddress(address) {
  return address.startsWith(`${ORIGIN}/`) || address.startsWith(`blob:${ORIGIN}/`);
}

/** True for a page of the web that may be handed to the system's browser. @param {string} address */
export function isWebPage(address) {
  return URL.canParse(address) && new URL(address).protocol === 'https:';
}

/**
 * The file for an address, or null if the address is not one of the game's. Nothing outside `root`
 * can be reached, whatever the address says.
 * @param {string} root
 * @param {string} address
 */
export function fileFor(root, address) {
  if (!address.startsWith(`${ORIGIN}/`) || !URL.canParse(address)) return null;
  let path;
  try {
    path = decodeURIComponent(new URL(address).pathname);
  } catch {
    return null;
  }
  if (path.includes('\0') || path.includes('\\') || path.split('/').includes('..')) return null;
  const file = join(root, path === '/' ? 'index.html' : path);
  return file.startsWith(root + sep) && extname(file) in TYPES ? file : null;
}

/**
 * The answer to one request of the page.
 * @param {string} root
 * @param {{ url: string, method: string }} request
 * @returns {Promise<Response>}
 */
export async function answer(root, request) {
  const file = request.method === 'GET' ? fileFor(root, request.url) : null;
  if (file === null) return new Response('Not found', { status: 404 });
  try {
    return new Response(await readFile(file), {
      headers: { 'content-type': TYPES[extname(file)], 'x-content-type-options': 'nosniff' },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
