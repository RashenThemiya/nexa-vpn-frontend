import { test } from 'vitest';
import assert from 'node:assert/strict';
import { captureReferral, referralInput, clearReferral } from './referralAttribution.js';
test('referral attribution survives auth page navigation and rejects invalid codes', () => {
  clearReferral();
  history.replaceState({}, '', '/register?ref=' + 'a'.repeat(20));
  captureReferral();
  assert.deepEqual(referralInput(), { referralCode: 'a'.repeat(20) });
  history.replaceState({}, '', '/login');
  captureReferral();
  assert.deepEqual(referralInput(), { referralCode: 'a'.repeat(20) });
  clearReferral();
  history.replaceState({}, '', '/register?ref=https://invalid.test');
  captureReferral();
  assert.deepEqual(referralInput(), {});
  history.replaceState({}, '', '/');
});
