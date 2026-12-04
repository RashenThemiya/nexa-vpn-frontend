import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { NotificationsPage } from './NotificationsPage.jsx';
import { NotificationBell } from './NotificationBell.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('../auth/useAuth.js', () => ({ useAuth: () => ({ user: { role: 'CUSTOMER' } }) }));
test('inbox marks messages read and all read while preserving owner-scoped API calls', async () => {
  const messages = [
    {
      id: 'a',
      title: 'Payment approved',
      message: 'Activation is queued.',
      path: '/orders',
      createdAt: Date.now(),
      readAt: null,
    },
    {
      id: 'b',
      title: 'Subscription ready',
      message: 'Get your config.',
      path: '/',
      createdAt: Date.now(),
      readAt: null,
    },
  ];
  api.mockImplementation(async (path, options) => {
    if (path === '/notifications/preferences') return { email: false, emailAvailable: false };
    if (path === '/notifications/read-all') {
      assert.equal(options.method, 'POST');
      messages.forEach((row) => (row.readAt = Date.now()));
      return null;
    }
    if (path === '/notifications/a/read') {
      assert.equal(options.method, 'PATCH');
      messages[0].readAt = Date.now();
      return null;
    }
    return {
      notifications: messages.map((row) => ({ ...row })),
      unread: messages.filter((row) => !row.readAt).length,
      total: 2,
      page: 1,
      pageSize: 20,
    };
  });
  render(
    <MemoryRouter>
      <NotificationsPage />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await screen.findByText('Payment approved');
  assert.equal(screen.getByRole('checkbox', { name: 'Send me email updates' }).disabled, true);
  await user.click(screen.getAllByRole('button', { name: 'Mark read' })[0]);
  await waitFor(() => assert.equal(screen.getAllByRole('button', { name: 'Mark read' }).length, 1));
  await user.click(screen.getByRole('button', { name: 'Mark all read' }));
  await waitFor(() => assert.equal(screen.queryByRole('button', { name: 'Mark read' }), null));
  assert.ok(screen.getByText('0 unread · 2 total'));
});
test('notification bell shows unread count and links to the private inbox', async () => {
  api.mockResolvedValue({ unread: 3 });
  render(
    <MemoryRouter>
      <NotificationBell />
    </MemoryRouter>,
  );
  const link = await screen.findByRole('link', { name: 'Notifications, 3 unread' });
  assert.equal(link.getAttribute('href'), '/notifications');
  assert.ok(screen.getByText('3'));
});
