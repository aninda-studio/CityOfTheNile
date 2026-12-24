// SPDX-License-Identifier: GPL-3.0-or-later
//
// The bridge to the Android app. Inside the app the WebView offers `window.NileNative`; in a browser
// it is absent, and every call here then does the nearest harmless thing (a download for an export,
// a file picker for an import, nothing for the rest). The Android side calls back into
// `window.__nile`: this file hangs those hooks there and hands them on to whoever registered.

export type HapticKind = 'tap' | 'tick' | 'confirm' | 'reject' | 'heavy';

/** Space, in CSS pixels, taken at each edge by notches and system bars. */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** `window.NileNative` as the Android app defines it (MainActivity.kt). */
export interface NativeBridge {
  platform(): string;
  appVersion(): string;
  /** JSON text of an `Insets`. */
  insets(): string;
  haptic(kind: string): void;
  keepScreenOn(on: boolean): void;
  exportFile(suggestedName: string, text: string): void;
  importFile(): void;
  openExternal(url: string): void;
  exit(): void;
}

/** `window.__nile`: what the Android side calls. */
export interface NileHooks {
  /** True if the game used the back press; false lets Android leave the app. */
  onBack(): boolean;
  onPause(): void;
  onResume(): void;
  setInsets(insets: Insets): void;
  onExportResult(ok: boolean): void;
  /** The chosen file's bytes as base64, or null if none was chosen. */
  onImportResult(base64: string | null): void;
}

/** The window, as far as this file touches it. */
export interface NativeHost {
  NileNative?: NativeBridge;
  __nile?: NileHooks;
}

/** What stands in for the bridge in a browser. Each part may be missing (in tests, all of them). */
export interface WebFallbacks {
  download(name: string, text: string): boolean;
  pickFile(): Promise<string | null>;
  open(url: string): void;
  vibrate(ms: number): void;
  /** Calls back when the page is hidden (true) or shown again (false); returns a function that stops it. */
  watchVisibility(listener: (hidden: boolean) => void): () => void;
}

export interface NativeEnv {
  host: NativeHost;
  /** Where the inset variables are written: the style of the document element. */
  style: { setProperty(name: string, value: string): void } | null;
  web: Partial<WebFallbacks>;
}

export interface Native {
  /** True inside the Android app. */
  readonly present: boolean;
  platform(): 'android' | 'web';
  /** The app's version name, or '' in a browser. */
  appVersion(): string;
  insets(): Insets;
  /** A short buzz, unless the player has switched vibration off. */
  haptic(kind: HapticKind): void;
  setHaptics(on: boolean): void;
  keepScreenOn(on: boolean): void;
  /** Opens a web page outside the game. Only https addresses are opened. */
  openExternal(url: string): void;
  /** Leaves the game as the Home button does. Does nothing in a browser. */
  exit(): void;
  /** Resolves true once the file is written (in a browser: once the download has been started). */
  exportFile(name: string, text: string): Promise<boolean>;
  /** Resolves with the text of the file the player chose, or null. */
  importFile(): Promise<string | null>;
  /**
   * Puts a handler on top of the back stack and returns a function that takes it off again. On a
   * back press the handlers are asked from the top down; the first to return true has used it.
   */
  pushBack(handler: () => boolean): () => void;
  /** Runs the back stack as Android would. True if a handler used the press. */
  back(): boolean;
  /** Called when the app goes to the background: save and be silent. */
  onPause(listener: () => void): () => void;
  onResume(listener: () => void): () => void;
  onInsets(listener: (insets: Insets) => void): () => void;
  /** Takes the hooks off the window and stops listening to the page. */
  destroy(): void;
}

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const EDGES = ['top', 'right', 'bottom', 'left'] as const;

/** Milliseconds of vibration in a browser that has no finer control. */
const BUZZ_MS: Record<HapticKind, number> = { tap: 8, tick: 5, confirm: 16, reject: 30, heavy: 40 };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Insets from anything the other side may send: missing or silly values count as none. */
export function cleanInsets(raw: unknown): Insets {
  const out = { ...NO_INSETS };
  if (!isRecord(raw)) return out;
  for (const edge of EDGES) {
    const n = raw[edge];
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[edge] = Math.round(n);
  }
  return out;
}

/** The text of a file sent as base64 (UTF-8 inside), or null if it is not base64. */
export function decodeBase64Text(base64: string): string | null {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function runAll<T>(listeners: Set<(value: T) => void>, value: T): void {
  for (const listener of [...listeners]) {
    try {
      listener(value);
    } catch (error) {
      console.error(error);
    }
  }
}

function listenOn<T>(listeners: Set<T>, listener: T): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ---------------------------------------------------------------- the browser's stand-ins

function downloadText(name: string, text: string): boolean {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The browser needs the address a little longer than the click to start the download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

function pickTextFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json,text/plain';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) resolve(null);
      else file.text().then(resolve, () => resolve(null));
    });
    input.click();
  });
}

function watchPageVisibility(listener: (hidden: boolean) => void): () => void {
  const changed = () => listener(document.visibilityState === 'hidden');
  const leaving = () => listener(true);
  document.addEventListener('visibilitychange', changed);
  window.addEventListener('pagehide', leaving);
  return () => {
    document.removeEventListener('visibilitychange', changed);
    window.removeEventListener('pagehide', leaving);
  };
}

function browserFallbacks(): Partial<WebFallbacks> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return {};
  return {
    download: downloadText,
    pickFile: pickTextFile,
    open: (url) => {
      window.open(url, '_blank', 'noopener');
    },
    vibrate: (ms) => {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
    },
    watchVisibility: watchPageVisibility,
  };
}

