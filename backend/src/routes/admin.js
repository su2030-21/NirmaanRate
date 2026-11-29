const { Router } = require("express");
const { query, one, tx } = require("../db");
const { invalid, notFound, forbidden, parse } = require("../http");
const { requireRole } = require("../auth");
const { id, settingsSchema } = require("../schemas");
const { freshness, median } = require("../pricing");
const { MATERIAL_COLS, SUPPLIER_COLS, getSettings } = require("./public");

const r = Router();
r.use(requireRole("admin"));

/** Audit log (migration 004): one insert-only row per admin change, written inside the change's own transaction. */
const audit = (c, req, action, targetId, detail = null) =>
  c.query("INSERT INTO admin_actions (admin_id, action, target_id, detail) VALUES ($1, $2, $3, $4)", [req.user.id, action, targetId, detail]);

const IST = "Asia/Kolkata";

async function overview() {
  const [pending, flagged, stale, perDay, byMaterial, bySupplier, kpi, users, settings] = await Promise.all([
    query(`SELECT ${SUPPLIER_COLS}, u.name AS "ownerName", c.name AS city, u.created_at AS submitted
           FROM suppliers s JOIN users u ON u.id = s.user_id JOIN cities c ON c.id = s.city_id
           WHERE s.verified_at IS NULL AND u.blocked_at IS NULL ORDER BY u.created_at`),
    query(`SELECT json_build_object('id', p.id, 'supplierId', p.supplier_id, 'materialId', p.material_id, 'price', p.price,
             'priceDate', p.price_date, 'source', p.source, 'reviewStatus', p.review_status, 'active', p.active, 'stock', p.stock) AS price,
             s.name AS supplier, c.name AS city, row_to_json(m) AS material, prev.price AS previous,
             round(100 * (p.price - prev.price) / prev.price, 1)::float AS change
           FROM prices p JOIN suppliers s ON s.id = p.supplier_id JOIN cities c ON c.id = s.city_id
           JOIN (SELECT ${MATERIAL_COLS} FROM materials m) m ON m.id = p.material_id
           LEFT JOIN LATERAL (SELECT price FROM prices x WHERE x.supplier_id = p.supplier_id AND x.material_id = p.material_id
             AND x.review_status = 'ok' AND x.price_date < p.price_date ORDER BY x.price_date DESC, x.id DESC LIMIT 1) prev ON true
           WHERE p.review_status = 'flagged' ORDER BY p.price_date`),
    one(`SELECT count(*)::int AS n FROM current_prices cp JOIN public_suppliers s ON s.id = cp.supplier_id
         WHERE cp.active AND cp.price_date < now() - interval '30 days'`),
    query(`SELECT to_char(d, 'Dy') AS day, count(l.id)::int AS count
           FROM generate_series((now() AT TIME ZONE '${IST}')::date - 6, (now() AT TIME ZONE '${IST}')::date, interval '1 day') d
           LEFT JOIN comparison_logs l ON (l.at AT TIME ZONE '${IST}')::date = d::date
           GROUP BY d ORDER BY d`),
    query(`SELECT row_to_json(m) AS material,
             (SELECT count(*)::int FROM comparison_logs l WHERE l.material_id = m.id AND l.at > now() - interval '7 days') AS comparisons,
             (SELECT count(*)::int FROM current_prices cp JOIN public_suppliers s ON s.id = cp.supplier_id
               WHERE cp.material_id = m.id AND cp.active AND cp.price_date >= now() - interval '30 days') AS "activeSuppliers",
             (SELECT count(*)::int FROM current_prices cp JOIN public_suppliers s ON s.id = cp.supplier_id
               WHERE cp.material_id = m.id AND cp.active) AS "listedSuppliers",
             coalesce((SELECT round(100.0 * count(*) FILTER (WHERE review_status = 'flagged') / nullif(count(*), 0), 1)::float
                       FROM prices p WHERE p.material_id = m.id AND p.price_date > now() - interval '30 days'), 0) AS "flaggedShare"
           FROM (SELECT ${MATERIAL_COLS} FROM materials m) m ORDER BY m.id`),
    query(`WITH days AS (
             SELECT DISTINCT supplier_id, (price_date AT TIME ZONE '${IST}')::date AS day FROM prices WHERE price_date > now() - interval '90 days'),
           gaps AS (SELECT supplier_id, day - lag(day) OVER (PARTITION BY supplier_id ORDER BY day) AS gap FROM days)
           SELECT row_to_json(sj) AS supplier,
             u.name AS "ownerName", (u.blocked_at IS NOT NULL) AS blocked, c.name AS city, sr.avg, sr.count,
             (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY gap) FROM gaps g WHERE g.supplier_id = s.id AND gap IS NOT NULL) AS "updateEveryDays",
             (SELECT max(price_date) FROM prices p WHERE p.supplier_id = s.id) AS latest,
             (SELECT count(*)::int FROM inquiries i WHERE i.supplier_id = s.id) AS inquiries,
             (SELECT round(100.0 * count(reply) / nullif(count(*), 0))::int FROM inquiries i WHERE i.supplier_id = s.id) AS "replyRate"
           FROM (SELECT ${SUPPLIER_COLS} FROM suppliers s) sj JOIN suppliers s ON s.id = sj.id
           JOIN users u ON u.id = s.user_id JOIN cities c ON c.id = s.city_id JOIN supplier_ratings sr ON sr.supplier_id = s.id
           ORDER BY s.name`),
    one(`SELECT
           (SELECT count(*)::int FROM suppliers) AS "registeredSuppliers",
           (SELECT count(*)::int FROM public_suppliers) AS "verifiedSuppliers",
           (SELECT count(DISTINCT cp.material_id)::int FROM current_prices cp JOIN public_suppliers s ON s.id = cp.supplier_id WHERE cp.active) AS "materialsListed",
           (SELECT count(*)::int FROM comparison_logs) AS "comparisonsTotal",
           (SELECT count(*)::int FROM comparison_logs WHERE at > now() - interval '7 days') AS "comparisons7d",
           (SELECT round(100.0 * count(DISTINCT a.uid) / nullif((SELECT count(*) FROM users WHERE role = 'contractor'), 0))::int FROM (
              SELECT user_id AS uid FROM comparison_logs WHERE user_id IS NOT NULL AND at > now() - interval '30 days'
              UNION SELECT contractor_id FROM inquiries WHERE created_at > now() - interval '30 days') a) AS "engagementRate"`),
    query(`SELECT id, name, email, role, city_id AS "cityId", phone, created_at AS "createdAt", blocked_at AS "blockedAt", blocked_by AS "blockedBy"
           FROM users ORDER BY created_at DESC`),
    getSettings(),
  ]);
  const now = Date.now();
  const sup = bySupplier.map(({ avg, count, latest, ...x }) => ({ ...x, rating: { avg, count }, latest: latest ? freshness(latest, now) : null }));
  const publicIds = new Set((await query("SELECT id FROM public_suppliers")).map((x) => x.id));
  return {
    counts: { pending: pending.length, flagged: flagged.length, stale: stale.n, comparisons7d: kpi.comparisons7d },
    kpis: {
      registeredSuppliers: kpi.registeredSuppliers, verifiedSuppliers: kpi.verifiedSuppliers, materialsListed: kpi.materialsListed,
      comparisonsTotal: kpi.comparisonsTotal, engagementRate: kpi.engagementRate ?? 0,
      updateEveryDays: median(sup.filter((s) => publicIds.has(s.supplier.id) && s.updateEveryDays != null).map((s) => s.updateEveryDays)),
    },
    perDay, pending, flagged, byMaterial, bySupplier: sup, users, settings,
  };
}

