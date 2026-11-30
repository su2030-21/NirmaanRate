# NirmaanRate: why prices are not "live", what is pending, and the plan

28 Nov 2026 · Checked with: local code reading (Graphify could not index this project, see §7), Karpathy guidelines (state assumptions, fix root causes), ECC production-audit lens.

**Production audit: blocked for submission.** The brief says "only a live deployed link will be accepted", and there is no live link yet. The code itself is in good shape: 28 backend tests and 11 browser tests passed before the B2 changes.

---

## 1. The short answer

The "live" pipe works. Nothing is being sent down it.

Think of a radio station with a working transmitter but nobody at the microphone. When a dealer saves a new price, the database tells the server, and the server pushes it to every open page within a second. A test proves this (`backend/test/stream-reconnect.test.js`). But in this project **no one ever saves a new price after the first data load**, so the board never moves. And because the sample data is dated from the day it was loaded, it slowly turns "stale".

## 2. Root causes, with evidence

| # | Root cause | Evidence in the code | Effect you see |
|---|---|---|---|
| 1 | **Only dealers write prices.** There are exactly two places that add a price, and both are dealer actions on the dashboard. | `backend/src/routes/supplier.js:77` and `:98` are the only `INSERT INTO prices` outside the seed | With no real dealers, no new prices arrive |
| 2 | **The sample data is a one-time snapshot.** Its dates count back from the moment the seed ran. Nothing refreshes them afterwards. | `backend/db/seed-data.mts:194`: `priceDate: iso(now - d * DAY …)` | A few days after seeding, every rate shows "Aging" or "Stale" |
| 3 | **No timed job exists.** Nothing runs on a schedule in the backend. | The only timers are in `stream.js` (reconnect) and `mail.js`; there is no cron or scheduler | Nothing ever changes on its own |
| 4 | **Not deployed.** The folder is not a git repo, so it cannot reach GitHub, Render or Vercel. | `git status` → "not a git repository" | No live link, so no live data for anyone |
| 5 | **Render's free server sleeps** after about 15 minutes with no visitors. A sleeping server cannot push updates, and a timer inside it stops too. | Already handled on the page: `frontend/lib/live.ts` switches to checking every 20 s, and `WakingBanner` shows "waking up" | A timer *inside* the API would not fix cause 3; the timer has to come from outside |

**What is not a root cause:** the database trigger, the event outbox and the SSE stream (`stream.js`, `001_init.sql:84`). They are built and tested. Rewriting them would be a patch on the wrong layer.

## 3. Can we get real Indian market prices from an API?

Honest answer: **no free public API gives daily, dealer-level prices** for cement, steel, sand or bricks in India. This is what exists. The names come from general knowledge; check each source's current terms before relying on it.

| Source | What it gives | How often | Use here |
|---|---|---|---|
| Wholesale Price Index (Office of the Economic Adviser; datasets on data.gov.in) | National index for cement and steel, not ₹ per bag | Monthly | Optional "official trend" note on a material |
| CPWD Delhi Schedule of Rates / state PWD Schedules of Rates | Government rate books | Yearly | Sanity range for each state's seed prices |
| Commercial steel and cement price services | Market prices | Daily | Paid only, so outside the free-tier rule |

The brief already expects this. It says "Price accuracy depends on supplier inputs" and "Limited real-time integration in initial phase", and it lists "Real-time API-based price updates" under **Future Enhancements**. So the correct Phase 1 design is the one we have: **dealers enter prices, and the site pushes each change live.** What is missing is (a) activity on the demo site and (b) honest labels.

## 4. The fix (root cause, not a patch)

1. **Market activity job.** On a timer, a small backend task makes the *demo dealers* (the seed already marks them `is_demo`) post realistic small changes, for example ±0.5–2 % on 1–3 rates. It runs only from 9 am to 7 pm IST, and the existing price-sanity rules still apply. Each change goes through the normal insert, so the trigger, the stream and the open pages all react exactly as they would for a real dealer. Demo rows stay labelled "Demo dealer" on the page.
2. **An outside clock.** A free scheduled GitHub Actions job calls a protected `POST /api/internal/tick` (guarded by a secret header) every 15–30 minutes. That one call wakes the sleeping Render server and runs one round of market activity. This fixes causes 3 and 5 together.
3. **No more snapshot ageing.** The first tick of the day moves demo dealers who have no update for 7 days back to "fresh". Real dealers are never touched, so a real stale price still shows as stale. That honesty is part of the product.
4. **Deploy** (cause 4): see Phase 3.

Done when: on the deployed site, an open compare page changes by itself within 30 minutes during IST business hours, and the event appears in `price_events`.

## 5. India → State → City → Area

Today the app knows **5 cities, all in Karnataka** (Mangaluru, Udupi, Bengaluru, Mysuru, Hubballi; `seed-data.mts:20-26`) and 19 areas. The `cities` table has no state column (`001_init.sql:4`).

