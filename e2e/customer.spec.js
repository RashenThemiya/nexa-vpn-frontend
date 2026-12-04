import { test, expect } from '@playwright/test';

const pagination = { page: 1, pages: 1, total: 0 };
const customer = {
  id: 'browser-customer',
  name: 'Browser Customer',
  email: 'customer@example.test',
  role: 'CUSTOMER',
};
const tier = { id: '100gb', dataGb: 100, days: 30, priceLkr: 200 };
const plan = {
  id: 'video',
  name: 'Browser Video',
  network: 'Test',
  server: 'Test server',
  available: true,
  renewable: true,
  purchasesPaused: false,
  tiers: [tier],
};
const subscription = () => ({
  id: 'sub-one',
  planId: 'video',
  name: plan.name,
  serverId: 'server-one',
  server: 'Test server',
  dataGb: 100,
  mode: 'xui',
  configAvailable: true,
  startsAt: Date.now() - 86400000,
  expiresAt: Date.now() + 29 * 86400000,
  connectionVersion: 1,
});

// Deterministic API fixtures: these browser tests never contact a deployed API or issue real VPN clients/payments.
async function portal(context, options = {}) {
  const state = {
    authenticated: options.authenticated !== false,
    balance: 500,
    topups: [],
    orders: [],
    subscriptions: options.subscribed ? [subscription()] : [],
    submissions: [],
  };
  await context.route('https://accounts.google.com/**', (route) => route.abort());
  await context.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice(4);
    const method = request.method();
    let result;
    if (path === '/auth/session')
      result = { user: state.authenticated ? customer : null, csrfToken: 'browser-test-csrf' };
    else if (path === '/auth/google/challenge') result = { clientId: null };
    else if (path === '/auth/login') {
      state.authenticated = true;
      result = { user: customer, csrfToken: 'browser-test-csrf' };
    } else if (path === '/auth/logout') {
      state.authenticated = false;
      result = {};
    } else if (path === '/meta') result = { provisioningMode: 'xui' };
    else if (path === '/notifications/unread') result = { unread: 0 };
    else if (path === '/wallet')
      result = { balanceLkr: state.balance, transactions: [], pagination };
    else if (path === '/wallet/topups' && method === 'POST') {
      state.submissions.push({ path, body: request.postData() });
      state.topups.push({
        id: 'topup-one',
        amountLkr: 300,
        method: 'BANK_TRANSFER',
        status: 'PENDING',
        createdAt: Date.now(),
        receiptName: 'proof.png',
      });
      result = { status: 'PENDING' };
    } else if (path === '/wallet/topups')
      result = { topups: state.topups, pagination: { ...pagination, total: state.topups.length } };
    else if (path === '/payment-details')
      result = {
        paymentDetails: {
          bankTransfer: {
            enabled: true,
            bankName: 'Test bank',
            accountName: 'Browser Test',
            accountNumber: '12345',
            instructions: '',
          },
          mobileReload: null,
        },
      };
    else if (path === '/packages')
      result = {
        packages: [
          {
            ...plan,
            tiers: options.manyTiers
              ? Array.from({ length: 5 }, (_, i) => ({
                  ...tier,
                  id: `tier-${i}`,
                  dataGb: (i + 1) * 100,
                }))
              : plan.tiers,
          },
        ],
      };
    else if (path === '/packages/video/servers')
      result = { servers: [{ id: 'connection-one', name: 'Test server', available: true }] };
    else if (path === '/subscriptions') result = { subscriptions: state.subscriptions };
    else if (path === '/subscriptions/sub-one/usage')
      result = {
        status: 'live',
        updatedAt: Date.now(),
        usedBytes: 0,
        quotaBytes: 100 * 1024 ** 3,
        uploadedBytes: 0,
        downloadedBytes: 0,
        remainingBytes: 100 * 1024 ** 3,
      };
    else if (path === '/orders' && method === 'POST') {
      const body = request.postData();
      state.submissions.push({ path, body });
      state.balance -= 200;
      const order = {
        id: 'order-' + (state.orders.length + 1),
        name: plan.name,
        ...tier,
        method: 'WALLET',
        reference: 'Wallet payment',
        status: 'APPROVED',
        provisioningState: 'COMPLETE',
        createdAt: Date.now(),
      };
      state.orders.push(order);
      if (!state.subscriptions.length) state.subscriptions.push(subscription());
      result = { order };
    } else if (path === '/orders')
      result = {
        orders: state.orders,
        counts: {
          ALL: state.orders.length,
          APPROVED: state.orders.length,
          PENDING: 0,
          REJECTED: 0,
        },
        pagination: { ...pagination, total: state.orders.length },
      };
    else if (path === '/support') result = { tickets: [], pagination };
    else
      return route.fulfill({
        status: 500,
        json: { error: { message: 'Unexpected browser fixture route: ' + method + ' ' + path } },
      });
    return route.fulfill({ json: result });
  });
  return state;
}
async function payWithWallet(page, renewal = false) {
  if (!renewal) await page.getByRole('radio', { name: /Test server/ }).check();
  await page.getByRole('button', { name: 'Continue to payment' }).click();
  await page.getByRole('radio', { name: /Wallet/ }).check();
  await page.getByRole('button', { name: 'Review order' }).click();
  await page.getByRole('button', { name: 'Submit order' }).click();
  await expect(page).toHaveURL(/\/orders$/);
  await expect(page.getByText('Activated', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('customer signs in and returns to the requested wallet page', async ({ page, context }) => {
  await portal(context, { authenticated: false });
  await page.goto('/wallet');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email address').fill(customer.email);
  await page.getByLabel('Password', { exact: true }).fill('browser-test-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/wallet$/);
  await expect(page.locator('.wallet-balance-value strong')).toContainText('500');
});

test('top-up requires a receipt and submits one pending request without adding balance', async ({
  page,
  context,
}) => {
  const state = await portal(context);
  await page.goto('/wallet');
  await page.getByRole('button', { name: 'Top up wallet' }).click();
  await page.getByLabel('Amount (LKR)').fill('300');
  await page.getByLabel('Payment reference').fill('TEST-RECEIPT');
  await expect(page.getByRole('button', { name: 'Submit top-up receipt' })).toBeDisabled();
  await page.getByLabel(/Payment receipt/).setInputFiles({
    name: 'proof.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVuoAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await page.getByRole('button', { name: 'Submit top-up receipt' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText('Pending', { exact: true })).toBeVisible();
  await expect(page.locator('.wallet-balance-value strong')).toContainText('500');
  expect(state.submissions.filter((item) => item.path === '/wallet/topups')).toHaveLength(1);
});

test('wallet purchase completes without a receipt and refreshes a second tab balance', async ({
  page,
  context,
}) => {
  const state = await portal(context);
  const second = await context.newPage();
  await second.goto('/wallet');
  await expect(second.locator('.wallet-balance-value strong')).toContainText('500');
  await page.goto('/packages');
  await page.getByRole('button', { name: 'Buy package' }).click();
  await payWithWallet(page);
  await expect(second.locator('.wallet-balance-value strong')).toContainText('300');
  expect(state.submissions.filter((item) => item.path === '/orders')).toHaveLength(1);
  expect(state.submissions[0].body).toContain('WALLET');
  expect(state.submissions[0].body).not.toContain('name="receipt"');
});

test('renewal submits the existing subscription identity and bypasses new-server selection', async ({
  page,
  context,
}) => {
  const state = await portal(context, { subscribed: true });
  await page.goto('/');
  await page.getByRole('button', { name: 'Renew subscription' }).click();
  await expect(page.getByRole('group', { name: 'Choose your server' })).toHaveCount(0);
  await payWithWallet(page, true);
  expect(state.submissions[0].body).toContain('name="renewalSubscriptionId"');
  expect(state.submissions[0].body).toContain('sub-one');
});

test('support draft blocks internal navigation, can stay, then explicitly discard', async ({
  page,
  context,
}) => {
  await portal(context);
  await page.goto('/support');
  await page.getByRole('button', { name: 'New ticket' }).click();
  await page.getByLabel('Subject').fill('Unsent question');
  await page
    .getByRole('navigation', { name: 'Main navigation', exact: true })
    .getByRole('link', { name: 'Wallet' })
    .click();
  await expect(page.getByRole('dialog', { name: 'Leave this page?' })).toBeVisible();
  await page.getByRole('button', { name: 'Stay on page' }).click();
  await expect(page.getByLabel('Subject')).toHaveValue('Unsent question');
  await page
    .getByRole('navigation', { name: 'Main navigation', exact: true })
    .getByRole('link', { name: 'Wallet' })
    .click();
  await page.getByRole('button', { name: 'Discard and leave' }).click();
  await expect(page).toHaveURL(/\/wallet$/);
});

test('refreshing an unsent top-up displays a browser warning and cancellation retains its values', async ({
  page,
  context,
}) => {
  await portal(context);
  await page.goto('/wallet');
  await page.getByRole('button', { name: 'Top up wallet' }).click();
  await page.getByLabel('Amount (LKR)').fill('300');
  const warned = page.waitForEvent('dialog');
  const reload = page.reload({ timeout: 2000 }).catch(() => {});
  const warning = await warned;
  expect(warning.type()).toBe('beforeunload');
  await warning.dismiss();
  await reload;
  await expect(page.getByLabel('Amount (LKR)')).toHaveValue('300');
});

test('signing out clears the customer session in every open tab', async ({ page, context }) => {
  await portal(context);
  const second = await context.newPage();
  await page.goto('/wallet');
  await second.goto('/wallet');
  await expect(second.locator('.wallet-balance-value strong')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(second).toHaveURL(/\/login$/);
  await expect(second.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
});

test('browser Back preserves the current support draft when navigation is cancelled', async ({
  page,
  context,
}) => {
  await portal(context);
  await page.goto('/wallet');
  await page.getByRole('link', { name: 'Contact support' }).click();
  await page.getByRole('button', { name: 'New ticket' }).click();
  await page.getByLabel('Subject').fill('Browser Back draft');
  await page.evaluate(() => window.history.back());
  await page.getByRole('button', { name: 'Stay on page' }).click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(page.getByLabel('Subject')).toHaveValue('Browser Back draft');
});

test('checkout with five tiers can scroll to and select a server on a short screen', async ({
  context,
  page,
}) => {
  await portal(context, { manyTiers: true });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/packages');
  await page.getByRole('button', { name: 'Buy package' }).click();
  const dialog = page.getByRole('dialog');
  const server = dialog.locator('input[name="server"]').first();
  await expect(server).toBeInViewport();
  await expect(server).toBeChecked();
  const serverY = (await server.boundingBox()).y;
  const tierY = (await dialog.locator('input[name="tier"]').first().boundingBox()).y;
  expect(serverY).toBeLessThan(tierY);
  await server.scrollIntoViewIfNeeded();
  await server.check();
  await expect(server).toBeChecked();
  const next = dialog.getByRole('button', { name: 'Continue to payment' });
  await expect(next).toBeEnabled();
  await next.click();
  await expect(dialog.getByRole('heading', { name: 'Choose how to pay' })).toBeVisible();
});

test('dashboard shows usage and collapses both private config text and QR', async ({
  context,
  page,
}) => {
  await portal(context, { subscribed: true });
  await context.route('**/api/subscriptions/sub-one/config', (route) =>
    route.fulfill({ json: { links: ['vless://browser-private-config'] } }),
  );
  await page.goto('/');
  await expect(page.getByText('Available data', { exact: true })).toBeVisible();
  await expect(page.getByText('100.00 GB', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'View config' }).click();
  await expect(page.getByRole('textbox', { name: 'Your VLESS configuration' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Private VPN import QR code' })).toBeVisible();
  await page.getByRole('button', { name: 'Hide config' }).click();
  await expect(page.getByRole('textbox', { name: 'Your VLESS configuration' })).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Private VPN import QR code' })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText('Available data', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
