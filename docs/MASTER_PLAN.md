# NirmaanRate: one document for everything

**Status, what's left, what to improve, and the 6-phase plan before going live**
28 Nov 2026 · Construction Material Price Comparison Portal (Unified Mentor brief)

---

## 1. The whole story on one page (explained simply)

**What it is:** a website where builders compare the price of cement, steel, sand, bricks and blocks from local dealers. It works out the full delivered cost and points to the cheapest **fresh** price.

**Where we are:** the shop is **built and works on your computer**. It is **not on the internet yet**, and the brief accepts only a live link.

| | Done | Left |
|---|---|---|
| Brief features (6 modules, 7 pages) | **≈ 95 %** | all built features tested: 32 backend + 13 browser tests green (28 Nov) |
| Security | **17 of 20 checks** (3 HIGH fixed 28 Nov) | 3 MEDIUM, 3 LOW fixes |
| "Real-time" prices | the live pipe works | nothing posts new prices yet (hourly job needed) |
| India → State → City | 5 Karnataka cities | waiting for your list |
| Live website | — | **not deployed** (the blocker) |

**What to do next, in order:**
1. ~~Run the tests.~~ ✅ 13/13 browser, 32/32 backend.
2. ~~Make the 3 HIGH security fixes.~~ ✅ Done: 32/32 backend tests, `npm audit` 0.
3. Add the remaining security and pending pieces.
4. Deploy for free (Vercel + Render + Neon).
5. Polish on the live site.

The whole order of work is in §7 and the timeline in §8.

---

## 2. How this review was done

| Tool / skill | What it did here | Result |
|---|---|---|
| **Graphify** | Checked your workspace for a code graph of NirmaanRate | Only `drone`, `hospital-mgmt` and `agentcamp-workshop-langchain` are indexed. NirmaanRate is **not on GitHub yet**, so it cannot be indexed. A local code map was used instead (§3). Index it after the first push (deploy step 11) |
| **Agency agent: Senior SecOps Engineer** | Read-only security audit of every route, limiter, header and the git setup | 3 HIGH, 3 MEDIUM, 3 LOW findings (§5.2); the 2 highest were re-checked by hand |
| **Agency agent: Frontend Developer** | Read-only UX review against UI/UX Pro Max | Top fixes in §6 |
| **UI/UX Pro Max** | Its priority checklist (accessibility → touch → performance → layout → forms → navigation → data) and its "Data-Dense Dashboard" style match | The design stays frozen; only usability fixes |
| **Ponytail** | "Smallest complete change": cut what is not needed, keep what is | AI/ML phase skipped on purpose; no new paid services; simplifications in §6 |
| **Karpathy guidelines** | No guessing; root causes; every step ends with a check | Each task in §7 has a "done when" test |

---

## 3. Code map (local, since Graphify cannot see the project yet)

| Area | Files | Lines | What's inside |
|---|---|---|---|
| `backend/src` | 13 | 1,258 | Express app, auth, pricing rules, live stream, 4 route files |
| `backend/db` | 6 | 618 | 3 migrations (13 tables, 3 views, triggers), migration runner, seed |
| `backend/test` | 5 | 479 | 28 API/unit tests |
| `frontend/app` | 9 | 2,077 | Home + 7 pages |
| `frontend/components` | 8 | 424 | Buttons, fields, freshness pill, header, toasts, account security |
| `frontend/lib` | 7 | 435 | The one API client, live prices, location maths, session |
| `frontend/e2e` | 1 | 186 | 13 browser journeys |
| **API** | | | **33 endpoints + 1 live stream** |

```
Browser ─► Next.js pages ─► /api proxy (adds secret) ─► Express API ─► PostgreSQL
   ▲                                                       │  trigger → price_events → NOTIFY
   └──────────────── live prices (Server-Sent Events) ◄────┘
```

---

## 4. What is implemented ✅

### 4.1 Brief requirements
| Brief module | Implemented | Proof |
|---|---|---|
| **User (contractor)** | Register/login; search; compare; supplier details; save suppliers; inquiries | E2E: guest saves → registers → sends an inquiry |
| **Material listing** | 16 materials, 6 categories; price per bag/kg/tonne/piece; per-city prices; landed cost per delivery area; "updated X ago" | E2E: compare page |
| **Supplier** | Register (two steps, with GSTIN); add listings; update price and stock; "price unchanged"; listing on/off; price history; reply with a quote | API tests |
| **Price comparison** | All offers; cheapest **fresh** offer marked "Best"; stale never "Best"; sort by price, rating, distance; timestamps; **live updates** | E2E: best mark + live update |
| **Search and filter** | Name search; city, area, min/max price, supplier filters; filters saved in the URL | API tests |
| **Admin** | Verify dealers; block users; review held prices; KPIs; per-day chart; CSV report | E2E: admin approves a held price |
| **Pages (6–8)** | Login, Dashboard, Materials, Compare, Supplier profile, Inquiries, Admin + Home | — |
| **Realistic data** | 5 cities, 19 areas, 16 dealers, ~2,760 price rows, 26 users, 78 reviews; plausible price ranges | Seed |

