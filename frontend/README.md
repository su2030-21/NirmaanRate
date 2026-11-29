# NirmaanRate · frontend (Phase 1)

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · zod · lucide-react.

```powershell
npm install
npm run dev      # http://localhost:3000
npm run test:e2e # 8 browser journeys, failing on any page error on their own stack (API :4100 + fresh nirmaanrate_e2e DB, build on :3100)
npm run build
```

## The seven pages (brief p. "Project Guidelines", plan p12)

| Route | Brief page | Who |
|---|---|---|
| `/materials` (also `/`) | Material Listing: rate board, search, category, city, supplier, price range, sort by price / rating / distance | everyone |
| `/compare/[id]` | Price Comparison: landed-cost ladder, lowest highlighted, stale never lowest, live updates | everyone |
| `/suppliers/[id]` | Supplier Profile: verified stamp, rates, contact, ratings, save, inquiry | everyone |
| `/inquiries` | Inquiry Page: list, new inquiry, supplier reply, close, rate after reply | contractor, supplier |
| `/dashboard` | User Dashboard: buyer (saved, inquiries) or supplier (add / edit / confirm / deactivate rates, history, profile) | signed in |
| `/login` | Login + Register tabs (contractor or supplier with GSTIN) | guest |
| `/admin` | Admin Panel: verify / block, flagged prices, analytics + KPIs, users, transport rate, CSV report | admin |

## Data

All data comes from the Express API in `../backend`. `lib/api.ts` calls same-origin `/api/*`, which
`proxy.ts` forwards to `API_URL` (adding the `PROXY_SECRET` header) (default `http://localhost:4000`), so the session cookie stays first-party.
Live prices open an `EventSource` straight on the API (`NEXT_PUBLIC_STREAM_URL`, default `http://localhost:4000`).

Run the API first (`cd ../backend && npm run dev`). Demo accounts are on the login page (password `Demo@2026`);
remove that panel before the public submission.
