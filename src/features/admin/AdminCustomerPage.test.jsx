import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, within, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AdminCustomerPage } from './AdminCustomerPage.jsx';
import { ToastContext } from '../../app/ToastContext.js';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('./ReceiptPreview.jsx', () => ({
  ReceiptPreview: () => <div>Private receipt preview</div>,
}));
const now = Date.now();
const base = {
  mode: 'xui',
  serverId: 'primary',
  startsAt: now - 1000,
  expiresAt: now + 86400000,
  dataGb: 100,
  usage: { usedBytes: 1024 ** 3, remainingBytes: 99 * 1024 ** 3, updatedAt: now },
  suspended: false,
  control: null,
};
const data = {
  customer: { id: 'u1', name: 'Customer One', email: 'one@example.test', createdAt: now },
  totals: { subscriptions: 3, orders: 21 },
  subscriptionCounts: { ALL: 3, ACTIVE: 1, SUSPENDED: 1, ARCHIVED: 1 },
  pagination: {
    subscriptions: { page: 1, pages: 1, total: 3 },
    orders: { page: 1, pages: 2, total: 21 },
  },
  orders: [
    {
      id: 'order-1',
      name: 'YouTube',
      priceLkr: 200,
      status: 'APPROVED',
      createdAt: now,
      method: 'BANK_TRANSFER',
      reference: 'PAY-1',
      receiptAvailable: true,
      receiptName: 'receipt.png',
      provisioningState: null,
    },
  ],
  subscriptions: [
    { ...base, id: 's1', name: 'YouTube', status: 'ACTIVE' },
    {
      ...base,
      id: 's2',
      name: 'Expired paused',
      suspended: true,
      status: 'SUSPENDED',
      expiresAt: now - 1000,
    },
    { ...base, id: 's3', name: 'Archived package', archivedAt: now, status: 'ARCHIVED' },
  ],
};
const refresh = vi.fn();
beforeEach(() => {
  api.mockReset();
  data.orders[0].status = 'APPROVED';
  data.orders[0].provisioningState = null;
  refresh.mockClear();
  useResource.mockImplementation((path) => ({
    data: path.endsWith('/connections')
      ? {
          editable: data.orders[0].status === 'PENDING' && !data.orders[0].provisioningState,
          connections: [
            {
              id: 'backup',
              name: 'Backup server',
              serverId: 'backup',
              inboundId: 2,
              acceptingOrders: true,
            },
          ],
        }
      : path === '/admin/servers'
        ? { servers: [{ id: 'primary', name: 'Singapore main' }] }
        : data,
    loading: false,
    error: null,
    refresh,
  }));
});
function mount() {
  render(
    <ToastContext.Provider value={vi.fn()}>
      <MemoryRouter initialEntries={['/admin/customers/u1']}>
        <Routes>
          <Route path="/admin/customers/:customerId" element={<AdminCustomerPage />} />
        </Routes>
      </MemoryRouter>
    </ToastContext.Provider>,
  );
  return userEvent.setup();
}
test('detail page lists package states, blocks expired reactivation and provides server migration controls', async () => {
  const user = mount();
  assert.ok(screen.getByRole('heading', { name: 'Customer One' }));
  const paused = screen.getByRole('heading', { name: 'Expired paused' }).closest('article');
  assert.equal(
    within(paused).getByRole('button', { name: 'Reactivate subscription' }).disabled,
    true,
  );
  const archived = screen.getByRole('heading', { name: 'Archived package' }).closest('article');
  assert.equal(within(archived).queryByRole('button'), null);
  const active = screen.getByRole('heading', { name: 'YouTube' }).closest('article');
  await user.click(within(active).getByText('Change server / connection'));
  assert.ok(within(active).getByRole('combobox', { name: 'New server' }));
  await user.click(within(active).getByRole('button', { name: 'Close dialog' }));
  await user.click(screen.getByRole('combobox', { name: 'Filter customer subscriptions' }));
  await user.click(screen.getByRole('option', { name: 'Active (1)' }));
  assert.ok(useResource.mock.calls.some(([path]) => path.includes('subscriptionStatus=ACTIVE')));
});
test('deactivation requires a reason and queues only the selected subscription once', async () => {
  const user = mount();
  let finish;
  api.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await user.click(screen.getByRole('button', { name: 'Deactivate subscription' }));
  assert.equal(api.mock.calls.length, 0);
  fireEvent.change(screen.getByLabelText('Reason'), {
    target: { value: 'Customer requested pause' },
  });
  fireEvent.submit(screen.getByLabelText('Reason').closest('form'));
  fireEvent.submit(screen.getByLabelText('Reason').closest('form'));
  assert.equal(api.mock.calls.length, 1);
  assert.deepEqual(api.mock.calls[0], [
    '/admin/customers/u1/subscriptions/s1/access',
    { method: 'POST', body: { action: 'SUSPEND', reason: 'Customer requested pause' } },
  ]);
  await act(async () => {
    finish({ state: 'QUEUED' });
  });
  await waitFor(() => assert.equal(screen.queryByRole('dialog'), null));
  assert.ok(refresh.mock.calls.length);
});
test('order history uses its own pagination and the authenticated receipt endpoint', async () => {
  const user = mount();
  await user.click(screen.getByRole('button', { name: /^Order history/ }));
  assert.ok(screen.getByRole('heading', { name: 'Purchase history' }));
  assert.ok(screen.getByRole('button', { name: 'View receipt' }));
  await user.click(screen.getByRole('button', { name: 'Next' }));
  assert.ok(useResource.mock.calls.some(([path]) => path.includes('orderPage=2')));
});

