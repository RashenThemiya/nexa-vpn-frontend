import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { PackageCopyPanel } from './PackageCopyPanel.jsx';
import { api } from '../../lib/api.js';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));

test('admin previews shared routes and explicitly queues the package copy', async () => {
  const job = {
    id: 'operation',
    state: 'PREVIEW',
    phase: 'IMPORT',
    warnings: [],
    preview: {
      packages: [{ name: 'Zoom' }, { name: 'Fiber' }],
      routes: [
        { tag: 'shared', publicPort: 443, sni: 'zoom.us', internalPort: 11000, transport: 'tcp' },
      ],
    },
  };
  api.mockImplementation(async (path) =>
    path.endsWith('/package-copies')
      ? { jobs: [] }
      : path.endsWith('/package-copy/packages')
        ? {
            packages: [
              { key: 'zoom', name: 'Zoom', sni: 'zoom.us', publicPort: 443, transport: 'tcp' },
              { key: 'fiber', name: 'Fiber', sni: 'zoom.us', publicPort: 443, transport: 'tcp' },
              {
                key: 'netflix',
                name: 'Netflix',
                sni: 'netflix.com',
                publicPort: 119,
                transport: 'tcp',
              },
            ],
            warnings: [],
          }
        : path.endsWith('/test')
          ? { inbounds: [{ id: 4, remark: 'Target certificate', protocol: 'vless' }] }
          : path.endsWith('/preview')
            ? { job }
            : { job: { ...job, state: 'QUEUED' } },
  );
  const user = userEvent.setup();
  render(
    <PackageCopyPanel
      servers={[
        { id: 'source', name: 'Source' },
        { id: 'target', name: 'Target' },
      ]}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Copy packages to server' }));
  await user.click(screen.getByRole('combobox', { name: 'Source server' }));
  await user.click(screen.getByRole('option', { name: 'Source' }));
  await user.click(screen.getByRole('combobox', { name: 'Target server' }));
  await user.click(screen.getByRole('option', { name: 'Target' }));
  expect(screen.getByRole('button', { name: 'Preview copy' }).disabled).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Load source packages' }));
  await screen.findByText('3 of 3 selected');
  await user.click(screen.getByRole('checkbox', { name: /Netflix/ }));
  await screen.findByText('2 of 3 selected');
  await user.click(screen.getByRole('button', { name: 'Load target inbounds' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Load target inbounds' }).disabled).toBe(false),
  );
  await user.click(screen.getByRole('combobox', { name: 'Target TLS certificate template' }));
  await user.click(screen.getByRole('option', { name: /Target certificate/ }));
  await user.type(screen.getByLabelText('Target public hostname'), 'target.example.com');
  await user.type(screen.getByLabelText('Certificate hostname'), 'target.example.com');
  await user.click(screen.getByRole('button', { name: 'Preview copy' }));
  await screen.findByText('2 packages / 1 shared routes');
  expect(api.mock.calls.some(([path]) => path.endsWith('/start'))).toBe(false);
  expect(api).toHaveBeenCalledWith('/admin/servers/target/package-copy/preview', {
    timeoutMs: 180000,
    method: 'POST',
    body: {
      sourceId: 'source',
      packageKeys: ['zoom', 'fiber'],
      address: 'target.example.com',
      verifyName: 'target.example.com',
      templateId: 4,
      xhttpTemplateId: 0,
      startPort: 11000,
    },
  });
  await user.click(screen.getByRole('checkbox', { name: /Netflix/ }));
  expect(screen.queryByRole('button', { name: 'Copy packages', exact: true })).toBeNull();
  await user.click(screen.getByRole('checkbox', { name: /Netflix/ }));
  await user.click(screen.getByRole('button', { name: 'Preview copy' }));
  await screen.findByText('2 packages / 1 shared routes');
  await user.click(screen.getByRole('button', { name: 'Copy packages', exact: true }));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/admin/servers/package-copies/operation/start', {
      method: 'POST',
    }),
  );
});

test('selection can be cleared and does not carry over to a different source', async () => {
  api.mockImplementation(async (path) =>
    path.endsWith('/package-copies')
      ? { jobs: [] }
      : {
          packages: [
            { key: 'zoom', name: 'Zoom', publicPort: 443, sni: 'zoom.us', transport: 'tcp' },
          ],
          warnings: [],
        },
  );
  const user = userEvent.setup();
  render(
    <PackageCopyPanel
      servers={[
        { id: 'source', name: 'Source' },
        { id: 'target', name: 'Target' },
      ]}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Copy packages to server' }));
  await user.click(screen.getByRole('combobox', { name: 'Source server' }));
  await user.click(screen.getByRole('option', { name: 'Source' }));
  await user.click(screen.getByRole('button', { name: 'Load source packages' }));
  await screen.findByText('1 of 1 selected');
  await user.click(screen.getByRole('button', { name: 'Clear selection' }));
  expect(screen.getByRole('checkbox').checked).toBe(false);
  expect(screen.getByRole('button', { name: 'Preview copy' }).disabled).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Select all' }));
  expect(screen.getByRole('checkbox').checked).toBe(true);
  await user.click(screen.getByRole('combobox', { name: 'Source server' }));
  await user.click(screen.getByRole('option', { name: 'Target' }));
  expect(screen.queryByRole('checkbox')).toBeNull();
});
