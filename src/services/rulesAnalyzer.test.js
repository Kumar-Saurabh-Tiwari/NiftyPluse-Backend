import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWithRules } from './rulesAnalyzer.js';

test('buy into an extended high is cautious and does not invent a target', () => {
  const result = analyzeWithRules({
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    side: 'buy',
    thesis: 'Breakout above the morning range',
    snapshot: {
      price: 1500,
      prevClose: 1400,
      changePercent: 3.2,
      dayHigh: 1501,
      dayLow: 1410,
    },
  });

  assert.equal(result.stance, 'cautious');
  assert.equal(result.confidence, 'low');
  assert.ok(result.ifBuying.some((line) => /session high/i.test(line)));
  assert.ok(result.disclaimer.toLowerCase().includes('not a recommendation'));
  assert.equal('targetPrice' in result, false);
});

test('a flat review stays neutral', () => {
  const result = analyzeWithRules({
    symbol: 'TCS',
    side: 'review',
    snapshot: { price: 4000, changePercent: 0.1, dayHigh: 4050, dayLow: 3980 },
  });
  assert.equal(result.stance, 'neutral');
  assert.ok(result.ifSelling.length > 0);
  assert.ok(result.risks.length > 0);
});

test('beginner profiles receive plain-language market context', () => {
  const result = analyzeWithRules({
    symbol: 'TCS',
    side: 'review',
    investingExperience: 'beginner',
    snapshot: { price: 4000, changePercent: 0.1, dayHigh: 4050, dayLow: 3980 },
  });

  assert.match(result.summary, /session high and low are today’s highest and lowest prices/i);
});
