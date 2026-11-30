// The public demo password must never become a live login: outside development/test the seed refuses to run
// without a private SEED_PASSWORD. The check runs before any database connection, so no DB is needed here.
const { test } = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

const seed = (extra) => spawnSync(process.execPath, ["db/seed.mts"], {
  cwd: path.join(__dirname, ".."),
  env: { ...process.env, NODE_ENV: "production", DATABASE_URL: "postgres://nobody@127.0.0.1:1/none", SEED_PASSWORD: "", ...extra },
  encoding: "utf8",
});

for (const [why, pw] of [["missing", ""], ["too short", "short1"], ["the public demo password", "Demo@2026"]]) {
  test(`production seed refuses when SEED_PASSWORD is ${why}`, () => {
    const r = seed({ SEED_PASSWORD: pw });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /Not seeding: .*SEED_PASSWORD/);
  });
}

test("production seed with a private password gets past the guard (then fails only on the fake DB)", () => {
  const r = seed({ SEED_PASSWORD: "a-private-pass-123" });
  assert.doesNotMatch(r.stderr, /Not seeding/);
});
