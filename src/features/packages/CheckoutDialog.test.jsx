import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { CheckoutDialog } from './CheckoutDialog.jsx';
import { ToastContext } from '../../app/ToastContext.js';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('../../hooks/useResource.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    useResource: (path) =>
      path === '/wallet'
        ? { data: null, loading: false, error: null, refresh: () => {} }
        : actual.useResource(path),
  };
});

const plan = {
  id: 'airtel-video',
  name: 'Airtel YouTube',
  server: 'Singapore 01',
  tiers: [
    { id: '100gb', dataGb: 100, days: 30, priceLkr: 200 },
    { id: '200gb', dataGb: 200, days: 30, priceLkr: 350 },
  ],
};
function Location() {
  return <output data-testid="path">{useLocation().pathname}</output>;
}
function mount(props = {}) {
  const close = vi.fn(),
    toast = vi.fn();
  render(
    <MemoryRouter>
      <ToastContext.Provider value={toast}>
        <CheckoutDialog plan={plan} onClose={close} {...props} />
        <Location />
      </ToastContext.Provider>
    </MemoryRouter>,
  );
  return { close, toast, user: userEvent.setup() };
}
async function review(user) {
  await user.click(screen.getByRole('radio', { name: /200 GB/ }));
  await user.click(screen.getByRole('button', { name: /Continue to payment/ }));
  await user.type(screen.getByLabelText('Payment reference'), 'TEST-001');
  await user.upload(
    screen.getByLabelText(/Payment receipt/),
    new File(['receipt'], 'payment.png', { type: 'image/png' }),
  );
  await user.click(screen.getByRole('button', { name: /Review order/ }));
}
beforeEach(() => {
  api.mockReset();
});
test('checkout sends the selected tier, not a browser-controlled price; pending requests cannot double-submit', async () => {
  let resolve;
  api.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const { user, close } = mount();
  await review(user);
  const submit = screen.getByRole('button', { name: /Place demo order/ });
  await user.click(submit);
  await user.click(submit);
  assert.equal(api.mock.calls.length, 1);
  assert.equal(submit.disabled, true);
  const [url, request] = api.mock.calls[0];
  assert.equal(url, '/orders');
  assert.equal(request.body.get('tierId'), '200gb');
  assert.equal(request.body.get('planId'), plan.id);
  assert.equal(request.body.get('reference'), 'TEST-001');
  assert.equal(request.body.has('priceLkr'), false);
  assert.ok(request.body.get('requestKey'));
  resolve({ order: { id: 'test' } });
  await waitFor(() => assert.equal(close.mock.calls.length, 1));
  await waitFor(() => assert.equal(screen.getByTestId('path').textContent, '/orders'));
});
test('failed submissions preserve the request key on retry and show the error', async () => {
  api
    .mockRejectedValueOnce(new Error('Temporary connection failure'))
    .mockResolvedValueOnce({ order: { id: 'test' } });
  const { user } = mount();
  await review(user);
  await user.click(screen.getByRole('button', { name: /Place demo order/ }));
  await screen.findByRole('alert');
  assert.ok(screen.getByText('Temporary connection failure'));
  const key = api.mock.calls[0][1].body.get('requestKey');
  await user.click(screen.getByRole('button', { name: /Place demo order/ }));
  await waitFor(() => assert.equal(api.mock.calls.length, 2));
  assert.equal(api.mock.calls[1][1].body.get('requestKey'), key);
});
test('an oversized receipt is rejected before an order can be sent', async () => {
  const { user } = mount();
  await user.click(screen.getByRole('button', { name: /Continue to payment/ }));
  const large = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
  await user.upload(screen.getByLabelText(/Payment receipt/), large);
  assert.ok(screen.getByRole('alert').textContent.includes('5 MB'));
  assert.equal(api.mock.calls.length, 0);
});

test('checkout cannot advance without a receipt, and preserves the selected receipt when going back', async () => {
  const { user } = mount();
  await user.click(screen.getByRole('button', { name: /Continue to payment/ }));
  await user.type(screen.getByLabelText('Payment reference'), 'TEST-002');
  await user.click(screen.getByRole('button', { name: /Review order/ }));
  assert.ok(screen.getByRole('heading', { name: 'Choose how to pay' }));
  assert.equal(api.mock.calls.length, 0);
  await user.upload(
    screen.getByLabelText(/Payment receipt/),
    new File(['receipt'], 'payment.png', { type: 'image/png' }),
  );
  await user.click(screen.getByRole('button', { name: /Review order/ }));
  assert.ok(screen.getByRole('heading', { name: 'Review your order' }));
  await user.click(screen.getByRole('button', { name: /Back/ }));
  await user.click(screen.getByRole('button', { name: /Review order/ }));
  assert.ok(screen.getByRole('heading', { name: 'Review your order' }));
});

