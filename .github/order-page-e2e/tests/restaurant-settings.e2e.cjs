const { test, expect } = require('@playwright/test');

test('restaurant settings use mobile panels or desktop preview and require an explicit save', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'chromium-tablet') await page.setViewportSize({ width: 1024, height: 1194 });
  const writes = [];
  const me = {
    user: { id: 'settings-owner', name: 'Settings Owner', email: 'settings@example.test' },
    mode: 'web',
    restaurants: [{ _id: 'settings-restaurant', name: 'Test Grill', isOwner: true }],
    workplace: {
      restaurant: { _id: 'settings-restaurant', name: 'Test Grill' },
      roleNames: ['Owner'], isOwner: true, isPrimaryOwner: true, hasPin: false,
      permissions: ['settings:manage', 'orders:view'],
      branch: { _id: 'settings-branch', name: 'Main' }, allBranches: true,
      branches: [{ _id: 'settings-branch', name: 'Main' }], calls: [],
      settings: {
        onboarded: true, taxSet: true,
        taxByPaymentMethod: { cash: 0, card: 0, jazzcash: 0, easypaisa: 0, bank: 0 },
        whatsappTemplates: { winback: '', reservation: '' },
        receipt: { showVerificationQr: false },
        kitchen: { layout: 'standard' },
      },
    },
  };
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api\/v1/, '');
    if (request.method() !== 'GET') {
      writes.push({ method: request.method(), path });
      return route.fulfill({ status: 400, json: { message: 'Unexpected write' } });
    }
    if (path === '/me') return route.fulfill({ json: me });
    if (path === '/orders/stream') return route.fulfill({ status: 204 });
    return route.fulfill({ json: [] });
  });
  await page.goto('/settings/restaurant');
  await expect(page.getByRole('textbox', { name: 'Restaurant name' })).toBeVisible();
  const panel = page.getByRole('group', { name: 'Restaurant settings' });
  const preview = page.getByRole('combobox', { name: 'Print preview type' });
  const desktop = await page.evaluate(() => {
    const container = document.querySelector('[class*="@container/restaurant"]');
    return window.matchMedia('(min-width: 64rem)').matches && container.getBoundingClientRect().width >= 704;
  });
  if (desktop) {
    await expect(panel).toBeHidden();
    await expect(preview).toBeVisible();
    await preview.selectOption('kitchen');
  } else {
    await expect(panel).toBeVisible();
    await expect(preview).toBeHidden();
    await expect(page.getByTitle('Receipt preview')).toBeHidden();
    await panel.getByText('Kitchen', { exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Restaurant name' })).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Restaurant details' })).toBeHidden();
  }
  await expect(page.getByTitle('Kitchen slip preview')).toBeVisible();
  const paper = page.getByTitle('Kitchen slip preview').locator('..').locator('..');
  await expect(paper).toBeVisible();
  const previewWidth = await paper.evaluate(el => ({ paper: el.getBoundingClientRect().width, available: el.parentElement.clientWidth }));
  expect(previewWidth.paper).toBeGreaterThanOrEqual(Math.min(512, previewWidth.available - 32) - 2);
  await page.getByRole('combobox', { name: 'Sample ticket' }).selectOption('cancelled');
  await expect(page.getByTitle('Kitchen slip preview')).toHaveAttribute('srcdoc', /standard cancelled/);
  const discard = page.getByRole('button', { name: 'Discard' });
  const save = page.getByRole('button', { name: 'Save changes' });
  await expect(discard).toBeDisabled();
  await expect(save).toBeDisabled();
  if (desktop) await preview.selectOption('invoice');
  else {
    await panel.getByText('Invoice', { exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Restaurant details' })).toBeHidden();
  }
  await page.getByText('Invoice verification QR', { exact: true }).click();
  await expect(save).toBeEnabled();
  await expect(discard).toBeEnabled();
  await discard.click();
  await expect(save).toBeDisabled();
  await expect(page.getByRole('switch', { name: 'Invoice verification QR' })).not.toBeChecked();
  const dimensions = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: window.innerWidth }));
  expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
  expect(writes).toEqual([]);
});
