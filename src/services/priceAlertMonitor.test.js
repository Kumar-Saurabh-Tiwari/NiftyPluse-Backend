import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isIndianMarketOpen } from './priceAlertMonitor.js';

test('background price checks run only during weekday NSE trading hours', () => {
  assert.equal(isIndianMarketOpen(new Date('2026-12-07T04:30:00.000Z')), true);
  assert.equal(isIndianMarketOpen(new Date('2026-12-07T03:44:00.000Z')), false);
  assert.equal(isIndianMarketOpen(new Date('2026-12-07T10:31:00.000Z')), false);
  assert.equal(isIndianMarketOpen(new Date('2026-12-06T04:30:00.000Z')), false);
});
