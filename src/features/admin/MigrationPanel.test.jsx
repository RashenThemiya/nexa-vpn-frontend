import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { test, vi, expect } from 'vitest';
import { MigrationPanel } from './MigrationPanel.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
const preview = {
  previewId: 'preview',
  source: { serverId: 'primary', inboundId: 1 },
  targets: [{ id: 'backup', serverId: 'secondary', serverName: 'Backup', inboundId: 2 }],
  usage: { usedBytes: 30 * 1024 ** 3, remainingBytes: 70 * 1024 ** 3, updatedAt: Date.now() },
  expiresAt: Date.now() + 86400000,
  liveAvailable: false,
};
test('offline migration requires target, reason, isolation confirmation and saved-usage acknowledgment', async () => {
  const changed = vi.fn();
  api.mockImplementation(async (path) =>
    path.endsWith('/preview') ? preview : { state: 'QUEUED' },
  );
  render(
    <MigrationPanel
      customerId="u1"
      subscription={{ id: 's1', migrating: false }}
      onChanged={changed}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Migrate connection' }));
  await screen.findByText('Migration preview');
  expect(screen.getByText('70 GB')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Migration mode'), { target: { value: 'OFFLINE' } });
  fireEvent.click(screen.getByRole('combobox', { name: 'Target package connection' }));
  fireEvent.click(screen.getByRole('option', { name: /Backup/ }));
  fireEvent.change(screen.getByLabelText('Migration reason'), {
    target: { value: 'Old server terminated' },
  });
  expect(screen.getByRole('button', { name: 'Confirm migration' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: /I have terminated or firewalled/ }));
  expect(screen.getByRole('button', { name: 'Confirm migration' }).disabled).toBe(true);
  fireEvent.click(screen.getByRole('checkbox', { name: /I accept using the saved checkpoint/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm migration' }));
  await waitFor(() => expect(changed).toHaveBeenCalled());
  expect(api).toHaveBeenCalledWith('/admin/customers/u1/subscriptions/s1/migration', {
    method: 'POST',
    body: {
      previewId: 'preview',
      connectionId: 'backup',
      mode: 'OFFLINE',
      reason: 'Old server terminated',
      sourceFenced: true,
      acceptCheckpoint: true,
    },
  });
});
test('blocked migrations retry the existing job rather than creating another target', async () => {
  api.mockResolvedValue({ state: 'QUEUED' });
  const changed = vi.fn();
  render(
    <MigrationPanel
      customerId="u1"
      subscription={{
        id: 's1',
        migrating: true,
        migration: {
          state: 'BLOCKED',
          phase: 'TARGET',
          targetServerId: 'secondary',
          errorCode: 'PANEL_UNREACHABLE',
        },
      }}
      onChanged={changed}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Migrate connection' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry migration' }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/admin/customers/u1/subscriptions/s1/migration/retry', {
      method: 'POST',
      body: {},
    }),
  );
});

test('continuing a failed online source offline requires a new explicit confirmation', async () => {
  const changed = vi.fn();
  api.mockResolvedValue({ state: 'QUEUED' });
  render(
    <MigrationPanel
      customerId="u1"
      subscription={{
        id: 's1',
        migrating: true,
        migration: {
          state: 'BLOCKED',
          phase: 'SOURCE',
          mode: 'LIVE',
          sourceServerId: 'primary',
          targetServerId: 'secondary',
          remainingBytes: 70 * 1024 ** 3,
          checkpointAt: Date.now(),
        },
      }}
      onChanged={changed}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Source permanently unavailable? Continue offline' }),
  );
  expect(
    screen.getByRole('button', { name: 'Confirm isolated source and continue' }).disabled,
  ).toBe(true);
  fireEvent.click(
    screen.getByRole('checkbox', { name: /I have terminated or firewalled the source/ }),
  );
  fireEvent.click(screen.getByRole('checkbox', { name: /I accept the saved checkpoint/ }));
  fireEvent.change(screen.getByLabelText('Offline migration reason'), {
    target: { value: 'Source instance terminated' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm isolated source and continue' }));
  await waitFor(() => expect(changed).toHaveBeenCalled());
  expect(api).toHaveBeenCalledWith('/admin/customers/u1/subscriptions/s1/migration/offline', {
    method: 'POST',
    body: { sourceFenced: true, acceptCheckpoint: true, reason: 'Source instance terminated' },
  });
});

test('direct server list loads before preview and keeps the chosen connection for confirmation', async () => {
  const changed = vi.fn();
  api.mockReset();
  api.mockImplementation(async (path) =>
    path.endsWith('/targets')
      ? { targets: preview.targets }
      : path.endsWith('/preview')
        ? preview
        : { state: 'QUEUED' },
  );
  render(
    <MigrationPanel
      customerId="u1"
      subscription={{ id: 's1', serverId: 'primary' }}
      onChanged={changed}
      selectionFirst
    />,
  );
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'New server' }).disabled).toBe(false),
  );
  expect(api).not.toHaveBeenCalledWith(expect.stringContaining('/preview'), expect.anything());
  expect(screen.queryByRole('button', { name: 'Migrate connection' })).toBeNull();
  fireEvent.click(screen.getByRole('combobox', { name: 'New server' }));
  expect(screen.getByRole('option', { name: /Current server/ }).getAttribute('aria-selected')).toBe(
    'true',
  );
  fireEvent.click(screen.getByRole('option', { name: /Backup/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Review server change' }));
  await screen.findByText('Confirm server change');
  expect(screen.getByRole('combobox', { name: 'Target package connection' }).textContent).toContain(
    'Backup',
  );
  fireEvent.change(screen.getByLabelText('Migration reason'), {
    target: { value: 'Customer server change' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm migration' }));
  await waitFor(() => expect(changed).toHaveBeenCalled());
  expect(api).toHaveBeenCalledWith(
    '/admin/customers/u1/subscriptions/s1/migration',
    expect.objectContaining({ body: expect.objectContaining({ connectionId: 'backup' }) }),
  );
});

test('empty direct server list explains package setup without starting a migration', async () => {
  api.mockReset();
  api.mockResolvedValueOnce({ targets: [] }).mockResolvedValue({ targets: preview.targets });
  render(
    <MigrationPanel
      customerId="u1"
      subscription={{ id: 's1' }}
      onChanged={vi.fn()}
      selectionFirst
    />,
  );
  await screen.findByText(/No other server connections are configured/);
  expect(screen.getByRole('button', { name: 'Review server change' }).disabled).toBe(true);
  expect(api.mock.calls.every(([path]) => path.endsWith('/targets'))).toBe(true);
  expect(screen.getByRole('link', { name: 'Package connections' }).getAttribute('target')).toBe(
    '_blank',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Refresh server list' }));
  await screen.findByText('1 alternative connection');
  fireEvent.click(screen.getByRole('combobox', { name: 'New server' }));
  fireEvent.click(screen.getByRole('option', { name: /Backup/ }));
  expect(screen.getByRole('button', { name: 'Review server change' }).disabled).toBe(false);
  expect(api.mock.calls.every(([path]) => path.endsWith('/targets'))).toBe(true);
});
