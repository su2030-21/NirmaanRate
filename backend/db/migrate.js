// Applies db/migrations/*.sql in name order, each exactly once (recorded in schema_migrations with a
// SHA-256 fingerprint). Safe on every deploy: applied files are skipped, so production data is never dropped.
// An applied file that was edited or deleted is refused: put schema changes in a new numbered file.
// `--reset` (development/test only) first drops everything, for a clean local database.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { assertLoopbackDatabaseUrl } = require("./seed-guard");

const DIR = path.join(__dirname, "migrations");
let connectedPool;

function files() {
  return fs.readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort().map((name) => {
    const sql = fs.readFileSync(path.join(DIR, name), "utf8");
    return { name, sql, checksum: crypto.createHash("sha256").update(sql).digest("hex") };
  });
}

/** Compares the migration files with what this database has applied. Read-only. */
async function status(db) {
  const applied = new Map((await db.query("SELECT name, checksum FROM schema_migrations")).rows.map((r) => [r.name, r.checksum]));
  const all = files();
  const names = new Set(all.map((f) => f.name));
  return {
    pending: all.filter((f) => !applied.has(f.name)),
    unrecorded: all.filter((f) => applied.has(f.name) && !applied.get(f.name)), // applied before fingerprints existed
    edited: all.filter((f) => applied.get(f.name) && applied.get(f.name) !== f.checksum).map((f) => f.name),
    missing: [...applied.keys()].filter((n) => !names.has(n)),
  };
}

const tampered = (s) => [
  ...s.edited.map((n) => `${n} was edited after it was applied; put the change in a new migration file instead`),
  ...s.missing.map((n) => `${n} is recorded as applied but the file is gone`),
];

async function migrate({ reset = false } = {}) {
  if (reset && !["development", "test"].includes(process.env.NODE_ENV)) {
    throw new Error("--reset drops all data; it only runs with NODE_ENV=development or test.");
  }
  if (reset) assertLoopbackDatabaseUrl(process.env.DATABASE_URL || "postgres://nirmaan@localhost:5433/nirmaanrate");
  const { pool } = require("../src/db");
  connectedPool = pool;
  const c = await pool.connect();
  try {
    await c.query("SELECT pg_advisory_lock(727001)"); // two deploys starting at once must not both migrate
    if (reset) await c.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await c.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    await c.query("ALTER TABLE schema_migrations ADD COLUMN IF NOT EXISTS checksum text");
    const s = await status(c);
    if (tampered(s).length) throw new Error(tampered(s).join("\n"));
    for (const f of s.unrecorded) await c.query("UPDATE schema_migrations SET checksum = $2 WHERE name = $1", [f.name, f.checksum]);
    for (const f of s.pending) {
      await c.query("BEGIN");
      try {
        await c.query(f.sql);
        await c.query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [f.name, f.checksum]);
        await c.query("COMMIT");
        console.log("applied", f.name);
      } catch (e) {
        await c.query("ROLLBACK");
        throw new Error(`${f.name}: ${e.message}`);
      }
    }
  } finally {
    await c.query("SELECT pg_advisory_unlock(727001)").catch(() => {});
    c.release();
  }
}

/** For the API at start-up: refuse to serve on a schema that is behind, or that differs from the files. */
async function assertMigrated(db) {
  if (!db) db = require("../src/db").pool;
  let s;
  try { s = await status(db); } catch { throw new Error("Database schema is not set up: run npm run db:migrate"); }
  const problems = [
    ...(s.pending.length || s.unrecorded.length ? ["Migrations are not up to date: run npm run db:migrate"] : []),
    ...tampered(s),
  ];
  if (problems.length) throw new Error(problems.join("\n"));
}

module.exports = { migrate, assertMigrated };

if (require.main === module) {
  migrate({ reset: process.argv.includes("--reset") })
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(() => connectedPool?.end());
}
