# NirmaanRate: architecture and rules

Read this before changing anything. Product scope: `docs/PRD.md`. Current phase: `docs/PLAN.md`. Going live: `docs/DEPLOYMENT_PLAN.md`. Look and feel: `docs/DESIGN.md`. Progress log: `docs/MEMORY.md`.

## What this is
A construction material price comparison portal (Unified Mentor brief). Dealers post prices, contractors compare landed cost, and admins verify. There are 7 pages plus a home page. Indian market, ₹, IST.

## Stack (fixed, do not swap)
| Layer | Choice | Notes |
|---|---|---|
| Frontend | Next.js 16 (App Router), React, TypeScript, Tailwind v4 | Read `frontend/node_modules/next/dist/docs/` before Next code (`frontend/AGENTS.md`). `proxy.ts` is Next 16's renamed middleware |
| Backend | Node.js, Express 5, CommonJS | `backend/src` |
| Database | PostgreSQL (local cluster on port 5433, user `nirmaan`) | SQL migrations, no ORM |
| Validation | zod, **server side only** | The frontend shows the server's field errors |
| Auth | bcryptjs + JWT in an httpOnly cookie | `backend/src/auth.js` |
| Live prices | Postgres trigger → `price_events` outbox + NOTIFY → LISTEN → Server-Sent Events | `backend/src/stream.js`, `frontend/lib/live.ts` |
| Tests | `node --test` (backend), Playwright with Chrome (frontend E2E) | |
| Deploy | Vercel Hobby (frontend) + Render free (API) | Free tiers only |

## Folder map
```
backend/
  src/server.js        start: assertMigrated() then listen, else exit 1
  src/app.js           middleware order: client IP → helmet → json(20kb) → origin check → rate limits → routes → errorHandler
  src/http.js          ApiError helpers (invalid, forbidden, notFound, conflict), errorHandler, clientIp
  src/auth.js          session cookie, loadUser, requireRole
  src/db.js            pg pool, query/one helpers
  src/mail.js          dev: outbox + console; prod: Resend API
  src/stream.js        SSE router + LISTEN client
  src/pricing.js       landed cost, freshness, jump check
  src/schemas.js       every zod schema
  src/routes/          public.js · account.js · supplier.js · admin.js
  db/migrations/       001_init · 002_default_settings · 003_auth (append only)
  db/migrate.js        checksums, advisory lock, --reset (dev/test only)
  db/seed-data.mts     realistic sample data; seed.mts loads it
  test/                api · client-ip · limits · pricing · stream-reconnect
frontend/
  app/                 page.tsx (home) · login · dashboard · materials · compare/[id] · suppliers/[id] · inquiries · admin
  components/          ui.tsx (Button, Field, FreshPill, Skeleton…), SiteHeader, SiteFooter, Toast, RequireRole, ReviewForm, WakingBanner, AccountSecurity
  lib/                 api.ts (only HTTP client) · types.ts · hooks.ts · live.ts · geo.ts · session.tsx · format.ts
  proxy.ts             forwards /api/* to the API with the x-nr-proxy secret
  e2e/journeys.spec.ts browser tests on their own DB (nirmaanrate_e2e), API :4100, web :3100
scripts/dev.mjs        one-command dev: Postgres, migrate, API :4000, web :3000
docs/                  PRD, PLAN, DESIGN, MEMORY, ROOT_CAUSE_AND_PLAN, plan PDFs
```

## Commands
```
npm run dev                          # root: whole stack
cd backend && npm run db:migrate     # apply new migrations
cd backend && npm run db:reset       # dev/test only: drop, migrate, seed
cd backend && npm test               # API tests
cd frontend && npx tsc --noEmit && npx eslint .
cd frontend && npx playwright test   # E2E (builds and starts its own stack)
```

