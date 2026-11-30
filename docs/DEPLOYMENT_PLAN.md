# NirmaanRate: plan to go live (6 phases)

**One-line answer:** finish the safety locks first, then the missing pieces, then put the site on the internet for free, then check it every day.
**Date:** 28 Nov 2026 · **Rules:** `CLAUDE.md` · **What we build:** `PRD.md` · **Day-to-day steps:** `PLAN.md` · **Short hand-in note:** `SUBMISSION.md`
**How this plan was made:**
- **Karpathy guidelines:** no guessing; every step ends with a check.
- **Ponytail:** the smallest thing that fully works.
- **UI/UX Pro Max:** the phone and accessibility checklist.
- **An agency security engineer:** a read-only code audit.
- **Superpowers:** "verify before you say done".

---

## The big picture (explained simply)

Think of the website as a **shop**:

| Shop part | Our part | Where it lives (free) |
|---|---|---|
| The shop window people look at | Frontend (Next.js pages) | **Vercel** Hobby |
| The person behind the counter who answers | API (Express) | **Render** free web service, Singapore |
| The account book | Database (PostgreSQL) | **Neon** free (does not expire) |
| The postman | Email (password reset, confirm email) | **Resend** free |
| The alarm clock that rings every hour | Scheduled job (price activity, clean-up, health check) | **GitHub Actions** (free for public repos) |

```
Phone/PC ──► Vercel (pages + /api proxy, adds secret header) ──► Render API ──► Neon Postgres
                 ▲                                                  │
                 └──────── live prices (SSE stream) ◄───────────────┘
GitHub Actions ──(every hour, 9am–7pm IST)──► Render /api/internal/tick
```

### Why not Replit?
You asked about Replit. In its 2026 pricing, **only static sites are free**. An API that runs Node, like ours, needs a paid deployment: autoscale from about $1/month, Reserved VM from about $20/month, plus a paid plan.
- **Free tiers only (our rule):** Vercel + Render + Neon.
- **If you accept a small monthly cost:** Replit is a fine "everything in one place" option, and the same code runs there.

Replit can also be used just as an online code editor, which is free.

### Free-tier facts we plan around
| Service | Limit | What we do about it |
|---|---|---|
| Render free | Sleeps after **15 min** with no visitors; takes about **1 min** to wake | The site already shows "Waking up the server…" and retries by itself |
| Render free | Asks users **not** to ping it just to keep it awake | Our timer runs only **hourly, 9 am–7 pm IST**, and does real work each time |
| Render free Postgres | **Deleted after 30 days**, no backups | Not used: we use **Neon** instead |
| Neon free | 1 GB storage, 100 compute-hours a month, sleeps after 5 min idle | Our data is far below 1 GB; the database sleeps when the API sleeps |
| Neon + live prices | Live prices need a direct (not pooled) connection | Already supported: `DATABASE_DIRECT_URL` |
| Vercel Hobby | Non-commercial use only | A student/internship project is fine; move to Pro if it becomes a business |

---

## Phase 1 · Planning and architecture ✅ (done)
**Simply:** we wrote down what to build, who uses it and how the parts fit.

| Item | Where | Status |
|---|---|---|
| Requirements, user roles (buyer, dealer, admin), flows | `PRD.md` | ✅ |
| Technology stack and folder structure | `CLAUDE.md` | ✅ |
| Database design (12 tables, 3 views, triggers) | `backend/db/migrations/001_init.sql` | ✅ |
| Security architecture (rules table) | `CLAUDE.md` → Security rules | ✅ |
| Deployment architecture | this document | ✅ |
| India → State → City → Area | `ROOT_CAUSE_AND_PLAN.md` §5 | ⏳ waiting for your list |

**Check:** each brief requirement has a row in `PRD.md` §6. ✅

## Phase 2 · Backend and database
**Simply:** the counter person must know every answer, and the account book must be correct.

| # | Work | Status | Check that proves it |
|---|---|---|---|
| 2.1 | API contracts (`{ data }` / `{ error, message, fields }`), all 33 endpoints | ✅ | 28 API tests |
| 2.2 | Auth, roles, validation (zod), business rules (landed cost, freshness, price checks) | ✅ | API + pricing tests |
| 2.3 | Forgot/reset password, email confirmation, sign out everywhere | ✅ backend | API tests (28/28) |
| 2.4 | `004_states.sql`: states table, `cities.state_id` | ⏳ needs your list | Meta returns states; old tests pass |
| 2.5 | `POST /api/internal/tick`: hourly demo price moves (9–19 IST) + **clean-up** of old tokens and events | ⏳ | Test: 1 tick → 1+ new event; wrong secret → 403 |
| 2.6 | Batch "update today's rates" endpoint for dealers | ⏳ (Phase 5 page needs it) | API test |
| 2.7 | Production database on Neon; run migrations; seed once | ⏳ deploy day | `npm run db:migrate` succeeds |