r.get("/overview", async (_req, res) => res.json({ data: await overview() }));

r.get("/report.csv", async (_req, res) => {
  const a = await overview();
  // Leading = + - @ would make a spreadsheet run a formula; prefix with ' (CSV injection).
  const esc = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [
    ["section", "name", "comparisons_7d", "active_suppliers", "listed_suppliers", "flagged_share_pct", "rating", "update_every_days", "inquiries", "reply_rate_pct"],
    ...a.byMaterial.map((m) => ["material", `${m.material.name} (${m.material.spec})`, m.comparisons, m.activeSuppliers, m.listedSuppliers, m.flaggedShare, "", "", "", ""]),
    ...a.bySupplier.map((s) => ["supplier", s.supplier.name, "", "", "", "", s.rating.avg ?? "", s.updateEveryDays ?? "", s.inquiries, s.replyRate ?? ""]),
  ];
  res.type("text/csv").attachment(`nirmaanrate-report-${new Date().toISOString().slice(0, 10)}.csv`).send(lines.map((l) => l.map(esc).join(",")).join("\n"));
});

const bool = (v, field) => { if (typeof v !== "boolean") throw invalid({ [field]: `Send ${field} as true or false.` }); return v; };

/** POST /api/admin/suppliers/:id/verify  { verified: boolean } */
r.post("/suppliers/:id/verify", async (req, res) => {
  const sid = parse(id, req.params.id);
  const verified = bool(req.body?.verified, "verified");
  await tx(async (c) => {
    const { rowCount } = await c.query(
      "UPDATE suppliers SET verified_at = CASE WHEN $2 THEN now() END, verified_by = CASE WHEN $2 THEN $3::int END WHERE id = $1",
      [sid, verified, req.user.id]);
    if (!rowCount) throw notFound("Supplier not found.");
    await audit(c, req, verified ? "verify_supplier" : "unverify_supplier", sid);
    await c.query("SELECT emit_price_event(NULL, $1, material_id) FROM (SELECT DISTINCT material_id FROM prices WHERE supplier_id = $1) x", [sid]);
  });
  res.json({ data: { verified } });
});

