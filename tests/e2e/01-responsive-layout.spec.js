import { test, expect } from '@playwright/test';

test('login screen fits the screen and has no horizontal overflow', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Welcome Back')).toBeVisible();
  await expect(page.getByPlaceholder('Email *')).toBeVisible();
  await expect(page.getByPlaceholder('Password *')).toBeVisible();

  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));

  expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewportWidth);
  await page.screenshot({ path: `test-results/login-${test.info().project.name}.png`, fullPage: true });
});

test('signup screen remains usable and switches back to login', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Sign Up ♪').click();
  await expect(page.getByText('Join the Stage')).toBeVisible();
  await expect(page.getByText('Select Your Creative Role *')).toBeVisible();
  await expect(page.getByPlaceholder('Full Name *')).toBeVisible();
  await expect(page.getByPlaceholder('Email *')).toBeVisible();

  const layout = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);

  await page.getByText('Login ♫').click();
  await expect(page.getByText('Welcome Back')).toBeVisible();
});

test('navbar brand remains fully visible across phone and tablet widths', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const { mountNavbarHarness } = await import('/tests/fixtures/NavbarResponsiveHarness.jsx');
    mountNavbarHarness();
  });

  for (const width of [320, 350, 360, 375, 390, 414, 430, 768, 899, 900, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    const brand = page.locator('.brand-title');
    await expect(brand).toBeVisible();

    const measurements = await brand.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      return {
        left: bounds.left,
        right: bounds.right,
        viewportWidth: document.documentElement.clientWidth,
        textWidth: element.scrollWidth,
        visibleWidth: element.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
      };
    });

    expect(measurements.left).toBeGreaterThanOrEqual(0);
    expect(measurements.right).toBeLessThanOrEqual(measurements.viewportWidth);
    expect(measurements.textWidth).toBeLessThanOrEqual(measurements.visibleWidth);
    expect(measurements.documentWidth).toBeLessThanOrEqual(measurements.viewportWidth);
  }

  await page.setViewportSize({ width: 320, height: 844 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('button', { name: /Discover/ })).toBeVisible();
});
