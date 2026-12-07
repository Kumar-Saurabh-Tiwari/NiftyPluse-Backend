# NiftyPulse Backend

NiftyPulse is a full-stack Indian market research dashboard. This package is
the Node.js 18+ Express API, backed by MongoDB/Mongoose. It handles accounts,
user data, AI-assisted analysis, email alerts, and the scheduled market/fund
digest. It does not place trades and is not financial advice.

The root [README](../README.md) describes the complete application. This file
documents backend setup, configuration, routes, operations, and limitations.

## Backend capabilities

- Email-verified registration, password login, passwordless email OTP login,
  refresh/logout, and account profile/password management
- Optional investing-experience profile context used to tailor AI explanations
- MongoDB-backed dashboard preferences, watchlists, journal entries, and
  price alerts
- AI-assisted buy/sell idea analysis using `@google/genai`, with a
  deterministic rules-based fallback when Gemini is not configured
- Branded Brevo transactional emails for verification, login codes, and
  triggered price alerts
- Standards-based Web Push notifications for saved price alerts, delivered
  through browser service workers while the site is closed
- Per-user interests for price alerts, weekday market/watchlist summaries,
  and NAV updates for pinned mutual funds
- Request validation, authentication middleware, rate limits, secure HTTP
  headers, and a health endpoint
- A one-shot weekday digest job, also configured as a Render cron service

## Architecture

```text
src/
├── config/        # Environment validation and MongoDB connection
├── controllers/   # HTTP request handlers
├── jobs/          # Scheduled/one-shot digest entry point
├── middleware/    # Authentication, errors, and validation
├── models/        # Mongoose schemas
├── routes/        # API endpoints and request schemas
├── services/      # Email, Gemini, market digest, analysis
└── utils/         # Shared helpers
```

The frontend calls this API for accounts and persisted user data. Market
quotes, headlines, and mutual-fund data are retrieved from external sources
and are not all proxied through this Express service.

## Requirements

- Node.js 18 or newer and npm
- MongoDB running locally, or a MongoDB connection string you control
- Brevo transactional email credentials and a verified sender for email
  verification, OTP login, and notifications
- Optional Google AI Studio API key for Gemini-powered analysis

## Run locally

From this directory in PowerShell:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Start MongoDB first. Edit `.env` and set the variables below. The API listens
on `http://localhost:5000`; its health endpoint is
`http://localhost:5000/api/health`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | API port; defaults to `5000` |
| `NODE_ENV` | No | Use `production` for deployment |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Yes in production | Sign short-lived access tokens |
| `JWT_REFRESH_SECRET` | Yes in production | Sign refresh tokens; use a different strong secret |
| `JWT_ACCESS_EXPIRES` | No | Access-token lifetime; defaults to `15m` |
| `JWT_REFRESH_EXPIRES` | No | Refresh-token lifetime; defaults to `7d` |
| `CLIENT_ORIGIN` | Yes in production | Comma-separated allowed browser origins |
| `GEMINI_API_KEY` | No | Enables Gemini analysis; rules analysis is used when absent |
| `GEMINI_MODEL` | No | Optional Gemini model override; default is `gemini-2.0-flash` |
| `BREVO_API_KEY` | For email | Brevo transactional API key |
| `BREVO_SENDER_EMAIL` | For email | Verified sender address |
| `BREVO_SENDER_NAME` | For email | Branded sender name |
| `WEB_PUSH_PUBLIC_KEY` | For browser push | VAPID public key |
| `WEB_PUSH_PRIVATE_KEY` | For browser push | Matching VAPID private key; keep secret |
| `WEB_PUSH_SUBJECT` | For browser push | Contact URI such as `mailto:you@example.com` |

Keep all backend credentials in this package's `.env` or deployment secret
store. Do not put them in frontend `VITE_*` variables or commit `.env`.
Production must use unique, strong JWT secrets; development fallback secrets
are not suitable for deployment.

## Authentication and email

- Registration creates a pending account and sends a six-digit verification
  code. The account is usable after verification.
- Verified users can sign in with a password or request a one-time email code.
- The account profile can optionally store investing experience (beginner,
  intermediate, or advanced); email remains read-only. This only changes
  explanation detail, not financial suitability or recommendations.
- Codes expire after 10 minutes, are HMAC-hashed in MongoDB, and have a
  five-attempt limit. Code-request endpoints are rate-limited.
- Email workflows require the Brevo API key, sender email, sender name, and a
  sender verified in Brevo.
- A Brevo `401` can mean the backend's outbound IP is not authorized. Add the
  **public outbound IP** shown in Brevo's unauthorized-IP list under Brevo
  Security. A private LAN IP such as `192.168.x.x` is not visible to Brevo and
  will not authorize the server. Local and Render environments may have
  different outbound IPs.
- If email sending fails, the API reports an error; verify Brevo credentials,
  sender verification, and IP authorization before retrying.

