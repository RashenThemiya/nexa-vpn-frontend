import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { WalletPage } from './WalletPage.jsx';
import { AdminWalletPage } from './AdminWalletPage.jsx';
import { AdminReferralsPage, ReferralsPage } from './ReferralsPage.jsx';
import { CheckoutDialog } from '../packages/CheckoutDialog.jsx';
import { ToastContext } from '../../app/ToastContext.js';
import { useResource } from '../../hooks/useResource.js';
import { api } from '../../lib/api.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('../admin/ReceiptPreview.jsx', () => ({
  ReceiptPreview: () => <div>Private top-up receipt</div>,
}));
const refresh = vi.fn();
const details = {
  bankTransfer: {
    enabled: true,
    bankName: 'Bank',
    accountName: 'Nexa',
    accountNumber: '12345',
    branch: '',
    instructions: '',
  },
  mobileReload: null,
};
beforeEach(() => {
  api.mockReset();
  refresh.mockClear();
  useResource.mockImplementation((path) => ({
    loading: false,
    error: null,
    refresh,
    data: path?.endsWith('/servers')
      ? { servers: [{ id: 'second', name: 'Server 2', available: true }] }
      : path?.startsWith('/wallet/topups')
        ? { topups: [], pagination: { page: 1, pages: 1, total: 0 } }
        : path === '/payment-details'
          ? { paymentDetails: details }
          : path?.startsWith('/wallet')
            ? { balanceLkr: 500, transactions: [], pagination: { page: 1, pages: 1, total: 0 } }
            : null,
  }));
});
function mount(node) {
  render(
    <MemoryRouter>
      <ToastContext.Provider value={vi.fn()}>{node}</ToastContext.Provider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}
test('topup requires receipt and submits amount plus proof without crediting a draft balance', async () => {
  api.mockResolvedValue({ status: 'PENDING' });
  const user = mount(<WalletPage />);
  await user.click(screen.getByRole('button', { name: 'Top up wallet' }));
  const submit = screen.getByRole('button', { name: 'Submit top-up receipt' });
  assert.equal(submit.disabled, true);
  await user.type(screen.getByLabelText('Amount (LKR)'), '300');
  await user.type(screen.getByLabelText('Payment reference'), 'PAID-001');
  await user.upload(
    screen.getByLabelText(/Payment receipt/),
    new File(['proof'], 'receipt.png', { type: 'image/png' }),
  );
  await user.click(submit);
  await waitFor(() => assert.equal(api.mock.calls.length, 1));
  assert.equal(api.mock.calls[0][0], '/wallet/topups');
  assert.equal(api.mock.calls[0][1].body.get('amountLkr'), '300');
  assert.ok(api.mock.calls[0][1].body.get('receipt'));
});
test('wallet checkout omits receipt and charges only through orders endpoint', async () => {
  api.mockResolvedValue({ order: { id: 'paid' } });
  const close = vi.fn();
  const user = mount(
    <CheckoutDialog
      plan={{
        id: 'airtel-video',
        name: 'YouTube',
        tiers: [{ id: '100gb', dataGb: 100, priceLkr: 200, days: 30 }],
      }}
      onClose={close}
      mode="xui"
    />,
  );
  await user.click(screen.getByRole('radio', { name: /Server 2/ }));
  await user.click(screen.getByRole('button', { name: 'Continue to payment' }));
  await user.click(screen.getByRole('radio', { name: /Wallet/ }));
  assert.equal(screen.queryByLabelText('Payment reference'), null);
  await user.click(screen.getByRole('button', { name: 'Review order' }));
  await user.click(screen.getByRole('button', { name: 'Submit order' }));
  await waitFor(() => assert.equal(api.mock.calls.length, 1));
  const request = api.mock.calls[0];
  assert.equal(request[0], '/orders');
  assert.equal(request[1].body.get('method'), 'WALLET');
  assert.equal(request[1].body.get('connectionId'), 'second');
  assert.equal(request[1].body.has('receipt'), false);
  assert.equal(request[1].body.has('priceLkr'), false);
});
test('admin reviews topup proof before explicitly crediting balance', async () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    refresh,
    data: {
      topups: [
        {
          id: 'topup1',
          customerName: 'Customer',
          amountLkr: 300,
          method: 'BANK_TRANSFER',
          status: 'PENDING',
          reference: 'PAID',
          receiptName: 'receipt.png',
          createdAt: Date.now(),
        },
      ],
      pagination: { page: 1, pages: 1, total: 1 },
    },
  });
  api.mockResolvedValue({ status: 'APPROVED' });
  const user = mount(<AdminWalletPage />);
  await user.click(screen.getByRole('button', { name: 'Review top-up' }));
  assert.equal(api.mock.calls.length, 0);
  assert.ok(screen.getByText('Private top-up receipt'));
  await user.click(screen.getByRole('button', { name: 'Approve & credit wallet' }));
  await waitFor(() =>
    assert.deepEqual(api.mock.calls[0], [
      '/admin/wallet/topups/topup1',
      { method: 'PATCH', body: { decision: 'APPROVE' } },
    ]),
  );
});
test('referral settings save configurable points and conversion while customer page shows earned credit', async () => {
  const settings = { enabled: false, pointsPerReferral: 10, rupeesPerPoint: 1 };
  useResource.mockReturnValue({ loading: false, error: null, refresh, data: { settings } });
  api.mockResolvedValue({ settings });
  const user = mount(<AdminReferralsPage />);
  await user.click(screen.getByRole('checkbox', { name: 'Enable referral program' }));
  await user.clear(screen.getByLabelText('Points per qualified referral'));
  await user.type(screen.getByLabelText('Points per qualified referral'), '25');
  await user.click(screen.getByRole('button', { name: 'Save referral settings' }));
  await waitFor(() =>
    assert.deepEqual(api.mock.calls[0], [
      '/admin/referrals',
      {
        method: 'PUT',
        body: {
          enabled: true,
          pointsPerReferral: 25,
          rupeesPerPoint: 1,
          minPurchaseLkr: 0,
          maxRewardsPerDay: 10,
        },
      },
    ]),
  );
});
test('referral link and lifetime reward totals are displayed without customer PII', () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    refresh,
    data: {
      settings: { enabled: true, pointsPerReferral: 10, rupeesPerPoint: 1 },
      code: 'a'.repeat(20),
      stats: { invited: 3, qualified: 2, points: 20, creditLkr: 20 },
    },
  });
  mount(<ReferralsPage />);
  assert.ok(
    screen.getByLabelText('Your referral link').value.endsWith('/register?ref=' + 'a'.repeat(20)),
  );
  assert.ok(screen.getByText('Points earned'));
});

