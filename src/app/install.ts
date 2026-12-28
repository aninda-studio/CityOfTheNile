// SPDX-License-Identifier: GPL-3.0-or-later
//
// The web version as something to keep. It starts without the internet, through the service worker
// (scripts/service-worker/sw.js); it can be installed like an app where the browser offers that; and
// the browser is asked not to clear the saved games away when it wants room. None of this is started
// inside the Android app or the desktop programs, whose files and saved games are their own.
import type { Native } from './native';
import type { GameStorage } from './storage';

/** How a player installs the game in this browser: by our button, by Apple's menu, or not at all. */
export type InstallWay = 'button' | 'apple' | 'none';

/** The offer of Chrome, Edge and their relatives to install the page. TypeScript does not know it. */
interface InstallOffer extends Event {
  prompt(): Promise<unknown>;
}

/** The pictures wait until the game has started and then come in small lots, so that nobody notices. */
const PICTURES_AFTER_MS = 15_000;
const BETWEEN_LOTS_MS = 1_500;
/** After a file that did not come the line gets a rest. After so many failures the next visit goes on with the work. */
const AFTER_A_FAILURE_MS = 60_000;
const FAILURES_MOST = 5;
/** The browser writes down which files a page has loaded, but only the first 250 unless it is told otherwise. */
const FILES_NOTED = 3_000;
/** Firefox asks the player whether the saved games may stay, so it is not asked at every start. */
const ASK_AGAIN_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

let offer: InstallOffer | null = null;
let onApple = false;
const listeners = new Set<() => void>();

function setOffer(next: InstallOffer | null): void {
  offer = next;
  for (const listener of listeners) listener();
}

/** What the settings show, and the button's work. */
export const install = {
  way(): InstallWay {
    if (offer) return 'button';
    return onApple ? 'apple' : 'none';
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** Has the browser ask the player. An offer can be used once; the browser may make another. */
  async ask(): Promise<void> {
    const asked = offer;
    setOffer(null);
    await asked?.prompt();
  },
};

/** True once the game runs as an installed app, without the browser around it. */
function isInstalled(): boolean {
  const ways = ['standalone', 'fullscreen', 'minimal-ui'].map((way) => `(display-mode: ${way})`);
  const { standalone } = navigator as { standalone?: boolean };
  return standalone === true || matchMedia(ways.join(', ')).matches;
}

/** An iPad says that it is a Mac, but no Mac has a touch screen. */
function isIPhoneOrIPad(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Has the worker keep a few more pictures. The answer is how many are left, or -1 if one of them did not come. */
function keepSomePictures(worker: ServiceWorker): Promise<number> {
  const seen = performance.getEntriesByType('resource').map((entry) => entry.name);
  return new Promise((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }: MessageEvent<number>) => done(data);
    worker.postMessage({ ask: 'keep', seen }, [port2]);
  });
}

/** Has lot after lot kept, until there is nothing left to keep or too much has failed. */
export async function keepPictures(keepSome: () => Promise<number>): Promise<void> {
  for (let failures = 0; failures < FAILURES_MOST; ) {
    const left = await keepSome();
    if (left === 0) return;
    if (left < 0) failures++;
    await pause(left < 0 ? AFTER_A_FAILURE_MS : BETWEEN_LOTS_MS);
  }
}

async function startWorker(): Promise<void> {
  const { serviceWorker } = navigator;
  performance.setResourceTimingBufferSize(FILES_NOTED);
  const registration = await serviceWorker.register('./sw.js', { updateViaCache: 'none' });
  if (registration.waiting) {
    // A newer version arrived during an earlier visit. This page has only just been opened, so the
    // change costs the player nothing; if another page plays the old version, the worker declines.
    serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    registration.waiting.postMessage({ ask: 'change' });
  } else if (serviceWorker.controller) {
    // Browsers take their time to look for a newer version, often longer than a short visit lasts.
    registration.update().catch(() => undefined);
  }
  const { active } = await serviceWorker.ready;
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (!active || connection?.saveData) return;
  await pause(PICTURES_AFTER_MS);
  await keepPictures(() => keepSomePictures(active));
}

/** Once there is a saved game, asks the browser to keep it until the player clears it away. */
async function keepSaves(storage: GameStorage): Promise<void> {
  if (!navigator.storage?.persist || storage.list().length === 0 || (await navigator.storage.persisted()))
    return;
  const asked = storage.readJson('askedToKeep');
  if (typeof asked === 'number' && Date.now() - asked < ASK_AGAIN_AFTER_MS) return;
  storage.writeJson('askedToKeep', Date.now());
  await navigator.storage.persist();
}

/** To be called once, as early as possible: the browser makes its offer soon after the page has loaded. */
export function startInstall(native: Native, storage: GameStorage): void {
  const isWebsite = location.protocol.startsWith('http') && window.isSecureContext && !native.present;
  if (!isWebsite) return;
  onApple = isIPhoneOrIPad() && !isInstalled();
  window.addEventListener('beforeinstallprompt', (event) => {
    // The browser's own banner would lie over the game; the settings hold the button instead.
    event.preventDefault();
    setOffer(event as InstallOffer);
  });
  window.addEventListener('appinstalled', () => setOffer(null));
  // Both are gifts: a browser that refuses them still plays the game.
  keepSaves(storage).catch(() => undefined);
  if (import.meta.env.PROD && 'serviceWorker' in navigator) startWorker().catch(() => undefined);
}
