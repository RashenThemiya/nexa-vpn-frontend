import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AccountPage } from './AccountPage.jsx';
import { AuthContext } from '../auth/AuthContext.js';
import { ToastContext } from '../../app/ToastContext.js';
import { useResource } from '../../hooks/useResource.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
beforeEach(() =>
  useResource.mockReturnValue({
    data: { subscriptions: [] },
    loading: false,
    error: null,
    refresh: vi.fn(),
  }),
);
function Harness({ update, toast }) {
  const [user, setUser] = useState({
    id: 'customer',
    name: 'Janaka Customer',
    email: 'customer@example.test',
    role: 'CUSTOMER',
  });
  return (
    <AuthContext.Provider
      value={{
        user,
        updateProfile: async (body) => {
          await update(body);
          setUser((previous) => ({ ...previous, ...body }));
        },
      }}
    >
      <ToastContext.Provider value={toast}>
        <MemoryRouter>
          <AccountPage />
        </MemoryRouter>
      </ToastContext.Provider>
    </AuthContext.Provider>
  );
}
function mount() {
  const update = vi.fn().mockResolvedValue(undefined),
    toast = vi.fn();
  render(<Harness update={update} toast={toast} />);
  return { update, toast, user: userEvent.setup() };
}
test('profile save trims the display name, never sends email and refreshes the account identity', async () => {
  const f = mount();
  assert.equal(screen.getByRole('button', { name: 'Save changes' }).disabled, true);
  const email = screen.getByRole('textbox', { name: /Email address/ });
  assert.equal(email.readOnly, true);
  await f.user.clear(screen.getByLabelText('Display name'));
  await f.user.type(screen.getByLabelText('Display name'), '  New Name  ');
  await f.user.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByRole('heading', { name: 'Hey, New.' });
  assert.deepEqual(f.update.mock.calls[0], [{ name: 'New Name' }]);
  assert.equal(email.value, 'customer@example.test');
  assert.equal(f.toast.mock.calls.length, 1);
});
test('discard preserves the stored name and a failed save preserves edits for retry', async () => {
  const f = mount();
  const input = screen.getByLabelText('Display name');
  await f.user.clear(input);
  await f.user.type(input, 'Changed');
  await f.user.click(screen.getByRole('button', { name: 'Discard' }));
  assert.equal(input.value, 'Janaka Customer');
  assert.equal(f.update.mock.calls.length, 0);
  f.update.mockRejectedValueOnce(new Error('Could not save profile.'));
  await f.user.clear(input);
  await f.user.type(input, 'Changed');
  await f.user.click(screen.getByRole('button', { name: 'Save changes' }));
  assert.equal((await screen.findByRole('alert')).textContent, 'Could not save profile.');
  assert.equal(input.value, 'Changed');
  assert.equal(screen.getByRole('button', { name: 'Save changes' }).disabled, false);
});
test('pending profile updates cannot be submitted twice', async () => {
  const f = mount();
  let finish;
  f.update.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  await f.user.clear(screen.getByLabelText('Display name'));
  await f.user.type(screen.getByLabelText('Display name'), 'Updated Name');
  await f.user.click(screen.getByRole('button', { name: 'Save changes' }));
  fireEvent.submit(screen.getByLabelText('Display name').closest('form'));
  assert.equal(f.update.mock.calls.length, 1);
  finish();
  await waitFor(() => assert.equal(f.toast.mock.calls.length, 1));
});
test('a subscription request error does not claim the account has no packages and profile editing remains available', () => {
  useResource.mockReturnValue({
    data: null,
    loading: false,
    error: new Error('Subscriptions unavailable'),
    refresh: vi.fn(),
  });
  mount();
  assert.ok(screen.getByRole('alert'));
  assert.equal(screen.queryByText('No subscriptions yet'), null);
  assert.ok(screen.getByLabelText('Display name'));
  assert.equal(
    screen.getByRole('link', { name: 'Reset password' }).getAttribute('href'),
    '/forgot-password',
  );
});

test('admin account keeps workspace links and does not fetch customer subscriptions', () => {
  useResource.mockClear();
  const updateProfile = vi.fn();
  render(
    <AuthContext.Provider
      value={{
        user: { id: 'admin', name: 'NEXA Admin', email: 'admin@example.test', role: 'ADMIN' },
        updateProfile,
      }}
    >
      <ToastContext.Provider value={vi.fn()}>
        <MemoryRouter>
          <AccountPage administration />
        </MemoryRouter>
      </ToastContext.Provider>
    </AuthContext.Provider>,
  );
  assert.ok(screen.getByRole('heading', { name: 'Admin account' }));
  assert.equal(screen.getByRole('link', { name: 'Admin overview' }).getAttribute('href'), '/admin');
  assert.equal(
    screen.getByRole('link', { name: /Customer support/ }).getAttribute('href'),
    '/admin/support',
  );
  assert.equal(screen.queryByText('Your subscriptions'), null);
  assert.equal(screen.queryByText('Orders & payment receipts'), null);
  assert.equal(
    useResource.mock.calls.some(([path]) => path === '/subscriptions'),
    false,
  );
});
