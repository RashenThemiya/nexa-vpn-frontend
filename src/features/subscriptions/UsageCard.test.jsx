import { test } from 'vitest';
import assert from 'node:assert/strict';
import { render, screen } from '@testing-library/react';
import { UsageCard } from './UsageCard.jsx';
const subscription = { id: 'sub', mode: 'xui', dataGb: 100 };
test('live usage renders combined, upload/download and remaining values', () => {
  render(
    <UsageCard
      subscription={subscription}
      resource={{
        data: {
          status: 'live',
          usedBytes: 3 * 1024 ** 3,
          uploadedBytes: 1024 ** 3,
          downloadedBytes: 2 * 1024 ** 3,
          quotaBytes: 100 * 1024 ** 3,
          remainingBytes: 97 * 1024 ** 3,
          updatedAt: 1000,
        },
      }}
    />,
  );
  for (const text of ['3.0%', '1.00 GB', '2.00 GB', '3.00 GB', '97.00 GB', 'Live usage'])
    assert.ok(screen.getByText(text));
});
test('an unavailable counter stays unknown instead of showing zero used', () => {
  render(
    <UsageCard
      subscription={subscription}
      resource={{ data: { status: 'unavailable', updatedAt: null } }}
    />,
  );
  assert.ok(screen.getByText('Usage unavailable'));
  assert.equal(screen.queryByText('0 MB'), null);
});
test('stale usage is clearly labelled and retains the previous counts', () => {
  render(
    <UsageCard
      subscription={subscription}
      resource={{
        data: {
          status: 'stale',
          usedBytes: 0,
          uploadedBytes: 0,
          downloadedBytes: 0,
          quotaBytes: 100 * 1024 ** 3,
          remainingBytes: 100 * 1024 ** 3,
          updatedAt: 1000,
          message: 'Showing last received data.',
        },
      }}
    />,
  );
  assert.ok(screen.getByText('Last known'));
  assert.ok(screen.getByText('Showing last received data.'));
  assert.ok(screen.getByText('0.0%'));
});
