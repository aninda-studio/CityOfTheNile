// SPDX-License-Identifier: GPL-3.0-or-later
//
// Where the app is put together: the bridge to Android, the storage, the settings, the progress, the
// one session and the sound, then the interface on top of them. See docs/design/notes/app.md.
import { render } from 'preact';
import type { AudioEngine } from './app/contract';
import { getNative } from './app/native';
import { createProgress } from './app/progress';
import { createSession, saveInBackground } from './app/session';
import { createSettings } from './app/settings';
import { createStorage } from './app/storage';
import { createAudio } from './audio';
import { CONTENT } from './content';
import { App } from './ui/App';
import type { MapHandle } from './ui/game/MapCanvas';
import type { Services } from './ui/hooks';
import './ui/theme.css';

const query = new URLSearchParams(location.search);
/** `?selftest=1`: play two years of the first mission in the real app and report (the emulator job waits for the line). */
const selfTest = query.get('selftest') === '1';
/** `?hooks=1`: hang the services and the map on the window, for the browser tests. */
const withHooks = query.get('hooks') === '1';

const native = getNative();
const storage = createStorage(undefined, native);
const settings = createSettings(storage);
const progress = createProgress(storage);
const session = createSession(CONTENT, { storage, settings, progress, now: () => Date.now() });
saveInBackground(session, native);

/** The sound, where the device has any. The self-test runs without it: it has nothing to hear. */
function startAudio(): AudioEngine | null {
  if (selfTest) return null;
  try {
    const engine = createAudio();
    const now = settings.get();
    engine.setVolumes(now.music, now.sound);
    settings.subscribe((s) => engine.setVolumes(s.music, s.sound));
    native.onPause(() => engine.suspend());
    native.onResume(() => engine.resume());
    return engine;
  } catch (error) {
    // A game without sound is still the game.
    console.warn(error);
    return null;
  }
}

const audio = startAudio();
const services: Services = { session, settings, storage, progress, native, audio: () => audio };
const mapHandle: { current: MapHandle | null } = { current: null };

if (withHooks) {
  (window as unknown as { __nileApp?: unknown }).__nileApp = { services, map: () => mapHandle.current };
}

const root = document.getElementById('app');
if (root) render(<App services={services} selfTest={selfTest} mapHandle={mapHandle} />, root);
