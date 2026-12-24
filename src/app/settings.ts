// SPDX-License-Identifier: GPL-3.0-or-later
//
// The player's settings: read once from the device, changed from the settings screen, written back
// at each change, and applied to the page and the phone as they change.
import { DEFAULT_SETTINGS, type Settings } from './contract';
import { getNative, type Native } from './native';
import type { GameStorage } from './storage';

/** The name the settings are kept under (see `GameStorage.readJson`). */
export const SETTINGS_NAME = 'settings';

/** Classes set on the document element; the style sheet enlarges text and stills motion under them. */
export const LARGE_TEXT_CLASS = 'large-text';
export const REDUCED_MOTION_CLASS = 'reduced-motion';

export interface SettingsStore {
  get(): Settings;
  /** Changes some settings, keeps them on the device and applies them. Returns the new settings. */
  set(patch: Partial<Settings>): Settings;
  /** Back to the settings of a new installation. */
  reset(): Settings;
  /** Called after each change. */
  subscribe(listener: (settings: Settings) => void): () => void;
}

/** The element whose classes carry the settings: the document element. */
export interface PageRoot {
  classList: { toggle(name: string, on?: boolean): unknown };
}

function volume(value: unknown, otherwise: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : otherwise;
}

function flag(value: unknown, otherwise: boolean): boolean {
  return typeof value === 'boolean' ? value : otherwise;
}

/** Settings from whatever was kept: anything missing or of the wrong kind takes its default. */
export function cleanSettings(raw: unknown): Settings {
  const kept = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    music: volume(kept.music, d.music),
    sound: volume(kept.sound, d.sound),
    reducedMotion: flag(kept.reducedMotion, d.reducedMotion),
    autoSlow: flag(kept.autoSlow, d.autoSlow),
    largeText: flag(kept.largeText, d.largeText),
    haptics: flag(kept.haptics, d.haptics),
    keepAwake: flag(kept.keepAwake, d.keepAwake),
  };
}

/**
 * Makes the page and the phone follow the settings: large text and reduced motion as classes on the
 * document element, vibration and the screen lock through the bridge. The volumes are the audio
 * engine's to follow, and the session reads `autoSlow` itself.
 */
export function applySettings(
  settings: Settings,
  page: PageRoot | null,
  native: Pick<Native, 'setHaptics' | 'keepScreenOn'> | null,
): void {
  page?.classList.toggle(LARGE_TEXT_CLASS, settings.largeText);
  page?.classList.toggle(REDUCED_MOTION_CLASS, settings.reducedMotion);
  native?.setHaptics(settings.haptics);
  native?.keepScreenOn(settings.keepAwake);
}

function applyToThisPage(settings: Settings): void {
  const page = typeof document === 'undefined' ? null : document.documentElement;
  applySettings(settings, page, getNative());
}

/**
 * Reads the settings from the device and applies them at once. `apply` is the page and phone by
 * default; tests pass their own.
 */
export function createSettings(
  storage: Pick<GameStorage, 'readJson' | 'writeJson'>,
  apply: (settings: Settings) => void = applyToThisPage,
): SettingsStore {
  let current = cleanSettings(storage.readJson(SETTINGS_NAME));
  const listeners = new Set<(settings: Settings) => void>();

  /** A device that cannot keep the settings still plays by them until the app is closed. */
  function change(next: Settings): Settings {
    current = next;
    storage.writeJson(SETTINGS_NAME, current);
    apply(current);
    for (const listener of [...listeners]) listener(current);
    return current;
  }

  apply(current);
  return {
    get: () => current,
    set: (patch) => change(cleanSettings({ ...current, ...patch })),
    reset: () => change({ ...DEFAULT_SETTINGS }),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
