# Bluebonnet Control Room

A TypeScript demo of a governed AI workflow: a vendor invoice becomes a bill in an accounting ledger,
with checks in code and a person's approval before anything is written.

Bluebonnet CPA is a fictional firm. All data is fictional.

## Run it

Needs Node 22.18 or later, and a Supabase project. Put these in `.env.local`:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (server only)
- `ANTHROPIC_API_KEY` (server only; use a key from a workspace with a spend cap)
- `QBO_CLIENT_ID`, `QBO_CLIENT_SECRET`, `QBO_REALM_ID`, `QBO_REFRESH_TOKEN` (server only; an Intuit **sandbox** company. The app saves the changing refresh token to `.qbo-token.json`)

```bash
npm install
npm run dev
```