test('renewal checkout submits the existing subscription and explains additive quota', async () => {
  api.mockResolvedValue({ order: { id: 'renewal' } });
  api.mockResolvedValue({
    paymentDetails: {
      bankTransfer: {
        enabled: true,
        bankName: 'Test bank',
        accountName: 'Test recipient',
        accountNumber: '0123456789',
      },
      mobileReload: null,
    },
  });
  const { user } = mount({ renewalSubscriptionId: 'subscription-123', mode: 'xui' });
  assert.ok(screen.getByText(/Renewal keeps your existing config/));
  await review(user);
  await user.click(screen.getByRole('button', { name: /Submit order/ }));
  await waitFor(() =>
    assert.equal(api.mock.calls.filter(([path]) => path === '/orders').length, 1),
  );
  assert.equal(
    api.mock.calls.find(([path]) => path === '/orders')[1].body.get('renewalSubscriptionId'),
    'subscription-123',
  );
});

test('live checkout shows configured methods and blocks payment when none are available', async () => {
  api.mockResolvedValue({ paymentDetails: { bankTransfer: null, mobileReload: null } });
  const paymentResult = await api('/fixture');
  api.mockImplementation(async (path) =>
    path.endsWith('/servers')
      ? { servers: [{ id: 'primary', name: 'Server 1', available: true }] }
      : paymentResult,
  );
  const { user } = mount({ mode: 'xui' });
  await user.click(await screen.findByRole('radio', { name: /Server 1/ }));
  await user.click(screen.getByRole('button', { name: /Continue to payment/ }));
  await screen.findByText(/No payment methods are currently available/);
  assert.equal(screen.getByRole('button', { name: /Review order/ }).disabled, true);
  assert.equal(screen.queryByRole('radio', { name: /Bank transfer/ }), null);
});

test('live checkout selects the only enabled method and shows its receiving number', async () => {
  api.mockResolvedValue({
    paymentDetails: {
      bankTransfer: null,
      mobileReload: {
        enabled: true,
        network: 'Test network',
        phoneNumber: '0771234567',
        recipientName: 'Test recipient',
        instructions: 'Send a reload, then upload your receipt.',
      },
    },
  });
  const paymentResult = await api('/fixture');
  api.mockImplementation(async (path) =>
    path.endsWith('/servers')
      ? { servers: [{ id: 'primary', name: 'Server 1', available: true }] }
      : paymentResult,
  );
  const { user } = mount({ mode: 'xui' });
  await user.click(await screen.findByRole('radio', { name: /Server 1/ }));
  await user.click(screen.getByRole('button', { name: /Continue to payment/ }));
  await screen.findByText('0771234567');
  assert.equal(screen.getByRole('radio', { name: /Mobile reload/ }).checked, true);
  assert.equal(screen.queryByRole('radio', { name: /Bank transfer/ }), null);
  assert.ok(screen.getByRole('button', { name: 'Copy reload number' }));
});

test('customer selects an available server, sees it at confirmation and submits its connection ID', async () => {
  api.mockImplementation(async (path) =>
    path.endsWith('/servers')
      ? {
          servers: [
            { id: 'one', name: 'Server 1', available: true },
            { id: 'two', name: 'Server 2', available: true },
            { id: 'full', name: 'Server 3', available: false, reason: 'Full' },
            { id: 'paused', name: 'Server 4', available: false, reason: 'Purchases paused' },
          ],
        }
      : path === '/payment-details'
        ? {
            paymentDetails: {
              bankTransfer: { bankName: 'Bank', accountName: 'Recipient', accountNumber: '1234' },
              mobileReload: null,
            },
          }
        : { order: { id: 'new' } },
  );
  const { user } = mount({ mode: 'xui' });
  await screen.findByRole('radio', { name: /Server 2/ });
  assert.equal(screen.getByRole('radio', { name: /Server 1/ }).checked, true);
  assert.equal(screen.getByRole('button', { name: /Continue to payment/ }).disabled, false);
  assert.equal(screen.getByRole('radio', { name: /Server 3/ }).disabled, true);
  assert.equal(screen.getByRole('radio', { name: /Server 4/ }).disabled, true);
  await user.click(screen.getByRole('radio', { name: /Server 2/ }));
  await review(user);
  assert.ok(screen.getAllByText('Server 2').length);
  await user.click(screen.getByRole('button', { name: /Submit order/ }));
  await waitFor(() =>
    assert.equal(api.mock.calls.filter(([path]) => path === '/orders').length, 1),
  );
  const body = api.mock.calls.find(([path]) => path === '/orders')[1].body;
  assert.equal(body.get('connectionId'), 'two');
  assert.equal(body.has('serverId'), false);
});
test('failed server listing blocks payment and can be refreshed', async () => {
  let failed = true;
  api.mockImplementation(async (path) => {
    if (path.endsWith('/servers')) {
      if (failed) throw Error('Offline');
      return { servers: [{ id: 'one', name: 'Server 1', available: true }] };
    }
    return { paymentDetails: {} };
  });
  const { user } = mount({ mode: 'xui' });
  await screen.findByText(/Unable to load servers/);
  assert.equal(screen.getByRole('button', { name: /Continue to payment/ }).disabled, true);
  failed = false;
  await user.click(screen.getByRole('button', { name: 'Refresh servers' }));
  await screen.findByRole('radio', { name: /Server 1/ });
});
