// SPDX-License-Identifier: GPL-3.0-or-later
//
// How the desktop program is packed for each system (docs/BUILDING.md tells how to run it).
//
// Nothing here needs a paid account. If the project ever has certificates, their owner stores them as
// repository secrets and the workflow hands them over in the variables that electron-builder reads
// itself: CSC_LINK and CSC_KEY_PASSWORD (macOS), APPLE_API_KEY, APPLE_API_KEY_ID and APPLE_API_ISSUER
// (Apple's check, "notarisation"), WIN_CSC_LINK and WIN_CSC_KEY_PASSWORD (Windows).
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

// GitHub hands over a secret that does not exist as an empty text, which must count as "not there".
for (const name of [
  'CSC_LINK',
  'CSC_KEY_PASSWORD',
  'WIN_CSC_LINK',
  'WIN_CSC_KEY_PASSWORD',
  'APPLE_API_KEY',
  'APPLE_API_KEY_ID',
  'APPLE_API_ISSUER',
]) {
  if (process.env[name] === '') delete process.env[name];
}
const macCertificate = process.env.CSC_LINK !== undefined;

/** @type {import('electron-builder').Configuration} */
export default {
  appId: 'io.github.anindastudio.civilizationofthenile',
  productName: 'Civilization of the Nile',
  copyright: 'The Civilization of the Nile contributors. GPL-3.0-or-later; pictures and text CC BY-SA 4.0.',
  // One version for all: the one in the main package.json.
  extraMetadata: { version },
  directories: { output: 'out', buildResources: 'icons' },
  files: ['package.json', 'src/**/*.mjs', { from: '../dist', to: 'web' }],
  // Electron's and Chromium's own licences are added by electron-builder.
  extraResources: [
    { from: '../LICENSE', to: 'LICENSE.txt' },
    { from: '../LICENSES', to: 'LICENSES' },
    { from: '../THIRD-PARTY-NOTICES.md', to: 'THIRD-PARTY-NOTICES.md' },
  ],
  asar: true,
  npmRebuild: false,
  electronLanguages: ['en', 'en-GB', 'en-US', 'en_GB'],
  // The Electron that is fetched must be, bit for bit, the one that the locked npm package names. (Looked
  // up only when something is packed, so that tests can read these settings without Electron.)
  electronDownload: {
    get checksums() {
      const list = new URL('node_modules/electron/checksums.json', import.meta.url);
      return JSON.parse(readFileSync(list, 'utf8'));
    },
  },
  // No updater is built in: the game never goes online.
  publish: null,
  // Doors through which another program could run its own code as if it were the game, all shut.
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
  },

  win: {
    icon: 'icon.png',
    target: [
      { target: 'nsis', arch: 'x64' },
      { target: 'portable', arch: 'x64' },
    ],
  },
  nsis: {
    // For this user only, so that no administrator is needed. Taking the game off keeps the saved games.
    oneClick: true,
    perMachine: false,
    deleteAppDataOnUninstall: false,
    differentialPackage: false,
    artifactName: 'civilization-of-the-nile-${version}-windows-x64-setup.${ext}',
  },
  portable: {
    // A new folder at every start: a second start must not empty the folder of the first.
    unpackDirName: false,
    artifactName: 'civilization-of-the-nile-${version}-windows-x64-portable.${ext}',
  },

  mac: {
    icon: 'icon-mac.png',
    category: 'public.app-category.simulation-games',
    // For the processor of the machine it is made on, or as asked for: --arm64 (Apple's) or --x64 (Intel).
    target: ['dmg'],
    artifactName: 'civilization-of-the-nile-${version}-macos-${arch}.${ext}',
    // Apple's own processors start signed programs only. Without a certificate the program is signed
    // "ad hoc", which says nothing about who made it; the player then allows it once by hand.
    ...(macCertificate ? {} : { identity: '-', hardenedRuntime: false }),
  },
  dmg: { writeUpdateInfo: false },

  linux: {
    icon: 'linux',
    target: [
      { target: 'AppImage', arch: 'x64' },
      { target: 'deb', arch: 'x64' },
    ],
    executableName: 'civilization-of-the-nile',
    syncDesktopName: true,
    category: 'Game;Simulation;StrategyGame',
    synopsis: 'A city-building game about ancient Egypt',
    maintainer: 'The Civilization of the Nile contributors',
    artifactName: 'civilization-of-the-nile-${version}-linux-x64.${ext}',
  },
  deb: {
    packageCategory: 'games',
    priority: 'optional',
    depends: [
      'libgtk-3-0',
      'libnss3',
      'libxss1',
      'libxtst6',
      'libatspi2.0-0',
      'libgbm1',
      'libasound2 | libasound2t64',
      'xdg-utils',
    ],
    recommends: [],
  },
  // The newer tool for AppImages: its files start without an extra system library (libfuse2) that
  // current Ubuntu versions no longer bring.
  toolsets: { appimage: '1.0.3' },
};
