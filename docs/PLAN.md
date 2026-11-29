# NirmaanRate: build plan (phases)

**Going live:** `DEPLOYMENT_PLAN.md` maps all of this onto the 6-phase workflow: planning, backend, security, AI/ML (skipped on purpose), frontend, testing and deployment. Its order of work comes first.

The app is built in small vertical slices. Each slice touches database → API → page → test, and is finished only when its check passes. Rules: `CLAUDE.md`. Scope: `PRD.md`. Why live prices did not move: `ROOT_CAUSE_AND_PLAN.md`.

**Where we are (28 Nov 2026):** B2 is done and tested (13/13 browser, 32/32 backend), and the 3 HIGH security fixes are in. Next: the MEDIUM security fixes and the hourly price job (`DEPLOYMENT_PLAN.md` order of work).

```
Done ─── A  Foundations ─── B1 Home + location ─── B2 Auth hardening (code)
Next ─── 0  Verify B2 ─── 1 India geography ─── 2 Live market activity ─── 3 Deploy ─── 4 Polish (B3–B6) ─── 5 Submit
```

---

## Done

| Phase | What was delivered | Proof |
|---|---|---|
| Build v1 | 7 pages + Express API + Postgres schema, realistic seed, live SSE prices | E2E journeys |
| A · Foundations | Health/readiness check, one-command `npm run dev`, E2E page-error guard, migration checksums, isolated test DBs, CI workflow, docs | 28 backend + 11 E2E tests pass |
| B1 · Home + location | Full-width hero, "Use my location" → nearest city and area (≤ 60 km), city cards, how-it-works, dealer call to action | 3 E2E home tests; 375 px screenshot, no sideways scroll |
| B2 · Auth hardening (backend) | Forgot/reset password, dealer email confirmation (required before listing), sign out on all devices, `session_version`, new limiters, migration 003 | 28/28 backend tests |
| B2 · Auth hardening (frontend) | `/login?mode=forgot\|reset\|verify`, "Forgot password?" link, two-step dealer sign-up, confirm-email banner with resend, "Account security" section | `tsc`, `eslint` clean · 13/13 E2E ✅ |

---

## Phase 0 · Verify B2 (≈ 30 min)
1. `cd backend && npm test`, which should give 28 passes.
2. `cd frontend && npx playwright test`, which should give 13 passes (11 old + 2 new: dealer two-step sign-up shows the confirm banner; a bad reset link shows "expired or was already used").
3. Fix any failure at its root.

**Done when:** both suites are green, and `MEMORY.md` is updated.

## Phase 1 · India → State → City → Area (needs the area list from the owner)
| Step | File(s) | What |
|---|---|---|
| 1.1 | `backend/db/migrations/004_states.sql` | Create `states(id, name unique, code unique)`. Add `cities.state_id` (NOT NULL, FK). Swap `UNIQUE(name)` for `UNIQUE(state_id, name)`. Backfill Karnataka for the 5 current cities |
| 1.2 | `db/seed-data.mts` | Add states, cities and areas from the owner's list; dealers and prices per new city. Prices use per-state ranges checked against that state's PWD Schedule of Rates |
| 1.3 | `routes/public.js` | `/api/meta` returns `states`; listing and compare accept `stateId` |
| 1.4 | `lib/types.ts`, `lib/hooks.ts` | `State` type; `preferredCity` keeps working |
| 1.5 | Home, Materials, Compare, Register | "India" label → State select → City select → Area select (reusing `Field` and `inputCls`) |
| 1.6 | `app/page.tsx` | "Use my location" searches every city in every state (same 60 km rule) |
| 1.7 | tests | API: meta has states, and cities link to them. E2E: pick a state, then a city, then an area, and see rates |

**Done when:** you can pick Karnataka → Udupi → Manipal and a second state's city and see rates there; all old tests still pass.

## Phase 2 · Live market activity (the real-time root-cause fix)
| Step | File(s) | What |
|---|---|---|
| 2.1 | `routes/internal.js` (new), `app.js` | `POST /api/internal/tick`, guarded by a `TICK_SECRET` header (constant-time compare) and rate-limited |
| 2.2 | same | Between 09:00 and 19:00 IST only: pick 1–3 demo dealers (`is_demo`); move 1–3 of their rates ±0.5–2 % through the normal insert, so range checks, trigger and SSE all apply. Never touch non-demo dealers |
| 2.3 | same | On the first tick of the day, refresh demo dealers with no update for 7 days, and run **cleanup**: delete expired `auth_tokens` and `price_events` older than 7 days |
| 2.4 | `.github/workflows/tick.yml` | Scheduled every 15–30 min; `curl -X POST` with the secret from GitHub Secrets (this also wakes the sleeping Render API) |
| 2.5 | tests | One tick → new `price_events` row; outside IST hours → no change; wrong secret → 403; real dealers untouched |