test('customer payment can be approved in place after review without duplicate submissions', async () => {
  data.orders[0].status = 'PENDING';
  const user = mount();
  let finish;
  api.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await user.click(screen.getByRole('button', { name: 'Order history21' }));
  await user.click(screen.getByRole('button', { name: 'Review payment' }));
  assert.ok(screen.getByText('Private receipt preview'));
  assert.equal(api.mock.calls.length, 0);
  const approve = screen.getByRole('button', { name: 'Approve payment' });
  fireEvent.click(approve);
  fireEvent.click(approve);
  assert.equal(api.mock.calls.length, 1);
  assert.deepEqual(api.mock.calls[0], [
    '/admin/orders/order-1',
    { method: 'PATCH', body: { decision: 'APPROVE' } },
  ]);
  await act(async () => {
    finish({ order: { ...data.orders[0], provisioningState: 'QUEUED' } });
  });
  await waitFor(() => assert.equal(screen.queryByRole('dialog'), null));
  assert.ok(screen.getByRole('heading', { name: 'Customer One' }));
  assert.ok(refresh.mock.calls.length);
});
test('failed approval stays in the review dialog and rejection uses the same customer order', async () => {
  data.orders[0].status = 'PENDING';
  const user = mount();
  api.mockRejectedValueOnce(new Error('Approval unavailable.'));
  await user.click(screen.getByRole('button', { name: 'Order history21' }));
  await user.click(screen.getByRole('button', { name: 'Review payment' }));
  await user.click(screen.getByRole('button', { name: 'Approve payment' }));
  assert.equal((await screen.findByRole('alert')).textContent, 'Approval unavailable.');
  api.mockResolvedValueOnce({ order: { ...data.orders[0], status: 'REJECTED' } });
  await user.click(screen.getByRole('button', { name: 'Reject', exact: true }));
  await waitFor(() => assert.equal(screen.queryByRole('dialog'), null));
  assert.deepEqual(api.mock.calls[1], [
    '/admin/orders/order-1',
    { method: 'PATCH', body: { decision: 'REJECT' } },
  ]);
});
test('approved receipt removal requires its existing confirmation and stays on the customer page', async () => {
  const user = mount();
  api.mockResolvedValueOnce({ order: { ...data.orders[0], receiptName: null } });
  await user.click(screen.getByRole('button', { name: 'Order history21' }));
  await user.click(screen.getByRole('button', { name: 'Manage order' }));
  await user.click(screen.getByRole('button', { name: 'Remove receipt' }));
  assert.equal(api.mock.calls.length, 0);
  await user.click(screen.getByRole('button', { name: 'Delete permanently' }));
  await waitFor(() => assert.equal(screen.queryByRole('dialog'), null));
  assert.deepEqual(api.mock.calls[0], ['/admin/orders/order-1/receipt', { method: 'DELETE' }]);
  assert.ok(screen.getByRole('heading', { name: 'Customer One' }));
});
test('an activation already running cannot be approved again or rejected', async () => {
  data.orders[0].status = 'PENDING';
  data.orders[0].provisioningState = 'RUNNING';
  const user = mount();
  await user.click(screen.getByRole('button', { name: 'Order history21' }));
  await user.click(screen.getByRole('button', { name: 'Review payment' }));
  assert.equal(screen.getByRole('button', { name: 'Approve payment' }).disabled, true);
  assert.equal(screen.getByRole('button', { name: 'Reject', exact: true }).disabled, true);
  assert.equal(api.mock.calls.length, 0);
});

