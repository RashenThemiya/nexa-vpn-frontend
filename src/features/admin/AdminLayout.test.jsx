import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router';
import { AdminLayout } from './AdminLayout.jsx';
import { AuthContext } from '../auth/AuthContext.js';
import { ToastContext } from '../../app/ToastContext.js';
vi.mock('../../hooks/useResource.js', () => ({
  useResource: () => ({ data: { provisioningMode: 'xui', unread: 0 }, refresh: () => {} }),
}));
test('admin avatar, brand and notifications stay in admin routes; portal preview is explicitly a separate tab', async () => {
  const user = userEvent.setup();
  render(
    <AuthContext.Provider
      value={{
        user: { id: 'admin', name: 'NEXA Admin', email: 'admin@example.test', role: 'ADMIN' },
        logout: vi.fn(),
      }}
    >
      <ToastContext.Provider value={vi.fn()}>
        <MemoryRouter initialEntries={['/admin/customers/customerA']}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/admin/customers/:id" element={<h1>Customer details</h1>} />
              <Route path="/admin/account" element={<h1>Admin profile</h1>} />
              <Route path="/admin" element={<h1>Workspace overview</h1>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </ToastContext.Provider>
    </AuthContext.Provider>,
  );
  const preview = screen.getByRole('link', { name: 'Customer portal preview' });
  assert.equal(preview.getAttribute('target'), '_blank');
  assert.equal(
    screen.getByRole('link', { name: 'Notifications' }).getAttribute('href'),
    '/admin/notifications',
  );
  await user.click(screen.getByRole('link', { name: 'Admin account' }));
  assert.ok(screen.getByRole('heading', { name: 'Admin profile' }));
  assert.equal(
    screen.getByRole('link', { name: 'Admin account' }).getAttribute('aria-current'),
    'page',
  );
  await user.click(screen.getByRole('link', { name: /NEXA VPN/ }));
  assert.ok(screen.getByRole('heading', { name: 'Workspace overview' }));
});

