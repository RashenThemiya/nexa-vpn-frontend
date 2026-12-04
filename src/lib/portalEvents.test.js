import { test, expect, vi, afterEach } from 'vitest';
import { publishPortalEvent, subscribePortalEvents } from './portalEvents.js';
afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('storage fallback deduplicates other-tab logout and never sends secrets', () => {
  vi.stubGlobal('BroadcastChannel', undefined);
  const listener = vi.fn();
  const unsubscribe = subscribePortalEvents(listener);
  const message = JSON.stringify({ type: 'SIGNED_OUT', id: 'remote-one' });
  window.dispatchEvent(
    new StorageEvent('storage', { key: 'nexa:portal-event:v1', newValue: message }),
  );
  window.dispatchEvent(
    new StorageEvent('storage', { key: 'nexa:portal-event:v1', newValue: message }),
  );
  expect(listener).toHaveBeenCalledExactlyOnceWith('SIGNED_OUT');
  publishPortalEvent('SIGNED_IN');
  expect(listener).toHaveBeenCalledTimes(1);
  const stored = JSON.parse(localStorage.getItem('nexa:portal-event:v1'));
  expect(Object.keys(stored).sort()).toEqual(['id', 'type']);
  expect(stored.type).toBe('SIGNED_IN');
  unsubscribe();
});

test('data changes refresh locally and malformed storage events are ignored', () => {
  vi.stubGlobal('BroadcastChannel', undefined);
  const listener = vi.fn();
  const unsubscribe = subscribePortalEvents(listener);
  publishPortalEvent('DATA_CHANGED');
  window.dispatchEvent(
    new StorageEvent('storage', { key: 'nexa:portal-event:v1', newValue: '{broken' }),
  );
  expect(listener).toHaveBeenCalledExactlyOnceWith('DATA_CHANGED');
  unsubscribe();
  publishPortalEvent('DATA_CHANGED');
  expect(listener).toHaveBeenCalledTimes(1);
});
