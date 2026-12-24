// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from 'vitest';
import {
  cleanInsets,
  createNative,
  decodeBase64Text,
  type NativeBridge,
  type NativeHost,
  type NileHooks,
} from '../../../src/app/native';

/** A stand-in for the Android side that writes down what it was asked. */
function fakeBridge(insets = '{"top":24,"right":0,"bottom":16,"left":0}') {
  const calls: string[] = [];
  const bridge: NativeBridge = {
    platform: () => 'android',
    appVersion: () => '0.1.0',
    insets: () => insets,
    haptic: (kind) => void calls.push(`haptic ${kind}`),
    keepScreenOn: (on) => void calls.push(`awake ${on}`),
    exportFile: (name, text) => void calls.push(`export ${name} ${text}`),
    importFile: () => void calls.push('import'),
    openExternal: (url) => void calls.push(`open ${url}`),
    exit: () => void calls.push('exit'),
  };
  return { bridge, calls };
}

function fakeStyle() {
  const vars = new Map<string, string>();
  return { vars, setProperty: (name: string, value: string) => void vars.set(name, value) };
}

function inApp(insets?: string) {
  const { bridge, calls } = fakeBridge(insets);
  const host: NativeHost = { NileNative: bridge };
  const style = fakeStyle();
  const native = createNative({ host, style, web: {} });
  return { native, host, hooks: host.__nile as NileHooks, calls, style };
}

function inBrowser(web = {}) {
  const host: NativeHost = {};
  const style = fakeStyle();
  const native = createNative({ host, style, web });
  return { native, host, hooks: host.__nile as NileHooks, style };
}

function base64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

describe('the back button', () => {
  it('is not handled when nobody has asked for it', () => {
    const { native, hooks } = inApp();
    expect(hooks.onBack()).toBe(false);
    expect(native.back()).toBe(false);
  });

  it('asks the handlers from the top down and stops at the first that uses the press', () => {
    const { native, hooks } = inApp();
    const asked: string[] = [];
    native.pushBack(() => {
      asked.push('pause menu');
      return true;
    });
    native.pushBack(() => {
      asked.push('placing');
      return false;
    });
    native.pushBack(() => {
      asked.push('sheet');
      return true;
    });
    expect(hooks.onBack()).toBe(true);
    expect(asked).toEqual(['sheet']);
  });

  it('falls through handlers that decline, down to Android', () => {
    const { native, hooks } = inApp();
    const asked: string[] = [];
    let menuOpen = true;
    native.pushBack(() => {
      asked.push('title');
      return false;
    });
    native.pushBack(() => {
      asked.push('menu');
      return menuOpen;
    });
    expect(hooks.onBack()).toBe(true);
    menuOpen = false;
    expect(hooks.onBack()).toBe(false);
    expect(asked).toEqual(['menu', 'menu', 'title']);
  });

  it('takes a handler off the stack again, wherever it is', () => {
    const { native, hooks } = inApp();
    const asked: string[] = [];
    const handler = (name: string) => () => {
      asked.push(name);
      return true;
    };
    const offBottom = native.pushBack(handler('bottom'));
    const offTop = native.pushBack(handler('top'));
    offBottom();
    offBottom();
    expect(hooks.onBack()).toBe(true);
    offTop();
    expect(hooks.onBack()).toBe(false);
    expect(asked).toEqual(['top']);
  });

  it('survives a handler that throws', () => {
    const { native, hooks } = inApp();
    const error = console.error;
    console.error = () => {};
    try {
      native.pushBack(() => true);
      native.pushBack(() => {
        throw new Error('broken sheet');
      });
      expect(hooks.onBack()).toBe(true);
    } finally {
      console.error = error;
    }
  });
});

