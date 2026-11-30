# NirmaanRate

Construction material price comparison for Karnataka: verified dealers, landed cost (price + GST + transport), live price updates.

| Folder | What |
|---|---|
| `frontend/` | Next.js 16 website (7 pages from the brief) |
| `backend/` | Express 5 API + PostgreSQL (migrations in `backend/db/migrations`) |
| `docs/` | Brief, plan v3 (PDF), submission note |

## Run it locally (one command)

```powershell
npm run dev
```

Starts PostgreSQL (the project's own cluster in `backend/.pgdata`, port 5433) if it is stopped, applies migrations,
starts the API on :4000 and waits until it is healthy, then starts the website on http://localhost:3000.
Anything already running is reused. Ctrl+C stops what this command started.

First time only: `npm install` in `backend/` and `frontend/`, then `npm run db:reset` in `backend/` to load the sample data.

## Tests

```powershell
npm test
```

Runs the backend tests (Postgres) and the browser journeys (their own API and database). The same checks run on
GitHub for every push (`.github/workflows/ci.yml`).
