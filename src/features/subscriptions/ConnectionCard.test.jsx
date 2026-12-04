import userEvent from '@testing-library/user-event';
import { api } from '../../lib/api.js';
import { test, vi, expect } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { ConnectionCard } from './ConnectionCard.jsx';
vi.mock('../../lib/api.js', () => ({ api: vi.fn() }));
vi.mock('./ImportConfig.jsx', () => ({ ImportConfig: () => null }));
vi.mock('./RenewButton.jsx', () => ({ RenewButton: () => null }));
vi.mock('../../hooks/useToast.js', () => ({ useToast: () => vi.fn() }));

test('validity progress advances while the dashboard remains open', () => {
  vi.useFakeTimers();
  vi.setSystemTime(1000000);
  try {
    const view = render(
      <ConnectionCard
        subscription={{
          id: 'sub',
          startsAt: 1000000,
          expiresAt: 1120000,
          mode: 'xui',
          dataGb: 100,
          name: 'Video',
          configAvailable: false,
        }}
      />,
    );
    expect(
      screen
        .getByRole('progressbar', { name: 'Subscription validity remaining' })
        .getAttribute('aria-valuenow'),
    ).toBe('100');
    act(() => vi.advanceTimersByTime(60000));
    expect(
      screen
        .getByRole('progressbar', { name: 'Subscription validity remaining' })
        .getAttribute('aria-valuenow'),
    ).toBe('50');
    view.unmount();
  } finally {
    vi.useRealTimers();
  }
});

test('configuration can be expanded, collapsed and reopened without fetching again', async () => {
  api.mockResolvedValue({ links: ['vless://private-config'] });
  const user = userEvent.setup();
  render(
    <ConnectionCard
      subscription={{
        id: 'sub',
        startsAt: Date.now(),
        expiresAt: Date.now() + 86400000,
        mode: 'xui',
        dataGb: 100,
        name: 'Video',
        configAvailable: true,
      }}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'View config' }));
  expect(screen.getByRole('textbox', { name: 'Your VLESS configuration' }).value).toBe(
    'vless://private-config',
  );
  expect(screen.getByRole('button', { name: 'Hide config' }).getAttribute('aria-expanded')).toBe(
    'true',
  );
  await user.click(screen.getByRole('button', { name: 'Collapse configuration' }));
  expect(screen.queryByRole('textbox', { name: 'Your VLESS configuration' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'View config' }));
  await user.click(screen.getByRole('button', { name: 'Hide config' }));
  expect(screen.queryByRole('textbox', { name: 'Your VLESS configuration' })).toBeNull();
  expect(api.mock.calls.length).toBe(1);
});

test('remaining days and expiry are visible and change to expired as time passes', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
  try {
    const view = render(
      <ConnectionCard
        subscription={{
          id: 'expiry',
          startsAt: Date.now() - 86400000,
          expiresAt: Date.now() + 2 * 86400000,
          mode: 'xui',
          dataGb: 100,
          name: 'Video',
        }}
      />,
    );
    expect(screen.getByRole('region', { name: 'Package validity' }).textContent).toContain(
      '2days left',
    );
    expect(screen.getByText('3 Dec 2026')).toBeTruthy();
    expect(screen.getByText('Your package expires soon. Renew before it ends.')).toBeTruthy();
    act(() => vi.advanceTimersByTime(2 * 86400000));
    expect(screen.getByText('Expired')).toBeTruthy();
    expect(screen.getByText('This package has expired. Renew it to restore access.')).toBeTruthy();
    view.unmount();
  } finally {
    vi.useRealTimers();
  }
});
