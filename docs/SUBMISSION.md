# NirmaanRate · submission note

**Live link:** _add the Vercel URL after deployment_

## Demo logins

- **On the live site:** the password is the private `SEED_PASSWORD` used for the production seed. It is shared with evaluators through the submission form, never in this repo.
- **Local development only:** `Demo@2026`. The seed refuses to use it outside development/test.

| Role | Email |
|---|---|
| Contractor | ravi.kumar@demo.nirmaanrate.in |
| Supplier | durga.cement@demo.nirmaanrate.in |
| Admin | admin@demo.nirmaanrate.in |

Dealers are fictional sample dealers; prices follow Nov 2026 Karnataka retail ranges.

## Documents
- Product and technical plan: `NirmaanRate_Plan_v2_corrected_30pages.pdf`
- Brief: `brief.md`

## Deployment settings
- Render (API): `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (32+ chars), `FRONTEND_ORIGIN` (Vercel URL), `PROXY_SECRET` (32+ chars).
- Vercel (frontend): `API_URL` and `NEXT_PUBLIC_STREAM_URL` (both the Render URL), `PROXY_SECRET` (same value as Render).

## First deploy (database)
1. Render build command: `npm install && npm run db:migrate` (safe to run on every deploy; it only applies new migrations).
2. Once, after the first deploy: `NODE_ENV=production SEED_PASSWORD=<private, 12+ chars> npm run db:seed`. It loads the sample data, and refuses if users already exist or if `SEED_PASSWORD` is missing, short, or the public demo password.
3. Full go-live steps: `DEPLOYMENT_PLAN.md` §6B.

## Tests
- `backend`: `npm test` (32 API, rule, migration, rate-limit, seed-guard and live-stream tests against Postgres)
- `frontend`: `npm run test:e2e` (13 browser journeys, failing on any page error)
