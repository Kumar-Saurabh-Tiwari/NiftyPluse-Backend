import { PriceAlert } from '../models/PriceAlert.js';
import { fetchMarketQuote } from './marketDigestService.js';
import { triggerPriceAlert } from './priceAlertService.js';

const QUOTE_WORKERS = 6;

export function isIndianMarketOpen(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(values.weekday);
  const minuteOfDay = Number(values.hour) * 60 + Number(values.minute);
  return weekday && minuteOfDay >= 9 * 60 + 15 && minuteOfDay <= 15 * 60 + 30;
}

async function fetchQuotes(symbols) {
  const quotes = new Map();
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(QUOTE_WORKERS, symbols.length) }, async () => {
    while (nextIndex < symbols.length) {
      const symbol = symbols[nextIndex++];
      try {
        const quote = await fetchMarketQuote(symbol);
        quotes.set(symbol.toUpperCase(), quote.price);
      } catch (error) {
        console.warn(`Background alert quote unavailable for ${symbol}: ${error.message}`);
      }
    }
  });
  await Promise.all(workers);
  return quotes;
}

export async function checkActivePriceAlerts(now = new Date()) {
  if (!isIndianMarketOpen(now)) return { checked: 0, triggered: 0, skipped: 'market-closed' };

  const symbols = await PriceAlert.distinct('symbol', { active: true });
  if (symbols.length === 0) return { checked: 0, triggered: 0, skipped: 'no-active-alerts' };

  const quotes = await fetchQuotes(symbols);
  const alerts = await PriceAlert.find({ active: true }).populate('user');
  let triggered = 0;

  for (const alert of alerts) {
    const user = alert.user;
    const price = quotes.get(alert.symbol.toUpperCase());
    if (!user || price == null) continue;
    const hit = alert.condition === 'above' ? price >= alert.targetPrice : price <= alert.targetPrice;
    if (!hit) continue;
    if (await triggerPriceAlert(alert, user, price)) triggered += 1;
  }

  return { checked: symbols.length, triggered };
}
