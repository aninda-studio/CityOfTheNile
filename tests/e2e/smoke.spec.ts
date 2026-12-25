// SPDX-License-Identifier: GPL-3.0-or-later
//
// The least the app must do: load without an error, and pass its own self-test in the real page.
import { expect, type Page, test } from '@playwright/test';
import { openApp, startById, TEST_MISSION } from './helpers';

/** Everything the page reports as an error while a test runs. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('the page loads without errors', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page).toHaveTitle(/Civilization of the Nile/);
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await expect(page.locator('[data-act="missions"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the self-test passes in the real app and says so on the page', async ({ page }) => {
  const errors = watchErrors(page);
  const lines: string[] = [];
  page.on('console', (m) => {
    if (m.text().startsWith('NILE_SELFTEST')) lines.push(m.text());
  });
  await page.goto('/?selftest=1');
  const line = page.locator('[data-selftest]');
  await expect(line).toHaveAttribute('data-selftest', /pass|fail/, { timeout: 70_000 });
  // The reason for a failure is in the line itself: show it in the report.
  expect(await line.textContent()).toMatch(/passed/);
  await expect(line).toHaveAttribute('data-selftest', 'pass');
  expect(lines).toHaveLength(1);
  expect(lines[0]).toMatch(/^NILE_SELFTEST PASS /);
  expect(errors).toEqual([]);
});

test('the self-test leaves the saves of the device alone', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('nile.save.auto', 'kept'));
  await page.goto('/?selftest=1');
  await expect(page.locator('[data-selftest]')).toHaveAttribute('data-selftest', /pass|fail/, {
    timeout: 70_000,
  });
  expect(await page.evaluate(() => localStorage.getItem('nile.save.auto'))).toBe('kept');
  await page.evaluate(() => localStorage.removeItem('nile.save.auto'));
});

test("the page's security policy lets the whole game run and refuses everything from outside", async ({
  page,
}) => {
  // Every refusal is noted from the first moment of the page on.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __refused: string[] }).__refused = seen;
    document.addEventListener('securitypolicyviolation', (e) => {
      seen.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  const refused = (): Promise<string[]> =>
    page.evaluate(() => (window as unknown as { __refused: string[] }).__refused.slice());

  await openApp(page);
  const policy = page.locator('meta[http-equiv="Content-Security-Policy"]');
  await expect(policy).toHaveAttribute('content', /default-src 'none'; script-src 'self';/);
  for (const act of ['about', 'settings', 'missions']) {
    await page.locator(`[data-act="${act}"]`).tap();
    await expect(page.locator(`[data-screen="${act}"]`)).toBeVisible();
    await page.evaluate(() => (window as unknown as { __nile: { onBack(): boolean } }).__nile.onBack());
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
  }
  // Some days of play, with the sound, and a game saved to a file.
  await startById(page, TEST_MISSION);
  await page.locator('[data-speed="8"]').tap();
  await page.waitForTimeout(2000);
  await page.locator('[data-point="menu"]').tap();
  await page.locator('[data-act="save"]').tap();
  const coming = page.waitForEvent('download');
  await page.locator('[data-act="save-file"]').tap();
  await coming;
  expect(await refused()).toEqual([]);

  // And the policy is a real one: a request to another host and a script written into the page are refused.
  await page.evaluate(async () => {
    await fetch('https://example.invalid/').catch(() => undefined);
    const script = document.createElement('script');
    script.textContent = 'window.__ran = true;';
    document.head.append(script);
  });
  await expect.poll(async () => (await refused()).length).toBe(2);
  expect((await refused()).join(' | ')).toMatch(
    /connect-src https:\/\/example\.invalid.*script-src-elem inline/,
  );
  expect(await page.evaluate(() => (window as unknown as { __ran?: boolean }).__ran)).toBeUndefined();
});
