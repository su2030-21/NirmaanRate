// API tests against a real Postgres (nirmaanrate_test), reset and seeded before the run.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const env = {
  ...process.env,
  NODE_ENV: "test",
  DATABASE_URL: process.env.TEST_DATABASE_URL || "postgres://nirmaan@localhost:5433/nirmaanrate_test",
  FRONTEND_ORIGIN: "http://localhost:3000",
};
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
  await stream.listen();
});
after(async () => { stream.stop(); server.close(); await pool.end(); });

const PW = "Demo@2026";
/** A tiny client that keeps its own session cookie. */
function client() {
  let cookie = "";
  return async (method, url, body, headers = {}) => {
    const r = await fetch(base + url, { method, headers: { "content-type": "application/json", cookie, ...headers }, body: body && JSON.stringify(body) });
    const sc = r.headers.get("set-cookie");
    if (sc) cookie = sc.split(";")[0];
    return { status: r.status, body: await r.json().catch(() => null) };
  };
}
async function as(email, password = PW) {
  const c = client();
  const r = await c("POST", "/auth/login", { email, password });
  assert.equal(r.status, 200, `login ${email}`);
  return c;
}
const CONTRACTOR = "ravi.kumar@demo.nirmaanrate.in";
const DURGA = "durga.cement@demo.nirmaanrate.in"; // supplier 1, Mangaluru
const KARAVALI = "karavali@demo.nirmaanrate.in"; // supplier 4
const ADMIN = "admin@demo.nirmaanrate.in";
const compare = (c, q) => c("GET", `/materials/1/compare?city=1&qty=100${q ?? ""}`);

test("login: same answer for wrong password and unknown email", async () => {
  const c = client();
  const a = await c("POST", "/auth/login", { email: CONTRACTOR, password: "wrong-pass1" });
  const b = await c("POST", "/auth/login", { email: "nobody@example.com", password: "wrong-pass1" });
  assert.equal(a.status, 401);
  assert.deepEqual(a.body, b.body);
  assert.equal((await c("GET", "/auth/me")).body.data, null);
});

test("register: validation, duplicate email, no self-registered admins", async () => {
  const c = client();
  assert.equal((await c("POST", "/auth/register", { role: "admin", name: "Eve", email: "eve@x.in", password: "abcd1234", cityId: 1 })).status, 400);
  const dup = await c("POST", "/auth/register", { role: "contractor", name: "Ravi", email: CONTRACTOR, password: "abcd1234", cityId: 1 });
  assert.equal(dup.status, 400);
  assert.ok(dup.body.fields.email);
  const bad = await c("POST", "/auth/register", { role: "supplier", name: "Raj", email: "raj@x.in", password: "abcd1234", cityId: 1 });
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ["businessName", "gstin", "localityId", "phone"]);
  const ok = await c("POST", "/auth/register", { role: "supplier", name: "Raj Shetty", email: "raj@x.in", password: "abcd1234", cityId: 1, localityId: 2, phone: "98450 12345", businessName: "Raj Traders", gstin: "29AAAAA1111A1ZB" });
  assert.equal(ok.status, 201);
  assert.ok(ok.body.data.supplierId);
  // A new supplier is hidden from buyers until verified.
  assert.equal((await client()("GET", `/suppliers/${ok.body.data.supplierId}`)).status, 404);
});

test("roles: guests and wrong roles are refused", async () => {
  assert.equal((await client()("POST", "/saved/1")).status, 401);
  const sup = await as(DURGA);
  assert.equal((await sup("POST", "/saved/1")).status, 403);
  assert.equal((await sup("GET", "/admin/overview")).status, 403);
});

test("origin check blocks cross-site writes", async () => {
  const r = await client()("POST", "/auth/login", { email: CONTRACTOR, password: PW }, { origin: "https://evil.example" });
  assert.equal(r.status, 403);
});

test("compare: stale offer is never lowest; filters apply to offers", async () => {
  const c = client();
  const r = (await compare(c)).body.data;
  const stale = r.offers.find((o) => o.fresh.state === "stale");
  assert.ok(stale, "seed has a stale cheaper offer");
  assert.ok(stale.price < r.offers.find((o) => o.supplier.id === r.bestId).price);
  assert.notEqual(r.bestId, stale.supplier.id);
  const ranged = (await compare(c, `&min=${stale.price + 1}`)).body.data;
  assert.ok(ranged.offers.every((o) => o.price > stale.price));
  assert.equal(ranged.filteredOut, 1);
  const one1 = (await compare(c, "&supplier=4")).body.data;
  assert.deepEqual(one1.offers.map((o) => o.supplier.id), [4]);
  const o = r.offers[0];
  assert.equal(o.total, Math.round((o.subtotal + o.gst + o.transport) * 100) / 100);
});

