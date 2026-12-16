import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : { channel: 'chromium' }),
  args: [
    '--no-sandbox',
    '--disable-features=RendererCodeIntegrity',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
  ],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.on('pageerror', (e) => console.log('CLIENT_ERROR:', e.message));
await page.goto(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173/');
await page.waitForTimeout(4500);
console.log('TITLE:', await page.title(), 'CANVASES:', await page.locator('canvas').count());
for (let y = 0; y < 6000; y += 700) {
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await page.waitForTimeout(300);
}
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(1000);
await page.screenshot({ path: '.local/home-desktop.png', fullPage: true });
await page.setViewportSize({ width: 390, height: 844 });
await page.reload();
await page.waitForTimeout(2500);
for (let y = 0; y < 6000; y += 600) {
  await page.evaluate((y) => window.scrollTo(0, y), y);
  await page.waitForTimeout(300);
}
await page.evaluate(() => window.scrollTo(0, 0));
await page.waitForTimeout(1000);
await page.screenshot({ path: '.local/home-mobile.png', fullPage: true });
await browser.close();
