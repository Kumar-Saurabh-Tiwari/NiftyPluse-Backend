import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { brevoConfigured, sendDailyDigestEmail } from './emailService.js';

const MARKET_SYMBOLS = [
  'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'SBIN', 'BHARTIARTL',
  'ITC', 'LT', 'MARUTI', 'HINDUNILVR', 'SUNPHARMA', 'WIPRO', 'AXISBANK',
  'BAJFINANCE', 'ADANIENT', 'POWERGRID', 'TATASTEEL', 'NTPC',
];
const MAX_TRACKED_SYMBOLS = 100;
const MAX_PINNED_FUNDS = 100;

function yahooSymbol(symbol) {
  const normalized = symbol.trim().toUpperCase();
  if (normalized === 'NIFTY 50') return '^NSEI';
  if (normalized === 'NIFTY BANK') return '^NSEBANK';
  if (normalized.startsWith('^') || normalized.endsWith('.NS')) return normalized;
  return `${normalized}.NS`;
}

export async function fetchMarketQuote(symbol) {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol(symbol))}`);
  url.searchParams.set('range', '5d');
  url.searchParams.set('interval', '1d');
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; NiftyPulse/1.0)',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Yahoo quote returned ${response.status}`);
  const payload = await response.json();
  const result = payload?.chart?.result?.[0];
  if (!result) throw new Error('Yahoo quote did not contain chart data');
  const closes = result.indicators?.quote?.[0]?.close?.filter(Number.isFinite) || [];
  const price = Number(result.meta?.regularMarketPrice ?? closes.at(-1));
  const previous = Number(result.meta?.chartPreviousClose ?? result.meta?.previousClose ?? closes.at(-2));
  if (!(price > 0) || !(previous > 0)) throw new Error('Yahoo quote is missing a current or previous close');
  return {
    symbol,
    price: Number(price.toFixed(2)),
    changePercent: Number((((price - previous) / previous) * 100).toFixed(2)),
  };
}

async function fetchFund(code) {
  const response = await fetch(`https://api.mfapi.in/mf/${encodeURIComponent(code)}`, {
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`Mutual fund provider returned ${response.status}`);
  const payload = await response.json();
  const current = Number(payload.data?.[0]?.nav);
  const previous = Number(payload.data?.[1]?.nav);
  if (!(current > 0)) throw new Error('Mutual fund provider did not return a valid NAV');
  return {
    name: payload.meta?.scheme_name || `Scheme ${code}`,
    nav: current.toFixed(2),
    changePercent: previous > 0 ? Number((((current - previous) / previous) * 100).toFixed(2)) : null,
  };
}

function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${date.year}-${date.month}-${date.day}`;
}

async function fetchAll(items, fetchItem, label) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(5, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      const item = items[index];
      try {
        results[index] = await fetchItem(item);
      } catch (error) {
        console.warn(`Daily digest ${label} unavailable for ${item}: ${error.message}`);
        results[index] = null;
      }
    }
  });
  await Promise.all(workers);
  return results;
}

export async function sendDailyMarketDigests() {
  if (!brevoConfigured()) throw new Error('Daily digest requires Brevo credentials and a configured sender.');

  const users = await User.find({
    emailVerified: { $ne: false },
    $or: [
      { 'emailPreferences.marketDigest': { $ne: false } },
      { 'emailPreferences.fundUpdates': { $ne: false } },
    ],
  });
  if (users.length === 0) return { sent: 0, failed: 0, skipped: 0 };

  const userIds = users.map((user) => user._id);
  const workspaces = await Workspace.find({ user: { $in: userIds } });
  const workspaceByUser = new Map(workspaces.map((workspace) => [workspace.user.toString(), workspace]));
  const symbols = new Set(MARKET_SYMBOLS);
  const fundCodes = new Set();
  for (const workspace of workspaces) {
    for (const item of workspace.watchlist || []) {
      if (symbols.size < MAX_TRACKED_SYMBOLS) symbols.add(item.symbol);
    }
    for (const code of workspace.fundPins || []) {
      if (fundCodes.size < MAX_PINNED_FUNDS) fundCodes.add(code);
    }
  }

  const quoteValues = await fetchAll([...symbols], fetchMarketQuote, 'stock quote');
  const fundValues = await fetchAll([...fundCodes], fetchFund, 'fund NAV');
  const quotesBySymbol = new Map(quoteValues.filter(Boolean).map((quote) => [quote.symbol.toUpperCase(), quote]));
  const fundsByCode = new Map([...fundCodes].map((code, index) => [code, fundValues[index]]));
  const marketDate = todayInIndia();
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const user of users) {
    const preferences = user.emailPreferences || {};
    const showMarket = preferences.marketDigest !== false;
    const showFunds = preferences.fundUpdates !== false;
    if (!showMarket && !showFunds) {
      skipped += 1;
      continue;
    }
    if (user.lastMarketDigestAt && todayInIndiaFor(user.lastMarketDigestAt) === marketDate) {
      skipped += 1;
      continue;
    }

    const workspace = workspaceByUser.get(user._id.toString());
    const watchlist = showMarket
      ? (workspace?.watchlist || [])
        .map((item) => quotesBySymbol.get(item.symbol.toUpperCase()))
        .filter(Boolean)
      : [];
    const movers = showMarket
      ? [...quotesBySymbol.values()]
        .filter((quote) => MARKET_SYMBOLS.includes(quote.symbol) && Math.abs(quote.changePercent) >= 1)
        .sort((left, right) => Math.abs(right.changePercent) - Math.abs(left.changePercent))
        .slice(0, 5)
      : [];
    const funds = showFunds
      ? (workspace?.fundPins || [])
        .map((code) => fundsByCode.get(code))
        .filter(Boolean)
      : [];

    try {
      await sendDailyDigestEmail(user.email, {
        name: user.name,
        movers,
        watchlist,
        funds,
        marketDate,
        showMarket,
        showFunds,
      });
      user.lastMarketDigestAt = new Date();
      await user.save();
      sent += 1;
    } catch (error) {
      failed += 1;
      console.error(`Daily digest email failed for user ${user._id}:`, error.message);
    }
  }

  return { sent, failed, skipped };
}

function todayInIndiaFor(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${value.year}-${value.month}-${value.day}`;
}
