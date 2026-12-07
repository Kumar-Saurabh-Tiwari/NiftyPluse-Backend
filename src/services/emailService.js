import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function emailLayout({ eyebrow, title, intro, content, footer = 'Market information is educational only and is not financial advice.' }) {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px;background:#f1f5f9">
      <tr><td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fff;border-radius:20px;overflow:hidden">
          <tr><td style="padding:24px 32px;background:linear-gradient(120deg,#047857,#0f172a);color:#fff">
            <div style="font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#a7f3d0">NiftyPulse · Indian markets</div>
            <div style="margin-top:8px;font-size:26px;font-weight:700">Your market, with context.</div>
          </td></tr>
          <tr><td style="padding:30px 32px">
            <div style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#059669">${escapeHtml(eyebrow)}</div>
            <h1 style="margin:10px 0;font-size:24px">${escapeHtml(title)}</h1>
            <p style="font-size:15px;line-height:1.6;color:#475569">${escapeHtml(intro)}</p>
            ${content}
            <p style="margin-top:28px;font-size:11px;line-height:1.6;color:#64748b">${escapeHtml(footer)}</p>
          </td></tr>
          <tr><td style="padding:16px 32px;background:#f8fafc;font-size:11px;color:#64748b">
            You received this message from NiftyPulse because of your account settings.
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

function codeEmail({ code, purpose }) {
  const isVerification = purpose === 'verify';
  return {
    subject: isVerification ? 'Verify your NiftyPulse email' : 'Your NiftyPulse sign-in code',
    htmlContent: emailLayout({
      eyebrow: isVerification ? 'Account security' : 'Secure sign in',
      title: isVerification ? 'Verify your email' : 'Your one-time code',
      intro: isVerification
        ? 'Use this code to verify your email address and finish setting up your NiftyPulse account.'
        : 'Use this one-time code to sign in to your NiftyPulse account.',
      content: `<div style="margin:24px 0;padding:20px;border:1px solid #d1fae5;border-radius:14px;background:#ecfdf5;text-align:center">
        <div style="font-size:12px;color:#047857">YOUR VERIFICATION CODE</div>
        <div style="margin-top:8px;font-family:monospace;font-size:34px;font-weight:700;letter-spacing:9px;color:#064e3b">${escapeHtml(code)}</div>
        <div style="margin-top:8px;font-size:12px;color:#64748b">Expires in 10 minutes · Never share this code</div>
      </div>`,
      footer: 'If you did not request this code, you can safely ignore this email.',
    }),
  };
}

export function buildPriceAlertEmail({ name, symbol, condition, targetPrice, triggerPrice, note }) {
  return {
    subject: `NiftyPulse price alert: ${symbol} crossed ${targetPrice}`,
    htmlContent: emailLayout({
      eyebrow: 'Price alert triggered',
      title: `${escapeHtml(symbol)} crossed your level`,
      intro: `Hello ${name}, your ${symbol} alert was triggered when the latest dashboard quote reached ₹${triggerPrice}.`,
      content: `<div style="padding:18px;border:1px solid #ddd6fe;border-radius:14px;background:#f5f3ff">
        <div style="font-size:13px;color:#5b21b6">${condition === 'above' ? 'Crossed above' : 'Crossed below'}</div>
        <div style="margin-top:6px;font-size:24px;font-weight:700">₹${escapeHtml(targetPrice)}</div>
        ${note ? `<div style="margin-top:8px;font-size:13px;color:#475569">${escapeHtml(note)}</div>` : ''}
      </div>`,
      footer: 'This is a price notification, not a buy or sell recommendation. Quote timing depends on your market data provider.',
    }),
  };
}

export function buildDailyDigestEmail({
  name,
  movers,
  watchlist,
  funds,
  marketDate,
  showMarket = true,
  showFunds = true,
}) {
  const moverRows = movers.length
    ? movers.map((item) => `<tr><td style="padding:8px 0">${escapeHtml(item.symbol)}</td><td style="padding:8px 0;text-align:right">${escapeHtml(item.changePercent > 0 ? '+' : '')}${escapeHtml(item.changePercent)}%</td></tr>`).join('')
    : '<tr><td style="padding:8px 0;color:#64748b">Market quotes were unavailable for this digest.</td></tr>';
  const watchRows = watchlist.length
    ? watchlist.map((item) => `<li style="padding:4px 0">${escapeHtml(item.symbol)}: ₹${escapeHtml(item.price)} (${escapeHtml(item.changePercent > 0 ? '+' : '')}${escapeHtml(item.changePercent)}%)</li>`).join('')
    : '<li style="color:#64748b">No watchlist quotes were available.</li>';
  const fundRows = funds.length
    ? funds.map((item) => `<li style="padding:4px 0">${escapeHtml(item.name)}: NAV ₹${escapeHtml(item.nav)}${item.changePercent == null ? '' : ` (${escapeHtml(item.changePercent > 0 ? '+' : '')}${escapeHtml(item.changePercent)}%)`}</li>`).join('')
    : '';
  return {
    subject: `NiftyPulse market close · ${marketDate}`,
    htmlContent: emailLayout({
      eyebrow: `Market close · ${marketDate}`,
      title: `Your daily pulse, ${name}`,
      intro: 'A concise close-of-day view of market movers and the instruments you follow.',
      content: `${showMarket ? `<h2 style="margin:22px 0 8px;font-size:16px">Trending stocks in NiftyPulse</h2>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${moverRows}</table>
        <h2 style="margin:22px 0 8px;font-size:16px">Your watchlist</h2>
        <ul style="padding-left:20px;font-size:13px;line-height:1.5">${watchRows}</ul>` : ''}
        ${showFunds && fundRows ? `<h2 style="margin:22px 0 8px;font-size:16px">Your pinned funds</h2><ul style="padding-left:20px;font-size:13px;line-height:1.5">${fundRows}</ul>` : ''}`,
      footer: 'Market data may be delayed or incomplete. Fund NAV is historical and is not a real-time price. This email is not investment advice.',
    }),
  };
}

export function brevoConfigured() {
  return Boolean(env.brevoApiKey && env.brevoSenderEmail && env.brevoSenderName);
}

export function brevoFailureMessage(status) {
  if (status === 401) {
    return 'Brevo rejected this request. Verify the API key and authorize this server’s outbound IP in Brevo security settings.';
  }
  return `Email delivery failed (${status}). Check the Brevo sender settings and transactional email status.`;
}

export async function sendBrandedEmail({ to, ...message }) {
  if (!brevoConfigured()) {
    throw new AppError('Email delivery is not configured. Set BREVO_API_KEY, BREVO_SENDER_EMAIL, and BREVO_SENDER_NAME on the backend.', 503);
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': env.brevoApiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: env.brevoSenderName, email: env.brevoSenderEmail },
      to: [{ email: to }],
      ...message,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new AppError(brevoFailureMessage(response.status), 502);
    }
    const detail = (await response.text()).slice(0, 300);
    throw new AppError(`Email delivery failed (${response.status}). ${detail}`, 502);
  }
}

export async function sendCodeEmail(email, code, purpose) {
  await sendBrandedEmail({ to: email, ...codeEmail({ code, purpose }) });
}

export async function sendPriceAlertEmail(email, input) {
  await sendBrandedEmail({ to: email, ...buildPriceAlertEmail(input) });
}

export async function sendDailyDigestEmail(email, input) {
  await sendBrandedEmail({ to: email, ...buildDailyDigestEmail(input) });
}

export { escapeHtml };
