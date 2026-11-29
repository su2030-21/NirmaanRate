const app = require("./app");
const stream = require("./stream");
const { pool } = require("./db");
const { assertMigrated } = require("../db/migrate");
const { cleanup } = require("./cleanup");

const port = Number(process.env.PORT || 4000);
let server;

// Serving on a schema that is behind (or differs from the migration files) causes confusing 500s later.
assertMigrated().then(() => {
  server = app.listen(port, () => console.log(`NirmaanRate API on http://localhost:${port}`));
  stream.listen();
  // On every start (the free host sleeps and wakes often) and once a day while awake.
  const tidy = () => cleanup().catch((e) => console.error("cleanup failed:", e.message));
  tidy();
  setInterval(tidy, 24 * 3_600_000).unref();
}, (e) => {
  console.error(`Not starting: ${e.message}`);
  pool.end().finally(() => process.exit(1));
});

function shutdown() {
  stream.stop();
  if (!server) return process.exit(0);
  server.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
