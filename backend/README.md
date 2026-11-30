# NirmaanRate · API (Phase 1)

Express 5 (CommonJS) · PostgreSQL 16+ · node-postgres with plain SQL · zod · helmet · bcryptjs · JWT cookie · SSE.

```powershell
npm install
npm run db:migrate # apply new db/migrations/*.sql only; safe on every deploy
npm run db:reset   # dev/test only: drop everything, migrate, load sample data
npm run dev        # http://localhost:4000/api/health
npm test           # 25 tests (API, rules, migrations, rate limits, live stream) on the nirmaanrate_test database
```

E2E tests (frontend `npm run test:e2e`) need one more empty database, created once:
`createdb -h localhost -p 5433 -U nirmaan nirmaanrate_e2e`.

Local Postgres used during development: a project-local cluster in `.pgdata` on port 5433
(`pg_ctl -D .pgdata -o "-p 5433" start`), databases `nirmaanrate` and `nirmaanrate_test`.

## Layout

| File | Owns |
|---|---|
| `db/migrations/*.sql` | Schema, applied once each in order (`001_init.sql`: 12 tables, 3 views, insert-only guard on `prices`, outbox trigger + `NOTIFY`). Change the schema with a new numbered file, never by editing an applied one |
| `db/seed-data.mts`, `db/seed.mts` | Realistic sample data (16 materials, 16 dealers, ~2,700 dated quotes) |
| `src/pricing.js` | Pure rules: landed cost, freshness, 30% jump, best offer |
| `src/routes/*.js` | Endpoints from the plan's API catalogue (p21), all `{ data }` / `{ error, message, fields }` |
| `src/stream.js` | `GET /api/stream?city=&material=`: SSE with heartbeat, Last-Event-ID replay, caps |
| `src/auth.js` | httpOnly JWT cookie, role checks, constant-time-ish login |

## Production (Render)

Set `NODE_ENV=production`, `JWT_SECRET` (32+ chars), `PROXY_SECRET` (32+ chars, same value on Vercel), `FRONTEND_ORIGIN` (Vercel URL), `DATABASE_URL`.
The server refuses to start without them, and refuses to start while a migration is pending or was edited (start command: `npm run db:migrate && npm start`). On Vercel set `API_URL` and `NEXT_PUBLIC_STREAM_URL` to the Render URL.
