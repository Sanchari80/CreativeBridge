import { test, expect } from '@playwright/test';

test('PWA manifest, icons and service worker are reachable', async ({ page, request }) => {
  const productionUrl = 'http://127.0.0.1:4175';
  await page.goto(productionUrl);

  const manifestResponse = await request.get(`${productionUrl}/manifest.webmanifest`);
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe('Creative Bridge');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

  for (const assetPath of ['/icon.png', '/icon-192.png', '/apple-touch-icon.png', '/SKTix.jpg']) {
    const asset = await request.get(`${productionUrl}${assetPath}`);
    expect(asset.ok()).toBeTruthy();
  }

  const sw = await request.get(`${productionUrl}/sw.js`);
  expect(sw.ok()).toBeTruthy();
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
});

