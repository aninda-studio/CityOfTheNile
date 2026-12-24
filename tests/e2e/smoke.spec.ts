// SPDX-License-Identifier: GPL-3.0-or-later
//
// The least the app must do: load without an error, and pass its own self-test in the real page.
import { expect, type Page, test } from '@playwright/test';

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
