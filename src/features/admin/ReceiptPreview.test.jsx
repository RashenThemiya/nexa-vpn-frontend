import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReceiptPreview } from './ReceiptPreview.jsx';
import { loadReceipt } from './receipt.js';
vi.mock('./receipt.js', () => ({ loadReceipt: vi.fn() }));
beforeEach(() => {
  loadReceipt.mockReset();
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => 'blob:private-receipt'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
});
const order = { id: 'order-1', receiptName: 'payment.png' };
test('image receipts preview privately, zoom, and release their blob URL on close', async () => {
  loadReceipt.mockResolvedValue(new Blob(['image'], { type: 'image/png' }));
  const user = userEvent.setup(),
    view = render(<ReceiptPreview order={order} />);
  const image = await screen.findByRole('img');
  assert.equal(image.getAttribute('src'), 'blob:private-receipt');
  await user.click(screen.getByRole('button', { name: 'Zoom in' }));
  assert.equal(image.style.width, '125%');
  assert.equal(
    screen.getByRole('link', { name: 'Download' }).getAttribute('href'),
    '/api/orders/order-1/receipt',
  );
  view.unmount();
  assert.equal(URL.revokeObjectURL.mock.calls[0][0], 'blob:private-receipt');
});
test('missing receipts are explained without requesting a file, and PDF receipts use a document viewer', async () => {
  const missing = render(<ReceiptPreview order={{ id: 'missing', receiptName: null }} />);
  assert.ok(screen.getByText('No receipt uploaded'));
  assert.equal(loadReceipt.mock.calls.length, 0);
  missing.unmount();
  loadReceipt.mockResolvedValue(new Blob(['%PDF-1.7'], { type: 'application/pdf' }));
  render(<ReceiptPreview order={{ ...order, receiptName: 'payment.pdf' }} />);
  assert.ok(await screen.findByTitle('Payment receipt PDF'));
  assert.equal(screen.queryByRole('img'), null);
});
test('receipt failures offer download and retry without hiding the order', async () => {
  loadReceipt
    .mockRejectedValueOnce(new Error('Receipt unavailable'))
    .mockResolvedValueOnce(new Blob(['image'], { type: 'image/png' }));
  const user = userEvent.setup();
  render(<ReceiptPreview order={order} />);
  assert.equal((await screen.findByRole('alert')).textContent, 'Receipt unavailable');
  await user.click(screen.getByRole('button', { name: 'Retry receipt' }));
  await waitFor(() => assert.equal(loadReceipt.mock.calls.length, 2));
  assert.ok(await screen.findByRole('img'));
});
