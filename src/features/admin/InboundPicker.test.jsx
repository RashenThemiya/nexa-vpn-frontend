import { test, vi } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InboundPicker } from './InboundPicker.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));

test('selects a live inbound without typing an ID', async () => {
  api.mockResolvedValue({
    inbounds: [{ id: 17, remark: 'Fiber', protocol: 'vless', enabled: true, port: 12000 }],
  });
  const changed = vi.fn();
  const user = userEvent.setup();
  render(
    <InboundPicker
      serverId="new-server"
      connection={{ inboundId: null }}
      index={0}
      onChange={changed}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Load server inbounds' }));
  await user.click(screen.getByRole('combobox', { name: 'Server inbound 1' }));
  await user.click(await screen.findByRole('option', { name: /Fiber/ }));
  assert.equal(changed.mock.calls[0][0].inboundId, 17);
  assert.equal(changed.mock.calls[0][0].packageProfileId, null);
});

test('an empty panel remains connected and keeps the mapping', async () => {
  api.mockResolvedValue({ inbounds: [] });
  const changed = vi.fn();
  render(
    <InboundPicker serverId="empty" connection={{ inboundId: 4 }} index={0} onChange={changed} />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Load server inbounds' }));
  await screen.findByText(/Create a VLESS inbound/);
  assert.equal(changed.mock.calls.length, 0);
});