### 4.2 Beyond the brief (already built)
- **Home page:** "Use my location" finds the nearest city and area, refusing anything more than 60 km away.
- **Server wake-up:** the "waking up the server" banner with automatic retry, for the free host.
- **Price safety:** a price more than 30 % away from the last approved one is held for admin review; prices outside a material's plausible range are rejected.
- **Accounts:** forgot/reset password, email confirmation for dealers, sign out on all devices.
- **Developer setup:** one-command start (`npm run dev`), migration checksums, isolated test databases, a CI workflow.

### 4.3 Security already in place
- **Passwords:** bcrypt hashing.
- **Login:** the same message for a wrong email or password; a dummy-hash timing guard.
- **Session cookie:** httpOnly + Secure.
- **Session versioning:** a password reset or "sign out everywhere" ends every session.
- **Access:** role checks on the server; dealers can reach only their own data; zod checks on writes.
- **Injection:** parameterized SQL; no raw HTML (XSS).
- **Requests:** origin check on writes; helmet headers; a timing-safe proxy secret.
- **Errors:** polite replies with no internal details.
- **Rate limits:**

| Door | Limit |
|---|---|
| Whole API | 300 / 15 min per IP |
| Login | 10 / 15 min per IP **and** 5 / 15 min per email |
| Register | 10 / hour |
| Forgot password, resend email | 5 / hour |
| Reset and verify links | 20 / 15 min |
| Writes | 60 / min |
| Live stream | 30 connects / min, max 20 open per IP, 500 in total |