## Coding rules
1. **Smallest complete change.** Reuse what exists (`lib/api.ts`, `components/ui.tsx`, `http.js` helpers). No new dependency for a few lines. No speculative options.
2. **Root cause, not patch.** Before fixing, grep every caller and fix the shared code once.
3. **One HTTP client.** The frontend calls the API only through `lib/api.ts` `call()`. It retries GETs while the API is waking, and a 401 fires `SIGNED_OUT`.
4. **Responses:** success is `{ data }`. Errors are `{ error, message, fields? }` with plain-English messages a contractor understands. Write messages as "Enter the 15-character GSTIN, like 29AAKFS4821L1ZA.", never "Invalid input".
5. **Errors are thrown, not returned.** Route code throws `invalid()`, `forbidden()`, `notFound()` or `conflict()`, and `errorHandler` formats the reply. Never send `err.message` from an unknown error to the client.
6. **Migrations are append-only.** Never edit an applied file: the checksum check refuses to start. Add `00N_name.sql`.
7. **Money:** prices are stored ex-GST per unit. GST, transport and landed cost are worked out in `pricing.js` only.
8. **Time:** store `timestamptz`; show in IST; freshness labels come from the server.
9. **Copy:** plain language (Class 8 reading level); Indian English; ₹ with Indian digit grouping.
10. **Tests:** new logic (a branch, money, security, a parser) gets a test. Change a user flow → update `e2e/journeys.spec.ts`. The E2E guard fails on console errors, page errors and any `/api` 5xx.
11. **Design is frozen** (see `DESIGN.md`). Use the tokens; no raw hex in components; keep the palette and dataset.

## Security rules (must hold on every change)
| Topic | Rule |
|---|---|
| API keys / secrets | Only in env vars (`JWT_SECRET`, `PROXY_SECRET`, `RESEND_API_KEY`, `DATABASE_URL`). Never in code, logs, URLs or `NEXT_PUBLIC_*` |
| ENV | Startup fails if a required var is missing. Keep `.env.example` current; `.env` is never committed |
| Login | Same message for a wrong email or password; compare against a dummy hash when the user is unknown; rate-limited per IP and per email |
| Password | bcrypt; 8+ chars with a letter and a number; reset tokens stored as SHA-256 hashes, one use, 30 min; a reset bumps `session_version` |
| Session | httpOnly + Secure (prod) + SameSite=Lax cookie; JWT HS256 with 7-day expiry; `sv` must match `users.session_version` |
| Admin / roles | Check roles on the server with `requireRole()`. Hiding a button is not security |
| Own data | Dealer routes use `req.user.supplierId` only; never trust an id from the body for ownership. Inquiries are filtered by the two parties |
| Forms / input | Validate every write with zod in `schemas.js`; body limit 20 kb; reject unknown shapes |
| Database | Parameterized queries only (`$1`). Template strings may hold fixed column lists, never user input |
| XSS | Use React escaping only. No `dangerouslySetInnerHTML`. Add a CSP in `next.config.ts` (Phase 4) |
| Rate limits | Defined in `app.js`; every new public write route gets a limiter |
| Endpoints | All under `/api`; the browser goes through `proxy.ts`. A new endpoint needs auth decided up front: public, `loadUser`, or `requireRole` |
| CORS / origin | Writes are allowed only from `FRONTEND_ORIGIN`; never `*` |
| Headers | helmet on the API; `x-powered-by` off; frontend adds CSP, HSTS, Permissions-Policy `geolocation=(self)` |
| Files | No uploads in Phase 1. If added: type and size limits, stored outside the web root, never executed |
| Updates | A price change passes the plausible-range check and the >30 % jump hold |
| Cleanup | Delete expired `auth_tokens` and `price_events` older than 7 days on the scheduled tick (Phase 2) |
| Git | Before the first push, run `git status` and a secret scan; `.env`, `.pgdata`, `node_modules`, `.next` are ignored |
| Debug off | `NODE_ENV=production` in deploys; no stack traces in responses; the demo login panel shows only in development |
| Seed / demo logins | The public demo password `Demo@2026` is for local use only. A production seed must take `SEED_PASSWORD` from env and refuse to run without it |
| Dependencies | `npm audit --omit=dev` shows no high or critical issue before any deploy |

## Boundaries for AI agents
- Do not change the frontend design, palette or dataset unless the user asks.
- Do not add paid services; free tiers only.
- Do not commit, push, deploy or create accounts without the user's yes.
- Do not edit applied migrations or run `--reset` against anything but local dev/test databases.
- Do not invent prices, suppliers or sources; sample data lives in `seed-data.mts` and must stay realistic.
- When finishing a task: update `docs/MEMORY.md` (what changed, what is verified, what is not).
