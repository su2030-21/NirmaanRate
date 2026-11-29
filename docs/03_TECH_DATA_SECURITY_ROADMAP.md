# NirmaanRate — Technical, Data and Security Plan

**Version:** Review draft 1.0 · **Date:** 29 November 2026 · **For:** implementation review and release planning

## 1. Current stack (observed)

| Layer | Current choice |
|---|---|
| Web | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 |
| API | Node.js 22+, Express 5, CommonJS |
| Database | PostgreSQL with SQL migrations and parameterized queries |
| Validation | Zod 4 on server writes |
| Authentication | bcryptjs password hashes, JWT session in httpOnly cookie, session version |
| Live updates | PostgreSQL outbox/NOTIFY to API LISTEN to Server-Sent Events; polling fallback |
| Tests | Node test runner and Playwright journeys (documented) |
| Deployment plan | Vercel web + Render API + managed PostgreSQL; **not deployed** per project memory |

Keep this stack for the next phase. Avoid adding libraries unless a concrete feature needs them.

## 2. Current architecture and schema direction

Browser to Next app to same-origin `/api` proxy to Express API to PostgreSQL. The proxy adds a shared secret header; the API serves health, public listing/meta, account, supplier and admin routes. The live price stream is a separate SSE path.

Existing data concepts include users, suppliers, cities, localities, materials, prices/history, saved suppliers, inquiries/replies, reviews, settings, auth tokens and price events. A migration for append-only `admin_actions` exists. The current `/api/meta` code returns cities/localities/materials/suppliers/settings but not states. The current schema remains city/locality oriented.

### Geography migration approach

1. Add `states` with unique code/name; add non-null `state_id` to cities after backfilling existing Karnataka cities; enforce uniqueness by `(state_id, name)`.
2. Preserve existing IDs and quote history; use an append-only migration and test rollback/forward behavior in a disposable database.
3. Return state and city relationships from metadata; validate state/city/area relationships server-side, not just in the picker.
4. Use location IDs in price/search APIs. Add indexes for state/city/material/active-price lookup after measuring queries.
5. Seed only the pilot geography with clearly labeled demo data. Do not claim nationwide market coverage until verified supplier data exists.

## 3. Price collection: change the approach carefully

The current product decision is supplier-entered pricing; the reviewed code does not implement an AI model or general web scraper. The live stream carries database changes to browsers, but does not create new market data. The scheduled demo price movement in project planning is for demonstration only and must never be presented as real supplier activity.

### Recommended source order

1. **Supplier portal** — primary source; record who submitted it, when, unit/specification, stock, GST treatment and validity.
2. **Admin-reviewed reference** — official or published schedules can inform benchmarks, with issuing body, publication date and applicable region. Do not treat an annual schedule as a current dealer offer.
3. **Licensed provider/API** — only after confirming terms, coverage, attribution, update frequency and cost.
4. **Scraping** — not the default. Before any scraper, review site terms, robots/access rules, copyright/database rights, privacy and rate limits. Prefer permission/API. Never bypass logins, CAPTCHAs, paywalls or technical controls. Keep source URL, retrieval time, parsing version and raw provenance; quarantine parser failures and stale records.

Use source labels on the interface: “Supplier entered”, “Supplier confirmed”, “Admin verified”, “Reference rate” or “Sample data”. Track confirmation separately from legal identity verification. Avoid one vague “verified” badge that implies a quote has been independently validated.

### Quality controls

- Normalize products by brand/grade/spec, pack size and unit; convert only where conversion is unambiguous.
- Reject negative, zero, malformed and implausible prices; flag large changes for review (current pricing helper uses a >30% jump hold).
- Preserve all quote versions; record actor and source; expire offers by configured freshness policy.
- Deduplicate by supplier/material/specification/unit/location/source and time window.
- Monitor missing prices, parser failures, update age, outliers and disagreement between sources.
- Keep comparison honest: show GST and estimated transport separately and explain assumptions.

## 4. Security review: positive controls and open work

This is a code/document review, not a penetration test. “No issue observed” is not proof that production is secure.

### Controls observed/documented

- Password hashing, same login failure message, dummy-hash timing guard, rate limits.
- httpOnly cookie session, server-side role checks, session-version invalidation.
- Zod write validation, bounded JSON body, parameterized SQL, React escaping.
- Origin checks on writes, Helmet API headers, proxy secret, production secret requirements documented.
- Price range/jump checks and non-public internal error responses.
- Production seed guard, root ignore rules, dependency audit results recorded in docs.

### Findings / launch checks

