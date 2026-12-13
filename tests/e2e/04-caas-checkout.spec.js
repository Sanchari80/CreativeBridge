import { test, expect } from '@playwright/test';

test('AppLink promotion checkout supports repeat purchases after confirmed payment', async ({ page }, testInfo) => {
  const apiCalls = [];
  const externalTrxIds = ['123456789012', '123456789013'];
  let initiationCount = 0;
  await page.route('**/api/caas', async route => {
    const request = route.request();
    const body = request.postDataJSON();
    apiCalls.push(body);

    if (body.action === 'initiate') {
      const index = initiationCount++;
      return route.fulfill({ json: { externalTrxId: externalTrxIds[index], requestCorrelator: `1234567890123456789${index}` } });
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
  const assertDialogFits = async currentDialog => {
    const dimensions = await currentDialog.evaluate(element => {
      const rect = element.getBoundingClientRect();
      const navbar = document.querySelector('#caas-checkout-test-navbar');
      const navbarRect = navbar.getBoundingClientRect();
      const point = document.elementFromPoint(innerWidth / 2, Math.min(40, navbarRect.bottom - 1));
      return {
        left: rect.left,
        right: rect.right,
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
        aboveNavbar: element.contains(point),
      };
    });
    expect(dimensions.left).toBeGreaterThanOrEqual(0);
    expect(dimensions.right).toBeLessThanOrEqual(dimensions.viewportWidth);
    expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth);
    expect(dimensions.aboveNavbar).toBeTruthy();
  };

  const completeCheckout = async () => {
    const currentDialog = page.getByRole('dialog');
    await expect(currentDialog.getByRole('heading', { name: 'Promote Your Work' })).toBeVisible();
    await expect(currentDialog.getByText('৳5', { exact: true })).toBeVisible();
    await assertDialogFits(currentDialog);
    await currentDialog.getByRole('button', { name: 'Next → Pay ৳5' }).click();

    await currentDialog.getByLabel('Banglalink number').fill('01912345678');
    await assertDialogFits(currentDialog);
    await currentDialog.getByRole('button', { name: 'Send OTP · ৳5' }).click();

    await currentDialog.getByLabel('OTP').fill('123456');
    await assertDialogFits(currentDialog);
    await currentDialog.getByRole('button', { name: 'Verify OTP · Pay ৳5' }).click();
    await expect(page.getByRole('heading', { name: 'Promotion is live' })).toBeVisible();
  };

  await completeCheckout();
  await expect(page.getByText('Successful demo promotions: 1')).toBeVisible();
  await expect(page.getByText('No real AppLink charge was made.')).toBeVisible();
  await page.locator('main').screenshot({ path: testInfo.outputPath('applink-promotion-demo.png') });

  await page.getByRole('button', { name: 'Promote this work again' }).click();
  await expect(page.getByRole('dialog').getByText(/Previous bid: active/)).toBeVisible();
  await completeCheckout();
  await expect(page.getByText('Successful demo promotions: 2')).toBeVisible();

  const submittedBids = await page.evaluate(() => window.__submittedBids);
  expect(submittedBids).toHaveLength(2);
  expect(submittedBids.map(bid => bid[4].externalTrxId)).toEqual(externalTrxIds);
  expect(submittedBids.every(bid => bid[4].status === 'paid' && bid[3] === 5)).toBeTruthy();
  expect(apiCalls).toEqual([
    { action: 'initiate', phone: '8801912345678', tokens: 5, category: 'writer', workId: 'test-work', workTitle: 'Test work', email: 'artist@example.com' },
    { action: 'verify', externalTrxId: externalTrxIds[0], requestCorrelator: '12345678901234567890', phone: '01912345678', otp: '123456' },
    { action: 'initiate', phone: '8801912345678', tokens: 5, category: 'writer', workId: 'test-work', workTitle: 'Test work', email: 'artist@example.com' },
    { action: 'verify', externalTrxId: externalTrxIds[1], requestCorrelator: '12345678901234567891', phone: '01912345678', otp: '123456' },
  ]);
});

test('Painter My Work offers promotion for each owned artwork', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    const { mountTalentWorkActions } = await import('/tests/fixtures/TalentWorkActionsHarness.jsx');
    mountTalentWorkActions();
  });

  const promoteButton = page.getByRole('button', { name: 'Promote Test Artwork with AppLink' });
  for (const width of [320, 350, 375, 390, 414, 430, 768, 900, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(promoteButton).toBeVisible();
    const layout = await promoteButton.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return {
        right: rect.right,
        viewportWidth: document.documentElement.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
      };
    });
    expect(layout.right).toBeLessThanOrEqual(layout.viewportWidth);
    expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
  }

  await promoteButton.click();
  await expect.poll(() => page.evaluate(() => window.__promotionSelection)).toMatchObject({
    category: 'painter',
    work: { id: 'artwork123', title: 'Test Artwork' },
  });
});
