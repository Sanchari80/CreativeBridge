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
