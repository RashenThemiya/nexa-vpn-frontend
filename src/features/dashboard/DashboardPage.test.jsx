import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { DashboardPage } from './DashboardPage.jsx';
import { AuthContext } from '../auth/AuthContext.js';
import { useResource } from '../../hooks/useResource.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
vi.mock('../subscriptions/useSubscriptionUsage.js', () => ({ useSubscriptionUsage: () => ({}) }));
vi.mock('../subscriptions/ConnectionCard.jsx', () => ({
  ConnectionCard: ({ subscription }) => <div>Existing connection: {subscription.id}</div>,
}));
vi.mock('../subscriptions/UsageCard.jsx', () => ({ UsageCard: () => <div>Existing usage</div> }));
function mount(state) {
  useResource.mockReturnValue({ loading: false, error: null, refresh: vi.fn(), ...state });
  render(
    <AuthContext.Provider value={{ user: { name: 'Janaka Customer', role: 'CUSTOMER' } }}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}
test('new customers see a useful no-plan dashboard with working purchase and help destinations', () => {
  mount({ data: { subscriptions: [] } });
  assert.ok(screen.getByText('No active plan'));
  assert.ok(screen.getByText(/Welcome, Janaka/));
  assert.equal(screen.getByRole('link', { name: 'Get a plan' }).getAttribute('href'), '/packages');
  assert.equal(
    screen.getByRole('link', { name: 'Browse packages', exact: true }).getAttribute('href'),
    '/packages',
  );
  assert.equal(
    screen.getByRole('link', { name: /View your orders/ }).getAttribute('href'),
    '/orders',
  );
  assert.equal(screen.getByRole('link', { name: /Talk to us/ }).getAttribute('href'), '/support');
});
test('a subscription load failure does not falsely display zero usage or a no-plan dashboard', () => {
  mount({ data: null, error: new Error('Subscription request failed') });
  assert.equal(screen.getByRole('alert').textContent, 'Subscription request failed');
  assert.equal(screen.queryByText('No active plan'), null);
  assert.equal(screen.queryByText('0 B'), null);
});
test('existing subscribers keep their connection and usage flow', () => {
  mount({
    data: { subscriptions: [{ id: 'existing', name: 'Existing package', serverId: 'primary' }] },
  });
  assert.ok(screen.getByText('Existing connection: existing'));
  assert.ok(screen.getByText('Existing usage'));
  assert.equal(screen.queryByText('No active plan'), null);
});
