// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the app is put together: the bridge to Android, the storage, the settings, the progress, the list
// of beasts met and the one session, then the interface on top of them. The sound is started by the
// interface itself (src/ui/App.tsx), because it may begin only after a touch. See docs/design/notes/app.md.
import { render } from 'preact';
import { startInstall } from './app/install';
import { createMet } from './app/met';
import { getNative } from './app/native';
import { createProgress } from './app/progress';
import { createSession, saveInBackground } from './app/session';
import { createSettings } from './app/settings';
import { createMemoryStore, createStorage } from './app/storage';
import { CONTENT } from './content';
import type { Difficulty } from './core';
import { App, type AppHandle, type AppParts } from './ui/App';
import type { MapHandle } from './ui/game/MapCanvas';
import './ui/theme.css';

const query = new URLSearchParams(location.search);
/** `?selftest=1`: play two years of the development mission in the real app and report (the emulator job waits for the line). */
const selfTest = query.get('selftest') === '1';
/** `?hooks=1`: hang the session, the map and a way to start a mission by its id on the window, for the browser tests and the screenshot scripts. */
const withHooks = query.get('hooks') === '1';

const native = getNative();
// The self-test saves and loads as part of its work. It is given a store of its own that is
// forgotten with the page, so that it can never overwrite a player's automatic save or progress.
const storage = selfTest ? createStorage(createMemoryStore()) : createStorage(undefined, native);
const settings = createSettings(storage);
const progress = createProgress(storage);
const met = createMet(storage);
const session = createSession(CONTENT, { storage, settings, progress, now: () => Date.now() });
saveInBackground(session, native);
// The web version is kept on the device; the tests and their hooks want no such memory.
if (!selfTest && !withHooks) startInstall(native, storage);

const parts: AppParts = { session, settings, storage, progress, met, native };
const mapHandle: { current: MapHandle | null } = { current: null };
const appHandle: { current: AppHandle | null } = { current: null };

if (withHooks) {
  (window as unknown as { __nileApp?: unknown }).__nileApp = {
    services: parts,
    map: () => mapHandle.current,
    // Starts a mission by its id and shows the play screen, as the briefing's Start button does.
    // The answer is null, or the sentence that says why the mission could not be started.
    start: (missionId: string, difficulty: Difficulty = 'standard'): string | null =>
      appHandle.current ? appHandle.current.start(missionId, difficulty) : 'The app is not on the page yet.',
  };
}

const root = document.getElementById('app');
if (root) {
  render(<App parts={parts} selfTest={selfTest} mapHandle={mapHandle} appHandle={appHandle} />, root);
}
