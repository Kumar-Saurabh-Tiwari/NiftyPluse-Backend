import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createAlertSchema,
  emailCodeVerifySchema,
  emailPreferencesSchema,
  pushEndpointSchema,
  pushSubscriptionSchema,
  updateMeSchema,
} from './schemas.js';

function request(body) {
  return { body, query: {}, params: {} };
}

test('email code validation accepts only six digits', () => {
  assert.equal(emailCodeVerifySchema.safeParse(request({ email: 'user@example.com', code: '123456' })).success, true);
  assert.equal(emailCodeVerifySchema.safeParse(request({ email: 'user@example.com', code: '12345x' })).success, false);
});

test('email preference updates require all explicit boolean interests', () => {
  const valid = { priceAlerts: true, marketDigest: false, fundUpdates: true };
  assert.equal(emailPreferencesSchema.safeParse(request(valid)).success, true);
  assert.equal(emailPreferencesSchema.safeParse(request({ ...valid, fundUpdates: 'yes' })).success, false);
});

test('profile updates accept editable investor experience and reject empty updates', () => {
  assert.equal(updateMeSchema.safeParse(request({ name: 'Saurabh', investingExperience: 'beginner' })).success, true);
  assert.equal(updateMeSchema.safeParse(request({ investingExperience: null })).success, true);
  assert.equal(updateMeSchema.safeParse(request({})).success, false);
  assert.equal(updateMeSchema.safeParse(request({ investingExperience: 'expert' })).success, false);
});

test('push subscriptions require secure endpoints and valid key fields', () => {
  const valid = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/123',
    keys: { p256dh: 'a'.repeat(40), auth: 'b'.repeat(20) },
  };
  assert.equal(pushSubscriptionSchema.safeParse(request(valid)).success, true);
  assert.equal(pushEndpointSchema.safeParse(request({ endpoint: valid.endpoint })).success, true);
  assert.equal(pushSubscriptionSchema.safeParse(request({
    ...valid,
    endpoint: 'http://push.example.com/subscription/123',
  })).success, false);
});

test('new price alerts opt into push unless the user opts out', () => {
  const parsed = createAlertSchema.safeParse(request({
    symbol: 'TCS',
    condition: 'above',
    targetPrice: 3500,
  }));
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.body.notifyByPush, true);
});
