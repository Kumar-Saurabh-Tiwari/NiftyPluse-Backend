function asNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function clip(items, limit = 4) {
  return items.filter(Boolean).slice(0, limit);
}

/**
 * Deterministic explanation used when Gemini is not configured or the model
 * response cannot be trusted. It describes the snapshot; it does not predict.
 */
export function analyzeWithRules({ symbol, name, side, snapshot = {}, thesis = '', investingExperience }) {
  const price = asNumber(snapshot.price);
  const changePercent = asNumber(snapshot.changePercent) ?? 0;
  const dayHigh = asNumber(snapshot.dayHigh);
  const dayLow = asNumber(snapshot.dayLow);
  const prevClose = asNumber(snapshot.prevClose);
  const label = name || symbol;
  const nearHigh = price != null && dayHigh != null && price >= dayHigh * 0.995;
  const nearLow = price != null && dayLow != null && price <= dayLow * 1.005;
  const extendedUp = changePercent >= 2;
  const extendedDown = changePercent <= -2;

  let stance = 'neutral';
  if (extendedUp || changePercent >= 1) stance = 'bullish';
  if (extendedDown || changePercent <= -1) stance = 'bearish';
  if ((side === 'buy' && (nearHigh || extendedUp)) || (side === 'sell' && (nearLow || extendedDown))) {
    stance = 'cautious';
  }

  const move =
    changePercent === 0
      ? 'flat versus the previous close'
      : `${changePercent > 0 ? 'up' : 'down'} ${Math.abs(changePercent).toFixed(2)}% versus the previous close`;

  const ifBuying = clip([
    nearHigh
      ? `${label} is already pressing the session high. Chasing here means the invalidation level is close.`
      : 'Define the price that proves this buy idea wrong before the order, and write it in the journal stop.',
    extendedDown
      ? 'The session is already weak. A buy is a bounce attempt, so size it as a test rather than a full position.'
      : extendedUp
        ? 'A large up-move can continue, but the easy part of the move may already be gone. Wait for a pause if the thesis is not time-sensitive.'
        : 'Compare the live price with your planned entry. If it has drifted far from the thesis, update the thesis instead of forcing the trade.',
    thesis
      ? 'Your written thesis is the thing to revisit later. If it no longer matches the price action, the trade idea has changed.'
      : 'Write one sentence on why this buy exists. A blank thesis is the usual reason a later sell feels random.',
  ]);

  const ifSelling = clip([
    nearLow
      ? `${label} is near the session low. Selling into that print locks in the weakest price of the day unless the thesis is already broken.`
      : 'Sell because the original reason failed, the target was hit, or the position is larger than you can hold — not only because the colour turned red.',
    extendedUp
      ? 'Strength can be a reason to take partial profits if that was the plan. Selling the entire position only because it is green often removes the winner.'
      : extendedDown
        ? 'The decline is already extended. If the stop was hit, the sell is the plan working. If no stop existed, write one before the next entry.'
        : 'Check whether the journal target or stop has actually been reached. A flat session is rarely a new reason by itself.',
  ]);

  const risks = clip([
    'This note only sees the snapshot you sent. It does not see results, order flow, corporate actions, or the next headline.',
    prevClose == null ? 'Previous close was missing, so the move versus yesterday is incomplete.' : null,
    price == null ? 'Live price was missing, so location versus the day range cannot be judged.' : null,
    nearHigh ? 'Buying at the day high leaves little room if the breakout fails.' : null,
    nearLow ? 'Selling at the day low leaves little room if the session mean-reverts.' : null,
    Math.abs(changePercent) >= 4 ? 'A move of this size often mean-reverts or pauses. Position size matters more than the narrative.' : null,
  ]);

  return {
    stance,
    headline:
      stance === 'cautious'
        ? `${label} can be traded, but the current location argues for patience.`
        : `${label} is ${move}.`,
    summary: `${label} is ${move}${price != null ? ` at ${price}` : ''}. The rules assistant is reading location and the session move only. ${
      side === 'buy'
        ? 'Treat the buy notes as checks before you add risk.'
        : side === 'sell'
          ? 'Treat the sell notes as checks before you exit.'
          : 'Use both lists to decide whether the original idea still holds.'
    }${investingExperience === 'beginner'
      ? ' In plain language, the session high and low are today’s highest and lowest prices; they are context, not guaranteed support or resistance.'
      : ''}`,
    ifBuying,
    ifSelling,
    risks,
    whatWouldChangeTheView: clip([
      dayHigh != null ? `A close back below ${dayHigh} after a failed push would weaken a breakout buy.` : 'A fresh day high or day low would change the location argument.',
      dayLow != null ? `A close back above ${dayLow} after a breakdown would weaken a panic sell.` : null,
      'A result, guidance change, or index move that contradicts the written thesis should replace this note.',
    ]),
    confidence: 'low',
    confidenceReason: 'Rules mode has no news, fundamentals, or model context. Confidence stays low on purpose.',
    disclaimer:
      'Educational context only. NiftyPulse does not place orders and this is not a recommendation to buy or sell.',
  };
}