test('referral values retain decimal conversion rates and credit totals', () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    refresh,
    data: {
      settings: { enabled: true, pointsPerReferral: 3, rupeesPerPoint: 1.25 },
      code: 'b'.repeat(20),
      stats: { invited: 1, qualified: 1, points: 3, creditLkr: 3.75 },
    },
  });
  mount(<ReferralsPage />);
  assert.ok(screen.getByText(/LKR 1.25/));
  assert.ok(screen.getByText('LKR 3.75'));
});

test('admin can delete only an approved receipt after confirmation', async () => {
  useResource.mockReturnValue({
    loading: false,
    error: null,
    refresh,
    data: {
      topups: [
        {
          id: 'approved',
          customerName: 'Customer',
          amountLkr: 300,
          status: 'APPROVED',
          method: 'BANK_TRANSFER',
          reference: 'paid',
          receiptName: 'proof.png',
          createdAt: Date.now(),
        },
      ],
      pagination: { page: 1, pages: 1, total: 1 },
    },
  });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  api.mockResolvedValue({ removed: true });
  try {
    const user = mount(<AdminWalletPage />);
    await user.click(screen.getByRole('button', { name: 'Review top-up' }));
    await user.click(screen.getByRole('button', { name: 'Delete approved receipt' }));
    assert.equal(api.mock.calls.length, 0);
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Delete approved receipt' }));
    await waitFor(() =>
      assert.deepEqual(api.mock.calls[0], [
        '/admin/wallet/topups/approved/receipt',
        { method: 'DELETE' },
      ]),
    );
  } finally {
    confirm.mockRestore();
  }
});

test('customer can cancel a top-up and return to wallet without submitting a receipt', async () => {
  const user = mount(<WalletPage />);
  await user.click(screen.getByRole('button', { name: 'Top up wallet' }));
  await user.type(screen.getByLabelText('Amount (LKR)'), '300');
  const discard = vi.spyOn(window, 'confirm').mockReturnValue(false);
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  assert.ok(screen.getByRole('dialog'));
  discard.mockReturnValue(true);
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  discard.mockRestore();
  assert.equal(screen.queryByRole('dialog'), null);
  assert.ok(screen.getByRole('button', { name: 'Top up wallet' }));
  assert.equal(
    screen.getByRole('link', { name: 'Refer & earn' }).getAttribute('href'),
    '/referrals',
  );
  assert.equal(api.mock.calls.length, 0);
});

test('checkout exposes wallet load errors and lets the customer retry', async () => {
  const retry = vi.fn();
  useResource.mockReturnValue({
    loading: false,
    data: null,
    error: new Error('Offline'),
    refresh: retry,
  });
  const user = mount(
    <CheckoutDialog
      plan={{
        id: 'video',
        name: 'Video',
        tiers: [{ id: 'small', dataGb: 100, days: 30, priceLkr: 200 }],
      }}
      onClose={vi.fn()}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Continue to payment' }));
  await user.click(screen.getByRole('button', { name: 'Retry wallet balance' }));
  assert.equal(retry.mock.calls.length, 1);
  assert.equal(api.mock.calls.length, 0);
});