describe('going to the background', () => {
  it('tells the pause listeners once, and the resume listeners on the way back', () => {
    const { native, hooks } = inApp();
    const heard: string[] = [];
    native.onPause(() => heard.push('pause'));
    const stop = native.onResume(() => heard.push('resume'));
    hooks.onPause();
    // Android and the page both report the same pause.
    hooks.onPause();
    hooks.onResume();
    hooks.onResume();
    expect(heard).toEqual(['pause', 'resume']);
    stop();
    hooks.onPause();
    hooks.onResume();
    expect(heard).toEqual(['pause', 'resume', 'pause']);
  });

  it('follows the page being hidden in a browser', () => {
    let report: (hidden: boolean) => void = () => {};
    let stopped = false;
    const { native } = inBrowser({
      watchVisibility: (listener: (hidden: boolean) => void) => {
        report = listener;
        return () => {
          stopped = true;
        };
      },
    });
    const heard: string[] = [];
    native.onPause(() => heard.push('pause'));
    native.onResume(() => heard.push('resume'));
    report(true);
    report(true);
    report(false);
    expect(heard).toEqual(['pause', 'resume']);
    native.destroy();
    expect(stopped).toBe(true);
  });
});

describe('insets', () => {
  it('are read from the bridge at the start and written to the CSS variables', () => {
    const { native, style } = inApp();
    expect(native.insets()).toEqual({ top: 24, right: 0, bottom: 16, left: 0 });
    expect(Object.fromEntries(style.vars)).toEqual({
      '--inset-top': '24px',
      '--inset-right': '0px',
      '--inset-bottom': '16px',
      '--inset-left': '0px',
    });
  });

  it('follow setInsets from the Android side, and tell listeners', () => {
    const { native, hooks, style } = inApp();
    const heard: number[] = [];
    native.onInsets((i) => heard.push(i.left));
    hooks.setInsets({ top: 0, right: 0, bottom: 0, left: 31.6 });
    expect(style.vars.get('--inset-left')).toBe('32px');
    expect(style.vars.get('--inset-top')).toBe('0px');
    expect(heard).toEqual([32]);
  });

  it('are left alone in a browser, where the style sheet uses the safe-area values', () => {
    const { native, style } = inBrowser();
    expect(native.insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(style.vars.size).toBe(0);
  });

  it('count anything silly as none', () => {
    expect(cleanInsets(null)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(cleanInsets({ top: -4, right: 'wide', bottom: Number.NaN, left: 7 })).toEqual({
      top: 0,
      right: 0,
      bottom: 0,
      left: 7,
    });
    expect(inApp('not json').native.insets()).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });
});

describe('calls to the phone', () => {
  it('reach the bridge', () => {
    const { native, calls } = inApp();
    expect(native.present).toBe(true);
    expect(native.platform()).toBe('android');
    expect(native.appVersion()).toBe('0.1.0');
    native.haptic('confirm');
    native.keepScreenOn(true);
    native.openExternal('https://example.org/sources');
    native.exit();
    expect(calls).toEqual(['haptic confirm', 'awake true', 'open https://example.org/sources', 'exit']);
  });

  it('are silent when vibration is switched off', () => {
    const { native, calls } = inApp();
    native.setHaptics(false);
    native.haptic('tap');
    expect(calls).toEqual([]);
    native.setHaptics(true);
    native.haptic('tap');
    expect(calls).toEqual(['haptic tap']);
  });

  it('open only https addresses', () => {
    const { native, calls } = inApp();
    native.openExternal('http://example.org');
    native.openExternal('javascript:alert(1)');
    native.openExternal('file:///etc/passwd');
    expect(calls).toEqual([]);
  });

  it('are all safe when the bridge is absent', async () => {
    const { native, hooks } = inBrowser();
    expect(native.present).toBe(false);
    expect(native.platform()).toBe('web');
    expect(native.appVersion()).toBe('');
    expect(() => {
      native.haptic('heavy');
      native.keepScreenOn(true);
      native.openExternal('https://example.org');
      native.exit();
    }).not.toThrow();
    expect(await native.exportFile('a.json', '{}')).toBe(false);
    expect(await native.importFile()).toBeNull();
    // The hooks are there all the same, and harmless.
    expect(hooks.onBack()).toBe(false);
    hooks.onExportResult(true);
    hooks.onImportResult(null);
  });

  it('are all safe when the bridge throws', async () => {
    const boom = () => {
      throw new Error('bridge gone');
    };
    const bridge: NativeBridge = {
      platform: boom,
      appVersion: boom,
      insets: boom,
      haptic: boom,
      keepScreenOn: boom,
      exportFile: boom,
      importFile: boom,
      openExternal: boom,
      exit: boom,
    };
    const native = createNative({ host: { NileNative: bridge }, style: null, web: {} });
    expect(native.platform()).toBe('web');
    expect(native.appVersion()).toBe('');
    expect(() => {
      native.haptic('tap');
      native.keepScreenOn(false);
      native.openExternal('https://example.org');
      native.exit();
    }).not.toThrow();
    expect(await native.exportFile('a.json', '{}')).toBe(false);
    expect(await native.importFile()).toBeNull();
  });

  it('use the browser stand-ins when there is no bridge', async () => {
    const done: string[] = [];
    const { native } = inBrowser({
      download: (name: string, text: string) => {
        done.push(`download ${name} ${text}`);
        return true;
      },
      pickFile: async () => 'picked text',
      open: (url: string) => void done.push(`open ${url}`),
      vibrate: (ms: number) => void done.push(`buzz ${ms > 0}`),
    });
    expect(await native.exportFile('save.json', '{"a":1}')).toBe(true);
    expect(await native.importFile()).toBe('picked text');
    native.openExternal('https://example.org');
    native.haptic('tap');
    expect(done).toEqual(['download save.json {"a":1}', 'open https://example.org', 'buzz true']);
  });
});

describe('files through the bridge', () => {
  it('resolve an export when Android reports the result', async () => {
    const { native, hooks, calls } = inApp();
    const pending = native.exportFile('nile-dev-day99.json', '{"game":1}');
    expect(calls).toEqual(['export nile-dev-day99.json {"game":1}']);
    hooks.onExportResult(true);
    expect(await pending).toBe(true);
    const refused = native.exportFile('again.json', '{}');
    hooks.onExportResult(false);
    expect(await refused).toBe(false);
    // A result nobody is waiting for is ignored.
    hooks.onExportResult(true);
  });

  it('resolve an import with the text of the file, sent as base64', async () => {
    const { native, hooks, calls } = inApp();
    const text = '{"place":"Mennefer","note":"dép\u00f4t \u2014 \u{13000}"}';
    const pending = native.importFile();
    expect(calls).toEqual(['import']);
    hooks.onImportResult(base64(text));
    expect(await pending).toBe(text);
  });

  it('resolve an import with null when no file was chosen or the bytes are not base64', async () => {
    const { native, hooks } = inApp();
    const cancelled = native.importFile();
    hooks.onImportResult(null);
    expect(await cancelled).toBeNull();
    const garbled = native.importFile();
    hooks.onImportResult('%%% not base64 %%%');
    expect(await garbled).toBeNull();
  });

  it('give up on an earlier request when a new one starts', async () => {
    const { native, hooks } = inApp();
    const first = native.importFile();
    const second = native.importFile();
    expect(await first).toBeNull();
    hooks.onImportResult(base64('second'));
    expect(await second).toBe('second');
  });

  it('decode base64 text', () => {
    expect(decodeBase64Text(base64('plain'))).toBe('plain');
    expect(decodeBase64Text('')).toBe('');
    expect(decodeBase64Text('***')).toBeNull();
  });
});

describe('the hooks', () => {
  it('are hung on the window and taken off again', () => {
    const { native, host } = inApp();
    expect(typeof host.__nile?.onBack).toBe('function');
    expect(Object.keys(host.__nile as object).sort()).toEqual(
      ['onBack', 'onExportResult', 'onImportResult', 'onPause', 'onResume', 'setInsets'].sort(),
    );
    native.destroy();
    expect(host.__nile).toBeUndefined();
  });

  it('can be made where there is no window at all', () => {
    const native = createNative();
    expect(native.present).toBe(false);
    expect(native.back()).toBe(false);
    native.destroy();
  });
});
