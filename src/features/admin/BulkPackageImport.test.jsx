import { test, vi, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BulkPackageImport } from './BulkPackageImport.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
test('admin selects multiple packages, reviews shared pricing and imports with named profile IDs', async () => {
  api.mockImplementation(async (path) =>
    path === '/admin/servers'
      ? { servers: [{ id: 's1', name: 'Server One' }] }
      : path === '/admin/servers/s1/packages'
        ? {
            packages: [
              {
                id: 7,
                name: 'Dialog A',
                enabled: true,
                publicPort: 443,
                inboundId: 2,
                sni: 'aka.ms',
              },
              {
                id: 8,
                name: 'Dialog B',
                enabled: true,
                publicPort: 443,
                inboundId: 2,
                sni: 'aka.ms',
              },
            ],
          }
        : {
            results: [
              { profileId: 7, status: 'created', message: 'Created hidden' },
              { profileId: 8, status: 'created', message: 'Created hidden' },
            ],
          },
  );
  const saved = vi.fn();
  const user = userEvent.setup();
  render(<BulkPackageImport plans={[]} onClose={() => {}} onSaved={saved} />);
  await user.click(await screen.findByRole('combobox', { name: 'Source server' }));
  await user.click(await screen.findByRole('option', { name: 'Server One' }));
  await user.click(screen.getByRole('button', { name: 'Load packages' }));
  await user.click(await screen.findByRole('button', { name: 'Select all available' }));
  await user.click(screen.getByRole('button', { name: 'Review import' }));
  expect(api.mock.calls.some(([path]) => path === '/admin/packages/import')).toBe(false);
  await user.click(screen.getByRole('button', { name: 'Import 2 packages' }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  const request = api.mock.calls.find(([path]) => path === '/admin/packages/import')[1];
  expect(request.body.items).toEqual([{ profileId: 7 }, { profileId: 8 }]);
  expect(request.body.tiers.map(({ dataGb, days, priceLkr }) => [dataGb, days, priceLkr])).toEqual([
    [100, 30, 200],
    [150, 30, 250],
    [200, 30, 350],
    [250, 30, 450],
    [300, 30, 550],
    [400, 30, 650],
    [500, 30, 750],
    [1000, 30, 1250],
  ]);
  expect(screen.getAllByText('created: Created hidden')).toHaveLength(2);
});
