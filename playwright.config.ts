import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// On the development machine Chromium is pre-installed at a fixed path; in CI it is
// installed by `npx playwright install chromium` and found automatically.
const localChromium = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';
const executablePath = existsSync(localChromium) ? localChromium : undefined;

// The usual run is Chromium as on a phone. With ENGINES=1 it is tests/e2e/engines.spec.ts alone, in the
// engines of Safari, Firefox and Chrome (`npx playwright install webkit firefox` fetches the first two).
const ENGINES = 'engines.spec.ts';
const engines = [
  { name: 'safari-iphone', use: { ...devices['iPhone 15 landscape'], launchOptions: {} } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'], launchOptions: {} } },
  { name: 'chrome', use: { ...devices['Desktop Chrome'] } },
];

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: { executablePath },
  },
  testMatch: process.env.ENGINES ? ENGINES : undefined,
  testIgnore: process.env.ENGINES ? undefined : ENGINES,
  projects: process.env.ENGINES
    ? engines
    : [
        {
          // A mid-range Android phone held sideways.
          name: 'phone-landscape',
          use: { ...devices['Pixel 7 landscape'] },
        },
        {
          name: 'phone-portrait',
          use: { ...devices['Pixel 7'] },
        },
      ],
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
