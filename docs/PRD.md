# NirmaanRate: Product Requirements Document (PRD)

**Product:** NirmaanRate, a construction material price comparison portal
**Brief:** Unified Mentor, "Construction Material Price Comparison Portal"
**Version:** 1.0 · 28 Nov 2026 · **Status:** built and tested locally, not yet deployed
**Companion documents:** `CLAUDE.md` (architecture and rules) · `PLAN.md` (phases) · `DESIGN.md` and `MEMORY.md` (design and progress)

---

## 1. Summary

Contractors in India still phone dealers one by one to find the price of cement, steel, sand, bricks and aggregates. Prices differ by dealer, by area and by week, so buyers overpay and lose time.

NirmaanRate puts local dealers' prices side by side. It shows the **landed cost** for a delivery area (material + GST + transport), marks the cheapest **fresh** offer, and lets the buyer save a dealer or send an inquiry in one tap. Dealers keep their own rates up to date. Admins verify dealers and watch for bad prices.

## 2. Problem statement (from the brief)

| Problem | How NirmaanRate answers it |
|---|---|
| No central place to compare prices | One rate board per city; one compare page per material |
| Slow, manual calls to suppliers | Inquiry form with quantity, area and note; the dealer replies with a quote |
| Prices vary by location and vendor | Prices per dealer, landed cost per delivery area, distance shown |
| Hard to find the cheapest supplier | Best fresh offer highlighted; sort by price, rating or distance |
| No transparency | "Updated X ago" on every price, freshness labels, verified-dealer badge, price history |

## 3. Users

| Role | Who | Main job | Pages |
|---|---|---|---|
| **Contractor / builder** (buyer) | Site engineer, small contractor, home builder | Find the cheapest reliable supplier for a quantity, then contact them | Home, Materials, Compare, Supplier profile, Inquiries, Dashboard |
| **Supplier** (dealer) | Local cement, steel or aggregate dealer | Keep rates and stock current; answer inquiries | Dashboard (dealer view), Inquiries |
| **Admin** | Platform operator | Verify dealers, review suspicious prices, manage users, read reports | Admin panel |
| Guest | Anyone | Browse prices; must sign in to save or send an inquiry | Home, Materials, Compare, Supplier profile |

## 4. Goals and KPIs

**Primary objectives:** one place to compare; frequently updated prices; lower material cost; better supplier discovery; easier procurement planning.
**Secondary objectives:** visibility for local suppliers; budgeting help (landed cost); basic trends (7-day change, price history); digital adoption.

| KPI (from brief) | How it is measured | Where it shows |
|---|---|---|
| Registered suppliers | count of supplier accounts (and how many are verified) | Admin → KPIs |
| Materials listed | materials with at least one active price | Admin → KPIs |
| Comparisons made | each compare page view logs a row (`comparison_logs`) | Admin → KPIs, per-day chart |
| User engagement rate | buyers active in 30 days ÷ all buyers | Admin → KPIs |
| Supplier update frequency | average days between a dealer's price updates | Admin → per-supplier table |

## 5. Scope

**In scope (Phase 1):** registration and login · material listing and comparison · supplier onboarding and listing · search and filters · price update mechanism · admin panel.
**Out of scope (Phase 1), per the brief:** online ordering and payments · delivery and logistics · AI price prediction · mobile app.

## 6. Functional requirements

Status key: ✅ built and tested · 🟡 built, not yet tested · ⏳ planned (see `PLAN.md`)

### 6.1 Buyer (contractor/builder)
| ID | Requirement | Acceptance check | Status |
|---|---|---|---|
| U1 | Register and log in | A new buyer can register, is signed in, and returns to the page they came from | ✅ |
| U2 | Search materials | Typing "TMT" shows only TMT bars | ✅ |
| U3 | Compare prices across suppliers | The compare page lists every active offer with landed cost | ✅ |
| U4 | View supplier details | The profile shows address, GSTIN, hours, rates, ratings and reviews | ✅ |
| U5 | Save / bookmark suppliers | Saving works from compare and profile; the saved list appears on the dashboard | ✅ |
| U6 | Reset a forgotten password; sign out on all devices | The reset link works once within 30 min; "Sign out on all devices" ends every session | ✅ |

