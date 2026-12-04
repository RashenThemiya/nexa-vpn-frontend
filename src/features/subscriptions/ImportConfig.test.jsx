import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, vi, expect } from 'vitest';
import { ImportConfig } from './ImportConfig.jsx';
import { api } from '../../lib/api.js';
vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,test') },
}));
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
describe('VPN import', () => {
  it('generates a subscription URL only on request and confirms revocation', async () => {
    api.mockResolvedValue({ url: 'https://example.test/api/import/private' });
    render(<ImportConfig subscriptionId="s1" links={['vless://example']} />);
    expect(api).not.toHaveBeenCalled();
    await screen.findByAltText('Private VPN import QR code');
    fireEvent.click(screen.getByRole('button', { name: 'Get subscription URL' }));
    await screen.findByDisplayValue('https://example.test/api/import/private');
    expect(api).toHaveBeenCalledWith('/subscriptions/s1/import', { method: 'POST' });
    fireEvent.click(screen.getByRole('button', { name: 'Revoke URL' }));
    expect(api).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Confirm revoke' }));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('/subscriptions/s1/import', { method: 'DELETE' }),
    );
    await waitFor(() =>
      expect(screen.queryByDisplayValue('https://example.test/api/import/private')).toBeNull(),
    );
  });
});
