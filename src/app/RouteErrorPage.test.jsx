import { test, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouteErrorPage } from './RouteErrorPage.jsx';
import { useRouteError } from 'react-router';
vi.mock('react-router', () => ({ useRouteError: vi.fn() }));
test('a failed dynamic import has a safe reload screen instead of a raw stack trace', () => {
  useRouteError.mockReturnValue(
    new TypeError('Failed to fetch dynamically imported module: /assets/old.js'),
  );
  render(<RouteErrorPage />);
  expect(screen.getByRole('heading', { name: 'This page needs a refresh' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
  expect(screen.queryByText(/old.js/)).toBeNull();
});
