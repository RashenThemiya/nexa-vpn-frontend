import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentDetails } from './PaymentDetails.jsx';
import { ToastContext } from '../../app/ToastContext.js';
test('copy transfers the exact account number without submitting checkout', async () => {
  const user = userEvent.setup(),
    toast = vi.fn();
  render(
    <ToastContext.Provider value={toast}>
      <PaymentDetails
        method="BANK_TRANSFER"
        details={{
          bankName: 'Test Bank',
          accountName: 'Test recipient',
          accountNumber: '0012345678',
          instructions: 'Use your reference.',
        }}
      />
    </ToastContext.Provider>,
  );
  const clipboard = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
  const button = screen.getByRole('button', { name: 'Copy account number' });
  assert.equal(button.type, 'button');
  await user.click(button);
  assert.equal(clipboard.mock.calls[0][0], '0012345678');
  assert.ok(screen.getByText('Use your reference.'));
});
