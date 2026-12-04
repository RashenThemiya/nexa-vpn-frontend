import { test, vi, beforeEach } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { PackagesPage } from './PackagesPage.jsx';
import { useResource } from '../../hooks/useResource.js';
vi.mock('../../hooks/useResource.js', () => ({ useResource: vi.fn() }));
vi.mock('./CheckoutDialog.jsx', () => ({
  CheckoutDialog: ({ plan, initialTierId, onClose }) => (
    <div role="dialog" aria-label="Checkout">
      <p>
        {plan.name} / {initialTierId}
      </p>
      <button onClick={onClose}>Close checkout</button>
    </div>
  ),
}));
const tiers = [
  { id: 'small', dataGb: 100, days: 30, priceLkr: 200 },
  { id: 'large', dataGb: 200, days: 60, priceLkr: 350 },
];
const plans = [
  {
    id: 'airtel',
    name: 'Airtel Video',
    network: 'Airtel',
    server: 'Singapore 01',
    description: 'For your video package.',
    tiers,
  },
  {
    id: 'zoom',
    name: 'Dialog Zoom',
    network: 'Dialog',
    server: 'Singapore 02',
    description: 'A conferencing package.',
    tiers: [{ ...tiers[0], priceLkr: 150 }],
  },
  {
    id: 'paused',
    name: 'Paused package',
    network: 'Airtel',
    server: 'Singapore 03',
    purchasesPaused: true,
    tiers,
  },
];
beforeEach(() =>
  useResource.mockImplementation((path) => ({
    data: path === '/packages' ? { packages: plans } : { provisioningMode: 'xui' },
    loading: false,
    error: null,
    refresh: vi.fn(),
  })),
);
function mount() {
  render(
    <MemoryRouter>
      <PackagesPage />
    </MemoryRouter>,
  );
  return userEvent.setup();
}
test('search, network filters and reset retain the full server catalog', async () => {
  const user = mount();
  await user.click(screen.getByRole('button', { name: /^Dialog/ }));
  assert.equal(screen.queryByRole('heading', { name: 'Airtel Video' }), null);
  assert.ok(screen.getByRole('heading', { name: 'Dialog Zoom' }));
  await user.type(screen.getByRole('searchbox', { name: 'Search packages' }), 'does-not-exist');
  assert.ok(screen.getByRole('heading', { name: 'No matching packages' }));
  await user.click(screen.getByRole('button', { name: 'Reset filters' }));
  assert.equal(screen.getAllByRole('article').length, 3);
  await user.type(screen.getByRole('searchbox', { name: 'Search packages' }), 'Singapore 02');
  assert.equal(screen.getAllByRole('article').length, 1);
});
test('the selected allowance changes the price and is passed unchanged into checkout', async () => {
  const user = mount();
  const card = screen.getByRole('heading', { name: 'Airtel Video' }).closest('article');
  await user.click(within(card).getByRole('button', { name: '200 GB' }));
  assert.match(card.textContent, /350/);
  assert.match(card.textContent, /60 days/);
  await user.click(within(card).getByRole('button', { name: 'Buy package' }));
  assert.ok(
    within(screen.getByRole('dialog', { name: 'Checkout' })).getByText('Airtel Video / large'),
  );
  await user.click(screen.getByRole('button', { name: 'Close checkout' }));
  assert.equal(screen.queryByRole('dialog'), null);
});
test('paused plans cannot be purchased and available-only/sort work together', async () => {
  const user = mount();
  const paused = screen.getByRole('heading', { name: 'Paused package' }).closest('article');
  assert.equal(within(paused).getByRole('button', { name: 'Unavailable' }).disabled, true);
  await user.click(screen.getByRole('checkbox', { name: 'Available only' }));
  assert.equal(screen.queryByRole('heading', { name: 'Paused package' }), null);
  await user.click(screen.getByRole('combobox', { name: 'Sort packages' }));
  await user.click(screen.getByRole('option', { name: 'Price: low to high' }));
  assert.equal(
    within(screen.getAllByRole('article')[0]).getByRole('heading').textContent,
    'Dialog Zoom',
  );
});