## Phase 3 · Security implementation (do this **before** going live)
**Simply:** lock the doors before opening the shop.

### Already locked ✅
- **Passwords:** bcrypt (scrambled, cannot be read back). 8+ chars with a letter and a number.
- **Sessions:** httpOnly + Secure cookie. A reset or "sign out everywhere" ends every session.
- **Roles (RBAC):** admin and dealer checks run on the server.
- **Own data:** a dealer can only change their own prices. An inquiry is visible only to its buyer and its dealer.
- **Input checks:** zod on every write; body limit 20 kb.
- **SQL injection:** all queries use `$1` placeholders.
- **XSS:** React escapes everything; there is no raw HTML.
- **Origin check on writes; helmet headers on the API; errors hide internal details.**

### Rate limiting (already on, reviewed)
| Door | Limit | Why |
|---|---|---|
| Whole API | 300 requests / 15 min per IP | Stops scraping and floods |
| Login | 10 / 15 min per IP **and** 5 / 15 min per email (successful logins not counted) | Stops password guessing |
| Register | 10 / hour per IP | Stops fake accounts |
| Forgot password, resend email | 5 / hour per IP | Stops email spam |
| Reset, verify links | 20 / 15 min per IP | Stops token guessing |
| Writes (prices, inquiries, saves, reviews) | 60 / min per IP | Stops spam |
| Live stream | 30 connects / min per IP, plus caps of 20 open per IP and 500 total | Stops connection floods |
| **To add** | `/api/internal/tick`: secret header + 30 / hour | New door, same lock |

The real visitor IP is read safely behind Vercel and Render (`clientIp`, `proxyHops`), so one user cannot pretend to be many.

### Still open: must fix before deploy ⏳
| # | Fix | Why (simply) | Check |
|---|---|---|---|
| 3.1 | Root `.gitignore` (`node_modules`, `.env*`, `backend/.pgdata`, `.next`, `test-results`, `playwright-report`) | So passwords and the local database never reach GitHub | `git status` after `git init` shows none of them |
| 3.2 | Secret scan before the first push | Last check that no key is in the code | Scan finds nothing |
| 3.3 | Frontend security headers in `next.config.ts`: CSP, HSTS, `Permissions-Policy: geolocation=(self)`, `Referrer-Policy`, `X-Content-Type-Options`, `frame-ancestors 'none'` | Blocks injected scripts, forces https, allows location only for our site | `curl -I` shows them; E2E console guard stays green |
| 3.4 | **Audit log**: an `admin_actions` table recording who verified, blocked or approved what, and when | The template asks for audit logs; admins must be accountable | API test: verify a dealer → 1 audit row |
| 3.5 | Scheduled clean-up of expired `auth_tokens` and `price_events` older than 7 days | Keeps the database small and old links useless | Tick test |
| 3.6 | `.env.example`: add `RESEND_API_KEY`, `MAIL_FROM`, `TICK_SECRET`; add a frontend `.env.example` | Whoever deploys knows every setting | Startup check lists the same names |
| 3.7 | `npm audit` on backend and frontend; fix high and critical issues | Known holes in libraries | No high/critical issues left |
| 3.8 | Strong secrets: `JWT_SECRET`, `PROXY_SECRET`, `TICK_SECRET`, each 32+ random characters, made fresh for production | Guessable keys = open door | The API refuses to start with a short one |

### 3.9 Read-only audit by the agency agent (Senior SecOps Engineer), 28 Nov 2026
The audit read every route, the limiters, headers, proxy, stream and git setup. **No hard-coded production secrets were found.** I checked the two highest items myself (`npm audit`; `seed.mts` has no production guard).

