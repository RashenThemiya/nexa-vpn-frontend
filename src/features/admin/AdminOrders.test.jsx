import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { AdminOrders } from './AdminOrders.jsx';
const order = {
  id: 'order-1',
  customerName: 'Janaka',
  customerEmail: 'janaka@example.test',
  name: 'Airtel YouTube',
  dataGb: 100,
  days: 30,
  priceLkr: 200,
  method: 'BANK_TRANSFER',
  reference: 'BANK-123',
  createdAt: Date.now(),
  status: 'PENDING',
  provisioningState: null,
};
function mount(orders) {
  const review = vi.fn();
  render(
    <MemoryRouter>
      <AdminOrders resource={{ data: { orders }, refresh: vi.fn() }} onReview={review} />
    </MemoryRouter>,
  );
  return { review, user: userEvent.setup() };
}
test('payment search, filters and expanded details identify the correct order', async () => {
  const { user } = mount([
    order,
    { ...order, id: 'order-2', status: 'APPROVED', customerName: 'Other customer' },
  ]);
  await user.type(screen.getByLabelText('Search orders'), 'BANK-123');
  assert.ok(screen.getByText('Janaka'));
  assert.equal(Boolean(screen.queryByText('Other customer')), false);
  await user.click(screen.getByRole('button', { name: 'Details for Janaka order-1' }));
  assert.ok(screen.getByText('janaka@example.test'));
  assert.ok(screen.getByText('BANK-123'));
  await user.click(screen.getByRole('button', { name: /Approved/ }));
  assert.ok(screen.getByText('Other customer'));
});
test('blocked activation exposes retry while preventing rejection; queued activations cannot be approved twice', async () => {
  const { review, user } = mount([
    { ...order, provisioningState: 'BLOCKED' },
    { ...order, id: 'order-2', customerName: 'Queued customer', provisioningState: 'QUEUED' },
  ]);
  assert.equal(screen.getByRole('button', { name: 'Reject order for Janaka' }).disabled, true);
  assert.equal(screen.getByRole('button', { name: 'Approve' }).disabled, true);
  await user.click(screen.getByRole('button', { name: 'Retry' }));
  assert.deepEqual(review.mock.calls[0], ['order-1', 'APPROVE']);
});

test('wallet funded activation is paid automatically and offers no manual approve action', () => {
  mount([{ ...order, method: 'WALLET', provisioningState: 'QUEUED' }]);
  assert.ok(screen.getByText('Paid / activating'));
  assert.equal(screen.queryByRole('button', { name: 'Approve', exact: true }), null);
  assert.equal(screen.queryByRole('button', { name: 'Reject order for Janaka' }), null);
});