### 6.2 Material listing
| ID | Requirement | Acceptance check | Status |
|---|---|---|---|
| M1 | List materials | 16 materials in 6 categories (cement, steel, sand, aggregate, bricks, blocks) | ✅ |
| M2 | Price per unit | Shown per bag, kg, tonne or piece, ex-GST, with the GST rate | ✅ |
| M3 | Location-based pricing | Prices are per city; landed cost per delivery area; distance shown | ✅ |
| M4 | Periodic updates | Dealers update rates; each price shows its age; old prices drop out of "best" | ✅ |
| M5 | India → State → City → Area | The user picks a state, then a city, then an area | ⏳ needs the area list (`PLAN.md` Phase 1) |

### 6.3 Supplier
| ID | Requirement | Acceptance check | Status |
|---|---|---|---|
| S1 | Register / log in | Two-step dealer sign-up (account, then business with GSTIN); email confirmation before listing | ✅ (E2E) |
| S2 | Add material listings | The dealer adds a price for any material | ✅ |
| S3 | Update price and stock | New price, "price unchanged" button, stock level (in stock, limited, out) | ✅ |
| S4 | Manage catalogue | Turn a listing on or off; view price history | ✅ |
| S5 | Respond to inquiries | Reply with a message and a quoted price; the buyer sees it | ✅ |

### 6.4 Price comparison
| ID | Requirement | Acceptance check | Status |
|---|---|---|---|
| C1 | Compare multiple suppliers | All offers for a material in a city | ✅ |
| C2 | Highlight lowest price | The cheapest **fresh** landed cost gets the yellow "Best" mark; a stale price never does | ✅ (E2E test) |
| C3 | Sort by price, rating, location | Sort control on the compare and materials pages | ✅ |
| C4 | Last-updated timestamps | "Updated 2 h ago" plus a Fresh/Aging/Stale label on every offer | ✅ |
| C5 | Live updates | A dealer's confirmed price appears on open compare pages within about 1 s | ✅ (E2E test); demo activity ⏳ (Phase 2) |

### 6.5 Search and filter
| ID | Requirement | Acceptance check | Status |
|---|---|---|---|
| F1 | Search by material name | Text search on the materials page | ✅ |
| F2 | Filter by location, price range, supplier | City, area, min/max price and supplier filters, all kept in the URL | ✅ |
| F3 | Sort by cost or proximity | Price or distance sort | ✅ |

### 6.6 Admin
| ID | Requirement | Acceptance check | Status |
|---|---|---|---|
| A1 | Manage users and suppliers | List, block and unblock users | ✅ |
| A2 | Verify supplier authenticity | Pending dealers (with GSTIN) are approved by an admin | ✅ |
| A3 | Monitor price updates | Prices outside the plausible range are rejected; a jump of more than 30 % is held as "flagged" for the admin to approve or reject; stale-dealer list | ✅ |
| A4 | Analytics and reports | KPI cards, comparisons per day, per-material and per-supplier tables, CSV download | ✅ |

## 7. User flows (from the brief)

- **Buyer:** Register/Login → Search material → Compare prices → Select supplier → Contact supplier (inquiry, phone or WhatsApp)
- **Supplier:** Register/Login → Confirm email → Admin verifies → Add materials → Update prices → Manage listings → Reply to inquiries
- **Admin:** Log in → Verify suppliers → Monitor flagged prices → Manage users → Download report

## 8. Pages (brief: 6–8 linked pages)

| # | Page | Route |
|---|---|---|
| 1 | Login / Register (+ forgot, reset, verify) | `/login` |
| 2 | User Dashboard (buyer view and dealer view) | `/dashboard` |
| 3 | Material Listing | `/materials` |
| 4 | Price Comparison | `/compare/[id]` |
| 5 | Supplier Profile | `/suppliers/[id]` |
| 6 | Inquiry | `/inquiries` |
| 7 | Admin Panel | `/admin` |
| + | Home (location → nearest city) | `/` |

## 9. Data requirements

| Brief asks for | Stored in | Example |
|---|---|---|
| Material name, unit, price per unit, location | `materials`, `prices`, `cities`, `localities` | OPC 53 Grade Cement · bag · ₹348 ex-GST · Mangaluru |
| Supplier name, location, contact, categories | `suppliers` | Shree Durga Cement Agencies · Kankanady · phone · cement, steel |
| Material, supplier, price, last updated | `prices` (`price_date`), `current_prices` view | ₹348 · "updated 2 h ago" |

