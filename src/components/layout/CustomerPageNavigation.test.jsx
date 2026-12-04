import { test } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { CustomerPageNavigation } from './CustomerPageNavigation.jsx';

for (const [pathname, destination, name] of [
  ['/wallet', '/account', 'Back to my account'],
  ['/referrals', '/wallet', 'Back to wallet'],
  ['/notifications', '/', 'Back to dashboard'],
  ['/support', '/', 'Back to dashboard'],
  ['/help', '/', 'Back to dashboard'],
  ['/packages', '/', 'Back to dashboard'],
  ['/orders', '/', 'Back to dashboard'],
  ['/account', '/', 'Back to dashboard'],
]) {
  test(`direct entry to ${pathname} has a safe return route without browser history`, () => {
    render(
      <MemoryRouter initialEntries={[pathname]}>
        <CustomerPageNavigation pathname={pathname} />
      </MemoryRouter>,
    );
    assert.equal(screen.getByRole('link', { name }).getAttribute('href'), destination);
    assert.ok(screen.getByRole('navigation', { name: 'Page location' }));
  });
}
