import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { AuthPage } from './AuthPage.jsx';
import { AuthContext } from './AuthContext.js';
import { destinationAfterLogin, homeForUser } from './authRouting.js';

vi.mock('./GoogleSignIn.jsx', () => ({ GoogleSignIn: () => null }));

function mount({ user = null, signedInUser = { role: 'ADMIN' }, requestedPath = '/' } = {}) {
  const authenticate = vi.fn().mockResolvedValue(signedInUser);
  render(
    <AuthContext.Provider value={{ user, authenticate }}>
      <MemoryRouter
        initialEntries={[{ pathname: '/login', state: { from: { pathname: requestedPath } } }]}
      >
        <Routes>
          <Route path="/login" element={<AuthPage />} />
          <Route path="/register" element={<AuthPage />} />
          <Route path="/forgot-password" element={<h1>Password recovery</h1>} />
          <Route path="/admin" element={<h1>Admin workspace</h1>} />
          <Route path="/" element={<h1>Customer dashboard</h1>} />
          <Route path="/packages" element={<h1>Customer packages</h1>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return { authenticate, actions: userEvent.setup() };
}
test('administrator sign-in overrides the customer dashboard return path', async () => {
  const { actions, authenticate } = mount();
  await actions.type(screen.getByLabelText('Email address'), 'admin@example.test');
  await actions.type(screen.getByLabelText('Password'), 'admin-password-123');
  await actions.click(screen.getByRole('button', { name: /Sign in/ }));
  await screen.findByRole('heading', { name: 'Admin workspace' });
  assert.equal(authenticate.mock.calls.length, 1);
});
test('an already authenticated admin visiting login lands in the admin workspace', async () => {
  mount({ user: { role: 'ADMIN' } });
  await screen.findByRole('heading', { name: 'Admin workspace' });
});
test('customer sign-in preserves an allowed customer destination', async () => {
  const { actions } = mount({ signedInUser: { role: 'CUSTOMER' }, requestedPath: '/packages' });
  await actions.type(screen.getByLabelText('Email address'), 'customer@example.test');
  await actions.type(screen.getByLabelText('Password'), 'customer-password-123');
  await actions.click(screen.getByRole('button', { name: /Sign in/ }));
  await screen.findByRole('heading', { name: 'Customer packages' });
});
test('customers cannot inherit an administrator or external login destination', () => {
  for (const path of ['/admin', '//evil.test', 'https://evil.test', '/login', undefined])
    assert.equal(destinationAfterLogin({ role: 'CUSTOMER' }, path), '/');
  assert.equal(homeForUser({ role: 'ADMIN' }), '/admin');
  assert.equal(homeForUser({ role: 'CUSTOMER' }), '/');
});

test('registration verifies email before signing in and sends only account fields', async () => {
  const { actions, authenticate } = mount({ signedInUser: { role: 'CUSTOMER' } });
  authenticate.mockResolvedValueOnce({
    verificationRequired: true,
    email: 'new@example.test',
    expiresAt: Date.now() + 600000,
    resendAfter: Date.now() + 60000,
  });
  await actions.click(screen.getByRole('link', { name: 'Register', exact: true }));
  await screen.findByRole('heading', { name: 'Create your account' });
  await actions.type(screen.getByLabelText('Your name'), 'New Customer');
  await actions.type(screen.getByLabelText('Email address'), 'new@example.test');
  await actions.type(screen.getByLabelText('Password', { exact: true }), 'long-password-123');
  await actions.type(screen.getByLabelText('Confirm password'), 'different-password');
  await actions.click(screen.getByRole('button', { name: 'Create account', exact: true }));
  assert.equal((await screen.findByRole('alert')).textContent, 'Passwords do not match.');
  assert.equal(authenticate.mock.calls.length, 0);
  await actions.clear(screen.getByLabelText('Confirm password'));
  await actions.type(screen.getByLabelText('Confirm password'), 'long-password-123');
  await actions.click(screen.getByRole('button', { name: 'Create account', exact: true }));
  await screen.findByRole('heading', { name: 'Verify your email' });
  assert.equal(screen.queryByLabelText('Password', { exact: true }), null);
  assert.equal(screen.queryByRole('heading', { name: 'Customer dashboard' }), null);
  await actions.type(screen.getByLabelText('Verification code'), '012345');
  await actions.click(screen.getByRole('button', { name: 'Verify email', exact: true }));
  await screen.findByRole('heading', { name: 'Customer dashboard' });
  assert.deepEqual(authenticate.mock.calls[1], ['register/verify', { code: '012345' }]);
  assert.deepEqual(authenticate.mock.calls[0], [
    'register',
    { email: 'new@example.test', password: 'long-password-123', name: 'New Customer' },
  ]);
});
test('password visibility works and switching auth pages clears sensitive fields', async () => {
  const { actions } = mount();
  const password = screen.getByLabelText('Password');
  await actions.type(password, 'my-secret-password');
  await actions.click(screen.getByRole('button', { name: 'Show password' }));
  assert.equal(password.type, 'text');
  await actions.click(screen.getByRole('link', { name: 'Register', exact: true }));
  assert.equal(screen.getByLabelText('Password', { exact: true }).type, 'password');
  assert.equal(screen.getByLabelText('Password', { exact: true }).value, '');
  await actions.type(screen.getByLabelText('Password', { exact: true }), 'long-password-123');
  await actions.type(screen.getByLabelText('Confirm password'), 'long-password-123');
  await actions.click(screen.getByRole('button', { name: 'Show password' }));
  assert.equal(screen.getByLabelText('Confirm password').type, 'text');
});
test('sign-in errors preserve entered email and password for retry', async () => {
  const { actions, authenticate } = mount();
  authenticate.mockRejectedValueOnce(new Error('Invalid email or password.'));
  await actions.type(screen.getByLabelText('Email address'), 'user@example.test');
  await actions.type(screen.getByLabelText('Password'), 'long-password-123');
  await actions.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
  await screen.findByRole('alert');
  assert.equal(screen.getByLabelText('Email address').value, 'user@example.test');
  assert.equal(screen.getByLabelText('Password').value, 'long-password-123');
  assert.equal(screen.getByRole('button', { name: 'Sign in', exact: true }).disabled, false);
});
test('forgot-password link opens the existing recovery flow', async () => {
  const { actions } = mount();
  await actions.click(screen.getByRole('link', { name: 'Forgot password?' }));
  await screen.findByRole('heading', { name: 'Password recovery' });
});

test('pending authentication disables duplicate form submissions', async () => {
  const { actions, authenticate } = mount({ signedInUser: { role: 'CUSTOMER' } });
  let finish;
  authenticate.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await actions.type(screen.getByLabelText('Email address'), 'customer@example.test');
  await actions.type(screen.getByLabelText('Password'), 'long-password-123');
  const form = screen.getByLabelText('Email address').closest('form');
  await actions.click(screen.getByRole('button', { name: 'Sign in', exact: true }));
  fireEvent.submit(form);
  assert.equal(authenticate.mock.calls.length, 1);
  assert.equal(screen.getByRole('button', { name: 'Please wait...' }).disabled, true);
  finish({ role: 'CUSTOMER' });
  await screen.findByRole('heading', { name: 'Customer dashboard' });
});

test('customer login keeps notification and support ticket destinations while blocking external URLs', () => {
  const user = { role: 'CUSTOMER' };
  assert.equal(destinationAfterLogin(user, '/support?ticket=abc'), '/support?ticket=abc');
  assert.equal(destinationAfterLogin(user, '/notifications'), '/notifications');
  assert.equal(destinationAfterLogin(user, '/orders?order=123'), '/orders?order=123');
  assert.equal(destinationAfterLogin(user, '/\\evil.test'), '/');
});
