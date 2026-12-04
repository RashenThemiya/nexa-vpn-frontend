import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PackageEditor } from './PackageEditor.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('admin edits a price, adds a tier and saves a typed package payload', async () => {
  api.mockImplementation(async (path) =>
    path === '/admin/servers'
      ? {
          servers: [
            { id: 'primary', name: 'Primary server', environment: true, acceptingOrders: true },
          ],
        }
      : {},
  );
  const saved = vi.fn(),
    close = vi.fn(),
    user = userEvent.setup();
  const plan = {
    id: 'test-plan',
    name: 'Test plan',
    network: 'Airtel',
    server: 'SG',
    description: '',
    featured: false,
    enabled: true,
    inboundId: 1,
    flow: '',
    tiers: [{ id: '100gb', dataGb: 100, days: 30, priceLkr: 200 }],
  };
  render(<PackageEditor plan={plan} onClose={close} onSaved={saved} />);
  assert.equal(screen.getByLabelText('Package ID').disabled, true);
  await user.clear(screen.getByLabelText('Data (GB)'));
  assert.equal(screen.getByLabelText('Data (GB)').value, '');
  await user.type(screen.getByLabelText('Data (GB)'), '150');
  await user.clear(screen.getByLabelText('Price (LKR)'));
  await user.type(screen.getByLabelText('Price (LKR)'), '450');
  await user.click(screen.getByRole('button', { name: 'Add data tier' }));
  await user.click(screen.getByRole('button', { name: 'Save package' }));
  await waitFor(() => assert.equal(saved.mock.calls.length, 1));
  const saveCall = api.mock.calls.find(([path]) => path === '/admin/packages/test-plan');
  assert.equal(saveCall[0], '/admin/packages/test-plan');
  assert.equal(saveCall[1].method, 'PUT');
  assert.equal(saveCall[1].body.tiers[1].priceLkr, 450);
  assert.deepEqual(
    saveCall[1].body.tiers.map((tier) => tier.dataGb),
    [100, 150],
  );
  assert.equal(saveCall[1].body.tiers.length, 2);
  assert.equal(close.mock.calls.length, 1);
});

test('admin can configure several server/inbound connections for one package', async () => {
  api.mockImplementation(async (path) =>
    path === '/admin/servers'
      ? {
          servers: [
            { id: 'primary', name: 'Primary', environment: true, acceptingOrders: true },
            { id: 'secondary', name: 'Secondary', acceptingOrders: true },
          ],
        }
      : {},
  );
  const user = userEvent.setup();
  const plan = {
    id: 'test-pool',
    name: 'Pool',
    network: 'Test',
    server: 'Region',
    description: '',
    enabled: true,
    featured: false,
    connections: [
      { id: 'first', serverId: 'primary', inboundId: 1, enabled: true, priority: 0, flow: '' },
    ],
    tiers: [{ id: '100gb', dataGb: 100, days: 30, priceLkr: 200 }],
  };
  render(<PackageEditor plan={plan} onClose={vi.fn()} onSaved={vi.fn()} />);
  await waitFor(() =>
    assert.equal(screen.getByRole('button', { name: 'Add connection' }).disabled, false),
  );
  await user.click(screen.getByRole('button', { name: 'Add connection' }));
  await user.selectOptions(screen.getByLabelText('VPN server 2'), 'secondary');
  await user.type(screen.getByLabelText('Inbound ID 2'), '8');
  await user.click(screen.getByRole('button', { name: 'Save package' }));
  await waitFor(() =>
    assert.ok(api.mock.calls.find(([path]) => path === '/admin/packages/test-pool')),
  );
  const payload = api.mock.calls.find(([path]) => path === '/admin/packages/test-pool')[1].body;
  assert.equal(payload.connections.length, 2);
  assert.equal(payload.connections[1].serverId, 'secondary');
  assert.equal(payload.connections[1].inboundId, 8);
  assert.equal(payload.inboundId, undefined);
});