| # | Severity | Finding (simply) | Fix | Check |
|---|---|---|---|---|
| 3.9a | **HIGH** | The demo password `Demo@2026` is in the public code, and the seed script has no production guard. Seeding the live site would create an **admin anyone can log into** | In production, the seed takes the demo password from a `SEED_PASSWORD` env var (required when `NODE_ENV=production`). Share it with evaluators privately, never in the repo | ✅ Done 28 Nov: `seed.mts` refuses without a private 12+ char `SEED_PASSWORD`; 4 tests |
| 3.9b | **HIGH** | `npm audit`: zod 3.25.76 has a known memory-exhaustion bug (fixed in zod 4.6.7) | Upgrade zod to 4.x and adjust any changed schema calls | ✅ Done 28 Nov: zod 4.6.7, `npm audit` 0, 32/32 backend + 13/13 E2E tests |
| 3.9c | HIGH | No root `.gitignore` (same as 3.1) | See 3.1; also ignore `.claude/settings.local.json` | ✅ Done 28 Nov: root `.gitignore` + secret scan clean |
| 3.9d | MEDIUM | No frontend security headers (same as 3.3) | `headers()` in `next.config.ts`; the CSP `connect-src` must allow the live-price stream URL | `curl -I` |
| 3.9e | MEDIUM | No admin audit log; only `verified_by` / `blocked_by` exist | Same as 3.4 | API test |
| 3.9f | MEDIUM | Nothing deletes old tokens and events (same as 3.5) | Tick job | Tick test |
| 3.9g | LOW | Admin verify/block/review and the listing on/off switch check input by hand, not with zod; sign-up business name and GSTIN have no maximum length | Small zod schemas with `.max()` | API tests |
| 3.9h | LOW | `DATABASE_URL` falls back to localhost if missing | Throw when missing outside development | The API refuses to start without it |
| 3.9i | LOW | Admin routes have only the global rate limit | Add the 60/min write limit to `/api/admin` | 61st admin write in a minute → 429 |

Rated OK by the audit:
- Login.
- Reset tokens.
- Cookie and JWT.
- RBAC.
- Own data (IDOR).
- SQL injection.
- XSS.
- Origin check.
- API headers.
- Proxy secret (timing-safe compare).
- Stream caps.
- Debug off.

**Not checked:** the env values typed into the Render and Vercel dashboards (that happens on deploy day).

## Phase 4 · AI/ML implementation ⛔ skipped, on purpose
**Simply:** we don't build a robot to guess prices because we have no real history to teach it, and the brief says not to.

- The brief lists "AI-based predictive pricing" as **out of scope** for Phase 1 and as a *future enhancement*.
- **Dataset:** none exists. No Kaggle dataset of Indian dealer prices was found, and our sample prices are made up (realistic, but made up). A model trained on made-up data would only learn our own random numbers (Karpathy: no model without real data and an evaluation).
- **What we do instead (plain statistics, no ML):** 7-day change, median and min–max range per material (B3), freshness, and a >30 % jump hold. These are exact and easy to explain.
- **When to revisit:** after about 6 months of real dealer prices in one city. Start with a simple baseline (last price, moving average), then measure the error before trying anything bigger.

## Phase 5 · Frontend and integration
**Simply:** make every screen work on a cheap phone, with no dead buttons.

| # | Work | Status | Check |
|---|---|---|---|
| 5.1 | 7 pages + home, API through one client, live prices | ✅ | 11 E2E tests |
| 5.2 | Login modes (forgot/reset/verify), two-step dealer sign-up, confirm-email banner, sign out everywhere | ✅ | 13/13 E2E incl. dealer two-step sign-up and bad reset link (28 Nov) |
| 5.3 | State → City → Area pickers (home, materials, compare, sign-up) | ⏳ needs your list | E2E |
| 5.4 | B3: median and range, WhatsApp share, Call button, GST label per row | ⏳ | E2E: the WhatsApp link holds material, quantity and area |
| 5.5 | B4: profile badges, dealer one-screen rate update, "Quoted" label | ⏳ | E2E |
| 5.6 | B6: accessibility pass (UI/UX Pro Max §1–3): contrast 4.5:1, 44 px touch targets, labels, focus, reduced motion; Kannada toggle (needs a native-speaker check) | ⏳ | Lighthouse accessibility ≥ 95 on 4 pages |
| 5.7 | Phone check at 375 px: no sideways scroll | ✅ | E2E |

Design stays frozen (`DESIGN.md`); no palette or dataset changes.

## Phase 6 · Testing and deployment
**Simply:** test everything, put it online, then keep watching it.

### 6A. Tests that must be green before deploy
| Test | Command | Today |
|---|---|---|
| Unit + API (backend) | `cd backend && npm test` | 28/28 ✅ (last run) |
| Type + lint (frontend) | `npx tsc --noEmit && npx eslint .` | ✅ |
| End-to-end (Chrome) | `cd frontend && npx playwright test` | 13/13 ✅ (28 Nov) |
| Security | `npm audit` (✅ 0 since the zod 4 upgrade), secret scan, `curl -I` header check, a rate-limit test (6th wrong login for one email → 429) | ⏳ |
| Model validation | Not applicable (no ML, see Phase 4) | — |

