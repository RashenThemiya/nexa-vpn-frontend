import { MemoryRouter, Route, Routes } from 'react-router';
import { AdminCustomerPage } from './AdminCustomerPage.jsx';
import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminCustomers } from './AdminCustomers.jsx';
import { api } from '../../lib/api.js';
import { ToastContext } from '../../app/ToastContext.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('customer search opens subscriptions and requires a reason and confirmation before access changes', async () => {
  let changes = 0;
  const customer = {
    id: 'customer-1',
    name: 'Customer One',
    email: 'one@example.test',
    createdAt: Date.now(),
  };
  api.mockImplementation(async (path, options) => {
    if (path.includes('/access')) {
      changes++;
      assert.equal(options.method, 'POST');
      assert.deepEqual(options.body, { action: 'SUSPEND', reason: 'Customer requested pause' });
      return { state: 'QUEUED' };
    }
    if (path.startsWith('/admin/customers?'))
      return { customers: [customer], page: 1, pageSize: 20, total: 1 };
    return {
      customer,
      totals: { orders: 1, subscriptions: 1 },
      orders: [],
      subscriptions: [
        {
          id: 'sub-1',
          name: 'YouTube',
          dataGb: 100,
          expiresAt: Date.now() + 86400000,
          mode: 'xui',
          suspended: false,
          usage: { usedBytes: 1024 ** 3, remainingBytes: 99 * 1024 ** 3, updatedAt: Date.now() },
          control: null,
        },
      ],
    };
  });
  render(
    <ToastContext.Provider value={vi.fn()}>
      <MemoryRouter initialEntries={['/admin?view=customers']}>
        <Routes>
          <Route path="/admin" element={<AdminCustomers />} />
          <Route path="/admin/customers/:customerId" element={<AdminCustomerPage />} />
        </Routes>
      </MemoryRouter>
    </ToastContext.Provider>,
  );
  const user = userEvent.setup();
  await screen.findByText('one@example.test');
  await user.type(screen.getByRole('textbox', { name: 'Search customers' }), 'one@example.test');
  await user.click(screen.getByRole('button', { name: 'Search', exact: true }));
  await waitFor(() =>
    assert.ok(api.mock.calls.some(([path]) => path.includes('search=one%40example.test'))),
  );
  await user.click(screen.getByRole('link', { name: 'Manage one@example.test' }));
  await screen.findByRole('button', { name: 'Deactivate subscription' });
  assert.equal(changes, 0);
  await user.click(screen.getByRole('button', { name: 'Deactivate subscription' }));
  await user.click(screen.getByRole('button', { name: 'Cancel access change' }));
  assert.equal(changes, 0);
  await user.click(screen.getByRole('button', { name: 'Deactivate subscription' }));
  await user.type(screen.getByLabelText('Reason'), 'Customer requested pause');
  await user.click(screen.getByRole('button', { name: 'Confirm deactivation' }));
  await waitFor(() => assert.equal(changes, 1));
});
