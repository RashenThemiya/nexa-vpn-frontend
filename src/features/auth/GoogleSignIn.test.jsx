import { useState } from 'react';
import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthContext } from './AuthContext.js';
import { GoogleSignIn } from './GoogleSignIn.jsx';
import { api } from '../../lib/api.js';
import { loadGoogleIdentity } from './googleIdentity.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('./googleIdentity.js', () => ({ loadGoogleIdentity: vi.fn() }));
let options;
const initialize = vi.fn((value) => {
  options = value;
});
beforeEach(() => {
  api.mockReset();
  initialize.mockClear();
  options = undefined;
  api.mockResolvedValue({ clientId: 'test.apps.googleusercontent.com', nonce: 'server-nonce' });
  loadGoogleIdentity.mockResolvedValue({ initialize, renderButton: vi.fn() });
});
function Harness({ authenticate, onSuccess }) {
  const [busy, setBusy] = useState(false);
  return (
    <AuthContext.Provider value={{ authenticate }}>
      <GoogleSignIn disabled={busy} onBusyChange={setBusy} onSuccess={onSuccess} />
    </AuthContext.Provider>
  );
}
test('Google callback uses the normal authentication/session flow with the server nonce', async () => {
  const customer = { id: 'user', role: 'CUSTOMER' },
    authenticate = vi.fn().mockResolvedValue(customer),
    success = vi.fn();
  render(<Harness authenticate={authenticate} onSuccess={success} />);
  await waitFor(() => assert.ok(options));
  assert.equal(options.nonce, 'server-nonce');
  await act(async () => {
    await options.callback({ credential: 'signed-google-token' });
  });
  await waitFor(() => assert.equal(success.mock.calls.length, 1));
  assert.deepEqual(authenticate.mock.calls[0], ['google', { credential: 'signed-google-token' }]);
  assert.equal(success.mock.calls[0][0], customer);
});
test('account collision offers password confirmation and retains the credential for linking', async () => {
  const authenticate = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('Confirm your password'), { code: 'GOOGLE_LINK_REQUIRED' }),
      )
      .mockResolvedValue({ role: 'ADMIN' }),
    success = vi.fn();
  const user = userEvent.setup();
  render(<Harness authenticate={authenticate} onSuccess={success} />);
  await waitFor(() => assert.ok(options));
  await act(async () => {
    options.callback({ credential: 'signed-token' });
  });
  await user.type(await screen.findByLabelText('Current NEXA password'), 'my-current-password');
  await user.click(screen.getByRole('button', { name: 'Connect Google account' }));
  await waitFor(() => assert.equal(success.mock.calls.length, 1));
  assert.deepEqual(authenticate.mock.calls[1], [
    'google',
    { credential: 'signed-token', password: 'my-current-password' },
  ]);
});
test('unconfigured Google login hides the button and load failures offer retry', async () => {
  api.mockResolvedValueOnce({ clientId: null });
  const auth = vi.fn(),
    success = vi.fn();
  const view = render(<Harness authenticate={auth} onSuccess={success} />);
  await waitFor(() =>
    assert.equal(Boolean(screen.queryByRole('region', { name: 'Google sign-in' })), false),
  );
  view.unmount();
  api.mockRejectedValueOnce(new Error('Network unavailable'));
  render(<Harness authenticate={auth} onSuccess={success} />);
  assert.ok(await screen.findByRole('button', { name: 'Retry Google sign-in' }));
});

test('parent rerenders retain the same Google button and use the latest success callback', async () => {
  const renderButton = vi.fn((host) => {
    const button = document.createElement('button');
    button.textContent = 'Continue with Google';
    host.appendChild(button);
  });
  loadGoogleIdentity.mockResolvedValue({ initialize, renderButton });
  const authenticate = vi.fn().mockResolvedValue({ role: 'CUSTOMER' });
  const first = vi.fn(),
    latest = vi.fn();
  const view = render(<Harness authenticate={authenticate} onSuccess={first} />);
  await screen.findByRole('button', { name: 'Continue with Google' });
  view.rerender(<Harness authenticate={authenticate} onSuccess={latest} />);
  assert.equal(renderButton.mock.calls.length, 1);
  assert.equal(api.mock.calls.length, 1);
  await act(async () => {
    options.callback({ credential: 'signed-token' });
  });
  await waitFor(() => assert.equal(latest.mock.calls.length, 1));
  assert.equal(first.mock.calls.length, 0);
  assert.equal(screen.getAllByRole('button', { name: 'Continue with Google' }).length, 1);
});

test('loads the SDK alongside the challenge with no substitute Google button', async () => {
  let resolveChallenge;
  api.mockReturnValue(
    new Promise((resolve) => {
      resolveChallenge = resolve;
    }),
  );
  const renderButton = vi.fn((host) => {
    const button = document.createElement('button');
    button.textContent = 'Continue with Google';
    host.appendChild(button);
  });
  loadGoogleIdentity.mockResolvedValue({ initialize, renderButton });
  render(<Harness authenticate={vi.fn()} onSuccess={vi.fn()} />);
  assert.ok(loadGoogleIdentity.mock.calls.length);
  assert.equal(screen.queryByRole('button', { name: 'Continue with Google' }), null);
  await act(async () => {
    resolveChallenge({ clientId: 'test.apps.googleusercontent.com', nonce: 'fresh-nonce' });
  });
  await screen.findByRole('button', { name: 'Continue with Google' });
  assert.equal(options.nonce, 'fresh-nonce');
  assert.equal(screen.getAllByRole('button', { name: 'Continue with Google' }).length, 1);
  assert.equal(screen.queryByRole('status'), null);
});

test('late SDK rendering after unmount cannot leave a visible duplicate', async () => {
  const hosts = [];
  loadGoogleIdentity.mockResolvedValue({ initialize, renderButton: (host) => hosts.push(host) });
  const view = render(<Harness authenticate={vi.fn()} onSuccess={vi.fn()} />);
  await waitFor(() => assert.equal(hosts.length, 1));
  view.unmount();
  render(<Harness authenticate={vi.fn()} onSuccess={vi.fn()} />);
  await waitFor(() => assert.equal(hosts.length, 2));
  await act(async () => {
    for (const host of hosts) {
      const button = document.createElement('button');
      button.textContent = 'Continue with Google';
      host.appendChild(button);
    }
  });
  assert.equal(hosts[0].isConnected, false);
  assert.equal(screen.getAllByRole('button', { name: 'Continue with Google' }).length, 1);
});