**Realistic data, not placeholders:** 5 Karnataka cities, 19 areas, 16 materials, 16 dealers, about 2,760 price rows with history, 26 users, inquiries and 78 reviews. Prices sit inside per-material plausible ranges (`min_plausible` and `max_plausible`), (OPC 53: ₹150–800 per bag). A typo like ₹38 is rejected, and a jump of more than 30 % against the last approved price is held for admin review.

**External data checked:**
- **Kaggle:** no dataset of Indian dealer-level construction prices was found.
- **Paid or archived sources:** paid scrapers and indices exist, and CEIC has Delhi market series for 2013–16.
- **Government rate books:** CPWD and state PWD rate books are yearly. They are used to check the seed ranges, not as a live feed.

## 10. Real-time strategy

The brief asks for "real-time **or regularly updated**" prices. It also lists API-based real-time prices as a *future enhancement* and says "price accuracy depends on supplier inputs".

- **Source of truth:** dealer-entered prices.
- **Delivery:** a database trigger writes a `price_events` row and sends a NOTIFY. The API is listening and pushes the change to browsers over Server-Sent Events. Missed events are replayed after a reconnect. If the stream drops, the page falls back to checking every 20 s.
- **Demo activity (Phase 2):** a scheduled job makes demo dealers post small, realistic changes during IST business hours. Without it the deployed site would never move.

Root-cause analysis: `docs/ROOT_CAUSE_AND_PLAN.md`.

## 11. Non-functional requirements

| Area (brief) | Requirement | How it is met |
|---|---|---|
| Security | Secure authentication | bcrypt hashes; JWT in an httpOnly, Secure, SameSite=Lax cookie; session version for "sign out everywhere"; full list in §12 |
| Usability | Fast, responsive UI | Skeletons while loading, debounced search, filters kept in the URL |
| Accessibility | Mobile-friendly | Built for 375 px phones first; no sideways scroll (E2E test); visible labels; focus rings; 4.5:1 contrast |
| Data | Accuracy and reliability | Plausible-range checks, admin review, freshness labels, GSTIN format check, DB constraints |
| Scalability | Scalable architecture | Stateless API; Postgres views and indexes; outbox pattern for events |
| Performance | Low latency for search and compare | Single SQL per compare; indexed `current_prices`; 20 kb body limit |

## 12. Security requirements (checklist)

| Item | Requirement | Status |
|---|---|---|
| **API keys** | Resend key, JWT secret and proxy secret come only from env vars, never the client bundle | ✅ |
| **ENV** | Startup fails without the required vars (`JWT_SECRET` must be 32+ chars outside dev); `.env` is git-ignored; `.env.example` documents the names | ✅ backend · ⏳ frontend `.env.example` |
| **Login** | Same error for a wrong email or password; dummy-hash timing guard; limits per IP and per email | ✅ |
| **Admin** | Every `/api/admin/*` route needs role `admin` on the server; a blocked user is rejected | ✅ |
| **Own data** | Dealer routes use the signed-in dealer's id, never one from the request; inquiries are visible only to their two parties | ✅ |
| **Forms** | zod validation on the server for every write; clear per-field messages; error summary on the page | ✅ |
| **Updates** | Every write is limited by origin; a price change goes through the range check and admin review | ✅ |
| **Cleanup** | Expired login tokens and old `price_events` rows are deleted on a schedule | ⏳ Phase 2 (tick job) |
| **Files** | No file uploads in Phase 1, so no upload attack surface | ✅ by design |
| **Database** | Parameterized SQL only; least-privilege DB user in production; checksummed migrations | ✅ |
| **Password** | bcrypt; 8+ chars with a letter and a number; one-time reset link valid 30 min; a reset signs out every session | ✅ |
| **Git** | `.env`, `.pgdata` and `node_modules` are ignored; a secret scan runs before the first push | ✅ root `.gitignore` (28 Nov); secret scan clean |
| **XSS** | React escapes all output; no `dangerouslySetInnerHTML`; CSP header | ✅ escaping · ⏳ CSP |
| **Rate limit** | Global 300 per 15 min; login 10 per IP and 5 per email; register 10/h; forgot 5/h; writes 60/min; stream 30/min | ✅ |
| **Endpoints** | The browser reaches only `/api/*` through the Next proxy, and the proxy adds a secret header; unknown routes return 404 JSON | ✅ |
| **CORS** | Writes must come from `FRONTEND_ORIGIN`; no `*` wildcard | ✅ |
| **Headers** | helmet on the API; `x-powered-by` off; CSP, HSTS and Permissions-Policy (`geolocation=self`) on the frontend | ✅ API · ⏳ frontend (Phase 4, B5) |
| **Debug off** | `NODE_ENV=production`; 500 replies say only "Something went wrong"; no stack traces to clients; demo login hidden outside development | ✅ |
| **Demo logins** | The production seed uses a private `SEED_PASSWORD`; the public `Demo@2026` never works on the live site | ✅ seed guard + test (28 Nov) |
| **Dependencies** | No high or critical `npm audit` issues | ✅ zod 4.6.7, `npm audit` 0 (28 Nov) |