| Priority | Finding | Action before public launch |
|---|---|---|
| High | No nationwide state/city data path yet; location can cause wrong-market results if backend trusts mismatched IDs | Implement relational validation and test cross-state/city/area tampering |
| High | App is not deployed; production cookie, origin, proxy, mail, database, and TLS configuration are unverified | Deploy to staging; verify secrets, HTTPS, cookies, email links, backups and direct API behavior |
| Medium | Project docs list frontend CSP/HSTS/Permissions-Policy as pending; verify current `next.config.ts` and deployed response headers | Configure restrictive CSP compatible with SSE, HSTS, Referrer-Policy, nosniff and geolocation permission; confirm browser flows |
| Medium | `admin_actions` table/migration exists; actual route-level audit writes were not verified in this quick review | Confirm every consequential admin action records actor/target/time/detail in the same transaction; restrict read access |
| Medium | Scheduled cleanup/update activity is documented as planned; verify it exists, is authenticated, idempotent and observable | Add job auth, retry/duplicate protection, monitoring, and ensure demo updates touch only demo accounts |
| Medium | Location and scraped/third-party data expand privacy, accuracy and abuse risks | Minimize location precision, obtain consent, record provenance, honor provider terms, set retention and deletion rules |
| Low | Production posture is supported by docs but not a live security assessment | Run dependency scan, secret scan, headers/cookie inspection and authorization tests on staging before release |

Never expose JWTs, reset tokens, supplier private email, database errors or proxy secrets in browser bundles/logs/URLs. Keep production and demo credentials separate. Rate-limit account recovery and public writes. Use least-privilege database credentials, managed backups and tested restoration. Treat admin CSV exports as sensitive.

## 5. Token and operating-cost efficiency

“Consume fewer tokens” can mean AI-assistant development tokens or application/API/cloud usage. For this product, there is no AI model to optimize. To reduce AI coding tokens:

1. Keep this PRD, flow, technical plan and a short current-state memory as the source of truth.
2. Give coding tasks one route/feature, acceptance checks and explicit non-goals; avoid pasting the entire project each time.
3. Ask the assistant to inspect only named files and report concise diffs; reuse shared API, UI and validation helpers.
4. Do not add AI calls for price comparison: SQL filters and deterministic formulas are cheaper, auditable and better suited to exact totals.

To reduce app/API/database usage:

- Debounce search; request only selected city/material and paginate results.
- Fetch metadata once per session and cache stable catalogue/location data; do not cache volatile prices past the promised freshness.
- Use SSE while a comparison page is open, with bounded connections and reconnect backoff; avoid aggressive polling in every browser tab.
- Query only required columns, index observed filters, cap result sizes, and inspect query plans before adding infrastructure.
- Do not scrape on every page view. If permitted collection is later added, schedule modest batches, cache results and honor provider limits.
- Measure database rows, egress, server wake-ups, SSE connections and error rates; set alerts before increasing scope.

## 6. Minimal-change roadmap

### Phase A — data truth and geography

Define the first supported states/cities/areas and their authoritative source. Add state migration/API metadata, relational validation, selector flow, empty coverage state, and provenance field/labels. Keep visual components and palette.

### Phase B — homepage and experience

Update hero copy, location strip, coverage/last-updated explanation, sample-data warning, and no-coverage state. Preserve current card patterns. Verify keyboard/mobile behavior and every loading/error/empty state.

### Phase C — security/operations gate

Verify frontend security headers, audit writes, job authentication/cleanup, environment configuration, email, database backup/restore, logs and monitoring in staging. Review data-source permissions before connecting a feed or scraper.

### Phase D — validation and rollout

Run backend tests, frontend type/lint checks and browser journeys; manual check for accessibility and mobile; security/dependency checks; deploy staging, smoke test, then public release. Expand geography city-by-city when fresh supplier coverage meets a documented threshold.

## 7. Requirement coverage summary

| Requested planning artifact | Covered here |
|---|---|
| PRD: users, MVP, non-goals, requirements, acceptance, KPIs | `01_PRD.md` |
| FLOW/DESIGN: routes, journeys, UI states, minimal homepage changes | `02_FLOW_AND_DESIGN.md` |
| TECH/SCHEMA/RULES/PHASES: stack, geography model, data source, security, token efficiency, phases | This document |

Existing project `CLAUDE.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/DEPLOYMENT_PLAN.md` and `docs/MEMORY.md` remain detailed references. Reconcile conflicting or stale entries there as implementation advances; this pack does not claim that planned items are complete.
