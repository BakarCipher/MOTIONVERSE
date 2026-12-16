import { test, expect } from '@playwright/test';
const worlds = [
  'chromatic-core',
  'cosmic-drift',
  'digital-terrain',
  'liquid-dimension',
  'particle-universe',
];
test('public routes and responsive navigation render without client errors', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const route of [
    '/',
    '/worlds',
    '/projects',
    '/projects/iridescent-forms',
    '/studio',
    '/services',
    '/contact',
    '/login',
    '/register',
    '/missing',
  ]) {
    await page.goto(route);
    await expect(page.locator('h1')).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page
    .getByRole('navigation', { name: 'Mobile navigation' })
    .getByRole('link', { name: 'Material lab' })
    .click();
  await expect(page).toHaveURL(/\/lab/);
  expect(errors).toEqual([]);
});
for (const world of worlds)
  test(`software WebGL renders ${world}`, async ({ page }) => {
    await page.goto(`/worlds/${world}`);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
    await page.waitForTimeout(800);
    const pixels = await page.locator('canvas').evaluate((c: HTMLCanvasElement) => {
      const gl = c.getContext('webgl2');
      if (!gl) return false;
      const b = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, b);
      const colors = new Set<string>();
      for (let i = 0; i < b.length; i += 4 * 97) colors.add(`${b[i]},${b[i + 1]},${b[i + 2]}`);
      return { colors: colors.size, renderer: gl.getParameter(gl.RENDERER) };
    });
    expect(pixels).toBeTruthy();
    if (pixels) expect(pixels.colors).toBeGreaterThan(3);
  });
test('lab validates JSON, changes real controls, and exports PNG/JSON', async ({ page }) => {
  await page.goto('/lab');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 30000 });
  await page.getByLabel('Geometry', { exact: true }).selectOption('sphere');
  await page.getByLabel('Base color', { exact: true }).fill('#22d3ee');
  await page.getByLabel('Metalness', { exact: true }).fill('0.4');
  await expect(page.getByLabel('Metalness', { exact: true })).toHaveValue('0.4');
  const jsonDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  expect((await jsonDownload).suggestedFilename()).toBe('motionverse-preset.json');
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"shader":"unsafe"}'),
  });
  await expect(page.getByRole('status').filter({ hasText: 'Invalid preset' })).toContainText(
    'Invalid preset',
  );
  const pngDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Capture PNG' }).click();
  expect((await pngDownload).suggestedFilename()).toBe('motionverse-scene.png');
});
test('reduced motion and mobile widths remain usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/worlds', '/projects', '/contact', '/lab']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
  }
});
