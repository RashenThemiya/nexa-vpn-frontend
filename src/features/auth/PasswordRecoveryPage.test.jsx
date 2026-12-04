import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { PasswordRecoveryPage } from './PasswordRecoveryPage.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
beforeEach(() => {
  api.mockReset();
  window.history.replaceState(null, '', '/');
});
test('forgot password submits email and displays the generic response', async () => {
  api.mockResolvedValue({ message: 'If this email is registered, a link will be sent.' });
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <PasswordRecoveryPage />
    </MemoryRouter>,
  );
  await user.type(screen.getByLabelText('Email address'), 'person@example.test');
  await user.click(screen.getByRole('button', { name: 'Send reset link' }));
  assert.equal(api.mock.calls[0][0], '/auth/forgot-password');
  assert.deepEqual(api.mock.calls[0][1].body, { email: 'person@example.test' });
  assert.ok(await screen.findByRole('status'));
});
test('reset validates confirmation and sends a token from the URL fragment, then clears it', async () => {
  const token = 'a'.repeat(64);
  window.history.replaceState(null, '', `/reset-password#token=${token}`);
  api.mockResolvedValue({ message: 'Password updated.' });
  const user = userEvent.setup();
  render(
    <MemoryRouter>
      <PasswordRecoveryPage reset />
    </MemoryRouter>,
  );
  await user.type(screen.getByLabelText('New password'), 'new-password-long-enough');
  await user.type(screen.getByLabelText('Confirm password'), 'different-password-value');
  await user.click(screen.getByRole('button', { name: 'Update password' }));
  assert.equal(api.mock.calls.length, 0);
  assert.ok(screen.getByRole('alert'));
  await user.clear(screen.getByLabelText('Confirm password'));
  await user.type(screen.getByLabelText('Confirm password'), 'new-password-long-enough');
  await user.click(screen.getByRole('button', { name: 'Update password' }));
  await waitFor(() => assert.equal(window.location.hash, ''));
  assert.deepEqual(api.mock.calls[0][1].body, { token, password: 'new-password-long-enough' });
});
test('an incomplete reset link offers recovery without submitting', () => {
  render(
    <MemoryRouter>
      <PasswordRecoveryPage reset />
    </MemoryRouter>,
  );
  assert.ok(screen.getByRole('alert'));
  assert.equal(screen.queryByRole('button', { name: 'Update password' }), null);
});

test('reset password visibility changes without losing the typed password', async () => {
  window.history.replaceState(null, '', '/reset-password#token=' + 'a'.repeat(64));
  render(
    <MemoryRouter>
      <PasswordRecoveryPage reset />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  const input = screen.getByLabelText('New password');
  await user.type(input, 'keep-this-password');
  await user.click(screen.getByRole('button', { name: 'Show new password' }));
  assert.equal(input.type, 'text');
  assert.equal(input.value, 'keep-this-password');
  await user.click(screen.getByRole('button', { name: 'Hide new password' }));
  assert.equal(input.type, 'password');
});
