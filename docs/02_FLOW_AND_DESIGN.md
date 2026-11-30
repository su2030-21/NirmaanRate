# NirmaanRate — App Flow and Design Guide

**Version:** Review draft 1.0 · **Date:** 29 November 2026 · **Purpose:** Update homepage and location flow while keeping the visual redesign small.

## 1. Design direction to keep

Keep the current mandi rate-board identity: dark green board, warm paper cards, brick action color, amber reserved for the best fresh offer, Archivo display type and IBM Plex Sans/Mono. Keep the flat, compact, mobile-first layout and shared form/button components. Do not replace the palette, rebuild the app shell, or add decorative effects as part of the geography work.

## 2. Page map

| Route | Guest | Buyer | Supplier | Admin |
|---|---|---|---|---|
| `/` Home | Choose location, see coverage and sample/current prices | Same, plus continue to dashboard | Same, dealer onboarding | Same |
| `/login` | Sign in/register/forgot/reset/verify | Account security | Account security | Sign in |
| `/materials` | Search/filter supported location | Same | Same | Same |
| `/compare/[id]` | Compare and view supplier | Save/contact after sign-in | View public listing | View public listing |
| `/suppliers/[id]` | Public profile | Save/inquire/contact | Own or other public profile | Review context |
| `/dashboard` | Redirect/sign in | Saved suppliers and inquiries | Listings and updates | Admin link/summary |
| `/inquiries` | Sign in prompt | Send/read/respond | Read/respond | No default access to message contents unless explicitly needed for support |
| `/admin` | No access | No access | No access | Verify, review, manage and report |

## 3. Main journeys

### Buyer journey

Home, choose India/state/city/area, browse materials, compare offers, open supplier profile or inquiry, sign in when needed, then see confirmation/response in inquiries.

### Supplier journey

Home, dealer registration, email verification, complete business profile, admin verification, add/update material and stock, receive inquiry, then reply with quote.

### Admin journey

Sign in, open dashboard, verify supplier or review flagged quote, confirm consequential action, then see outcome and audit record.

## 4. Location selection behavior

Target hierarchy: **India to State to City to Area**. India is an implicit country selection for MVP, not a country dropdown with a single option. Present state/city/area selectors using existing `Field` styles. The city list is filtered by state; area list by city. Reset dependent selections when a parent changes. Store canonical IDs in API requests and URLs; display human-readable names in the interface.

On initial visit: use the saved city if valid; otherwise ask the user to choose a state/city. Geolocation remains an optional user-triggered shortcut and must not be required. It should only select among supported cities, ask permission after a clear tap, and provide a manual fallback. Never infer a precise area without consent.

For a location without supplier offers, show “We do not have verified prices for this area yet” and a path to request coverage or register as a supplier. Do not show a neighboring city's prices as local without labeling the distance and origin.

## 5. Homepage: small, targeted changes

Retain the board hero, typography, palette and cards. Adjust the content hierarchy:

1. Heading explains the product simply: compare construction material prices from local suppliers.
2. Add a compact location strip: India label, state selector, city selector and optional area selector. On small screens, stack fields.
3. Keep “Use my location” as a secondary explicit action, with privacy-conscious explanation and a manual choice beside it.
4. Show coverage status and “prices updated” context for selected location before showing low-price cards.
5. Add a small trust note explaining that prices come from suppliers, show update times, and transport is estimated.
6. Retain material/category entry points and supplier onboarding CTA.
7. When a location has no live supplier data, show a useful empty state and avoid demo figures that resemble live prices.

This alters homepage content and location controls without changing the overall visual language or site structure.

## 6. UI states to specify for every route

| State | Required behavior |
|---|---|
| Loading | Stable skeletons reserve space; announce progress where helpful |
| Empty | Explain why there is no result and provide a relevant next action |
| Error | Plain language; preserve entered filters; allow retry where safe |
| Unauthorized | Sign-in path; protected content is not returned by API |
| No coverage | Explain supported areas and offer request/register path |
| Stale data | Label as stale; exclude from best offer; show date |
| Demo/sample | Persistent, unmistakable “sample data” label; never imply market freshness |
| Success | Confirm the action and explain what happens next |

## 7. Navigation and URL rules

Filters and location should survive refresh/back where practical. Use canonical query parameters such as state, city, area, material, sort and range. Do not put personal data, tokens or secrets in URLs. Unknown/invalid IDs should result in a clear empty/validation response rather than silently falling back to another locality.

## 8. Accessibility and language

Keep visible labels, logical heading order, keyboard operation, visible focus, text-plus-icon statuses, large touch targets and reduced-motion support. Test location selectors with keyboard and screen reader. Add Kannada or other local-language UI only with a translation map and native-speaker review; do not machine-translate business, GST or safety terms without review.

## 9. Flow checklist before release

- Can a guest browse without an account?
- Does every page handle loading, empty, error and unsupported-location states?
- Does a state change clear city and area; does city change clear area?
- Are filters and location retained on reload/back?
- Is geolocation only requested after a user action, with manual fallback?
- Do the cards distinguish supplier-confirmed, admin-verified, stale and sample data?
- Does mobile layout avoid horizontal scrolling and keep primary actions reachable?
