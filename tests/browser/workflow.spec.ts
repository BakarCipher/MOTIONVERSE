import 'dotenv/config';
import { getTestAdmin } from '../helpers/admin';
import { test, expect } from '@playwright/test';
test('administrator uses the connected browser workflow', async ({ page }) => {
  test.setTimeout(120000);
  const admin = getTestAdmin();
  const name = `Browser experiment ${Date.now()}`;
  await page.goto('/login');
  await page.getByLabel('Email address').fill(admin.email);
  await page.getByLabel('Password', { exact: true }).fill(admin.password);
  await page.getByRole('button', { name: 'Enter your workspace' }).click();
  await expect(page).toHaveURL(/workspace/);
  await page.goto('/lab');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByLabel('Preset name').fill(name);
  await page.getByRole('button', { name: 'Save new' }).click();
  await expect(page.locator('.toast')).toContainText('Preset saved');
  await page.goto('/workspace');
  await page.getByRole('button', { name: 'Presets', exact: true }).click();
  const card = page.locator('.saved-preset').filter({ hasText: name });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: `Duplicate ${name}`, exact: true }).click();
  await expect(page.locator('.saved-preset').filter({ hasText: `${name} copy` })).toBeVisible();
  await card.getByRole('button', { name: `Rename ${name}`, exact: true }).click();
  await page.getByLabel('Preset name').fill(`${name} renamed`);
  await page.getByRole('button', { name: 'Save name', exact: true }).click();
  await expect(page.locator('.saved-preset').filter({ hasText: `${name} renamed` })).toBeVisible();
  for (const suffix of [' renamed', ' copy']) {
    await page.getByRole('button', { name: `Delete ${name}${suffix}`, exact: true }).click();
    await expect(
      page.getByRole('button', { name: `Delete ${name}${suffix}`, exact: true }),
    ).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Administration', exact: true }).click();
  await expect(page.locator('h1')).toHaveText('Overview');
  await page.getByRole('button', { name: 'Creative Projects', exact: false }).click();
  await expect(page.locator('.admin-record').first()).toBeVisible();
  await page.getByRole('button', { name: 'Website Content', exact: false }).click();
  await expect(page.locator('.admin-record').first()).toBeVisible();
  await page.getByRole('button', { name: 'User Management', exact: false }).click();
  await expect(page.locator('table')).toContainText(admin.email);
});