**Done when:** an open compare page changes by itself during IST hours, and demo rows say "Demo dealer".

## Phase 3 · Deploy on free tiers (the brief's blocker: a live link is required)
| Step | What | Check |
|---|---|---|
| 3.1 | Add a root `.gitignore` (`node_modules`, `.env*`, `.pgdata`, `.next`, `test-results`, `playwright-report`) → `git init` → secret scan → first commit | `git status` shows no `.env` or `.pgdata` |
| 3.2 | Push to a GitHub repo (owner's account, with the owner's yes) | CI workflow runs green |
| 3.3 | Production Postgres on a free tier. Note: Render's free Postgres expires after a set period; check current terms or use another free Postgres host | `npm run db:migrate` succeeds |
| 3.4 | Render web service (Singapore) for `backend`, with env `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET` (32+ random chars), `PROXY_SECRET`, `FRONTEND_ORIGIN`, `RESEND_API_KEY`, `MAIL_FROM`, `TICK_SECRET` | `/api/health` → `{ ok: true }` |
| 3.5 | Vercel project for `frontend` with env `API_URL`, `NEXT_PUBLIC_STREAM_URL`, `PROXY_SECRET` (the build fails if any is missing) | Home page loads; sign-in works |
| 3.6 | Seed the production DB once; set the GitHub secret `TICK_SECRET` and the API URL | Live board moves (Phase 2 check) |
| 3.7 | Run the E2E smoke test against the live URL (read-only journeys) | Green |
| 3.8 | Enable the repo in Graphify for call-graph and impact checks | Graphify lists the repo as indexed |

**Done when:** a stranger can open the URL, compare cement in Mangaluru, register and send an inquiry.

## Phase 4 · Polish (rest of Phase B)
| Slice | Content | Check |
|---|---|---|
| B3 | Materials: median and min–max range per material, WhatsApp share. Compare: GST label and time per row, WhatsApp and Call buttons with a pre-filled message | E2E: the WhatsApp link holds material, quantity and area |
| B4 | Supplier profile badges (GST registered, years in business, response rate), sticky mobile bar; dealer one-screen "Update today's rates" grid (batch endpoint), reminder for rates older than 7 days; inquiry status label "Quoted" | API test for the batch endpoint; E2E for the grid |
| B5 | Admin price alarms (stale or anomalous), admin action log table; **security headers** in `next.config.ts`: CSP, HSTS, `Permissions-Policy: geolocation=(self)`, `Referrer-Policy`, `X-Content-Type-Options` | `curl -I` shows the headers; no CSP errors in the E2E console guard |
| B6 | Kannada/English toggle for key UI (needs native-speaker review); accessibility pass (keyboard, focus, contrast, labels); speed check | axe or Lighthouse a11y ≥ 95 on 4 key pages |

## Phase 5 · Submission
1. Final run of both test suites plus the live smoke test.
2. Export `PRD.md`, `CLAUDE.md`, `PLAN.md`, `DESIGN.md` and `MEMORY.md` to PDF (`docs/pdf/`).
3. Submission note: live URL, demo logins (buyer, dealer, admin), what is demo data.
4. Tick every deliverable in `PRD.md` §15.

---

## Security gate (runs at the end of Phases 2, 3 and 4)
Every item in the `PRD.md` §12 / `CLAUDE.md` security table must be ✅. The open items, with full detail in `DEPLOYMENT_PLAN.md` §3:
- **HIGH:** a production-safe seed password (the demo admin password is public).
- **HIGH:** upgrade zod to 4.x (`npm audit` high).
- **HIGH:** root `.gitignore` and a secret scan before the first push.
- **MEDIUM:** CSP, HSTS and Permissions-Policy headers.
- **MEDIUM:** admin audit log.
- **MEDIUM:** scheduled cleanup of tokens and events.
- **LOW:** zod for admin bodies, plus max lengths.
- **LOW:** require `DATABASE_URL` outside development.
- **LOW:** frontend `.env.example`.

## Inputs needed from the owner
| Needed for | Item |
|---|---|
| Phase 1 | State, City, Area list (coordinates optional) |
| Phase 3 | GitHub account/repo name; yes to push and deploy |
| Phase 3 | Resend API key and sender address (free tier) |
