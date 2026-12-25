// SPDX-License-Identifier: GPL-3.0-or-later
// What the desktop program promises, read from its files without starting it: it serves the game's own
// files and no others, it cannot be used to run other people's code, and its tools are pinned. The
// program itself is driven by desktop/tests/program.test.mjs.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

/** desktop/src/pages.mjs, which is plain JavaScript. */
interface Pages {
  fileFor(root: string, address: string): string | null;
  answer(root: string, request: { url: string; method: string }): Promise<Response>;
  isOwnAddress(address: string): boolean;
  isWebPage(address: string): boolean;
}

describe('the files of the desktop program', () => {
  let pages: Pages;
  let dir: string;
  let root: string;
  beforeAll(async () => {
    pages = (await import(pathToFileURL(join(ROOT, 'desktop/src/pages.mjs')).href)) as Pages;
    dir = mkdtempSync(join(tmpdir(), 'nile-pages-'));
    root = join(dir, 'web');
    mkdirSync(join(root, 'assets'), { recursive: true });
    writeFileSync(join(root, 'index.html'), 'the page');
    writeFileSync(join(root, 'assets', 'index-a1.js'), 'the script');
    writeFileSync(join(root, 'sw.js'), 'the worker');
    writeFileSync(join(root, 'notes.txt'), 'not of the game');
    writeFileSync(join(dir, 'secret.json'), 'not of the game');
  });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('are served with their kind, and the kind is binding', async () => {
    const page = await pages.answer(root, { url: 'nile://game/index.html?selftest=1', method: 'GET' });
    expect(page.status).toBe(200);
    expect(await page.text()).toBe('the page');
    expect(page.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(page.headers.get('x-content-type-options')).toBe('nosniff');
    const script = await pages.answer(root, { url: 'nile://game/assets/index-a1.js', method: 'GET' });
    expect(script.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
  });

  it('are the only ones that can be reached', async () => {
    for (const url of [
      'nile://game/../secret.json',
      'nile://game/%2e%2e/secret.json',
      'nile://game/..%2fsecret.json',
      'nile://game/assets/..%2f..%2fsecret.json',
      'nile://game/..%5csecret.json',
      'nile://game/index.html%00.js',
      'nile://game/%E0%A4%A.js',
      'nile://game/notes.txt',
      'nile://game/assets',
      'nile://game/missing.js',
      'nile://other/index.html',
      'nile://game.example/index.html',
      'file:///etc/passwd',
    ]) {
      expect((await pages.answer(root, { url, method: 'GET' })).status, url).toBe(404);
    }
    expect((await pages.answer(root, { url: 'nile://game/index.html', method: 'POST' })).status).toBe(404);
  });

  it('are told apart from the web', () => {
    expect(pages.isOwnAddress('nile://game/index.html')).toBe(true);
    expect(pages.isOwnAddress('blob:nile://game/6f3a')).toBe(true);
    for (const other of [
      'nile://game.example/',
      'https://game/',
      'blob:https://game/1',
      'data:text/html,x',
    ]) {
      expect(pages.isOwnAddress(other), other).toBe(false);
    }
    expect(pages.isWebPage('https://example.org/book')).toBe(true);
    for (const other of ['http://example.org/', 'file:///etc/passwd', 'javascript:alert(1)', 'no address']) {
      expect(pages.isWebPage(other), other).toBe(false);
    }
  });
});

/** The part of the builder's settings that names the packages. */
interface Settings {
  win: { target: { target: string; arch: string }[] };
  nsis: { artifactName: string };
  portable: { artifactName: string };
  mac: { target: string[]; artifactName: string };
  linux: { target: { target: string; arch: string }[]; artifactName: string };
}

describe('the desktop packages', () => {
  it('are made with every door shut through which another program could run code in the game', async () => {
    const address = pathToFileURL(join(ROOT, 'desktop/electron-builder.config.mjs')).href;
    const { default: config } = (await import(address)) as { default: Record<string, unknown> };
    expect(config.electronFuses).toEqual({
      runAsNode: false,
      enableNodeOptionsEnvironmentVariable: false,
      enableNodeCliInspectArguments: false,
      enableEmbeddedAsarIntegrityValidation: true,
      onlyLoadAppFromAsar: true,
      grantFileProtocolExtraPrivileges: false,
    });
    expect(config).toMatchObject({
      asar: true,
      publish: null,
      extraMetadata: { version: (JSON.parse(read('package.json')) as { version: string }).version },
    });
  });

  it('all go into the release and the test build, and the notes say which is for whom', async () => {
    const address = pathToFileURL(join(ROOT, 'desktop/electron-builder.config.mjs')).href;
    const { default: config } = (await import(address)) as { default: Settings };
    const { win, nsis, portable, mac, linux } = config;
    expect(win.target.map(({ target, arch }) => `${target} ${arch}`)).toEqual(['nsis x64', 'portable x64']);
    expect(mac.target).toEqual(['dmg']);
    expect(linux.target.map(({ target, arch }) => `${target} ${arch}`)).toEqual(['AppImage x64', 'deb x64']);
    const names = [
      nsis.artifactName.replace('${ext}', 'exe'),
      portable.artifactName.replace('${ext}', 'exe'),
      ...['arm64', 'x64'].map((arch) => mac.artifactName.replace('${arch}', arch).replace('${ext}', 'dmg')),
      ...linux.target.map(({ target }) => linux.artifactName.replace('${ext}', target)),
    ];
    // The test build looks for the same files as the release, to say which of them it had to leave out.
    const lists = [...read('.github/workflows/ci.yml').matchAll(/for end in ([\s\S]+?); do/g)];
    expect(lists).toHaveLength(2);
    for (const [, list = ''] of lists) {
      expect(list.split(/[\s\\]+/).map((end) => `civilization-of-the-nile-\${version}-${end}`)).toEqual(
        names,
      );
    }
    const notes = read('scripts/ci/which-file.md');
    for (const name of names) expect(notes).toContain(`\`-${name.split('${version}-')[1]}\``);
  });

  it('are signed only in builds of the default branch, and are made without any certificate', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toContain(
      "SIGN_DESKTOP: ${{ github.ref == format('refs/heads/{0}', github.event.repository.default_branch) }}",
    );
    const lines = ci.split('\n').filter((line) => /secrets\.NILE_(MAC|APPLE|WINDOWS)_/.test(line));
    expect(lines).toHaveLength(7);
    for (const line of lines) expect(line).toMatch(/env\.SIGN_DESKTOP == 'true' && secrets\.\w+ \|\| ''/);
  });

  it('keep the page in its sandbox', () => {
    const main = read('desktop/src/main.mjs');
    for (const rule of [
      'sandbox: true',
      'contextIsolation: true',
      'nodeIntegration: false',
      'webSecurity: true',
    ]) {
      expect(main).toContain(rule);
    }
    expect(main).toContain('app.enableSandbox()');
    expect(main).not.toMatch(/preload|ipcMain|bypassCSP|allowServiceWorkers|'no-sandbox'\)?\s*;.*append/);
  });

  it('are built with pinned tools', () => {
    const { devDependencies, dependencies } = JSON.parse(read('desktop/package.json')) as Record<
      string,
      Record<string, string> | undefined
    >;
    expect(dependencies).toBeUndefined();
    for (const version of Object.values(devDependencies ?? {})) expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