## 13. Comparison with similar open-source projects

Researched 28 Nov 2026. Descriptions come from search results and READMEs (3 were opened). Licences and current state were not checked.

| # | Project | What it is | Price source | What we take / avoid |
|---|---|---|---|---|
| 1 | badlogic/heissepreise (fork: zickb/heissepreise) | Austrian grocery price search, Node/Express + vanilla JS, daily data | Fetched daily from store sites, price history kept | ✔ price history and daily refresh; ✘ scraping (no Indian dealer sites to scrape) |
| 2 | BrendanCheong/Build.me | PC-part price collator, MERN + Puppeteer | Scraping e-commerce sites | ✔ "best deal" view; ✘ scraping is fragile |
| 3 | dulanji1/procurement-for-construction-industry-web-app | Construction procurement, MERN | Manual (site managers, suppliers) | ✔ supplier-entered data, the same model as ours |
| 4 | blackmarllborooo/building-materials-market-API | API for a building-materials store | Store catalogue | ✔ material catalogue shape |
| 5 | Tanmaay3/Order_Management_System | DB project for a construction-materials seller | Manual | ✔ stock tracking |
| 6 | unomaas/primx-contract | Concrete-product order platform for a client | Manual quotes | ✔ quote flow |
| 7 | ChoreographingQuokka/PricePoint | Price tracker with history, PostgreSQL + Redis | Online vendors | ✔ Postgres price history |
| 8 | satyamvyas04/prizey | Real-time price tracking and comparison, PostgreSQL | Apify scraping | ✘ paid scraping |
| 9 | zain610/Searchy | Price comparison, Node/Express + Cheerio + EJS | Scraping | ✘ server-rendered EJS |
| 10 | athulgr/price-comparison-website | E-commerce price comparison search (archived) | Scraping | ✘ abandoned |
| 11 | monizb/trivagro | Grocery price comparison across apps | Platform data | ✔ price alerts idea (future) |
| 12 | lumina-appdev/grocer-compare | Next.js + Spring Boot comparison of two chains | Store data | ✔ Next.js front end |
| 13 | vcheeney/Pricebook | Personal price book | Manual entry | ✔ manual entry plus history |

**Conclusion:** every open project that claims "real-time" prices gets them by scraping public retail websites. Indian construction dealers publish no such pages per city, and the brief scopes prices as supplier-entered. NirmaanRate's design (dealer entry, sanity checks, admin review, live push and freshness labels) matches the brief more closely than any of these. It also adds two things none of them have: landed cost per delivery area, and a supplier-verification workflow.

## 14. Assumptions and constraints

- **Assumptions (brief):** suppliers update regularly; contractors prefer digital tools; local markets will onboard.
- **Constraints (brief):** accuracy depends on supplier input; markets move often; limited real-time integration in Phase 1.
- **Our constraints:** free hosting tiers only (Vercel Hobby, Render free; the API sleeps after about 15 min idle); email through Resend's free tier; no paid price data.

## 15. Deliverables (brief)

| Deliverable | Status |
|---|---|
| Fully functional comparison platform | ✅ locally |
| Material listing and comparison system | ✅ |
| Supplier onboarding module | ✅ |
| Admin panel | ✅ |
| **Live deployed link** | ⏳ `PLAN.md` Phase 3, **the blocker** |
| Complete PRD document | ✅ this document |

## 16. Future enhancements (brief)

Online ordering and payments · real-time API price feeds (when a provider exists) · logistics integration · mobile app · AI price prediction and alerts.

## 17. Open questions

1. The list of states, cities and areas to add (format in `ROOT_CAUSE_AND_PLAN.md` §5).
2. A Resend API key and sender address for production email.
3. Which GitHub account hosts the repository.
