import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegistrationVerification } from './RegistrationVerification.jsx';
import { AuthContext } from './AuthContext.js';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
beforeEach(() => api.mockReset());
function mount(overrides = {}) {
  const authenticate = vi.fn().mockResolvedValue({ role: 'CUSTOMER' });
  const onSuccess = vi.fn(),
    onBack = vi.fn(),
    onBusyChange = vi.fn();
  render(
    <AuthContext.Provider value={{ authenticate }}>
      <RegistrationVerification
        registration={{
          email: 'customer@example.test',
          expiresAt: Date.now() + 600000,
          resendAfter: Date.now() - 1000,
          ...overrides,
        }}
        onSuccess={onSuccess}
        onBack={onBack}
        onBusyChange={onBusyChange}
      />
    </AuthContext.Provider>,
  );
  return { authenticate, onSuccess, onBack, onBusyChange, user: userEvent.setup() };
}
test('verification errors stay on the code screen and resend clears the old code', async () => {
  const f = mount();
  f.authenticate.mockRejectedValueOnce(new Error('The code is invalid.'));
  await f.user.type(screen.getByLabelText('Verification code'), '012345');
  await f.user.click(screen.getByRole('button', { name: 'Verify email' }));
  assert.equal((await screen.findByRole('alert')).textContent, 'The code is invalid.');
  assert.equal(f.onSuccess.mock.calls.length, 0);
  api.mockResolvedValue({
    email: 'customer@example.test',
    expiresAt: Date.now() + 600000,
    resendAfter: Date.now() + 60000,
  });
  await f.user.click(screen.getByRole('button', { name: 'Resend code' }));
  await screen.findByRole('status');
  assert.equal(screen.getByLabelText('Verification code').value, '');
  assert.deepEqual(api.mock.calls[0], ['/auth/register/resend', { method: 'POST' }]);
  assert.equal(screen.getByRole('button', { name: /Resend code in/ }).disabled, true);
});
test('code verification locks duplicate submissions and calls success only after authentication', async () => {
  const f = mount();
  let resolve;
  f.authenticate.mockReturnValueOnce(
    new Promise((r) => {
      resolve = r;
    }),
  );
  await f.user.type(screen.getByLabelText('Verification code'), '012345');
  await f.user.click(screen.getByRole('button', { name: 'Verify email' }));
  fireEvent.submit(screen.getByLabelText('Verification code').closest('form'));
  assert.equal(f.authenticate.mock.calls.length, 1);
  assert.equal(f.onSuccess.mock.calls.length, 0);
  resolve({ role: 'CUSTOMER' });
  await waitFor(() => assert.equal(f.onSuccess.mock.calls.length, 1));
});
test('expired codes disable verification and allow changing email', async () => {
  const f = mount({ expiresAt: Date.now() - 1000 });
  assert.equal(screen.getByLabelText('Verification code').disabled, true);
  assert.equal(screen.getByRole('button', { name: 'Verify email' }).disabled, true);
  await f.user.click(screen.getByRole('button', { name: 'Change email' }));
  assert.equal(f.onBack.mock.calls.length, 1);
});
