import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentReviewDialog } from './PaymentReviewDialog.jsx';
vi.mock('./ReceiptPreview.jsx', () => ({
  ReceiptPreview: () => <div>Private receipt preview</div>,
}));
const order = {
  id: 'order-1',
  status: 'APPROVED',
  receiptName: 'payment.png',
  name: 'Plan',
  priceLkr: 200,
  dataGb: 100,
  days: 30,
  method: 'BANK_TRANSFER',
  createdAt: Date.now(),
};
test('approved receipt removal requires explicit confirmation and can be cancelled', async () => {
  const remove = vi.fn(async () => true),
    user = userEvent.setup();
  render(
    <PaymentReviewDialog
      order={order}
      onClose={vi.fn()}
      onReview={vi.fn()}
      onDeleteReceipt={remove}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Remove receipt' }));
  assert.equal(remove.mock.calls.length, 0);
  await user.click(screen.getByRole('button', { name: 'Cancel removal' }));
  assert.equal(remove.mock.calls.length, 0);
  await user.click(screen.getByRole('button', { name: 'Remove receipt' }));
  await user.click(screen.getByRole('button', { name: 'Delete permanently' }));
  assert.deepEqual(remove.mock.calls, [[order.id]]);
});
test('pending receipts cannot be deleted from the review dialog', () => {
  render(
    <PaymentReviewDialog
      order={{ ...order, status: 'PENDING' }}
      onClose={vi.fn()}
      onReview={vi.fn()}
      onDeleteReceipt={vi.fn()}
    />,
  );
  assert.equal(screen.queryByRole('button', { name: 'Remove receipt' }), null);
});

test('automatically paid wallet orders show activation status without manual approval or rejection', () => {
  render(
    <PaymentReviewDialog
      order={{ ...order, method: 'WALLET', status: 'PENDING', provisioningState: 'QUEUED' }}
      onClose={vi.fn()}
      onReview={vi.fn()}
    />,
  );
  assert.equal(screen.queryByRole('button', { name: 'Approve payment' }), null);
  assert.equal(screen.queryByRole('button', { name: 'Reject', exact: true }), null);
  assert.ok(screen.getByText(/Wallet payment was automatically approved/));
});
