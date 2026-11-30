const { Pool, types } = require("pg");

// numeric and bigint come back as strings by default; at this scale they fit in a JS number.
types.setTypeParser(1700, parseFloat);
types.setTypeParser(20, (v) => parseInt(v, 10));

const DEV = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
if (!DEV && !process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required outside development/test");
}
const DATABASE_URL = process.env.DATABASE_URL || "postgres://nirmaan@localhost:5433/nirmaanrate";
const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});
pool.on("error", (err) => console.error("pg pool error", err.message));

const query = (text, params) => pool.query(text, params).then((r) => r.rows);
const one = (text, params) => query(text, params).then((r) => r[0] ?? null);

/** Runs fn(client) in a transaction; rolls back on any error. */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, one, tx, DATABASE_URL };
