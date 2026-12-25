// SPDX-License-Identifier: GPL-3.0-or-later
//
// The desktop program for Windows, macOS and Linux: one window that shows the game's own built page
// and can do nothing else. It is the same page that the browser and the Android app show, so there is
// no bridge between it and the computer: the page keeps its saved games as it does on the web, and
// writes and reads files through the system's own dialogs. How each point of Electron's security
// checklist is met is written in docs/design/notes/platforms.md.
//
//   --selftest        play the built-in test, print its one line and end: 0 passed, 1 failed, 2 no answer
//   --picture=<file>  with --selftest: keep a picture of the window (for the build machines)
import { app, BrowserWindow, dialog, Menu, protocol, session, shell } from 'electron';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answer, isOwnAddress, isWebPage, ORIGIN, SCHEME, START_PAGE } from './pages.mjs';

const NAME = 'Civilization of the Nile';
const APP_ID = 'io.github.anindastudio.civilizationofthenile';
const PAGES = app.isPackaged ? join(app.getAppPath(), 'web') : join(app.getAppPath(), '..', 'dist');
const SELF_TEST = app.commandLine.hasSwitch('selftest');
/** Read before the sandbox is asked for: from then on Electron no longer tells. */
const STARTED_UNSAFELY = app.commandLine.hasSwitch('no-sandbox');
/** Generous: a build machine without a graphics processor draws slowly. */
const SELF_TEST_LIMIT_MS = 240_000;
/** A link opens in the browser only if a finger, a button or a key was pressed this short a time ago. */
const PRESS_COUNTS_MS = 2000;
const RESTARTS_MAX = 3;

/** @type {BrowserWindow | null} */
let gameWindow = null;

/** What must be settled before Electron is ready: the address of the page, the sandbox, the folder for saves. */
function prepare() {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
  ]);
  app.enableSandbox();
  app.setAppUserModelId(APP_ID);
  // The game talks to nobody. Should anything try all the same, no name leads anywhere.
  app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
  app.commandLine.appendSwitch('disable-background-networking');
  if (app.isPackaged) {
    // Another program may not steer the finished game from outside.
    app.commandLine.removeSwitch('remote-debugging-port');
    app.commandLine.removeSwitch('remote-debugging-pipe');
  }
  if (SELF_TEST) {
    // The test must neither find nor touch the player's saved games: it gets a new folder of its own
    // among the system's temporary files, which the system clears away.
    app.setPath('userData', mkdtempSync(join(tmpdir(), 'nile-selftest-')));
  }
}

/** Every page this program could ever hold: no permission, no other address, no second window. */
function guardPages() {
  const { defaultSession } = session;
  // The spelling checker would fetch its word lists from the internet.
  defaultSession.setSpellCheckerEnabled(false);
  defaultSession.setPermissionRequestHandler((_contents, _permission, decide) => decide(false));
  defaultSession.setPermissionCheckHandler(() => false);
  defaultSession.setDevicePermissionHandler(() => false);
  defaultSession.webRequest.onBeforeRequest(({ url }, decide) => {
    const developerTools = !app.isPackaged && url.startsWith('devtools:');
    decide({ cancel: !isOwnAddress(url) && !developerTools });
  });
  app.on('web-contents-created', (_event, contents) => {
    let pressedAt = 0;
    contents.on('input-event', (_e, { type }) => {
      if (type === 'mouseUp' || type === 'keyUp' || type === 'touchEnd') pressedAt = Date.now();
    });
    contents.on('will-frame-navigate', (event) => {
      if (!isOwnAddress(event.url)) event.preventDefault();
    });
    contents.on('will-attach-webview', (event) => event.preventDefault());
    contents.setWindowOpenHandler(({ url }) => {
      if (isWebPage(url) && Date.now() - pressedAt < PRESS_COUNTS_MS) void shell.openExternal(url);
      return { action: 'deny' };
    });
  });
}

