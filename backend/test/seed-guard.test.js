// The public demo password must never become a live login: outside development/test the seed refuses to run
// without a private SEED_PASSWORD. Remote or `?host=` overridden URLs and malformed URLs are refused safely
// before opening any database connection or leaking credentials.
const { test } = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const {
  parseDatabaseUrl,
  isLoopbackDatabaseUrl,
  isValidDatabaseUrl,
  assertLoopbackDatabaseUrl,
} = require("../db/seed-guard");

const BACKEND_DIR = path.join(__dirname, "..");

const seed = (extra) => spawnSync(process.execPath, ["db/seed.mts"], {
  cwd: BACKEND_DIR,
  env: { ...process.env, NODE_ENV: "production", DATABASE_URL: "postgres://nobody@127.0.0.1:1/none", SEED_PASSWORD: "", ...extra },
  encoding: "utf8",
});

const reset = (extra) => spawnSync(process.execPath, ["db/migrate.js", "--reset"], {
  cwd: BACKEND_DIR,
  env: { ...process.env, NODE_ENV: "development", DATABASE_URL: "postgres://nobody@127.0.0.1:1/none", ...extra },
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

test("development seed refuses non-loopback ?host= override on a localhost URL", () => {
  const r = seed({
    NODE_ENV: "development",
    DATABASE_URL: "postgres://nirmaan@localhost:5433/nirmaanrate?host=db.example.net",
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Not seeding: remote databases require NODE_ENV=production/);
});

test("seed-guard recognizes loopback hosts and ?host= overrides accurately", () => {
  assert.equal(isLoopbackDatabaseUrl("postgres://nirmaan@localhost:5433/nirmaanrate"), true);
  assert.equal(isLoopbackDatabaseUrl("postgresql://nirmaan@127.0.0.1:5433/nirmaanrate"), true);
  assert.equal(isLoopbackDatabaseUrl("postgres://nirmaan@[::1]:5433/nirmaanrate"), true);
  assert.equal(isLoopbackDatabaseUrl("postgres://nirmaan@localhost:5433/nirmaanrate?host=[::1]"), true);
  assert.equal(isLoopbackDatabaseUrl("postgres://nirmaan@localhost:5433/nirmaanrate?host=db.example.net"), false);
  assert.equal(parseDatabaseUrl("postgres://nirmaan@localhost:5433/nirmaanrate?host=db.example.net")?.host, "db.example.net");
});

for (const [label, badUrl] of [
  ["malformed IPv6 host", "postgres://admin:TopSecretCred99@[::1/app"],
  ["invalid port in authority", "postgres://admin:TopSecretCred99@localhost:badport/app"],
  ["invalid port in query", "postgres://admin:TopSecretCred99@localhost/app?port=5433abc"],
  ["relative non-URL string", "not-a-url-TopSecretCred99"],
  ["wrong scheme", "http://admin:TopSecretCred99@localhost:5433/app"],
  ["empty host without query host", "postgres://admin:TopSecretCred99@/app"],
]) {
  test(`malformed DATABASE_URL (${label}) is rejected without exposing credentials`, () => {
    assert.equal(isValidDatabaseUrl(badUrl), false);
    assert.equal(isLoopbackDatabaseUrl(badUrl), false);
    assert.throws(() => assertLoopbackDatabaseUrl(badUrl), /valid loopback DATABASE_URL/);

    const s = seed({ NODE_ENV: "development", DATABASE_URL: badUrl });
    assert.equal(s.status, 1);
    assert.match(s.stderr, /Not seeding: DATABASE_URL is invalid\./);
    assert.doesNotMatch(`${s.stdout}\n${s.stderr}`, /TopSecretCred99/);

    const m = reset({ DATABASE_URL: badUrl });
    assert.equal(m.status, 1);
    assert.match(m.stderr, /Database reset requires a valid loopback DATABASE_URL\./);
    assert.doesNotMatch(`${m.stdout}\n${m.stderr}`, /TopSecretCred99/);
  });
}

test("migrate --reset refuses non-loopback targets before loading src/db.js or connecting", async () => {
  const probe = spawnSync(
    process.execPath,
    [
      "-e",
      `const assert = require("node:assert");
       const dbPath = require.resolve("./src/db");
       const { migrate } = require("./db/migrate");
       assert.equal(require.cache[dbPath], undefined, "src/db.js must not load when requiring migrate.js");
       migrate({ reset: true }).then(
         () => process.exit(2),
         (err) => {
           assert.match(err.message, /valid loopback DATABASE_URL/);
           assert.equal(require.cache[dbPath], undefined, "src/db.js must not load when reset guard rejects");
           console.log("guard-ok");
         }
       );`,
    ],
    {
      cwd: BACKEND_DIR,
      env: {
        ...process.env,
        NODE_ENV: "development",
        DATABASE_URL: "postgres://admin:TopSecretCred99@localhost:5433/nirmaanrate?host=remote.db.example.net",
      },
      encoding: "utf8",
    },
  );
  assert.equal(probe.status, 0, probe.stderr);
  assert.match(probe.stdout, /guard-ok/);
  assert.doesNotMatch(`${probe.stdout}\n${probe.stderr}`, /TopSecretCred99/);
});