/** POST /api/admin/users/:id/block  { blocked: boolean } */
r.post("/users/:id/block", async (req, res) => {
  const uid = parse(id, req.params.id);
  const blocked = bool(req.body?.blocked, "blocked");
  const u = await one("SELECT role FROM users WHERE id = $1", [uid]);
  if (!u) throw notFound("User not found.");
  if (u.role === "admin") throw forbidden("Admins can't be blocked here.");
  await tx(async (c) => {
    await c.query("UPDATE users SET blocked_at = CASE WHEN $2 THEN now() END, blocked_by = CASE WHEN $2 THEN $3::int END WHERE id = $1", [uid, blocked, req.user.id]);
    await audit(c, req, blocked ? "block_user" : "unblock_user", uid);
    await c.query(`SELECT emit_price_event(NULL, s.id, x.material_id) FROM suppliers s
                   JOIN (SELECT DISTINCT supplier_id, material_id FROM prices) x ON x.supplier_id = s.id WHERE s.user_id = $1`, [uid]);
  });
  res.json({ data: { blocked } });
});

/** POST /api/admin/prices/:id/review  { approve: boolean }. Approval publishes via the DB trigger. */
r.post("/prices/:id/review", async (req, res) => {
  const pid = parse(id, req.params.id);
  const approve = bool(req.body?.approve, "approve");
  const row = await tx(async (c) => {
    const { rows: [row] } = await c.query(
      `UPDATE prices SET review_status = $2 WHERE id = $1 AND review_status = 'flagged' RETURNING supplier_id, material_id`,
      [pid, approve ? "ok" : "rejected"]);
    if (!row) throw notFound("This price was already reviewed.");
    await audit(c, req, approve ? "approve_price" : "reject_price", pid, { supplierId: row.supplier_id, materialId: row.material_id });
    return row;
  });
  const cur = await one("SELECT id FROM current_prices WHERE supplier_id = $1 AND material_id = $2", [row.supplier_id, row.material_id]);
  res.json({ data: { current: approve && cur?.id === pid } });
});

/** PUT /api/admin/settings */
r.put("/settings", async (req, res) => {
  const v = parse(settingsSchema, req.body);
  await tx(async (c) => {
    await c.query(`INSERT INTO settings (key, value) VALUES ('transport_rate_per_tonne_km', $1)
                   ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(v.transportRatePerTonneKm)]);
    await audit(c, req, "update_settings", null, v);
  });
  res.json({ data: v });
});

module.exports = r;
