# NirmaanRate: design system

**Status: frozen.** This document records the shipped design. It does not propose a new one. The palette and dataset stay as they are (owner's decision). Source of truth: `frontend/app/globals.css` and `frontend/components/ui.tsx`.
Checked against **UI/UX Pro Max**: its recommendation for "B2B marketplace, price comparison, data-dense" is the *Data-Dense Dashboard* style, meaning a strong base colour, one amber highlight, tabular numbers, filters and tables over decoration. The current design already follows that structure with its own mandi colours.

## 1. Idea
A **mandi rate board**: the chalkboard at an Indian wholesale market where today's rates are written up. A dark green board for headings, paper "slips" for content, chalk-white text on the board. **Hazard yellow marks one thing only: the best fresh offer.**

## 2. Colour tokens
| Token | Hex | Use |
|---|---|---|
| `board` | `#14201c` | Header, hero, rate-board panels |
| `board-2` | `#1c2b26` | Raised areas on the board |
| `board-line` | `#34463f` | Lines on the board |
| `chalk` | `#f2efe6` | Page background; text on the board |
| `chalk-dim` | `#b8c2bb` | Secondary text on the board |
| `slip` | `#fffdf7` | Cards, forms, tables |
| `ink` | `#0e1a24` | Main text (16:1 on slip) |
| `ink-2` | `#3a4651` | Secondary text (9:1) |
| `line` | `#6b7782` | Input borders |
| `rule` | `#d8d2c4` | Dividers |
| `hazard` | `#ffc700` | **Best offer only**, never decoration |
| `fresh` / `fresh-bg` | `#1e6b3c` / `#e3f0e6` | Price updated within 7 days (6:1) |
| `aging` / `aging-bg` | `#8a5300` / `#f7ecd5` | 8–30 days; warnings (e.g. confirm email) |
| `stale` / `stale-bg` | `#b3261e` / `#f8e3e0` | Older than 30 days (never "Best"); errors |
| `brick` | `#a2401f` | Links, primary actions (6.4:1) |

Rules (UI/UX Pro Max §6):
- Components use tokens only, never raw hex.
- Colour never carries meaning alone: every freshness state has an icon and a word ("Fresh", "Aging", "Stale").
- Text pairs meet 4.5:1.

## 3. Typography
| Role | Font | Notes |
|---|---|---|
| Display (headings, big prices) | Archivo, width axis 118, `-0.01em` | `.font-display` |
| Body | IBM Plex Sans 400–700 | 16 px base, line-height 1.55 |
| Numbers / codes (GSTIN) | IBM Plex Mono | |
| All prices | `.tabular` (tabular figures) | Columns line up; no shift when prices update live |

Fonts load through `next/font` with `display: swap` (no invisible text while fonts load).

## 4. Layout
- **Mobile first** at 375 px; no sideways scroll (an E2E test checks this). Tailwind default breakpoints (`sm` 640, `md` 768, `lg` 1024).
- Content width is capped; the hero is full-bleed (`mx-[calc(50%-50vw)]`).
- Spacing on a 4/8 px rhythm; radius `4px` (`rounded-sm`). The look is flat and printed: no glass or heavy shadows.
- Compare page on phones: a sticky bottom bar with the inquiry action, which doesn't cover the content.

## 5. Components (`components/ui.tsx`)
| Component | Rules |
|---|---|
| `Button` | Variants `primary`, `secondary`, `ghost`, `danger`, `hazard`; `loading` disables the button and sets `aria-busy`; one primary action per screen |
| `Field` + `inputCls` | Visible label, hint below, error below with `aria-describedby`, `*` for required |
| `ErrorSummary` (in `app/login/page.tsx`) | After a failed submit, focus moves to a linked summary; inline errors stay |
| `FreshPill` | Icon + word + colour; "updated X ago" next to it |
| `Skeleton` | Shown while data loads; reserves space (no layout jump) |
| `Toast` | `aria-live="polite"`; auto-dismiss; never steals focus |
| `WakingBanner` | "Waking up the server…" while the free API starts |
| Icons | lucide-react, one stroke style; `aria-hidden` when beside text; icon-only buttons need `aria-label` |

## 6. Page patterns
| Page | Pattern |
|---|---|
| Home | Board hero with "Use my location" (asks only on tap) + "Choose a city instead"; city cards with today's low prices; how it works; trust; dealer call to action |
| Materials | Rate board: search, category chips, filters kept in the URL; each row shows the low price, offer count, 7-day change, freshness |
| Compare | Offer list sorted by landed cost; **Best** in hazard yellow; stale offers dimmed and never "Best"; live-update notice |
| Supplier profile | Facts first (area, GSTIN, hours, phone), then rates, then reviews |
| Login | Tabs Sign in / Register; dealer sign-up in 2 steps with a step label and a Back button; forgot, reset and verify are single cards |
| Dashboard | Buyer: saved dealers, inquiries, counts. Dealer: confirm-email banner, verification banner, listings with update actions. Both end with "Account security" |
| Admin | KPI cards, pending dealers, flagged prices, tables per material and per supplier, CSV download |

## 7. Forms (UI/UX Pro Max §8)
- Labels are always visible; placeholders are never the only label.
- Inputs use semantic types and `autocomplete` (`email`, `tel`, `current-password`, `new-password`), so password managers and paste work.
- Validation runs on the server; messages say the cause and the fix ("Enter the 15-character GSTIN, like 29AAKFS4821L1ZA.").
- Long flows are split into steps (dealer sign-up), with progress shown.
- Destructive actions ("Sign out on all devices") ask for confirmation and use the `danger` style.

## 8. Accessibility checklist (UI/UX Pro Max §1–2)
- [x] 4.5:1 contrast for text; focus ring 2 px `ink` (chalk on the board)
- [x] Keyboard reachable; tab order follows the visual order
- [x] Heading order h1 → h2 without skips; one h1 per page
- [x] Touch targets ≥ 44 px on phones
- [x] Colour plus icon plus text for states
- [x] Live price changes are announced politely; focus never moves
- [x] `prefers-reduced-motion` handled in `globals.css`
- [ ] axe/Lighthouse pass (Phase 4, B6)
- [ ] Kannada labels (Phase 4, B6, needs a native-speaker review)

## 9. Motion
Small and meaningful only: a short highlight when a price updates live on the compare page; skeletons pulse. No decorative animation. `prefers-reduced-motion` turns animation off (`globals.css`).

## 10. Writing
Plain English at a Class 8 reading level. ₹ with Indian grouping (₹1,25,000). Units as contractors say them: "bag", "tonne", "piece". Prices shown "ex-GST" with the GST % beside them.
