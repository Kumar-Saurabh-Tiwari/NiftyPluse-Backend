import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAlertPushPayload } from './pushNotificationService.js';

test('price push payload is branded and does not expose a private alert note', () => {
  const payload = createAlertPushPayload(
    {
      _id: 'alert-123',
      symbol: 'TCS',
      condition: 'above',
      targetPrice: 3500,
      note: 'Private investment thesis',
    },
    3510
  );

  assert.equal(payload.title, 'TCS price alert');
  assert.match(payload.body, /₹/);
  assert.doesNotMatch(payload.body, /Private investment thesis/);
  assert.equal(payload.tag, 'niftypulse-alert-alert-123');
  assert.equal(new URL(payload.url).hash, '#decision-desk');
});
