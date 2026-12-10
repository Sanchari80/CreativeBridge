import { test, expect } from '@playwright/test';

test('AppLink promotion checkout stays within the viewport and submits after confirmed payment', async ({ page }) => {
  const apiCalls = [];
  await page.route('**/api/caas', async route => {
    const request = route.request();
    const body = request.postDataJSON();
    apiCalls.push(body);

    if (body.action === 'initiate') {
      return route.fulfill({ json: { externalTrxId: '123456789012', requestCorrelator: '12345678901234567890' } });
    }
    if (body.action === 'verify') return route.fulfill({ json: { ok: true, statusCode: 'S1000' } });
    return route.fulfill({ status: 404, json: { error: 'Unexpected CaaS route' } });
  });

  await page.goto('/');
  await page.evaluate(async () => {
    const { mountCaasCheckout } = await import('/tests/fixtures/CaasCheckoutHarness.jsx');
    mountCaasCheckout();
  });

  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText(/Previous bid:/)).toHaveCount(0);
  await expect(dialog.getByText(/AppLink CaaS/)).toBeVisible();
  const assertDialogFits = async () => {
    const dimensions = await dialog.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
      };
    });
    expect(dimensions.left).toBeGreaterThanOrEqual(0);
    expect(dimensions.right).toBeLessThanOrEqual(dimensions.viewportWidth);
    expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
  };

  await expect(dialog.getByRole('heading', { name: 'Promote Your Work' })).toBeVisible();
  await expect(dialog.getByText('৳5', { exact: true })).toBeVisible();
  await assertDialogFits();
  await dialog.getByRole('button', { name: 'Next → Pay ৳5' }).click();

  await dialog.getByLabel('Banglalink number').fill('01912345678');
  await assertDialogFits();
  await dialog.getByRole('button', { name: 'Send OTP · ৳5' }).click();

  await dialog.getByLabel('OTP').fill('123456');
  await assertDialogFits();
  await dialog.getByRole('button', { name: 'Verify OTP · Pay ৳5' }).click();
  await expect(page.getByText('Checkout complete')).toBeVisible();

  expect(apiCalls).toEqual([
    { action: 'initiate', phone: '8801912345678', tokens: 5, category: 'writer', workId: 'test-work', workTitle: 'Test work', email: 'artist@example.com' },
    { action: 'verify', externalTrxId: '123456789012', requestCorrelator: '12345678901234567890', phone: '01912345678', otp: '123456' },
  ]);
  const submittedBid = await page.evaluate(() => window.__submittedBid);
  expect(submittedBid[3]).toBe(5);
  expect(submittedBid[4]).toEqual({ provider: 'applink-caas', status: 'paid', externalTrxId: '123456789012' });
});
