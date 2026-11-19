import { test, expect } from '@playwright/test';

test('PWA manifest, icons and service worker are reachable', async ({ page, request }) => {
  await page.goto('/');

  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest.name).toBe('Creative Bridge');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);

  for (const iconPath of ['/icon.png', '/icon-192.png', '/apple-touch-icon.png']) {
    const icon = await request.get(iconPath);
    expect(icon.ok()).toBeTruthy();
  }

  const sw = await request.get('/sw.js');
  expect(sw.ok()).toBeTruthy();
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
});

