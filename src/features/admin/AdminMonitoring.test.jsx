import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AdminMonitoring } from './AdminMonitoring.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('monitoring displays failures, missing checkpoints and unavailable capacity without a fake percentage', async () => {
  api.mockResolvedValue({
    monitoring: {
      checkedAt: Date.now(),
      api: { status: 'RUNNING', uptimeSeconds: 125 },
      panel: {
        status: 'UNAVAILABLE',
        latencyMs: null,
        inboundCount: null,
        errorCode: 'PANEL_UNREACHABLE',
      },
      recovery: { status: 'READY', serverId: 'primary' },
      jobs: {
        counts: { BLOCKED: 1 },
        failed: [
          {
            orderId: 'failed-order',
            state: 'BLOCKED',
            attempts: 5,
            errorCode: 'PANEL_UNREACHABLE',
            nextAttemptAt: Date.now(),
          },
        ],
      },
      checkpoints: {
        total: 2,
        fresh: 1,
        stale: 0,
        missing: 1,
        staleAfterMs: 180000,
        issues: [
          {
            subscriptionId: 'missing-sub',
            orderId: 'order-one',
            state: 'MISSING',
            updatedAt: null,
          },
        ],
      },
      workers: { usage: { status: 'UNKNOWN' }, provisioning: { status: 'HEALTHY' } },
      storage: {
        database: {
          available: false,
          logicalBytes: null,
          capacityBytes: null,
          percentUsed: null,
          dataBytes: null,
          indexBytes: null,
          allocatedBytes: null,
        },
        receipts: { files: 2, bytes: 2048, approvedReceipts: 1 },
      },
      issues: [{ level: 'error', code: 'PANEL_UNREACHABLE', message: 'Panel connection failed.' }],
    },
  });
  render(
    <MemoryRouter>
      <AdminMonitoring />
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'VPN panel' });
  assert.ok(screen.getByText('Panel connection failed.'));
  assert.ok(screen.getByText('missing-sub'));
  assert.ok(screen.getByText('failed-order'));
  assert.equal(screen.queryByRole('progressbar'), null);
  assert.ok(screen.getByRole('button', { name: 'Refresh monitoring' }));
  assert.ok(screen.getByText(/Database statistics are unavailable/));
});
