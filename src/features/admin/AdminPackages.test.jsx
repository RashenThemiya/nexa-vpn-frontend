import { test, vi, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminPackages } from './AdminPackages.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('../../hooks/useToast.js', () => ({ useToast: () => vi.fn() }));
test('admin selects the filtered packages and enables them with one visibility request', async () => {
  const plans = ['Dialog A', 'Airtel B'].map((name, i) => ({
    id: `plan-${i}`,
    name,
    network: 'Test',
    server: 'One',
    enabled: false,
    tiers: [{ id: 'tier', dataGb: 100, priceLkr: 200 }],
  }));
  api.mockResolvedValue({ results: [{ id: 'plan-0', status: 'updated' }] });
  const refresh = vi.fn();
  const user = userEvent.setup();
  render(<AdminPackages resource={{ data: { packages: plans }, refresh }} />);
  await user.type(screen.getByRole('textbox', { name: 'Search packages' }), 'Dialog');
  await user.click(screen.getByRole('checkbox', { name: 'Select all shown packages' }));
  await user.click(screen.getByRole('button', { name: 'Enable selected' }));
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  expect(api).toHaveBeenCalledWith(
    '/admin/packages/visibility',
    expect.objectContaining({ method: 'PATCH', body: { ids: ['plan-0'], enabled: true } }),
  );
  expect(screen.getByRole('checkbox', { name: 'Select all shown packages' }).checked).toBe(false);
});