### 6B. Deploy day, step by step (about 2 hours)
| Step | Do this | You'll know it worked when |
|---|---|---|
| 1 | `git init` → add the root `.gitignore` → secret scan → first commit | `git status` is clean, with no `.env` |
| 2 | Create a GitHub repo (**your** account) and push | The CI run is green |
| 3 | Neon: create project `nirmaanrate` (region Singapore); copy the **pooled** URL to `DATABASE_URL` and the **direct** URL to `DATABASE_DIRECT_URL` | Neon dashboard shows the project |
| 4 | Render: New Web Service from the repo; root `backend`; build `npm ci && npm run db:migrate`; start `npm start`; region Singapore; free plan; health check path `/api/health` | Logs say "listening"; `/api/health` → ok |
| 5 | Render env: `NODE_ENV=production`, `DATABASE_URL`, `DATABASE_DIRECT_URL`, `JWT_SECRET`, `PROXY_SECRET`, `FRONTEND_ORIGIN` (Vercel URL), `RESEND_API_KEY`, `MAIL_FROM`, `TICK_SECRET` | The API starts (it refuses if one is missing) |
| 6 | Seed once: run `npm run db:seed` from your PC with `DATABASE_URL` set to Neon, `NODE_ENV=production` and a private `SEED_PASSWORD` (fix 3.9a) | Rate board shows prices; `Demo@2026` does **not** work |
| 7 | Vercel: import the repo; root `frontend`; env `API_URL` (Render URL), `NEXT_PUBLIC_STREAM_URL` (Render URL), `PROXY_SECRET` (same as Render) | Build passes (it fails if a var is missing) |
| 8 | Put the Vercel URL in Render's `FRONTEND_ORIGIN`; redeploy the API | Sign-up and inquiry work |
| 9 | GitHub: add secrets `TICK_URL` and `TICK_SECRET`; enable `tick.yml` (hourly, 9–19 IST) | Actions shows a green tick run |
| 10 | Run the E2E smoke test against the live URL (read-only journeys) | Green |
| 11 | Enable the repo in Graphify (code map for later reviews) | Graphify lists it as indexed |

**Rollback:** each push is a new deploy. On Vercel, use "Promote previous deployment"; on Render, use "Rollback" to the last good commit only if the release did **not** add a new database migration (`assertMigrated()` refuses to start if `schema_migrations` has an applied migration missing from disk—for releases with migrations, roll forward with a fix commit instead).

### 6C. Monitoring (free)
- **Health:** the hourly tick job also calls `/api/health` and fails loudly (a red GitHub Actions run sends you an email) if the database is down.
- **Logs:** Render logs (API errors are logged on the server with the route; users only see a polite message). Vercel logs for the pages.
- **Usage:** Neon dashboard (compute hours, 1 GB storage); Admin panel KPIs inside the app.

### 6D. Documentation to hand in
`PRD.md` · `CLAUDE.md` · `PLAN.md` · `DESIGN.md` + `MEMORY.md` · this plan · `SUBMISSION.md` (live URL, demo logins, what is demo data). All exported to PDF in `docs/pdf/`.

---

## Order of work (what to do, in which order)

1. ~~**Run the tests** for the B2 work (Phase 5.2).~~ ✅ 13/13 on 28 Nov.
2. **Security fixes 3.1–3.9**: production-safe seed password and the zod upgrade first (both HIGH), then `.gitignore`, headers, audit log, `.env.example` and the small zod gaps. About 1 day.
3. **Tick job** (2.5): live price activity + clean-up + health check. About ½ day.
4. **States**, once your list arrives (2.4, 5.3). About 1 day.
5. **Deploy day** (6B). About 2 hours, with your yes for GitHub, Neon, Render, Vercel and Resend accounts.
6. **Polish** B3, B4, B6 on the live site (5.4–5.6). Each change goes out on push.
7. **Submit**: live URL + PDFs.

If time is short, deploy right after step 3 and do steps 4 and 6 on the live site. A live link is what the brief grades.

## What you need to do (only you can)
- Create (or let me guide you through) the free accounts: **GitHub, Neon, Render, Vercel, Resend**. I will not create accounts or enter passwords for you.
- Send the **State, City, Area** list.
- Say "yes" to commit, push and deploy.
