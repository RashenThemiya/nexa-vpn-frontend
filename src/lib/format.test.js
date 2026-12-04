import { test } from 'vitest';
import assert from 'node:assert/strict';
import { daysRemaining, usagePercent } from './format.js';
test('remaining days never go negative and round partial days up', () => {
  const now = 1000000000;
  assert.equal(daysRemaining(now - 1, now), 0);
  assert.equal(daysRemaining(now + 1, now), 1);
  assert.equal(daysRemaining(now + 86400000, now), 1);
});
test('unavailable usage stays unknown rather than becoming a misleading zero', () => {
  assert.equal(usagePercent(null, 100), null);
  assert.equal(usagePercent(10, 0), null);
  assert.equal(usagePercent(120, 100), 100);
  assert.equal(usagePercent(-1, 100), 0);
});
