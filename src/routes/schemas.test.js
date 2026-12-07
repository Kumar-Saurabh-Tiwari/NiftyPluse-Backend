import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailCodeVerifySchema, emailPreferencesSchema } from './schemas.js';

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
