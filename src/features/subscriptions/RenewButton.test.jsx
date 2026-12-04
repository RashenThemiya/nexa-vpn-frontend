import { render, screen, fireEvent } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { RenewButton } from './RenewButton.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('../packages/CheckoutDialog.jsx', () => ({
  CheckoutDialog: ({ renewalSubscriptionId }) => <p>Renewing {renewalSubscriptionId}</p>,
}));
test('existing subscriptions can renew when the package pool is unavailable for new purchases', async () => {
  api.mockResolvedValue({ packages: [{ id: 'video', available: false, renewable: true }] });
  render(
    <RenewButton
      subscription={{ id: 'existing-sub', planId: 'video', mode: 'xui', suspended: false }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Renew subscription' }));
  expect(await screen.findByText('Renewing existing-sub')).toBeTruthy();
});
