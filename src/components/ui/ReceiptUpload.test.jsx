import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReceiptUpload } from './ReceiptUpload.jsx';
test('receipt drop area accepts a supported file and rejects oversized files', async () => {
  const select = vi.fn(),
    error = vi.fn();
  render(<ReceiptUpload file={null} onSelect={select} onError={error} />);
  const file = new File(['receipt'], 'slip.pdf', { type: 'application/pdf' });
  const input = screen.getByLabelText(/Payment receipt/);
  await userEvent.setup().upload(input, file);
  assert.equal(select.mock.calls[0][0], file);
  fireEvent.drop(input.parentElement, {
    dataTransfer: {
      files: [new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })],
    },
  });
  assert.equal(select.mock.calls.at(-1)[0], null);
  assert.match(error.mock.calls[0][0], /5 MB/);
});
test('receipt selection can be removed and unsupported drop files are rejected', async () => {
  const select = vi.fn(),
    error = vi.fn(),
    file = new File(['receipt'], 'bank.pdf', { type: 'application/pdf' });
  render(<ReceiptUpload file={file} onSelect={select} onError={error} />);
  assert.ok(screen.getByText('bank.pdf'));
  assert.equal(screen.getByLabelText(/Payment receipt/).required, false);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Remove receipt' }));
  assert.equal(select.mock.calls[0][0], null);
  fireEvent.drop(screen.getByLabelText(/Payment receipt/).parentElement, {
    dataTransfer: { files: [new File(['bad'], 'file.html', { type: 'text/html' })] },
  });
  assert.match(error.mock.calls[0][0], /PNG, JPEG or PDF/);
});
