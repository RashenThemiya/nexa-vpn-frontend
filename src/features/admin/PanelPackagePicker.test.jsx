import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PackageEditor } from './PackageEditor.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('admin selects a named 3X-UI package and saves its shared inbound and profile ID', async () => {
  api.mockImplementation(async (path) =>
    path === '/admin/servers'
      ? { servers: [{ id: 'primary', name: 'Primary', environment: true, acceptingOrders: true }] }
      : path === '/admin/servers/primary/packages'
        ? {
            packages: [
              {
                id: 7,
                name: 'SLT Fiber A',
                sni: 'zoom.us',
                publicPort: 443,
                inboundId: 20,
                enabled: true,
              },
              {
                id: 8,
                name: 'SLT Fiber B',
                sni: 'zoom.us',
                publicPort: 443,
                inboundId: 20,
                enabled: true,
              },
            ],
          }
        : {},
  );
  const plan = {
    id: 'fiber',
    name: 'Fiber',
    network: 'SLT',
    server: 'SG',
    description: '',
    featured: false,
    enabled: true,
    connections: [
      { id: 'first', serverId: 'primary', inboundId: 1, flow: '', enabled: true, priority: 0 },
    ],
    tiers: [{ id: '100gb', dataGb: 100, days: 30, priceLkr: 200 }],
  };
  const saved = vi.fn(),
    user = userEvent.setup();
  render(<PackageEditor plan={plan} onSaved={saved} onClose={vi.fn()} />);
  await waitFor(() =>
    assert.equal(screen.getByRole('button', { name: 'Load 3X-UI packages' }).disabled, false),
  );
  await user.click(screen.getByRole('button', { name: 'Load 3X-UI packages' }));
  await user.click(screen.getByRole('combobox', { name: '3X-UI package 1' }));
  await user.click(await screen.findByRole('option', { name: /SLT Fiber B/ }));
  assert.equal(screen.getByLabelText('Inbound ID 1').value, '20');
  assert.equal(screen.getByLabelText('Inbound ID 1').readOnly, true);
  await user.click(screen.getByRole('button', { name: 'Save package' }));
  await waitFor(() => assert.equal(saved.mock.calls.length, 1));
  const payload = api.mock.calls.find(([path]) => path === '/admin/packages/fiber')[1].body;
  assert.equal(payload.connections[0].packageProfileId, 8);
  assert.equal(payload.connections[0].inboundId, 20);
});

test('loading a legacy panel failure preserves the saved package mapping', async () => {
  const { PanelPackagePicker } = await import('./PanelPackagePicker.jsx');
  api.mockRejectedValue(new Error('Named packages are unavailable'));
  const changed = vi.fn(),
    user = userEvent.setup();
  render(
    <PanelPackagePicker
      serverId="primary"
      connection={{ packageProfileId: 8, inboundId: 20 }}
      index={0}
      onChange={changed}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Load 3X-UI packages' }));
  await screen.findByRole('alert');
  assert.equal(changed.mock.calls.length, 0);
  assert.match(screen.getByRole('combobox', { name: '3X-UI package 1' }).textContent, /package #8/);
});
