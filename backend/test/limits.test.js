// Rate limits are off in NODE_ENV=test (api.test.js), so this file runs the app in development mode,
// in its own process (node --test runs each file separately), to prove the login limiter really works.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "development";
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://nirmaan@localhost:5433/nirmaanrate_test";
const app = require("../src/app");
const { pool } = require("../src/db");

let base, server;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://localhost:${server.address().port}/api`;
});
after(async () => { server.close(); await pool.end(); });

const login = (email) => fetch(`${base}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "wrong-pass1" }) });

test("5 failed logins for one email are allowed, the 6th is refused, other emails still get through", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await login("victim@example.com")).status, 401);
  assert.equal((await login(" Victim@Example.com ")).status, 429, "same email in another case/spacing shares the limit");
  assert.equal((await login("someone.else@example.com")).status, 401);
});
