# NiftyPulse

NiftyPulse is a full-stack Indian market research dashboard. It brings market
context and personal trade discipline together: users can follow market data,
record a buy/sell thesis before acting, set price alerts, and review an
AI-assisted explanation of a market snapshot. It does not place trades and is
not financial advice.

## Features

- Live index and stock dashboard, charts, market breadth, sectors, movers, and
  mutual-fund information
- Search, watchlists, pinned indices/funds, theme, and dashboard preferences
- Account registration/login, password changes, and cross-device workspace sync
- MongoDB-backed trade journal and price alerts
- Buy, sell, and review analysis using Gemini when configured, with a built-in
  rules-based fallback
- AI analysis history, request validation, rate limiting, and market-risk
  disclaimers

## Tech and layout

```text
Nifty-FSD/
├── NiftyPulse-Frontend/       # React, TypeScript, Vite
└── NiftyPluse-Backend/        # Express API, MongoDB/Mongoose
    └── src/
        ├── config/            # Environment and database connection
        ├── controllers/       # HTTP request handlers
        ├── middleware/        # Auth, validation, and error handling
        ├── models/            # MongoDB schemas
        ├── routes/            # API routes and request schemas
        ├── services/          # Gemini and rules-based analysis
        └── utils/             # Shared request helpers
```

The browser calls the Express API for accounts and user data. Yahoo Finance
quotes/charts and the news and mutual-fund feeds are handled separately by the
frontend's Vite development server or its serverless API functions; these
frontend data endpoints are not part of the Express API today.

## Run locally

### Requirements

- Node.js 18 or later and npm
- MongoDB running locally at `mongodb://127.0.0.1:27017`, or a MongoDB
  connection string you control
- A Gemini API key is optional. Without it, analysis uses the rules fallback.

### 1. Start the backend

In a terminal:

```powershell
cd NiftyPluse-Backend
npm install
Copy-Item .env.example .env
npm run dev
```

The example config uses local MongoDB and runs the API at
`http://localhost:5000`. Edit `NiftyPluse-Backend/.env` to set
`GEMINI_API_KEY` if you want Gemini analysis. Keep this key server-side; never
put it in a `VITE_*` variable or commit `.env`.

Check backend and database status at `http://localhost:5000/api/health`.
MongoDB must be reachable before the backend can start.

### 2. Start the frontend

In a second terminal:

```powershell
cd NiftyPulse-Frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. The frontend defaults to
the API at `http://localhost:5000`; set `VITE_API_URL` in
`NiftyPulse-Frontend/.env` only if the API runs elsewhere. For optional news,
set `GNEWS_API_KEY` in the frontend `.env` (it is read by the Vite server and
is not exposed as a `VITE_*` browser variable).

## Checks

Run these commands from their respective package directories:

```powershell
# NiftyPulse-Frontend
npm run build
npm run lint
npm test

# NiftyPluse-Backend
npm test
```

The frontend package currently has no tests discovered by `npm test` (it exits
successfully with zero tests). The backend test command runs two tests for the
rules-based analysis service.

## API overview

All backend routes are prefixed with `/api`.

| Area | Routes |
| --- | --- |
| Health | `GET /health` |
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`; `GET/PATCH /auth/me`; `POST /auth/password` |
| Workspace | `GET/PUT /workspace` |
| Trade journal | `GET/POST /journal`; `PATCH/DELETE /journal/:id` |
| Price alerts | `GET/POST /alerts`; `DELETE /alerts/:id`; `POST /alerts/check` |
| AI analysis | `POST /ai/analyze`; `GET /ai/history` |

Most account and personal-data routes require a bearer access token. Request
validation and authentication happen in middleware before controller logic.

## System design and current limitations

- **Authentication and persistence:** short-lived access tokens and rotating
  refresh tokens protect authenticated routes; MongoDB stores accounts and
  user-owned data. MongoDB is a required runtime dependency, so start it before
  the API. Back up the database independently in a deployed environment.
- **AI:** Gemini is optional and called from the backend so its key is not
  exposed to browsers. If Gemini is unavailable or not configured, the rules
  analyzer provides a deterministic fallback. AI output can be incomplete or
  wrong and must not be treated as a recommendation.
- **Price alerts:** alerts are checked when the open dashboard receives fresh
  quotes. They do not run while the browser tab is closed, and there is no
  email/push notification worker yet.
- **Market data:** Yahoo Finance is used without a service-level data
  availability guarantee. Provider throttling or outages can make live
  quotes/charts unavailable; the dashboard should show a retryable unavailable
  state rather than treating sample values as live.
- **Paid premium tier:** sign-up, account sync, the journal, alerts, and AI
  analysis exist, but subscription billing, paid entitlements, and a premium
  upgrade/paywall flow are not implemented.
- **Render deployment:** `NiftyPluse-Backend/render.yaml` configures the API
  service. Deploy the frontend separately and set `VITE_API_URL` to the Render
  API URL; set the API's `CLIENT_ORIGIN` to the deployed frontend origin.
  Before deploying the frontend on Render, add production routes or a proxy
  for its Yahoo/news/mutual-fund endpoints: the Vite middleware is
  development-only, and Vercel-style serverless functions are not automatically
  run by a Render static site.

## Deployment secrets

Configure these values through the hosting provider's secret/environment
settings, not in source control:

- Backend: `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`,
  `CLIENT_ORIGIN`, and optionally `GEMINI_API_KEY` / `GEMINI_MODEL`
- Frontend build: `VITE_API_URL`; optionally `GNEWS_API_KEY` for the
  frontend's server-side news handler

Use long, unique JWT secrets in production. Do not use the development
fallback secrets from `.env.example` in production.
