import { test } from 'node:test';
import assert from 'node:assert/strict';
import { brevoFailureMessage, buildDailyDigestEmail, buildPriceAlertEmail } from './emailService.js';

test('Brevo IP authorization failures give an actionable message without provider details', () => {
  const message = brevoFailureMessage(401);

  assert.match(message, /authorize this server’s outbound IP/i);
  assert.doesNotMatch(message, /unrecognised IP address/i);
});

test('price alert email escapes user-provided content and explains the trigger', () => {
  const message = buildPriceAlertEmail({
    name: '<img src=x>',
    symbol: 'RELIANCE',
    condition: 'above',
    targetPrice: 1000,
    triggerPrice: 1005,
    note: '<script>alert(1)</script>',
  });

  assert.match(message.subject, /RELIANCE/);
  assert.match(message.htmlContent, /&lt;img src=x&gt;/);
  assert.match(message.htmlContent, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(message.htmlContent, /<script>alert/);
  assert.match(message.htmlContent, /not a buy or sell recommendation/);
});

test('daily digest respects selected market and fund interests', () => {
  const message = buildDailyDigestEmail({
    name: 'Saurabh',
    marketDate: '2026-12-07',
    movers: [{ symbol: 'TCS', changePercent: 1.25 }],
    watchlist: [{ symbol: 'NIFTY 50', price: 25000, changePercent: 0.4 }],
    funds: [{ name: 'Index Fund', nav: '100.50', changePercent: 0.1 }],
    showMarket: false,
    showFunds: true,
  });

  assert.match(message.htmlContent, /Your pinned funds/);
  assert.match(message.htmlContent, /Index Fund/);
  assert.doesNotMatch(message.htmlContent, /Trending stocks in NiftyPulse/);
  assert.doesNotMatch(message.htmlContent, /NIFTY 50/);
});
