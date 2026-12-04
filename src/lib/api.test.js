import { test, vi, afterEach, expect } from 'vitest';
import { api, setCsrfToken } from './api.js';
afterEach(() => {
  vi.unstubAllGlobals();
  setCsrfToken(null);
});

test('deadline releases a stalled mutation and does not retry payment automatically', async () => {
  const request = vi.fn(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      }),
  );
  vi.stubGlobal('fetch', request);
  await expect(api('/orders', { method: 'POST', body: {}, timeoutMs: 20 })).rejects.toMatchObject({
    code: 'REQUEST_TIMEOUT',
  });
  expect(request).toHaveBeenCalledTimes(1);
});

test('caller cancellation remains an abort rather than a timeout', async () => {
  const controller = new AbortController();
  vi.stubGlobal(
    'fetch',
    (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
      }),
  );
  const result = api('/orders', { signal: controller.signal });
  controller.abort();
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
});

test('successful requests retain CSRF headers and authenticated cookies', async () => {
  const request = vi.fn(async () => ({
    status: 200,
    ok: true,
    json: async () => ({ saved: true }),
  }));
  vi.stubGlobal('fetch', request);
  setCsrfToken('csrf-test');
  expect(await api('/orders', { method: 'POST', body: { plan: 'test' } })).toEqual({ saved: true });
  expect(request.mock.calls[0][1].headers['X-CSRF-Token']).toBe('csrf-test');
  expect(request.mock.calls[0][1].credentials).toBe('same-origin');
});
