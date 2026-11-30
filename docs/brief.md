# Internship brief: Construction Material Price Comparison Portal (as provided)

## Functional requirements
1. User (Contractor/Builder): register/login; search materials; compare prices across suppliers; view supplier details; save/bookmark preferred suppliers.
2. Material listing: list materials (cement, steel, bricks, etc.); price per unit (bag, ton, piece); location-based pricing; prices updated periodically.
3. Supplier: register/login; add material listings; update pricing and stock availability; manage product catalogue; respond to user inquiries.
4. Price comparison: compare prices from multiple suppliers; highlight lowest price; sort by price, rating, or location; show last-updated timestamps.
5. Search & filter: search by material name; filter by location, price range, supplier; sort by cost or proximity.
6. Admin: manage users and suppliers; verify supplier authenticity; monitor price updates; generate analytics and reports.

## Non-functional
Secure authentication; fast, responsive UI; mobile-friendly; accurate data; scalable; low latency for search and comparison.

## Stack (suggested)
React.js frontend (the plan uses Next.js), Node/Express backend, MongoDB/PostgreSQL, deploy on AWS/Render/Vercel.

## Guidelines
- 6-8 interconnected pages: Login, User Dashboard, Material Listing, Price Comparison, Supplier Profile, Inquiry Page, Admin Panel.
- Price comparison and supplier listing must work properly.
- Realistic material pricing data, no placeholders.
- Proper validation and secure authentication.
- Fully tested before submission; only a live deployed link is accepted.

## KPIs
Registered suppliers, materials listed, comparisons made, user engagement rate, supplier update frequency.

Out of Phase 1 scope: ordering/payments, delivery, AI price prediction, mobile app.
