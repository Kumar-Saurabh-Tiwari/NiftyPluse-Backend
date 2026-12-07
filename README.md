# NiftyPulse Backend

The Express API uses MongoDB/Mongoose and is part of the full-stack NiftyPulse
application. See the [project README](../README.md) for complete local setup,
API routes, email verification/OTP workflows, notification behavior, system
design limitations, and Render deployment.

## Run locally

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Start local MongoDB first. Configure `MONGO_URI`, JWT secrets,
`GEMINI_API_KEY` (optional), and the Brevo variables
`BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, and `BREVO_SENDER_NAME` in `.env`.
The backend listens on `http://localhost:5000`; check
`http://localhost:5000/api/health`.

Run backend tests with `npm test`. `npm run digest` sends a one-time email
digest to opted-in users in the configured database; do not run it unless
sending those emails is intended.