## Browser push notifications

Web Push sends a popup for a saved price alert even after the dashboard tab is
closed, provided the browser/device is online and allows background delivery.
Users must sign in, enable browser notifications in **Settings → Alerts**,
grant browser permission, and enable push for each price alert. The frontend
registers `public/sw.js`; the backend saves each browser subscription and
delivers signed notifications with VAPID.

Generate a VAPID key pair in this package:

```powershell
npx web-push generate-vapid-keys
```

Set `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, and `WEB_PUSH_SUBJECT` in
the backend `.env` or hosting-provider secret store. Keep the private key
server-only. Browser push requires HTTPS in production; localhost is accepted
for development. Permission can also be denied by browser or operating-system
settings.

In local development, the API process checks active alerts every five minutes
during NSE market hours (09:15–15:30 Asia/Kolkata, weekdays). On Render, the
`niftypulse-price-alerts` cron runs the same check every five minutes on
weekdays; it skips times outside market hours. A check uses Yahoo Finance
quotes, so provider delay, throttling, exchange holidays, and network outages
can delay or prevent a notification. Alerts do not run while the machine or
backend is offline.

## API routes

All endpoints are prefixed with `/api`.

| Area | Routes |
| --- | --- |
| Health | `GET /health` |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/request-otp`, `/auth/verify-otp`, `/auth/refresh`, `/auth/logout`; `GET/PATCH /auth/me`; `POST /auth/password` |
| Workspace | `GET/PUT /workspace` |
| Journal | `GET/POST /journal`; `PATCH/DELETE /journal/:id` |
| Price alerts | `GET/POST /alerts`; `DELETE /alerts/:id`; `POST /alerts/check` |
| Email preferences | `GET/PUT /notifications/preferences` |
| Browser push | `GET /notifications/push`, `GET /notifications/push/public-key`, `POST/DELETE /notifications/push/subscriptions`, `DELETE /notifications/push/subscriptions/current` |
| AI analysis | `POST /ai/analyze`; `GET /ai/history` |

Account and personal-data routes require a bearer access token, except for
registration, login, verification, OTP, and token refresh routes.

## Email notifications and digest job

Users can manage price-alert, market/watchlist digest, and pinned-fund update
interests in the frontend's **Settings → Alerts**.

- Price-trigger emails are checked against fresh quotes supplied while a
  dashboard is open. They are not continuously monitored when the browser is
  closed.
- The weekday market/watchlist and pinned-fund NAV digest is sent by
  `npm run digest`.
- `render.yaml` configures the digest for weekdays at 12:30 UTC, after the
  market close. The job needs the production MongoDB and Brevo environment
  variables.
- Running `npm run digest` locally sends real email to opted-in users in the
  configured database. Run it only when those emails are intended.

Missing or delayed external market/NAV data may result in incomplete digest
content; unavailable values are not fabricated.

## AI behavior

The backend uses the `@google/genai` SDK. `GEMINI_API_KEY` is optional; when it
is missing or model output is unavailable, the deterministic rules analyzer
provides a cautious fallback. AI output can be incomplete or wrong and is
educational information, not investment advice or a buy/sell instruction.

## Tests and commands

```powershell
npm test
npm run dev
npm start
npm run digest
npm run alerts:check
```

The Node test suite covers analysis rules, email rendering/escaping, and
email preference/code validation, profile and push-subscription validation,
and market-hours gating. The digest and alert-check commands can send real
emails or push notifications; do not run them unless that is intended.

## Deployment and system limitations

`render.yaml` defines a Render Node web service and weekday digest cron. Set
`MONGO_URI`, unique strong JWT secrets, `CLIENT_ORIGIN`, and Brevo credentials
as Render environment secrets. Set the three `WEB_PUSH_*` variables for
browser push on both the API and price-alert cron. `GEMINI_API_KEY` is
optional. Configure the production frontend's origin in `CLIENT_ORIGIN`.
Authorize the Render service's outbound IP with Brevo if Brevo IP restrictions
are enabled.

System constraints to account for:

- MongoDB is required for API startup and user data. Use backups, least
  privilege, and a managed database for production.
- Yahoo Finance, news, and mutual-fund feeds are third-party sources without
  service-level availability guarantees; they can throttle or return stale
  data.
- Price-alert threshold checks depend on frontend quote polling; the digest
  is scheduled separately.
- Brevo quotas, sender verification, delivery delays, spam filtering, and
  IP authorization affect email delivery.
- Gemini can produce incorrect information; the fallback is deliberately
  conservative and neither analyzer makes trades.
- Subscription payments and premium entitlements are not implemented.
- The Render API and digest do not automatically provide production proxies
  for all frontend market/news/fund data requests. Configure production
  server-side routes or proxies for those sources.

Never commit `.env` or expose provider credentials in client-side code.