test("price entry: range check, >30% jump held, confirm refused, baseline is last APPROVED price", async () => {
  const sup = await as(DURGA);
  assert.equal((await sup("POST", "/supplier/prices", { materialId: 1, price: 5, stock: "in_stock" })).status, 400);
  const before = (await compare(client())).body.data.offers.find((o) => o.supplier.id === 1).price;
  const held = await sup("POST", "/supplier/prices", { materialId: 1, price: Math.round(before * 1.5), stock: "in_stock" });
  assert.equal(held.body.data.status, "flagged");
  assert.equal((await compare(client())).body.data.offers.find((o) => o.supplier.id === 1).price, before, "buyers keep seeing the approved price");
  assert.equal((await sup("POST", "/supplier/prices/1/unchanged")).status, 409);
  // A second high quote is compared with the approved price, not the held one, so it is held too.
  const again = await sup("POST", "/supplier/prices", { materialId: 1, price: Math.round(before * 1.45), stock: "in_stock" });
  assert.equal(again.body.data.status, "flagged");
  const small = await sup("POST", "/supplier/prices", { materialId: 1, price: before + 4, stock: "limited" });
  assert.equal(small.body.data.status, "live");
});

test("a deactivated listing stays hidden when a new price is posted", async () => {
  const sup = await as(DURGA);
  await sup("PUT", "/supplier/prices/6/active", { active: false });
  const cur = (await one("SELECT price FROM current_prices WHERE supplier_id = 1 AND material_id = 6")).price;
  assert.equal((await sup("POST", "/supplier/prices", { materialId: 6, price: cur, stock: "in_stock" })).body.data.status, "inactive");
  const r = (await client()("GET", "/materials/6/compare?city=1&qty=1000")).body.data;
  assert.ok(!r.offers.some((o) => o.supplier.id === 1));
  await sup("PUT", "/supplier/prices/6/active", { active: true });
});

test("concurrent quotes are serialised: both big jumps get held", async () => {
  const sup = await as(KARAVALI);
  const base0 = (await one("SELECT price FROM current_prices WHERE supplier_id = 4 AND material_id = 2")).price;
  const [a, b] = await Promise.all([
    sup("POST", "/supplier/prices", { materialId: 2, price: Math.round(base0 * 1.6), stock: "in_stock" }),
    sup("POST", "/supplier/prices", { materialId: 2, price: Math.round(base0 * 1.7), stock: "in_stock" }),
  ]);
  assert.deepEqual([a.body.data.status, b.body.data.status], ["flagged", "flagged"]);
});

test("admin approves a held price and verifies a supplier; both go live", async () => {
  const admin = await as(ADMIN);
  const ov = (await admin("GET", "/admin/overview")).body.data;
  assert.ok(ov.flagged.length >= 2 && ov.pending.length >= 1);
  assert.ok(ov.kpis.registeredSuppliers >= 16 && ov.kpis.materialsListed === 16);
  const pai = ov.pending.find((s) => s.name === "Pai Hardware & Cement");
  assert.ok(!(await compare(client())).body.data.offers.some((o) => o.supplier.id === pai.id));
  assert.equal((await admin("POST", `/admin/suppliers/${pai.id}/verify`, { verified: true })).status, 200);
  assert.ok((await compare(client())).body.data.offers.some((o) => o.supplier.id === pai.id));
  const f = ov.flagged.find((x) => x.supplier === "Karavali Building Materials" && x.material.slug === "riversand");
  const r = await admin("POST", `/admin/prices/${f.price.id}/review`, { approve: true });
  assert.equal(r.body.data.current, true);
  assert.equal((await admin("POST", `/admin/prices/${f.price.id}/review`, { approve: true })).status, 404);
  // Audit log: each change leaves one row naming the admin; a refused repeat (404) leaves none; rows can't be erased.
  const logged = (action, target) => one("SELECT count(*)::int AS n, min(admin_id) AS by FROM admin_actions WHERE action = $1 AND target_id = $2", [action, target]);
  assert.equal((await logged("verify_supplier", pai.id)).n, 1);
  const approved = await logged("approve_price", f.price.id);
  assert.equal(approved.n, 1, "the second, refused review adds no row");
  assert.equal(approved.by, (await one("SELECT id FROM users WHERE email = $1", [ADMIN])).id);
  await assert.rejects(pool.query("DELETE FROM admin_actions"), /insert-only/);
  assert.equal((await admin("POST", "/admin/suppliers/1/verify", { verified: "yes" })).status, 400, "booleans must be explicit");
  const csv = await fetch(`${base}/admin/report.csv`, { headers: { cookie: "" } });
  assert.equal(csv.status, 401);
});

