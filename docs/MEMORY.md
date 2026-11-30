# NirmaanRate: project memory

### 29 Nov 2026 (requirements review pack)
- Prepared three owner-review documents and PDFs: PRD/status and ratings, flow/design for India-to-state-to-city-to-area with minimal homepage changes, and technical/data/security/token-efficiency roadmap.
- Compared the supplied plan and brief with current app routes, API metadata/pricing code, migrations, package manifests and existing docs. Findings: five Karnataka cities; state selector/schema path still planned; no AI pricing model or general scraper found; supplier-entered pricing is the current source strategy.
- PDFs: `docs/pdf/review-pack/01_PRD.pdf`, `02_FLOW_AND_DESIGN.pdf`, `03_TECH_DATA_SECURITY_ROADMAP.pdf`. They are review drafts, not a penetration test or deployment verification.

Read this at the start of every session. Add an entry when a task ends. Newest first.

## Current state (28 Nov 2026)
- **Phase:** B2 is done and tested; the 3 HIGH security fixes are done. Next: the MEDIUM security fixes (headers, audit log, cleanup) and the hourly price job. See `DEPLOYMENT_PLAN.md`.
- **Tests (last green run, 28 Nov):** backend 32/32 · E2E 13/13 · `npm audit` 0.
- **Deployed:** no. The folder is not a git repo yet. A live link is required by the brief.
- **Data:** 5 Karnataka cities (Mangaluru, Udupi, Bengaluru, Mysuru, Hubballi), 19 areas, 16 materials, 16 demo dealers, ~2,760 price rows.

## Decisions (do not re-open without the owner)
| Date | Decision | Why |
|---|---|---|
| — | Next.js frontend (not plain React) | Owner asked |
| — | Express + PostgreSQL | Brief's suggested stack |
| — | Mandi rate-board palette and the dataset are kept | Owner liked them; only security, login/sign-up, location and home were redesigned |
| — | Free hosting tiers only (Vercel Hobby + Render free) | Owner chose |
| — | Prices are dealer-entered; there is no scraping or paid feed | No free Indian dealer-price API; the brief scopes supplier input; open projects that claim "real time" all scrape |
| 28 Nov | Real-time = live push of dealer changes + scheduled demo activity (Phase 2) | Root cause: nothing writes new prices (`ROOT_CAUSE_AND_PLAN.md`) |
| 28 Nov | Geography becomes India → State → City → Area | Owner asked; waiting for the owner's list |
| — | Plain-language copy (`/humanize`, `/eli5`) | Owner asked |

## Environment facts
- Local Postgres 19 cluster `backend/.pgdata`, port 5433, user `nirmaan` (trust auth). DBs: `nirmaanrate`, `nirmaanrate_test`, `nirmaanrate_e2e`.
- `npm run dev` at the root starts everything (API :4000, web :3000).
- The API refuses to start if a migration is pending or edited (by design). Fix: `cd backend && npm run db:migrate`.
- Graphify (cloud) indexes only GitHub repos; NirmaanRate is not indexed until it is pushed.
- Perplexity is not available in this setup.

## Open items
- Phase 0: run both test suites.
- Owner to provide: the State, City, Area list · GitHub repo · Resend API key.
- Security gaps (`DEPLOYMENT_PLAN.md` §3.9):
  - **HIGH:** production seed password.
  - **HIGH:** zod upgrade.
  - **HIGH:** root `.gitignore`.
  - **MEDIUM:** CSP/HSTS headers.
  - **MEDIUM:** audit log.
  - **MEDIUM:** cleanup.
  - **LOW:** small zod gaps.
  - **LOW:** frontend `.env.example`.

## Log
### 28 Nov 2026 (HIGH security fixes)
- **S1:** `backend/db/seed.mts` refuses to seed outside development/test unless `SEED_PASSWORD` is 12+ chars and not `Demo@2026`. New `test/seed-guard.test.js` (4 tests). `SUBMISSION.md` and `backend/.env.example` updated.
- **S2:** zod 3.25.76 → 4.6.7. `npm audit --omit=dev`: 0 vulnerabilities. Backend 32/32 green.
- **S3:** root `.gitignore` added and proven in a throwaway repo (only source and templates are staged). Secret scan clean; the only hits are the CI throwaway-container login and doc placeholders.
- **E2E: 13/13 pass** (36 s), including the 2 new B2 tests. B2 is verified.

### 28 Nov 2026 (latest)
- Wrote `docs/MASTER_PLAN.md`: status, pending work, improve-now list, and the 6-phase pre-deploy plan. Built one combined PDF, `docs/NirmaanRate_Complete_Plan.pdf` (41 pages, with all the other docs as appendices A–G).
- Frontend UX review (agency agent, read-only): 9 quick fixes (U1–U9), 1 medium (U10), 3 simplifications (C1–C3). 4 were confirmed by hand, including "Reject price" having no confirmation.
- Graphify is still unable to index this project: it isn't on GitHub.

### 28 Nov 2026 (later)
- Wrote `docs/DEPLOYMENT_PLAN.md`: the 6-phase workflow; hosting is Vercel + Render + **Neon** (Render free Postgres is deleted after 30 days); Replit was rejected because only static sites deploy free; the tick runs hourly 9–19 IST because Render asks users not to keep free services awake; AI/ML is skipped on purpose.
- Agency security audit (read-only): 3 HIGH findings.
  - The demo admin password is public and `seed.mts` has no production guard.
  - zod 3.25.76 has a high `npm audit` issue.
  - There is no root `.gitignore`.
  I confirmed the first two myself.
- `SUBMISSION.md` still lists `Demo@2026`. Change it once the production seed uses `SEED_PASSWORD`.

### 28 Nov 2026
- Wrote `docs/ROOT_CAUSE_AND_PLAN.md` (why prices don't move; India geography design).
- Wrote `docs/PRD.md`, `CLAUDE.md`, `docs/PLAN.md`, `docs/DESIGN.md` and this file, plus PDFs in `docs/pdf/`.
- Researched 13 similar open-source projects (PRD §13); no Kaggle dataset of Indian dealer prices was found.
- B2 frontend: login modes forgot/reset/verify, two-step dealer sign-up, `components/AccountSecurity.tsx` (confirm-email banner, sign out on all devices). `tsc` and `eslint` clean. E2E not run.

### Earlier
- Phase A (foundations) and B1 (home + location) done and tested. B2 backend done (28/28).
