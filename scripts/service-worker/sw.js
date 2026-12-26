// SPDX-License-Identifier: GPL-3.0-or-later
//
// The service worker of the web version: a small program that the browser runs beside the page. It
// keeps the game's files on the device, so that the game starts without the internet.
//
// scripts/make-service-worker.mjs puts one line in front of this file and writes it into the build:
//   const FILES = { core, pictures };
// Both hold the files of this one build, each with its mark: the first half of its SHA-256.
//
//   - The page, the scripts, the styles and the lists (core) are fetched when a version is set up. If
//     one of them does not arrive, the version is not set up and the one before it stays in use.
//   - The pictures follow a few at a time, whenever the page asks, and with them the bodies of those who
//     live in the town and the voices of the animals.
//   - A file is kept under its mark, and what the network brings is used only if its contents have
//     that mark. So the game never mixes files of two versions, not even while the website is being
//     replaced, and what has not changed is not fetched again.
//   - A new version waits until no page uses the old one. A page that has just been opened and is the
//     only one may ask for the change at once; it then loads again.
const SCOPE = self.registration.scope;
const STORE = `nile files of ${SCOPE}`;
const MARKS = new Map([...Object.entries(FILES.core), ...Object.entries(FILES.pictures)]);
/** Few enough that the browser does not stop the worker for taking too long. */
const PICTURES_AT_A_TIME = 10;

/** Under which address a file is kept. */
const keyOf = (path) => `${SCOPE}${path}?${MARKS.get(path)}`;

/** The file of the game that an address stands for, or null. */
function pathOf(address) {
  if (!address.startsWith(SCOPE)) return null;
  const path = address.slice(SCOPE.length).split(/[?#]/, 1)[0] || 'index.html';
  return MARKS.has(path) ? path : null;
}

/** Fetches a file and makes sure that it is the one this version was built with. */
async function fetchFile(path, address, options) {
  const response = await fetch(address, options);
  const contents = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', contents), 0, 16);
  const mark = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (mark !== MARKS.get(path)) throw new Error(`${path} on the website is not of this version`);
  return new Response(contents, { headers: { 'content-type': response.headers.get('content-type') ?? '' } });
}

async function setUp() {
  const store = await caches.open(STORE);
  await Promise.all(
    Object.keys(FILES.core).map(async (path) => {
      if (await store.match(keyOf(path))) return;
      await store.put(keyOf(path), await fetchFile(path, SCOPE + path, { cache: 'no-cache' }));
    }),
  );
}

/** This version is now the one in use: files that only an older one had can go. */
async function clearAway() {
  const store = await caches.open(STORE);
  const wanted = new Set([...MARKS.keys()].map(keyOf));
  for (const request of await store.keys()) if (!wanted.has(request.url)) await store.delete(request);
}

async function answer(path, request) {
  const store = await caches.open(STORE);
  const kept = await store.match(keyOf(path));
  if (kept) return kept;
  const file = await fetchFile(path, request.url);
  // A device without room for the picture still shows it.
  await store.put(keyOf(path), file.clone()).catch(() => undefined);
  return file;
}

/**
 * Fetches some of the pictures that are still missing and tells how many are left. `seen` are the
 * addresses the page has loaded already: asked for in the same way, they come from the browser's own store.
 */
async function keepSome(seen) {
  const store = await caches.open(STORE);
  const kept = new Set((await store.keys()).map((request) => request.url));
  const missing = Object.keys(FILES.pictures).filter((path) => !kept.has(keyOf(path)));
  const addresses = new Map(seen.map((address) => [pathOf(address), address]));
  for (const path of missing.slice(0, PICTURES_AT_A_TIME)) {
    const address = addresses.get(path) ?? SCOPE + path;
    await store.put(keyOf(path), await fetchFile(path, address, { priority: 'low' }));
  }
  return Math.max(0, missing.length - PICTURES_AT_A_TIME);
}

async function changeIfAlone() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (windows.filter(({ url }) => url.startsWith(SCOPE)).length <= 1) await self.skipWaiting();
}

self.addEventListener('install', (event) => event.waitUntil(setUp()));
self.addEventListener('activate', (event) => event.waitUntil(clearAway()));

self.addEventListener('fetch', (event) => {
  const path = event.request.method === 'GET' ? pathOf(event.request.url) : null;
  if (path !== null) event.respondWith(answer(path, event.request).catch(() => Response.error()));
});

self.addEventListener('message', (event) => {
  if (event.data.ask === 'change') event.waitUntil(changeIfAlone());
  if (event.data.ask === 'keep') {
    const [port] = event.ports;
    // -1: no internet, no room, or the website has just been replaced. The page tries again next time.
    const left = keepSome(event.data.seen).catch(() => -1);
    event.waitUntil(left.then((count) => port.postMessage(count)));
  }
});