test('customer order approval sends the selected package connection', async () => {
  data.orders[0].status = 'PENDING';
  api.mockResolvedValue({ order: { provisioningState: 'QUEUED' } });
  const user = mount();
  await user.click(screen.getByRole('button', { name: /Order history/ }));
  await user.click(screen.getByRole('button', { name: 'Review payment', exact: true }));
  await user.click(screen.getByRole('combobox', { name: 'Activation server' }));
  await user.click(screen.getByRole('option', { name: /Backup server/ }));
  assert.equal(api.mock.calls.length, 0);
  await user.click(screen.getByRole('button', { name: 'Approve payment', exact: true }));
  await waitFor(() =>
    assert.deepEqual(api.mock.calls[0], [
      '/admin/orders/order-1',
      { method: 'PATCH', body: { decision: 'APPROVE', connectionId: 'backup' } },
    ]),
  );
});

test('approved order opens its subscription migration inside payment review', async () => {
  data.orders[0].subscriptionId = 's1';
  data.orders[0].userId = 'u1';
  try {
    const user = mount();
    await user.click(screen.getByRole('button', { name: /Order history/ }));
    await user.click(screen.getByRole('button', { name: 'Manage order', exact: true }));
    assert.ok(screen.getByRole('combobox', { name: 'New server', exact: true }));
    assert.ok(
      useResource.mock.calls.some(([path]) => path === '/admin/customers/u1?subscriptionId=s1'),
    );
    assert.equal(api.mock.calls.length, 0);
  } finally {
    delete data.orders[0].subscriptionId;
    delete data.orders[0].userId;
  }
});

test('order history shows full-history approved, pending and rejected payment totals', async () => {
  data.totals.paymentTotals = {
    APPROVED: { count: 20, amountLkr: 4000 },
    PENDING: { count: 1, amountLkr: 350 },
    REJECTED: { count: 2, amountLkr: 500 },
  };
  try {
    const user = mount();
    await user.click(screen.getByRole('button', { name: /Order history/ }));
    const summary = screen.getByLabelText('Customer payment totals');
    assert.ok(within(summary).getByText('Total paid'));
    assert.ok(within(summary).getByText('LKR 4,000'));
    assert.ok(within(summary).getByText('LKR 350'));
    assert.ok(within(summary).getByText('LKR 500'));
  } finally {
    delete data.totals.paymentTotals;
  }
});

test('customer profile shows available wallet balance and lifetime referral rewards', () => {
  data.finances = {
    walletBalanceLkr: 123.45,
    referralPoints: 25,
    referralCreditLkr: 37.5,
    qualifiedReferrals: 1,
    invitedUsers: 2,
  };
  try {
    mount();
    const summary = screen.getByLabelText('Customer wallet and referrals');
    assert.ok(within(summary).getByText('LKR 123.45'));
    assert.ok(within(summary).getByText('25'));
    assert.ok(within(summary).getByText('LKR 37.5'));
    assert.ok(within(summary).getByText('2 invited users'));
  } finally {
    delete data.finances;
  }
});
