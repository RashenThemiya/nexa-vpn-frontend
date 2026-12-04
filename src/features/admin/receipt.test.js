import { test, vi, afterEach } from 'vitest';
import assert from 'node:assert/strict';
import { loadReceipt } from './receipt.js';
afterEach(() => vi.unstubAllGlobals());
test('receipt requests keep session credentials and reject unexpected active content', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      new Response('<html>untrusted</html>', { headers: { 'Content-Type': 'text/html' } }),
    );
  vi.stubGlobal('fetch', fetcher);
  await assert.rejects(loadReceipt('private-order'), (e) => e.code === 'UNSUPPORTED_RECEIPT');
  assert.equal(fetcher.mock.calls[0][0], '/api/orders/private-order/receipt');
  assert.equal(fetcher.mock.calls[0][1].credentials, 'same-origin');
});
test('receipt errors preserve authorization messages and successful files retain an approved MIME type', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { message: 'Receipt not found.' } }), { status: 404 }),
    )
    .mockResolvedValueOnce(
      new Response('%PDF-1.7', { headers: { 'Content-Type': 'application/pdf' } }),
    );
  vi.stubGlobal('fetch', fetcher);
  await assert.rejects(
    loadReceipt('another-users-order'),
    (e) => e.status === 404 && e.message === 'Receipt not found.',
  );
  const result = await loadReceipt('own-order');
  assert.equal(result.type, 'application/pdf');
});
