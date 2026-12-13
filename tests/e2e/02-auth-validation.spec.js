import { test, expect } from '@playwright/test';
import { sanitizeUserProfile } from '../../src/utils/userProfile.js';

test('user profile sanitization never retains the authentication password', () => {
  const profile = sanitizeUserProfile({
    email: 'member@example.test',
    name: 'Test Member',
    password: 'should-not-be-persisted',
  });

  expect(profile).toEqual({ email: 'member@example.test', name: 'Test Member' });
});

test('login rejects missing credentials with a visible validation state', async ({ page }) => {
  await page.goto('/');
  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('Login failed');
    await dialog.accept();
  });
  await page.getByText('ENTER DASHBOARD').click();
  await expect(page.getByText('Welcome Back')).toBeVisible();
});

test('password visibility toggle changes the password input type', async ({ page }) => {
  await page.goto('/');
  const password = page.getByPlaceholder('Password *');
  await password.fill('secure-test-password');
  await expect(password).toHaveAttribute('type', 'password');

  await page.getByTitle('Show password').click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByTitle('Hide password').click();
  await expect(password).toHaveAttribute('type', 'password');
});

test('signup validates required fields before Firebase create', async ({ page }) => {
  await page.goto('/');
  await page.getByText('Sign Up ♪').click();
  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('All required fields');
    await dialog.accept();
  });
  await page.getByText('JOIN NOW').click();
  await expect(page.getByText('Join the Stage')).toBeVisible();
});