/** A saved game on its way to a file: the system asks where to; the player hears if it did not get there. */
function watchDownloads() {
  session.defaultSession.on('will-download', (event, item) => {
    if (item.getInitiatorOrigin() !== ORIGIN) {
      event.preventDefault();
      return;
    }
    item.setSaveDialogOptions({ defaultPath: join(app.getPath('documents'), item.getFilename()) });
    item.once('done', (_e, state) => {
      if (state === 'completed' || !gameWindow) return;
      const message = state === 'cancelled' ? 'No file was written.' : 'The file could not be written.';
      const detail = 'The game itself is still here. To try again, choose "Save to a file" once more.';
      void dialog.showMessageBox(gameWindow, { type: 'warning', title: NAME, message, detail });
    });
  });
}

/** Only macOS needs a menu: it shows one for every program. Elsewhere F11 is all there is to know. */
function setMenu() {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
    return;
  }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { label: 'View', submenu: [{ role: 'togglefullscreen' }] },
      { role: 'windowMenu' },
    ]),
  );
}

function openWindow() {
  const window = new BrowserWindow({
    // Under this name Electron remembers the window's size and place, and whether it filled the screen.
    name: 'game',
    windowStatePersistence: !SELF_TEST,
    title: NAME,
    width: 1280,
    height: 800,
    minWidth: 480,
    minHeight: 320,
    // The colour the page begins with, so that nothing flashes.
    backgroundColor: '#241b14',
    ...(process.platform === 'linux' ? { icon: join(PAGES, 'icons', 'icon-512.png') } : {}),
    // Hidden or minimised the game rests: the page is told, saves itself and falls silent. That is
    // what the usual throttling is for, so it stays on.
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      devTools: !app.isPackaged,
    },
  });
  gameWindow = window;
  window.on('closed', () => {
    gameWindow = null;
  });
  const { webContents } = window;
  webContents.on('before-input-event', (event, { type, key, isAutoRepeat }) => {
    if (process.platform === 'darwin' || type !== 'keyDown' || key !== 'F11' || isAutoRepeat) return;
    window.setFullScreen(!window.isFullScreen());
    event.preventDefault();
  });
  let restarts = 0;
  webContents.on('render-process-gone', (_event, { reason }) => {
    // The system stopped the page (mostly for want of memory). The game saves itself as it goes along.
    if (reason === 'clean-exit') return;
    if (++restarts <= RESTARTS_MAX && !SELF_TEST) webContents.reload();
    else app.exit(1);
  });
  if (SELF_TEST) watchSelfTest(webContents);
  void window.loadURL(SELF_TEST ? `${START_PAGE}?selftest=1` : START_PAGE);
}

/** Waits for the line the page writes, prints it and ends. @param {Electron.WebContents} contents */
function watchSelfTest(contents) {
  /** @param {number} code @param {string} line */
  const end = (code, line) => process.stdout.write(`${line}\n`, () => app.exit(code));
  console.log(`Electron ${process.versions.electron}, Chromium ${process.versions.chrome}, ${process.platform} ${process.arch}`);
  setTimeout(() => end(2, 'NILE_SELFTEST NONE The game gave no answer.'), SELF_TEST_LIMIT_MS);
  contents.on('console-message', async ({ message }) => {
    if (!message.startsWith('NILE_SELFTEST ')) return;
    const picture = app.commandLine.getSwitchValue('picture');
    if (picture) writeFileSync(picture, (await contents.capturePage()).toPNG());
    end(message.startsWith('NILE_SELFTEST PASS ') ? 0 : 1, message);
  });
}

/** An AppImage is started without the sandbox where the system forbids one. The game does not go along. */
function refuse() {
  const title = `${NAME} cannot start safely`;
  const text =
    'The game runs in a sandbox that keeps it apart from the rest of your computer, and it was started ' +
    'without one, most likely because this system does not let an AppImage set one up. On Ubuntu, Debian ' +
    'and Linux Mint please install the .deb file instead: it asks the system in the proper way.';
  if (SELF_TEST) console.log(`${title}. ${text}`);
  else dialog.showErrorBox(title, text);
  app.exit(1);
}

function start() {
  if (STARTED_UNSAFELY) {
    refuse();
    return;
  }
  protocol.handle(SCHEME, (request) => answer(PAGES, request));
  guardPages();
  watchDownloads();
  setMenu();
  openWindow();
}

prepare();
// One copy at a time: a second would write over the first one's saved games.
if (SELF_TEST || app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (gameWindow?.isMinimized()) gameWindow.restore();
    gameWindow?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(start);
} else {
  app.quit();
}
