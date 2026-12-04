import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { test, vi, expect } from 'vitest';
import { AdminServers } from './AdminServers.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('admin tests a registered server and sees its inbound IDs', async () => {
  api.mockImplementation(async (path) =>
    path.endsWith('/test')
      ? { inbounds: [{ id: 7, remark: 'Video', protocol: 'vless', port: 443, enabled: true }] }
      : {
          servers: [
            {
              id: 'primary',
              name: 'Primary server',
              baseUrl: 'https://primary.test/',
              environment: true,
              acceptingOrders: true,
            },
          ],
        },
  );
  render(<AdminServers />);
  await screen.findByText('Primary server');
  fireEvent.click(screen.getByRole('button', { name: 'Test connection / inbounds' }));
  await screen.findByText(/ID 7/);
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/admin/servers/primary/test', { method: 'POST' }),
  );
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
});

test('primary server capacity is editable without exposing or changing its credentials', async () => {
  api.mockImplementation(async (path) =>
    path.endsWith('/capacity')
      ? { server: {} }
      : {
          servers: [
            {
              id: 'primary',
              name: 'Primary server',
              environment: true,
              acceptingOrders: true,
              capacity: {
                maxClients: 10,
                allocated: 7,
                assigned: 5,
                pendingOrders: 2,
                incomingMigrations: 0,
                availableSlots: 3,
                full: false,
              },
            },
          ],
        },
  );
  render(<AdminServers />);
  await screen.findByText('7 / 10 slots');
  fireEvent.click(screen.getByRole('button', { name: 'Capacity settings' }));
  expect(screen.queryByLabelText('API token')).toBeNull();
  fireEvent.change(screen.getByLabelText('Maximum clients'), { target: { value: '25' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save capacity' }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/admin/servers/primary/capacity', {
      method: 'PATCH',
      body: { maxClients: 25, acceptingOrders: true },
    }),
  );
});