function browserEnv(): NativeEnv {
  const hasPage = typeof window !== 'undefined' && typeof document !== 'undefined';
  return {
    host: hasPage ? (window as unknown as NativeHost) : {},
    style: hasPage ? document.documentElement.style : null,
    web: browserFallbacks(),
  };
}

// ---------------------------------------------------------------- the bridge

/**
 * Wraps the bridge found on `env.host` (the window by default) and hangs the `__nile` hooks there.
 * Make one for the whole app: `getNative()` does.
 */
export function createNative(overrides: Partial<NativeEnv> = {}): Native {
  const env: NativeEnv = { ...browserEnv(), ...overrides };
  const bridge = env.host.NileNative ?? null;
  const backStack: (() => boolean)[] = [];
  const pauseListeners = new Set<() => void>();
  const resumeListeners = new Set<() => void>();
  const insetListeners = new Set<(insets: Insets) => void>();
  let insets = NO_INSETS;
  let haptics = true;
  let inBackground = false;
  let exportDone: ((ok: boolean) => void) | null = null;
  let importDone: ((text: string | null) => void) | null = null;

  /** Calls the bridge; a bridge that is absent or throws gives `otherwise`. */
  function ask<T>(call: (b: NativeBridge) => T, otherwise: T): T {
    if (!bridge) return otherwise;
    try {
      return call(bridge);
    } catch {
      return otherwise;
    }
  }

  /** Calls a bridge method that answers nothing. True if the call went through. */
  function tell(call: (b: NativeBridge) => void): boolean {
    return ask((b) => {
      call(b);
      return true;
    }, false);
  }

  function setInsets(raw: unknown): void {
    insets = cleanInsets(raw);
    for (const edge of EDGES) env.style?.setProperty(`--inset-${edge}`, `${insets[edge]}px`);
    runAll(insetListeners, insets);
  }

  function back(): boolean {
    for (let i = backStack.length - 1; i >= 0; i--) {
      try {
        if (backStack[i]()) return true;
      } catch (error) {
        console.error(error);
      }
    }
    return false;
  }

  // Android reports a pause itself and the page then reports that it is hidden: one pause, not two.
  function setBackground(hidden: boolean): void {
    if (hidden === inBackground) return;
    inBackground = hidden;
    runAll(hidden ? pauseListeners : resumeListeners, undefined);
  }

  function exportFile(name: string, text: string): Promise<boolean> {
    if (!bridge) return Promise.resolve(env.web.download?.(name, text) ?? false);
    exportDone?.(false);
    return new Promise((resolve) => {
      exportDone = resolve;
      if (!tell((b) => b.exportFile(name, text))) finishExport(false);
    });
  }

  function finishExport(ok: boolean): void {
    const done = exportDone;
    exportDone = null;
    done?.(ok);
  }

  function importFile(): Promise<string | null> {
    if (!bridge) return env.web.pickFile?.() ?? Promise.resolve(null);
    importDone?.(null);
    return new Promise((resolve) => {
      importDone = resolve;
      if (!tell((b) => b.importFile())) finishImport(null);
    });
  }

  function finishImport(base64: string | null): void {
    const done = importDone;
    importDone = null;
    done?.(typeof base64 === 'string' ? decodeBase64Text(base64) : null);
  }

  const hooks: NileHooks = {
    onBack: back,
    onPause: () => setBackground(true),
    onResume: () => setBackground(false),
    setInsets,
    onExportResult: (ok) => finishExport(ok === true),
    onImportResult: finishImport,
  };
  env.host.__nile = hooks;
  const stopWatching = env.web.watchVisibility?.(setBackground);
  if (bridge) {
    try {
      setInsets(JSON.parse(bridge.insets()));
    } catch {
      // No insets yet: the app sends them through setInsets when it knows them.
    }
  }

  return {
    present: bridge !== null,
    platform: () => (ask((b) => b.platform(), 'web') === 'android' ? 'android' : 'web'),
    appVersion: () => String(ask((b) => b.appVersion(), '') ?? ''),
    insets: () => insets,
    haptic: (kind) => {
      if (!haptics) return;
      if (bridge) ask((b) => b.haptic(kind), undefined);
      else env.web.vibrate?.(BUZZ_MS[kind]);
    },
    setHaptics: (on) => {
      haptics = on;
    },
    keepScreenOn: (on) => ask((b) => b.keepScreenOn(on), undefined),
    openExternal: (url) => {
      if (!url.startsWith('https://')) return;
      if (bridge) ask((b) => b.openExternal(url), undefined);
      else env.web.open?.(url);
    },
    exit: () => ask((b) => b.exit(), undefined),
    exportFile,
    importFile,
    pushBack: (handler) => {
      backStack.push(handler);
      return () => {
        const at = backStack.lastIndexOf(handler);
        if (at >= 0) backStack.splice(at, 1);
      };
    },
    back,
    onPause: (listener) => listenOn(pauseListeners, listener),
    onResume: (listener) => listenOn(resumeListeners, listener),
    onInsets: (listener) => listenOn(insetListeners, listener),
    destroy: () => {
      stopWatching?.();
      if (env.host.__nile === hooks) delete env.host.__nile;
    },
  };
}

let shared: Native | null = null;

/** The app's one bridge, made on first use. */
export function getNative(): Native {
  shared ??= createNative();
  return shared;
}
