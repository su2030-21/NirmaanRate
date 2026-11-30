# NirmaanRate — Product Requirements Document

**Version:** Review draft 1.0 · **Date:** 29 November 2026 · **Status:** For owner review  
**Product:** India construction-material price comparison portal

## 1. Product in one sentence

Help Indian contractors compare current, locally relevant construction-material offers from suppliers, understand estimated landed cost, and contact a supplier without changing the existing mandi rate-board identity.

## 2. Problem and users

Contractors currently call suppliers one by one. Prices, delivery charges, units and freshness vary by supplier and location, making comparison slow and uncertain.

| User | Main need | Current product support |
|---|---|---|
| Contractor / builder | Find a suitable current offer and contact the dealer | Search, comparison, supplier profiles, saved suppliers and inquiries: **Done locally** |
| Supplier / dealer | Publish and update rates, availability and reply to inquiries | Dealer account, listings, updates and inquiry replies: **Done locally** |
| Admin | Verify suppliers, review unusual prices and monitor activity | Admin panel and review actions: **Implemented; verify audit coverage before launch** |
| Guest | Browse offers before registering | Home, materials, compare and supplier pages: **Done locally** |

## 3. Goals and non-goals

### MVP goals

1. Show comparable supplier offers with material specification, unit, ex-GST price, GST, estimated transport, landed total and last-updated time.
2. Support the location hierarchy India to State to City to Area.
3. Make supplier contact and inquiries straightforward.
4. Make data provenance and freshness visible so demo/sample data is not mistaken for a live market quote.
5. Preserve the established colors, typography, compact rate-board layout and existing core routes.

### Explicit non-goals for MVP

- AI price prediction or an AI chat assistant.
- Automatically scraping arbitrary websites or marketplaces.
- Orders, payment processing, logistics booking, native mobile apps.
- Claiming real-time market coverage where no verified feed exists.
- Seeding every Indian locality before supplier coverage and data quality are established.

## 4. Geography and rollout

The UI and API should represent India as the root, but launch coverage must be honest and incremental. India to State to City to Area is the target selector. Only populated locations should be selectable; unsupported locations should explain that coverage is not available yet and offer a supplier onboarding/contact path.

**Current evidence:** the database and app are Karnataka-oriented, with five seeded cities (Mangaluru, Udupi, Bengaluru, Mysuru and Hubballi) and 19 areas. API metadata currently returns cities, localities, materials, suppliers and settings; the inspected route has no states list. State migration and selectors are **planned, not done**.

## 5. Functional requirements and status

| ID | Requirement | Status from inspected project |
|---|---|---|
| P1 | Browse homepage and choose location | **Partial** — homepage exists; current city-first/location flow is Karnataka-focused |
| P2 | Choose India to State to City to Area; changing parent clears child selection | **Planned** — no state migration/API field or full picker flow found |
| P3 | Search/filter materials by text, category, location, supplier, price | **Done locally** — city-based API filters exist |
| P4 | Compare multiple suppliers with price/unit/freshness and landed-cost estimate | **Done locally** — implemented pricing rules; transport is an estimate |
| P5 | Show best offer only among non-stale offers | **Done locally** — stale offers excluded by pricing helper |
| P6 | Buyer registration/login, saved suppliers and inquiries | **Done locally** per current PRD and implementation map |
| P7 | Supplier registration, verification, stock and rate updates, inquiry reply | **Done locally** per current PRD and route map |
| P8 | Admin verifies users/suppliers and reviews flagged prices | **Done locally**; migration for `admin_actions` exists. Confirm all actions write audit rows and failure/rollback behavior before launch |
| P9 | Price source, confidence and timestamp visible | **Partial** — timestamp/freshness exists; expand provenance labels and clearly distinguish demo from supplier-confirmed data |
| P10 | Regular real supplier price updates | **Partial** — supplier updates and live push exist; scheduled demo activity is planned. A live stream only broadcasts changes; it does not create genuine market updates |
| P11 | Public deployment and monitoring | **Missing** — project memory says not deployed; live URL is required by supplied brief |
| P12 | Responsive/mobile usability | **Done in design and E2E checks** per docs; full independent accessibility audit still pending |

## 6. Price and data rules

- Store each quote with supplier, material specification, unit, ex-GST amount, GST percentage, stock, city/area, `price_date`, source type, and review status.
- Preserve price history; never overwrite history in a way that removes the prior quote.
- Normalize comparison to the same specification and unit. Do not compare unlike grades, brands, pack sizes or units as if equivalent.
- Show GST and transport separately. The current transport formula uses straight-line distance adjusted by a road factor; label it **estimated** until validated against route data and local supplier terms.
- Show price age. Existing code marks fresh through 7 days, aging through 30 days, then stale. Keep stale offers out of “Best”.
- Track data provenance: `supplier_entered`, `admin_verified`, `official_reference`, `licensed_feed`, `sample_demo`. A reference index is not a supplier quote.
- Seed data must be visibly marked as sample/demo. Do not describe generated demo movements as real market changes.

## 7. Non-functional requirements

Security: server-side role checks, safe sessions, validated writes, rate limits, scoped data access and production secrets. Accuracy: provenance, timestamps, unit normalization, anomaly review. Performance: indexed location/material filtering, pagination, bounded payloads and caching only where freshness permits. Accessibility: keyboard use, labels, focus, contrast, mobile targets and error/loading/empty states. Reliability: health checks, backups, migration discipline, logs without secrets and an incident path.

## 8. Acceptance criteria for the next release

1. A buyer can select a supported state, city and area; changing state resets city and area, and changing city resets area.
2. Unsupported cities show a clear no-coverage state, not fabricated prices.
3. Offers show comparable units/specs, source label, update time, GST and estimated transport separately.
4. A dealer update creates history and reaches an open comparison view; if no new update arrives, the site does not imply prices are live.
5. Guest, buyer, supplier and admin permissions are tested on server routes.
6. Homepage retains its current design system while explaining nationwide scope and selecting location.
7. A live deployment has working account flows, email, scheduled jobs (if used), monitoring and backups.

## 9. Success measures

Track verified active suppliers by city, active fresh offers by material/location, share of offers with source and unit completeness, time since last supplier update, successful comparison-to-inquiry rate, inquiry response rate, search latency, error rate, and user reports of inaccurate prices. Distinguish demo activity from production data in every metric.

## 10. Ratings and review limits

These are planning ratings based on the inspected code and documentation, not a formal usability study or security penetration test.

| Area | Rating | Reason |
|---|---:|---|
| Frontend | **7/10** | Clear visual system, eight routes including home, mobile-first patterns, URL filters and core journeys. Missing nationwide location flow, several planned homepage refinements, and independently verified accessibility/performance results. |
| Backend | **7/10** | Express/PostgreSQL structure, role checks, input schemas, rate limits, price validation/history and SSE are strong foundations. Nationwide schema/data path, operational monitoring/job behavior, and production deployment remain open; audit logging coverage should be confirmed. |
| Product readiness | **6/10** | Local prototype is substantial, but meaningful supplier coverage, accurate provenance and public deployment are needed for the promised nationwide comparison service. |

## 11. Key open decisions

- Which state/cities/areas are in the first rollout? Recommend a small pilot (current Karnataka cities plus a deliberately selected next market), not nationwide fake coverage.
- Who supplies each quote and what is the verification policy?
- What does “verified supplier” mean operationally, and how often is it rechecked?
- How are transport estimates calculated and disclosed?
- What legal/contractual permissions apply to any external data source? Do not scrape until source terms, robots/access rules, privacy and reuse rights are reviewed.