test("cleanup deletes expired links and week-old live events, and keeps fresh ones", async () => {
  const { cleanup } = require("../src/cleanup");
  const uid = (await one("SELECT id FROM users ORDER BY id LIMIT 1")).id;
  await pool.query(`INSERT INTO auth_tokens (token_hash, user_id, purpose, expires_at) VALUES
    ('cleanup-old', $1, 'reset', now() - interval '1 minute'), ('cleanup-new', $1, 'reset', now() + interval '30 minutes')`, [uid]);
  const ev = await one(`INSERT INTO price_events (supplier_id, material_id, city_id, created_at)
    SELECT supplier_id, material_id, 1, now() - interval '8 days' FROM prices LIMIT 1 RETURNING id`);
  const r = await cleanup();
  assert.ok(r.tokens >= 1 && r.events >= 1);
  assert.equal(await one("SELECT 1 AS x FROM auth_tokens WHERE token_hash = 'cleanup-old'"), null);
  assert.ok(await one("SELECT 1 AS x FROM auth_tokens WHERE token_hash = 'cleanup-new'"), "an unexpired link survives");
  assert.equal(await one("SELECT 1 AS x FROM price_events WHERE id = $1", [ev.id]), null);
});

test("inquiries: ownership, reply, rating only after reply and only once", async () => {
  const buyer = await as(CONTRACTOR);
  const created = await buyer("POST", "/inquiries", { supplierId: 1, materialId: 1, quantity: 50, localityId: 2, note: "Test" });
  assert.equal(created.status, 201);
  const iid = created.body.data.id;
  assert.ok((await buyer("GET", "/inquiries")).body.data.some((i) => i.id === iid), "a buyer can list their own inquiries");
  assert.equal((await buyer("GET", "/me/dashboard")).status, 200);
  const other = await as(KARAVALI);
  assert.equal((await other("POST", `/inquiries/${iid}/reply`, { reply: "Not mine to answer" })).status, 404);
  const huge = await (await as(DURGA))("POST", `/inquiries/${iid}/reply`, { reply: "Typo in the price", quotedPrice: 1e9 });
  assert.equal(huge.status, 400, "an overflowing quote is a field error, not a 500");
  assert.ok(huge.body.fields.quotedPrice);
  const sup = await as(DURGA);
  assert.ok((await sup("GET", "/inquiries")).body.data.some((i) => i.id === iid && i.buyerPhone));
  assert.equal((await sup("POST", `/inquiries/${iid}/reply`, { reply: "Rs 340 ex-GST, delivery tomorrow", quotedPrice: 340 })).status, 200);
  const fresh = client();
  await fresh("POST", "/auth/register", { role: "contractor", name: "New Buyer", email: "nb@x.in", password: "abcd1234", cityId: 1 });
  assert.equal((await fresh("POST", "/reviews", { supplierId: 1, stars: 5 })).status, 403, "no inquiry, no rating");
  // Ravi already rated? The seed gives Ravi none, so the first rating works and the second conflicts.
  assert.equal((await buyer("POST", "/reviews", { supplierId: 1, stars: 4, comment: "ok" })).status, 201);
  assert.equal((await buyer("POST", "/reviews", { supplierId: 1, stars: 5 })).status, 409);
});

test("closing an unanswered inquiry does not unlock a rating; one open inquiry per listing", async () => {
  const c = client();
  await c("POST", "/auth/register", { role: "contractor", name: "Closer", email: "closer@x.in", password: "abcd1234", cityId: 1 });
  const { body } = await c("POST", "/inquiries", { supplierId: 3, materialId: 8, quantity: 6, localityId: null, note: "" });
  assert.equal((await c("POST", "/inquiries", { supplierId: 3, materialId: 8, quantity: 9, localityId: null, note: "" })).status, 409);
  await c("POST", `/inquiries/${body.data.id}/close`);
  assert.equal((await c("POST", "/reviews", { supplierId: 3, stars: 1 })).status, 403);
});

test("public supplier profile hides login email and internal ids", async () => {
  const { supplier, reviews } = (await client()("GET", "/suppliers/1")).body.data;
  assert.equal(supplier.email, undefined);
  assert.equal(supplier.userId, undefined);
  assert.equal(supplier.verifiedBy, undefined);
  assert.equal(reviews[0].userId, undefined);
});

