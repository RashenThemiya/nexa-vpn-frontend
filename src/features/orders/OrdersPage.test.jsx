import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { OrdersPage } from './OrdersPage.jsx';
import { OrderCard } from './OrderCard.jsx';
import { useResource } from '../../hooks/useResource.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
const order = {
  id: 'order-12345',
  name: 'Airtel YouTube',
  dataGb: 100,
  days: 30,
  priceLkr: 200,
  method: 'BANK_TRANSFER',
  reference: 'PAY-001',
  status: 'PENDING',
  createdAt: Date.UTC(2026, 10, 27),
  receiptName: 'receipt.png',
  provisioningState: null,
};
beforeEach(() => useResource.mockReset());
function card(overrides = {}) {
  render(
    <MemoryRouter>
      <OrderCard order={{ ...order, ...overrides }} />
    </MemoryRouter>,
  );
}
test('queued activation is distinct from payment review and a completed historical order is not called currently active', () => {
  const view = render(
    <MemoryRouter>
      <OrderCard order={{ ...order, provisioningState: 'RUNNING' }} />
    </MemoryRouter>,
  );
  assert.ok(screen.getByText('Activating'));
  assert.equal(screen.getByText('Payment approved').closest('li').className, 'is-done');
  assert.equal(screen.queryByText('Demo approved'), null);
  view.unmount();
  card({ status: 'APPROVED', provisioningState: 'COMPLETE' });
  assert.ok(screen.getByText('Activated'));
  assert.equal(screen.queryByText('Active'), null);
});
test('receipt download keeps the authenticated endpoint and deleted receipts are not linked', () => {
  const view = render(
    <MemoryRouter>
      <OrderCard order={order} />
    </MemoryRouter>,
  );
  assert.equal(
    screen.getByRole('link', { name: 'View receipt' }).getAttribute('href'),
    '/api/orders/order-12345/receipt',
  );
  view.unmount();
  card({ status: 'APPROVED', receiptName: null, receiptDeletedAt: Date.now() });
  assert.equal(screen.queryByRole('link', { name: 'View receipt' }), null);
  assert.ok(screen.getByText('Receipt removed after approval'));
});
test('filter changes reset server pagination and a search includes the encoded reference', async () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    data: {
      orders: [order],
      counts: { ALL: 12, PENDING: 12, APPROVED: 0, REJECTED: 0 },
      pagination: { page: 1, pages: 2, total: 12 },
    },
    refresh: vi.fn(),
  });
  render(
    <MemoryRouter>
      <OrdersPage />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Next' }));
  assert.match(useResource.mock.lastCall[0], /page=2/);
  await user.click(screen.getByRole('button', { name: /^Pending/ }));
  assert.match(useResource.mock.lastCall[0], /page=1&status=PENDING/);
  await user.type(screen.getByRole('searchbox', { name: 'Search my orders' }), 'PAY & 1');
  await waitFor(() => assert.ok(useResource.mock.lastCall[0].includes('search=PAY%20%26%201')));
});
test('filtered empty results offer reset rather than suggesting the customer never ordered', async () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    data: {
      orders: [],
      counts: { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 },
      pagination: { page: 1, pages: 1, total: 0 },
    },
    refresh: vi.fn(),
  });
  render(
    <MemoryRouter>
      <OrdersPage />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: /^Rejected/ }));
  assert.ok(screen.getByRole('heading', { name: 'No matching orders' }));
  await user.click(screen.getByRole('button', { name: 'Reset filters' }));
  assert.match(useResource.mock.lastCall[0], /page=1&status=ALL&search=$/);
});

test('an order notification opens the owner-scoped order search and can return to all orders', async () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    data: { orders: [order] },
    refresh: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={['/orders?order=order-12345']}>
      <OrdersPage />
    </MemoryRouter>,
  );
  assert.match(useResource.mock.lastCall[0], /status=ALL&search=order-12345/);
  await userEvent.click(screen.getByRole('button', { name: 'Show all orders' }));
  assert.match(useResource.mock.lastCall[0], /search=$/);
});

test('payment review orders are polled even before activation is queued', () => {
  vi.useFakeTimers();
  const refresh = vi.fn();
  try {
    useResource.mockReturnValue({
      loading: false,
      error: null,
      data: { orders: [order] },
      refresh,
    });
    const view = render(
      <MemoryRouter>
        <OrdersPage />
      </MemoryRouter>,
    );
    vi.advanceTimersByTime(5000);
    assert.equal(refresh.mock.calls.length, 1);
    view.unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('approved issued orders open their own config and QR without leaving orders', async () => {
  useResource.mockReturnValue({
    data: { links: ['vless://private-order-config'] },
    loading: false,
    error: null,
    refresh: vi.fn(),
  });
  const user = userEvent.setup();
  card({ status: 'APPROVED', provisioningState: 'COMPLETE', subscriptionId: 'sub-order-one' });
  assert.equal(screen.queryByRole('dialog'), null);
  await user.click(screen.getByRole('button', { name: 'Config & QR' }));
  assert.ok(screen.getByRole('dialog', { name: 'Your VPN configuration' }));
  assert.equal(
    screen.getByRole('textbox', { name: 'VPN configuration' }).value,
    'vless://private-order-config',
  );
  await screen.findByRole('img', { name: 'Private VPN import QR code' });
  assert.ok(
    useResource.mock.calls.some(([path]) => path === '/subscriptions/sub-order-one/config'),
  );
  await user.click(screen.getByRole('button', { name: 'Close dialog' }));
  assert.equal(screen.queryByRole('dialog'), null);
});

test('pending activation does not expose a config button', () => {
  card({ status: 'PENDING', provisioningState: 'QUEUED', subscriptionId: 'sub-order-one' });
  assert.equal(screen.queryByRole('button', { name: 'Config & QR' }), null);
});

test('config errors are shown with a retry action', async () => {
  const refresh = vi.fn();
  useResource.mockReturnValue({
    data: null,
    loading: false,
    error: new Error('Configuration is unavailable'),
    refresh,
  });
  const user = userEvent.setup();
  card({ status: 'APPROVED', provisioningState: 'COMPLETE', subscriptionId: 'sub-one' });
  await user.click(screen.getByRole('button', { name: 'Config & QR' }));
  assert.ok(screen.getByRole('alert'));
  await user.click(screen.getByRole('button', { name: 'Retry config' }));
  assert.equal(refresh.mock.calls.length, 1);
});
