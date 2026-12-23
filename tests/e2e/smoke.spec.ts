import { expect, test } from '@playwright/test';

test('the page loads without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await expect(page).toHaveTitle(/Civilization of the Nile/);
  expect(errors).toEqual([]);
});