### 4.4 Documents done
PRD · Architecture & Rules (`CLAUDE.md`) · Build plan · Root-cause analysis (why prices didn't move) · Design system · Memory/progress log · Deployment plan. All are in this PDF as appendices.

---

## 5. What is pending ⏳

### 5.1 Work items
| # | Item | Why it matters | Needs from you |
|---|---|---|---|
| P1 | **Run the tests** for the new sign-up/reset/dashboard screens (2 new browser tests) | ✅ Done 28 Nov: 13/13 browser tests pass | — |
| P2 | **Hourly price job** (`/api/internal/tick`, 9 am–7 pm IST): demo dealers make small realistic moves; also cleans old data and checks health | Root cause of "no real-time data": nothing posts new prices | — |
| P3 | **India → State → City → Area** (`004_states.sql`, pickers on 4 pages) | You asked for it | **The list** |
| P4 | Materials page: median and range; Compare page: WhatsApp/Call buttons, GST label per row (B3) | Faster contact with dealers | — |
| P5 | Dealer "update today's rates" on one screen; profile badges; "Quoted" label (B4) | Dealers update more often | — |
| P6 | Accessibility pass and Kannada toggle (B6) | Brief: mobile-friendly; local users | Native speaker check |
| P7 | **Deploy** (GitHub → Neon → Render → Vercel) | **Only a live link is accepted** | Accounts + your yes |

### 5.2 Security fixes (from the agency audit)
| # | Level | Problem (simply) | Fix |
|---|---|---|---|
| S1 | **HIGH** | The demo password `Demo@2026` is public, so the live admin would be open to anyone | The production seed uses a private `SEED_PASSWORD` and refuses to run without it. ✅ **Done 28 Nov** (`db/seed.mts`, test `seed-guard.test.js`) |
| S2 | **HIGH** | zod 3.25.76 has a known memory bug (`npm audit` high) | Upgrade to zod 4, then retest. ✅ **Done 28 Nov** (zod 4.6.7, `npm audit`: 0 vulnerabilities) |
| S3 | **HIGH** | No project-wide `.gitignore`, so secrets could reach GitHub | Add it; run a secret scan before the first push. ✅ **Done 28 Nov** (root `.gitignore`, proven in a throwaway repo; scan found no secrets) |
| S4 | MEDIUM | No security headers on the pages (CSP, HSTS, location permission) | `headers()` in `next.config.ts` |
| S5 | MEDIUM | No admin audit log | `admin_actions` table, written by each admin action |
| S6 | MEDIUM | Old login tokens and price events are never deleted | Clean-up in the hourly job |
| S7 | LOW | Some admin inputs are checked by hand, not zod; no max length on business name and GSTIN | Small zod schemas |
| S8 | LOW | The database address quietly falls back to localhost | Refuse to start without it |
| S9 | LOW | Admin routes have only the general rate limit; no frontend `.env.example` | Add the write limit; add the file |

### 5.3 Skipped on purpose
| Item | Why |
|---|---|
| AI/ML price prediction | The brief puts it out of scope. There is no real price history to learn from, and a model trained on sample data would learn nothing true |
| Scraping other websites for prices | Indian dealers don't publish per-city prices online; the brief wants dealer-entered prices |
| Replit hosting | Only static sites are free there; our API would cost money |
| Online payment, delivery tracking, mobile app | Out of scope in the brief |

---

## 6. What you can improve **now** (small, high value)

These come from the Frontend Developer agent's read-only review against UI/UX Pro Max. Four of them were re-checked against the code by hand (marked ✔).
**Already good:**
- Skip link.
- Visible focus ring.
- 44 px buttons and inputs.
- Labels with errors under fields.
- Tabular price figures.
- Confirmation before Block, Unverify and Close.

### 6.1 Quick fixes (each is small, under an hour)
| # | Area | Problem (simply) | Where | Fix |
|---|---|---|---|---|
| U1 | Safety | **"Reject price" deletes with no "are you sure?"**, and it sits right next to "Approve" ✔ | `app/admin/page.tsx:105` | Ask to confirm, as "Block" already does |
| U2 | Accessibility | Screen readers skip star ratings (a label on a plain `<span>`) | `components/ui.tsx:63`, `app/suppliers/[id]/page.tsx:137` | Add `role="img"` |
| U3 | Navigation | Home city cards are buttons, not links, so they can't be opened in a new tab ✔ | `app/page.tsx:92` | Use a real link (`<Link>`) |
| U4 | Navigation | The inquiry status filter is lost on Back or refresh | `app/inquiries/page.tsx:32` | Keep it in the URL, like the Materials page does |
| U5 | Navigation | The Sign in / Register tab is lost on Back or refresh | `app/login/page.tsx:45` | Write the tab to the URL |
| U6 | Loading | While loading, a skeleton sits inside the heading and the line reads "· GST % · priced per" ✔ | `app/compare/[id]/page.tsx:99-100` | Show one skeleton block until the material loads |
| U7 | Words | The legend says "▲ / ▼" but rows show trend icons and +/− % | `app/materials/page.tsx:163` | Make the legend match |
| U8 | Design rule | Two raw colour codes break the "tokens only" rule ✔ | `components/ui.tsx:85` | Add two board-colour tokens (same colours, so nothing looks different) |
| U9 | Layout | The admin loading skeleton has 4 columns but the page shows 2 on phones, so it jumps | `app/admin/page.tsx:30` | Match the columns |

### 6.2 Medium fix
| # | Area | Problem | Where | Fix |
|---|---|---|---|---|
| U10 | Data tables | The admin supplier and user tables can't be sorted (UI/UX Pro Max §10) | `app/admin/page.tsx:188, 238` | Sortable headers with `aria-sort`; start with suppliers |

### 6.3 Simplify (Ponytail: less code, same behaviour)
| # | Repeated code | Where | Make it |
|---|---|---|---|
| C1 | The same price/supplier filter panel and number inputs, written twice | `materials:112-138`, `compare:141-156` | One `PriceFilters` component |
| C2 | The same "show form errors" line, 6 times | login, dashboard, inquiries | One `formErrors()` helper in `lib/api.ts` |
| C3 | The same "finish Save after sign-in" logic, twice | `compare:52-60`, `suppliers/[id]:27-36` | One hook in `lib/hooks.ts` |

**Not checked by the review:**
- No contrast was measured, and no Lighthouse or screen-reader run was done (both are Phase 5.5).
- A few small components were not read.

---

## 7. The 6-phase implementation plan **before** deployment

Each phase ends with a check. A phase is done only when its check passes.

### Phase 1 · Planning and architecture ✅ done
- Requirements, roles, flows (PRD), stack and folders (`CLAUDE.md`), database design (13 tables), security rules, deployment design.
- **Left:** fold in your State/City/Area list when it arrives.
- **Done when:** every brief requirement has a row in the PRD. ✅

### Phase 2 · Backend and database (≈ 1½ days)
| Task | Done when |
|---|---|
| 2.1 Hourly tick: demo price moves (9–19 IST), clean-up (S6), health check | Test: 1 tick → new price event; wrong secret → 403; real dealers untouched |
| 2.2 `admin_actions` audit table + writes in verify/block/review/settings (S5) | Test: verify a dealer → 1 audit row |
| 2.3 Zod for admin bodies, max lengths, required `DATABASE_URL` (S7, S8) | Tests: bad body → 400 with a clear message |
| 2.4 States migration + seed + `/api/meta` states (P3) | Meta returns states; old tests still pass |
| 2.5 Batch "update today's rates" endpoint (for P5) | API test |

### Phase 3 · Security implementation (≈ 1 day)
| Task | Done when |
|---|---|
| 3.1 Production-safe seed password (S1) | ✅ Done: 4 seed-guard tests pass |
| 3.2 Upgrade zod to 4 (S2) | ✅ Done: `npm audit` 0; 32/32 backend tests |
| 3.3 Root `.gitignore` + secret scan (S3) | ✅ Done: only source and templates get staged |
| 3.4 Page security headers (S4): CSP (allowing the stream URL), HSTS, `geolocation=(self)`, nosniff, no framing | `curl -I` shows them; the browser test console stays clean |
| 3.5 Admin write limit, `.env.example` files (S9) | 61st admin write in a minute → 429 |
| 3.6 Rate-limit test: 6th wrong login for one email → 429 | ✅ Already exists in `limits.test.js` and passes |

### Phase 4 · AI/ML implementation ⛔ skipped on purpose
- **Why:** the brief makes it a *future enhancement*; there is no real dataset (none on Kaggle for Indian dealer prices); sample data would teach a model nothing true.
- **Instead:** plain, exact statistics: 7-day change, median, min–max range, freshness, the 30 % jump hold.
- **Revisit:** after about 6 months of real dealer prices. Start with a simple baseline and measure its error first.

### Phase 5 · Frontend and integration (≈ 2 days)
| Task | Done when |
|---|---|
| 5.1 UX fixes from §6 (agency review) | Each fix has a test or a screenshot |
| 5.2 State → City → Area pickers (P3) | Browser test: pick a state, then a city, then an area, and see rates |
| 5.3 B3: median/range, WhatsApp share, Call button, GST label (P4) | Browser test: the WhatsApp link holds material, quantity and area |
| 5.4 B4: dealer one-screen rates, badges, "Quoted" (P5) | Browser test |
| 5.5 B6: accessibility pass (UI/UX Pro Max §1–3) + Kannada toggle (P6) | Lighthouse accessibility ≥ 95 on 4 pages |

### Phase 6 · Testing, then deployment (≈ ½ day + 2 hours)
| Task | Done when |
|---|---|
| 6.1 All tests: backend, type + lint, browser (13+), security (`npm audit`, headers, rate limit) | All green |
| 6.2 Deploy day (11 steps in the Deployment Plan appendix): GitHub → Neon → Render → Vercel → seed (private password) → hourly job → live smoke test → Graphify index | The live URL works end to end |
| 6.3 Monitoring: hourly health check (a failing run emails you), Render/Vercel logs, Neon usage | First green scheduled run |
| 6.4 Hand-in: live URL, private demo logins, all PDFs | Every brief deliverable ticked |

---

## 8. Timeline

| Day | Work |
|---|---|
| Day 1 (morning) | ~~P1: run the browser tests~~ ✅ · ~~S1, S2, S3 (HIGH security)~~ ✅ done |
| Day 1 (afternoon) | S4–S9 · audit log · rate-limit test |
| Day 2 | Hourly price job (P2) · §6 quick UX fixes |
| Day 3 | States (once the list arrives) · B3 |
| Day 4 | **Deploy** · live smoke test · submit the link |
| After | B4, B6 polish on the live site |

**Short on time?** Do Day 1 and Day 2, then deploy on Day 3. The brief grades the live link, and everything else can ship afterwards with a simple push.

## 9. What only you can do
- Send the **State, City, Area** list.
- Create the free accounts (**GitHub, Neon, Render, Vercel, Resend**) and give a "yes" to push and deploy. I won't create accounts or type passwords for you.
- Get the Kannada labels checked by a native speaker.

---

## Appendices (full documents)
A. Product Requirements (PRD) · B. Architecture & Rules · C. Build Plan · D. Root-cause analysis · E. Design system · F. Memory/progress log · G. Deployment Plan