test("blocked user is signed out and cannot sign in", async () => {
  const buyer = await as("anitha.rao@demo.nirmaanrate.in");
  const admin = await as(ADMIN);
  const u = await one("SELECT id FROM users WHERE email = 'anitha.rao@demo.nirmaanrate.in'");
  await admin("POST", `/admin/users/${u.id}/block`, { blocked: true });
  assert.equal((await buyer("GET", "/auth/me")).body.data, null);
  assert.equal((await client()("POST", "/auth/login", { email: "anitha.rao@demo.nirmaanrate.in", password: PW })).status, 403);
});

test("materials board: lowest rate skips stale quotes and price sort is ascending", async () => {
  const rows = (await client()("GET", "/materials?city=1&sort=price")).body.data;
  assert.equal(rows.length, 16);
  const opc = rows.find((r) => r.material.slug === "opc53");
  assert.ok(opc.staleCount >= 1 && opc.low.fresh.state !== "stale");
  const prices = rows.filter((r) => r.low).map((r) => r.low.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test("admin's transport rate changes the landed cost", async () => {
  const admin = await as(ADMIN);
  const before = (await compare(client())).body.data.offers[0];
  assert.equal((await admin("PUT", "/admin/settings", { transportRatePerTonneKm: 24 })).status, 200);
  const after = (await compare(client())).body.data.offers.find((o) => o.supplier.id === before.supplier.id);
  assert.ok(Math.abs(after.transport - before.transport * 2) <= 1, `${before.transport} -> ${after.transport}`);
  await admin("PUT", "/admin/settings", { transportRatePerTonneKm: 12 });
});

test("live connections are capped per IP", async () => {
  const open = [];
  for (let i = 0; i < 20; i++) {
    const ac = new AbortController();
    const r = await fetch(`${base}/stream?city=1`, { signal: ac.signal });
    assert.equal(r.status, 200);
    open.push(ac);
  }
  assert.equal((await fetch(`${base}/stream?city=1`)).status, 429);
  open.forEach((ac) => ac.abort());
  // Slots come back when the server sees each "close"; wait for that, not a fixed time.
  let status = 0;
  for (let i = 0; i < 40 && status !== 200; i++) {
    const again = new AbortController();
    status = (await fetch(`${base}/stream?city=1`, { signal: again.signal })).status;
    again.abort();
    if (status !== 200) await new Promise((r) => setTimeout(r, 50));
  }
  assert.equal(status, 200, "slots are released");
});

test("migrating again changes nothing and keeps the data (safe on every deploy)", async () => {
  const before = (await one("SELECT count(*)::int AS n FROM users")).n;
  execFileSync(process.execPath, ["db/migrate.js"], { cwd: root, env, stdio: "ignore" });
  assert.equal((await one("SELECT count(*)::int AS n FROM users")).n, before);
  const files = require("node:fs").readdirSync(path.join(root, "db", "migrations")).filter((f) => f.endsWith(".sql")).sort();
  assert.deepEqual((await pool.query("SELECT name FROM schema_migrations ORDER BY name")).rows.map((r) => r.name), files);
  const prod = { ...env, NODE_ENV: "production" };
  assert.throws(() => execFileSync(process.execPath, ["db/migrate.js", "--reset"], { cwd: root, env: prod, stdio: "ignore" }), "reset refused outside dev/test");
  assert.equal((await one("SELECT count(*)::int AS n FROM users")).n, before);
});

test("an edited or pending migration stops the API from starting", async () => {
  const { assertMigrated } = require("../db/migrate");
  await assertMigrated(); // up to date
  const { checksum } = await one("SELECT checksum FROM schema_migrations WHERE name = '001_init.sql'");
  await pool.query("UPDATE schema_migrations SET checksum = 'tampered' WHERE name = '001_init.sql'");
  await assert.rejects(assertMigrated(), /001_init\.sql was edited/);
  assert.throws(() => execFileSync(process.execPath, ["db/migrate.js"], { cwd: root, env, stdio: "ignore" }), "migrate refuses too");
  await pool.query("UPDATE schema_migrations SET checksum = $1 WHERE name = '001_init.sql'", [checksum]);
  await pool.query("DELETE FROM schema_migrations WHERE name = '002_default_settings.sql'");
  await assert.rejects(assertMigrated(), /not up to date/);
  execFileSync(process.execPath, ["db/migrate.js"], { cwd: root, env, stdio: "ignore" }); // 002 is safe to re-apply
  await assertMigrated();
});

const { outbox } = require("../src/mail");
const linkToken = (to) => outbox.filter((m) => m.to === to).at(-1)?.text.match(/token=([\w-]+)/)?.[1];

test("forgot password: same answer for unknown emails; reset ends old logins; links work once", async () => {
  const c = client();
  const before = outbox.length;
  assert.equal((await c("POST", "/auth/forgot", { email: "nobody@example.com" })).status, 200);
  assert.equal(outbox.length, before, "no email for an unknown address");

  const email = "kiran.reset@x.in";
  await client()("POST", "/auth/register", { role: "contractor", name: "Kiran Reset", email, password: "oldpass11", cityId: 1 });
  const phone = await as(email, "oldpass11"); // an existing login on another device
  assert.equal((await c("POST", "/auth/forgot", { email })).status, 200);
  const token = linkToken(email);
  assert.ok(token, "reset link emailed");
  assert.equal((await c("POST", "/auth/reset", { token, password: "short" })).status, 400, "weak password refused");
  assert.equal((await c("POST", "/auth/reset", { token, password: "newpass22" })).status, 200);
  assert.equal((await c("POST", "/auth/reset", { token, password: "another33" })).status, 400, "a link works only once");
  assert.equal((await phone("GET", "/auth/me")).body.data, null, "old login ended");
  assert.equal((await client()("POST", "/auth/login", { email, password: "oldpass11" })).status, 401);
  assert.equal((await client()("POST", "/auth/login", { email, password: "newpass22" })).status, 200);
});

test("a new dealer must confirm their email before posting prices", async () => {
  const email = "new.dealer@x.in";
  const d = client();
  const reg = await d("POST", "/auth/register", { role: "supplier", name: "New Dealer", email, password: "abcd1234", cityId: 1, localityId: 3, phone: "98450 11111", businessName: "New Dealer Traders", gstin: "29AAAAA2222A1ZC" });
  assert.equal(reg.body.data.emailVerified, false);
  assert.equal((await d("POST", "/supplier/prices", { materialId: 1, price: 350, stock: "in_stock" })).status, 403);
  assert.equal((await d("POST", "/auth/verify", { token: linkToken(email) })).status, 200);
  assert.equal((await d("POST", "/supplier/prices", { materialId: 1, price: 350, stock: "in_stock" })).status, 201);
});

test("log out everywhere ends every login of that account", async () => {
  const laptop = await as(CONTRACTOR);
  const phone = await as(CONTRACTOR);
  assert.equal((await laptop("POST", "/auth/logout-all")).status, 200);
  assert.equal((await phone("GET", "/auth/me")).body.data, null);
  assert.equal((await laptop("GET", "/auth/me")).body.data, null);
  assert.ok((await as(CONTRACTOR)), "can sign in again");
});

test("price history is insert-only", async () => {
  await assert.rejects(pool.query("UPDATE prices SET price = 1 WHERE id = 1"), /insert-only/);
  await assert.rejects(pool.query("DELETE FROM prices WHERE id = 1"), /insert-only/);
});

test("live stream delivers a supplier's new price, and replays it after reconnect", async () => {
  const ac = new AbortController();
  const res = await fetch(`${base}/stream?material=5&city=1`, { signal: ac.signal });
  assert.match(res.headers.get("content-type"), /^text\/event-stream/);
  const reader = res.body.getReader();
  const got = (async () => {
    let buf = "";
    for (;;) {
      const { value } = await reader.read();
      buf += new TextDecoder().decode(value);
      const m = buf.match(/id: (\d+)\ndata: (.+)\n/);
      if (m) return { id: Number(m[1]), data: JSON.parse(m[2]) };
    }
  })();
  const sup = await as(DURGA);
  await sup("POST", "/supplier/prices/5/unchanged");
  const ev = await Promise.race([got, new Promise((_, rej) => setTimeout(() => rej(new Error("no event in 5s")), 5000))]);
  assert.deepEqual([ev.data.type, ev.data.materialId, ev.data.cityId, ev.data.supplierId], ["price", 5, 1, 1]);
  ac.abort();

  const replay = await fetch(`${base}/stream?material=5&city=1`, { headers: { "last-event-id": String(ev.id - 1) } });
  const r2 = replay.body.getReader();
  let text = "";
  while (!text.includes(`id: ${ev.id}`)) text += new TextDecoder().decode((await r2.read()).value);
  await r2.cancel();
});