| Layer | Change |
|---|---|
| Database | Migration `004_states.sql`: a `states` table (id, name, code). `cities.state_id` refers to it. City names become unique within a state, not across India (two states can each have a city with the same name). |
| Country | Fixed text "India". One country does not need a table; add one only if another country is ever added. |
| API | `/api/meta` also returns `states`. Filters accept `stateId`. |
| Pages | Home, Materials, Compare and Sign-up get **State → City → Area** pickers. "Use my location" still picks the nearest city, now in any state. |
| Sample data | Each new city gets dealers and rates. Prices differ by state (cement and sand vary a lot by region), checked against that state's PWD rate book range. |

**What I need from you:** the list in this shape, one line per area:

```
State, City, Area            (coordinates optional; I can add them)
Karnataka, Mangaluru, Kankanady
Karnataka, Udupi, Manipal
...
```

## 6. Brief requirements vs. what is built

| Brief item | Status | Where |
|---|---|---|
| Register / login, secure auth | ✅ Done. Phase B2 added forgot/reset password, dealer email confirmation and "sign out on all devices" | `routes/account.js`, `app/login` |
| Search, compare, lowest price highlighted | ✅ | `app/materials`, `app/compare/[id]` |
| Sort by price / rating / location | ✅ | `lib/api.ts:10`, compare `sort` |
| Filter by location, price range, supplier | ✅ min/max, supplier, city, area | `materials/page.tsx:43` |
| Last-updated timestamps | ✅ freshness pills | `components/ui.tsx` |
| Supplier: listings, price, stock, catalogue, reply to inquiries | ✅ | `app/dashboard`, `routes/supplier.js` |
| Save / bookmark suppliers | ✅ | dashboard |
| Admin: users, verify suppliers, monitor prices, reports | ✅ includes a CSV report | `routes/admin.js:84` |
| KPIs (suppliers, materials, comparisons, engagement, update frequency) | ✅ | admin `kpis` |
| 6–8 linked pages | ✅ 7 pages + home | `app/` |
| Realistic prices | ✅ for 5 Karnataka cities · ⏳ other states (§5) | `seed-data.mts` |
| "Real-time or regularly updated" prices | ⚠️ The live pipe works, but nothing feeds it (§2) | §4 |
| **Fully tested before submission** | ⚠️ The B2 browser tests were written, but their run was stopped before it finished | `e2e/journeys.spec.ts` |
| **Live deployed link** | ❌ **Blocker** | Phase 3 |
| **Complete PRD document** | ⚠️ The plan PDFs (v2, v3) cover most of it; a PRD-format version is still owed | Phase 5 |

## 7. Tool notes

- **Graphify:** your workspace is ready, but it indexes only `drone`, `hospital-mgmt` and `agentcamp-workshop-langchain` from GitHub. NirmaanRate is not on GitHub, so this review used local code reading instead. After Phase 3 (push to GitHub), enable the repo in Graphify to get call graphs and impact checks.
- **ECC (Everything Claude Code, the hackathon-winning plugin):** its production-audit scoring was used above. The rule "no live link, so blocked" comes from the brief itself.
- **Karpathy guidelines:** each root cause names its evidence. Nothing in the working live pipeline gets rewritten. Each phase ends with a check.

## 8. Phases, step by step

| Phase | Steps | Done when |
|---|---|---|
| **0 · Finish B2** (≈ ½ hr) | Run the backend tests and the Playwright tests, including the 2 new B2 tests (dealer two-step sign-up; bad reset link) | 30 backend + 13 browser tests pass |
| **1 · India geography** (needs your list) | Migration 004 → seed by state → `/api/meta` states → State/City/Area pickers on 4 pages → location across states → tests | Pick Karnataka → Udupi → Manipal and see rates; existing tests still pass |
| **2 · Live market activity** | Tick endpoint with a secret → demo-dealer price moves (IST hours, sanity rules) → daily refresh of demo dealers → GitHub Actions schedule → test: one tick creates an event and an open page updates | §4 check passes locally; the scheduled run shows green |
| **3 · Deploy (free tiers)** | `git init` → push to GitHub (your account) → database → Render API (Singapore) → Vercel frontend → environment variables per `docs/SUBMISSION.md` → seed → Resend key for email (you provide it) | Live URL loads; `/api/health` says ok; one compare page updates live |
| **4 · Phase B rest** | B3 median and range, WhatsApp/Call buttons · B4 profile badges and one-screen rate update · B5 admin price alarms and security headers · B6 Kannada/English toggle and accessibility | Each item has a test or a screenshot |
| **5 · Submission** | PRD-format document, final test run on the live link, submission note | Every brief deliverable is ticked in §6 |

Order: 0 → 1 → 2 → 3, then 4 and 5. Geography comes before deploy so the live database is seeded only once.
