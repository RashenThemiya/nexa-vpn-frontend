import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AdminPage } from './AdminPage.jsx';
import { useResource } from '../../hooks/useResource.js';
import { ToastContext } from '../../app/ToastContext.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
vi.mock('./AdminCustomers.jsx', () => ({
  AdminCustomers: () => <div>Customer management content</div>,
}));
const refresh = vi.fn();
function mount(url) {
  render(
    <ToastContext.Provider value={vi.fn()}>
      <MemoryRouter initialEntries={[url]}>
        <AdminPage />
      </MemoryRouter>
    </ToastContext.Provider>,
  );
}
test('overview loads one bounded endpoint and renders server totals rather than sampled orders', () => {
  useResource.mockClear();
  useResource.mockReturnValue({
    loading: false,
    error: null,
    refresh,
    data: {
      summary: {
        totalOrders: 250,
        approvedOrders: 200,
        approvedSales: 40000,
        totalPackages: 10,
        enabledPackages: 8,
        awaitingReview: 35,
        blocked: 0,
        working: 0,
        referralPointsIssued: 35,
        referralCreditIssuedLkr: 41.25,
        rewardedReferrals: 2,
      },
      days: Array.from({ length: 7 }, (_, i) => ({
        startsAt: Date.now() - i * 86400000,
        count: 5,
      })),
      recentOrders: [],
      orders: [],
    },
  });
  mount('/admin');
  assert.ok(screen.getByText('250'));
  assert.ok(screen.getByText('200 approved orders'));
  assert.ok(screen.getAllByText('35').length >= 1);
  assert.ok(screen.getByText('10 packages in your catalog'));
  assert.ok(screen.getByText('LKR 41.25'));
  assert.ok(screen.getByLabelText('Referral rewards issued'));

  assert.deepEqual(
    [...new Set(useResource.mock.calls.map(([path]) => path).filter(Boolean))],
    ['/admin/overview'],
  );
});
test('customer management does not request full orders or package catalog', () => {
  useResource.mockClear();
  useResource.mockReturnValue({ loading: false, error: null, refresh, data: null });
  mount('/admin?view=customers');
  assert.ok(screen.getByText('Customer management content'));
  assert.equal(
    useResource.mock.calls.some(([path]) => Boolean(path)),
    false,
  );
});
