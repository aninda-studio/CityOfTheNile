// SPDX-License-Identifier: GPL-3.0-or-later
//
// The service worker of the web version: a small program that the browser runs beside the page. It
// keeps the game's files on the device, so that the game starts without the internet.
//
// scripts/make-service-worker.mjs puts one line in front of this file and writes it into the build:
//   const FILES = { core, later };
// Both hold the files of this one build, each with its mark: the first half of its SHA-256. This file is not
// translated for older browsers as the game's own scripts are: it may use only what Chrome 80 knows.
//
//   - The page, the scripts, the styles and the lists (core) are fetched when a version is set up. If
//     one of them does not arrive, the version is not set up and the one before it stays in use.
//   - The pictures follow a few at a time (later), whenever the page asks, and with them the bodies of those
//     who live in the town and the voices of the animals: first what this player has already seen, then what
//     every town shows, and last what may never be needed.
//   - A file is kept under its mark, and what the network brings is used only if its contents have
//     that mark. So the game never mixes files of two versions, not even while the website is being
//     replaced, and what has not changed is not fetched again.
//   - A request on which nothing comes is given up when the line is dead, so that the page can ask again.
//   - A new version waits until no page uses the old one. A page that has just been opened and is the
//     only one may ask for the change at once; it then loads again.
const SCOPE = self.registration.scope;
const STORE = `nile files of ${SCOPE}`;
const MARKS = new Map([...Object.entries(FILES.core), ...Object.entries(FILES.later)]);
/** Few enough that the browser does not stop the worker for taking too long. */
const FILES_AT_A_TIME = 40;

/** Under which address a file is kept. */
const keyOf = (path) => `${SCOPE}${path}?${MARKS.get(path)}`;

/** The file of the game that an address stands for, or null. */
function pathOf(address) {
  if (!address.startsWith(SCOPE)) return null;
  const path = address.slice(SCOPE.length).split(/[?#]/, 1)[0] || 'index.html';
  return MARKS.has(path) ? path : null;
}

/**
 * How long the worker listens to a line on which nothing comes: so many beats of so many milliseconds. The page has the
 * same rule for the files it fetches without a worker, and the reasons are written there (src/art/bring.ts).
 */
const BEAT_MS = 1000;
const SILENT_BEATS = 20;
/** The requests under way, and for how many beats nothing has come for any of them. */
const under = new Map();
let beating = null;

function beat() {
  for (const [request, silent] of under) {
    if (silent + 1 >= SILENT_BEATS) request.abort();
    else under.set(request, silent + 1);
  }
}

/** Something has come, for whichever file: the line is alive. */
function heard() {
  for (const request of under.keys()) under.set(request, 0);
}

/** Fetches a file whole, piece by piece, and gives it up when the line is dead. */
async function fetchWhole(address, options) {
  const request = new AbortController();
  under.set(request, 0);
  if (beating === null) beating = setInterval(beat, BEAT_MS);
  try {
    const response = await fetch(address, { ...options, signal: request.signal });
    heard();
    const pieces = [];
    const reader = response.body.getReader();
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      pieces.push(next.value);
      heard();
    }
    const contents = await new Blob(pieces).arrayBuffer();
    return { contents, type: response.headers.get('content-type') ?? '' };
  } finally {
    under.delete(request);
    if (under.size === 0) {
      clearInterval(beating);
      beating = null;
    }
  }
}

/** Fetches a file and makes sure that it is the one this version was built with. */
async function fetchFile(path, address, options = {}) {
  const { contents, type } = await fetchWhole(address, options);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', contents), 0, 16);
  const mark = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  if (mark === MARKS.get(path)) return new Response(contents, { headers: { 'content-type': type } });
  // A website may let the browser hold a file for a while without asking again (GitHub Pages: ten minutes), so just
  // after an update the browser's own store can still give the file of the version before. Then the website itself is
  // asked, once.
  if (!options.cache) return fetchFile(path, address, { ...options, cache: 'reload' });
  throw new Error(`${path} on the website is not of this version`);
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
 * Fetches some of the files that are still missing and tells how many are left. `seen` are the addresses the page has
 * loaded already. They come first, because they are what this player's town is made of; asked for in the same way,
 * they come from the browser's own store. The others follow in the order of the list.
 */
async function keepSome(seen) {
  const store = await caches.open(STORE);
  const kept = new Set((await store.keys()).map((request) => request.url));
  const missing = Object.keys(FILES.later).filter((path) => !kept.has(keyOf(path)));
  const addresses = new Map(seen.map((address) => [pathOf(address), address]));
  const inOrder = [
    ...missing.filter((path) => addresses.has(path)),
    ...missing.filter((path) => !addresses.has(path)),
  ];
  for (const path of inOrder.slice(0, FILES_AT_A_TIME)) {
    const address = addresses.get(path) ?? SCOPE + path;
    await store.put(keyOf(path), await fetchFile(path, address, { priority: 'low' }));
  }
  return Math.max(0, missing.length - FILES_AT_A_TIME);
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
    // -1: no internet, no room, or the website has just been replaced. The page tries again later.
    const left = keepSome(event.data.seen).catch(() => -1);
    event.waitUntil(left.then((count) => port.postMessage(count)));
  }
});
