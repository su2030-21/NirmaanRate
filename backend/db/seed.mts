// Loads the realistic sample data (seed-data.mts) into an empty schema. Run: npm run db:reset
import pg from "pg";
import bcrypt from "bcryptjs";
import { buildSeed, DEMO_PASSWORD } from "./seed-data.mts";
import guard from "./seed-guard.js";

const { parseDatabaseUrl, isLoopbackHost } = guard;

// DEMO_PASSWORD is public (repo, login page in dev), so outside development/test every seeded login,
// including the admin, must use a private SEED_PASSWORD. Same dev rule as src/auth.js.
const DEV = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
const password = DEV ? DEMO_PASSWORD : process.env.SEED_PASSWORD ?? "";
if (!DEV && (password.length < 12 || password === DEMO_PASSWORD)) {
  console.error("Not seeding: outside development/test, set SEED_PASSWORD (12+ characters, not the public demo password).");
  process.exit(1);
}

const url = process.env.DATABASE_URL || "postgres://nirmaan@localhost:5433/nirmaanrate";
const dbConfig = parseDatabaseUrl(url);
if (!dbConfig) {
  console.error("Not seeding: DATABASE_URL is invalid.");
  process.exit(1);
}
if (!isLoopbackHost(dbConfig.host) && (process.env.NODE_ENV !== "production" || password.length < 12 || password === DEMO_PASSWORD)) {
  console.error("Not seeding: remote databases require NODE_ENV=production and a private SEED_PASSWORD (12+ characters, not the public demo password).");
  process.exit(1);
}
const client = new pg.Client(dbConfig);
await client.connect();

const { rows: [{ n }] } = await client.query("SELECT count(*)::int AS n FROM users");
if (n > 0) { console.error("Database already has users. Run npm run db:reset to start from an empty schema."); process.exit(1); }

const d = buildSeed();
const hash = await bcrypt.hash(password, 10);

async function insert(table: string, cols: string[], rows: unknown[][]) {
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const values = chunk.map((r, j) => `(${r.map((_, k) => `$${j * cols.length + k + 1}`).join(", ")})`).join(", ");
    await client.query(`INSERT INTO ${table} (${cols.join(", ")}) VALUES ${values}`, chunk.flat());
  }
}

try {
  await client.query("BEGIN");
  // Historic seed rows are not live news; skip the outbox trigger while loading them.
  await client.query("ALTER TABLE prices DISABLE TRIGGER prices_notify_ins");
  await insert("cities", ["id", "name", "lat", "lng"], d.cities.map((c) => [c.id, c.name, c.lat, c.lng]));
  await insert("localities", ["id", "city_id", "name", "lat", "lng"], d.localities.map((l) => [l.id, l.cityId, l.name, l.lat, l.lng]));
  await insert("materials", ["id", "slug", "name", "spec", "category", "unit", "gst_percent", "unit_weight_kg", "min_plausible", "max_plausible"],
    d.materials.map((m) => [m.id, m.slug, m.name, m.spec, m.category, m.unit, m.gstPercent, m.unitWeightKg, m.minPlausible, m.maxPlausible]));
  await insert("users", ["id", "name", "email", "password_hash", "role", "city_id", "phone", "created_at", "email_verified_at"],
    d.users.map((u) => [u.id, u.name, u.email, hash, u.role, u.cityId, u.phone ?? null, u.createdAt, u.createdAt]));
  await insert("suppliers", ["id", "user_id", "name", "city_id", "locality_id", "address", "lat", "lng", "gstin", "phone", "email", "categories", "since", "about", "hours", "verified_at", "verified_by", "is_demo"],
    d.suppliers.map((s) => [s.id, s.userId, s.name, s.cityId, s.localityId, s.address, s.lat, s.lng, s.gstin, s.phone, s.email, s.categories, s.since, s.about, s.hours, s.verifiedAt, s.verifiedBy, s.isDemo]));
  await insert("prices", ["id", "supplier_id", "material_id", "price", "price_date", "source", "review_status", "active", "stock"],
    d.prices.map((p) => [p.id, p.supplierId, p.materialId, p.price, p.priceDate, p.source, p.reviewStatus, p.active, p.stock]));
  await insert("inquiries", ["id", "contractor_id", "supplier_id", "material_id", "quantity", "locality_id", "note", "status", "reply", "quoted_price", "created_at", "updated_at"],
    d.inquiries.map((i) => [i.id, i.contractorId, i.supplierId, i.materialId, i.quantity, i.localityId, i.note, i.status, i.reply, i.quotedPrice, i.createdAt, i.updatedAt]));
  await insert("reviews", ["id", "user_id", "supplier_id", "stars", "comment", "created_at"], d.reviews.map((r) => [r.id, r.userId, r.supplierId, r.stars, r.comment, r.createdAt]));
  await insert("saved_suppliers", ["user_id", "supplier_id", "created_at"], d.saved.map((s) => [s.userId, s.supplierId, s.createdAt]));
  await insert("comparison_logs", ["material_id", "city_id", "user_id", "at"], d.comparisonLogs.map((l) => [l.materialId, l.cityId, l.userId, l.at]));
  await client.query("ALTER TABLE prices ENABLE TRIGGER prices_notify_ins");
  for (const t of ["cities", "localities", "materials", "users", "suppliers", "prices", "inquiries", "reviews"]) {
    await client.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), (SELECT max(id) FROM ${t}))`);
  }
  await client.query("COMMIT");
  console.log(`seeded: ${d.users.length} users, ${d.suppliers.length} suppliers, ${d.prices.length} prices, ${d.inquiries.length} inquiries`);
} catch (e) {
  await client.query("ROLLBACK");
  console.error("seed failed:", (e as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
