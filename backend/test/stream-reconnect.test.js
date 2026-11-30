// The "event lost after reconnect" case needs the first-deploy state: a freshly seeded database whose event
// outbox is empty. node --test runs each file in its own process, so this file sets that state up itself.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const env = { ...process.env, NODE_ENV: "test", DATABASE_URL: process.env.TEST_DATABASE_URL || "postgres://nirmaan@localhost:5433/nirmaanrate_test" };
Object.assign(process.env, env);
const root = path.join(__dirname, "..");
execFileSync(process.execPath, ["db/migrate.js", "--reset"], { cwd: root, env, stdio: "ignore" });
execFileSync(process.execPath, ["db/seed.mts"], { cwd: root, env, stdio: "ignore" });

const app = require("../src/app");
const stream = require("../src/stream");
const { pool, one } = require("../src/db");

let base, server;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://localhost:${server.address().port}/api`;
  await stream.listen(); // resolves once the listener is set up: no guessing with sleeps
});
after(async () => { stream.stop(); server.close(); await pool.end(); });

const DURGA = "durga.cement@demo.nirmaanrate.in";
async function as(email) {
  const r = await fetch(`${base}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "Demo@2026" }) });
  const cookie = r.headers.get("set-cookie").split(";")[0];
  return (method, url) => fetch(base + url, { method, headers: { cookie } });
}

test("events written while the listener reconnects still reach open pages, even on an empty outbox", async () => {
  assert.equal((await one("SELECT count(*)::int AS n FROM price_events")).n, 0);
  const ac = new AbortController();
  const reader = (await fetch(`${base}/stream?material=4&city=1`, { signal: ac.signal })).body.getReader();
  const got = (async () => {
    let buf = "";
    for (;;) {
      buf += new TextDecoder().decode((await reader.read()).value);
      const m = buf.match(/data: (\{.+\})\n/);
      if (m) return JSON.parse(m[1]);
    }
  })();
  // current_database(): other apps on the same server (e.g. the dev API) also LISTEN; don't kill theirs.
  const { pid } = await one("SELECT pid FROM pg_stat_activity WHERE query = 'LISTEN price_events' AND datname = current_database()");
  assert.equal((await one("SELECT pg_terminate_backend($1) AS ok", [pid])).ok, true); // listener drops; it retries after 1 s
  await (await as(DURGA))("POST", "/supplier/prices/4/unchanged"); // NOTIFY now goes nowhere
  const ev = await Promise.race([got, new Promise((_, rej) => setTimeout(() => rej(new Error("event lost")), 6000))]);
  assert.deepEqual([ev.materialId, ev.cityId], [4, 1]);
  ac.abort();
});
