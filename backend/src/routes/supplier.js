const { Router } = require("express");
const { query, one, tx } = require("../db");
const { invalid, notFound, conflict, forbidden, parse } = require("../http");
const { requireRole } = require("../auth");
const { id, priceSchema, profileSchema } = require("../schemas");
const { freshness, isJump } = require("../pricing");
const { MATERIAL_COLS, SUPPLIER_COLS } = require("./public");

const r = Router();
r.use(requireRole("supplier"));
// Price and listing changes need a confirmed email (stops throwaway dealer accounts); reading the console doesn't.
r.use((req, _res, next) => {
  if (req.method !== "GET" && !req.user.emailVerified) return next(forbidden("Confirm your email first: open the link we sent you, or resend it from your dashboard."));
  next();
});

const PRICE_COLS = `id, supplier_id AS "supplierId", material_id AS "materialId", price, price_date AS "priceDate",
  source, review_status AS "reviewStatus", active, stock`;

/** GET /api/supplier/me: profile, listings with current/held price, counts. */
r.get("/me", async (req, res) => {
  const sid = req.user.supplierId;
  const [supplier, rating, materials, rows, counts] = await Promise.all([
    one(`SELECT ${SUPPLIER_COLS} FROM suppliers s WHERE s.id = $1`, [sid]),
    one("SELECT avg, count FROM supplier_ratings WHERE supplier_id = $1", [sid]),
    query(`SELECT ${MATERIAL_COLS} FROM materials m
           WHERE m.category = ANY ((SELECT categories FROM suppliers WHERE id = $1)::text[])
              OR EXISTS (SELECT 1 FROM prices p WHERE p.supplier_id = $1 AND p.material_id = m.id) ORDER BY m.id`, [sid]),
    // Newest row of any status plus newest approved row, per listing.
    query(`SELECT * FROM (
             SELECT DISTINCT ON (material_id) ${PRICE_COLS}, 'latest' AS kind FROM prices WHERE supplier_id = $1 ORDER BY material_id, price_date DESC, id DESC) a
           UNION ALL SELECT * FROM (
             SELECT DISTINCT ON (material_id) ${PRICE_COLS}, 'ok' AS kind FROM prices WHERE supplier_id = $1 AND review_status = 'ok' ORDER BY material_id, price_date DESC, id DESC) b`, [sid]),
    one(`SELECT count(*) FILTER (WHERE status = 'sent')::int AS open, count(*)::int AS total FROM inquiries WHERE supplier_id = $1`, [sid]),
  ]);
  const now = Date.now();
  const listings = materials.map((m) => {
    const strip = (p) => p && (({ kind: _k, ...rest }) => rest)(p);
    const latest = strip(rows.find((p) => p.materialId === m.id && p.kind === "latest"));
    const current = strip(rows.find((p) => p.materialId === m.id && p.kind === "ok")) ?? null;
    return {
      material: m, current, held: latest?.reviewStatus === "flagged" ? latest : null,
      active: latest?.active ?? true, fresh: current ? freshness(current.priceDate, now) : null, rows: latest ? 1 : 0,
    };
  });
  res.json({
    data: {
      supplier, verified: !!supplier.verifiedAt, rating, listings,
      counts: { open: counts.open, total: counts.total, stale: listings.filter((l) => l.active && l.fresh?.state === "stale").length },
    },
  });
});

/** PUT /api/supplier/me: contact details buyers see. */
r.put("/me", async (req, res) => {
  const v = parse(profileSchema, req.body);
  res.json({ data: await one(`UPDATE suppliers s SET phone = $2, hours = $3, about = $4 WHERE id = $1 RETURNING ${SUPPLIER_COLS}`, [req.user.supplierId, v.phone, v.hours, v.about]) });
});

/** Serialises quotes for one listing so two concurrent entries can't both skip the jump check (plan finding 11). */
const lockListing = (c, sid, mid) => c.query("SELECT pg_advisory_xact_lock($1, $2)", [sid, mid]);

/** POST /api/supplier/prices: plausible range, then hold a >30% move vs the last APPROVED price. */
r.post("/prices", async (req, res) => {
  const v = parse(priceSchema, req.body);
  const sid = req.user.supplierId;
  const m = await one("SELECT id, category, unit, min_plausible AS min, max_plausible AS max FROM materials WHERE id = $1", [v.materialId]);
  if (!m) throw invalid({ materialId: "Choose a material." });
  if (v.price < m.min || v.price > m.max) throw invalid({ price: `Enter a price between ₹ ${m.min} and ₹ ${m.max} per ${m.unit}, ex-GST.` });
  const out = await tx(async (c) => {
    await lockListing(c, sid, m.id);
    const { rows: [last] } = await c.query(
      "SELECT price FROM prices WHERE supplier_id = $1 AND material_id = $2 AND review_status = 'ok' ORDER BY price_date DESC, id DESC LIMIT 1", [sid, m.id]);
    const flagged = isJump(v.price, last?.price);
    // A new price keeps the listing's on/off state; only Reactivate relists it.
    const { rows: [{ active }] } = await c.query(
      `INSERT INTO prices (supplier_id, material_id, price, source, review_status, stock, active)
       VALUES ($1, $2, $3, 'supplier-entered', $4, $5, coalesce((SELECT active FROM prices WHERE supplier_id = $1 AND material_id = $2 ORDER BY price_date DESC, id DESC LIMIT 1), true))
       RETURNING active`,
      [sid, m.id, v.price, flagged ? "flagged" : "ok", v.stock]);
    await c.query("UPDATE suppliers SET categories = array_append(categories, $2) WHERE id = $1 AND NOT ($2 = ANY (categories))", [sid, m.category]);
    const { rows: [pub] } = await c.query("SELECT 1 FROM public_suppliers WHERE id = $1", [sid]);
    return { status: flagged ? "flagged" : !pub ? "hidden_unverified" : !active ? "inactive" : "live", lastApproved: last?.price ?? null };
  });
  res.status(201).json({ data: out });
});

/** POST /api/supplier/prices/:materialId/unchanged: copies price and status; refuses while a quote is held. */
r.post("/prices/:materialId/unchanged", async (req, res) => {
  const mid = parse(id, req.params.materialId);
  const sid = req.user.supplierId;
  await tx(async (c) => {
    await lockListing(c, sid, mid);
    const { rows: [latest] } = await c.query("SELECT review_status FROM prices WHERE supplier_id = $1 AND material_id = $2 ORDER BY price_date DESC, id DESC LIMIT 1", [sid, mid]);
    if (!latest) throw notFound("Add a price for this material first.");
    if (latest.review_status === "flagged") throw conflict("Your last price is waiting for admin review. You can confirm it once it's approved.");
    const { rowCount } = await c.query(
      `INSERT INTO prices (supplier_id, material_id, price, source, review_status, active, stock)
       SELECT supplier_id, material_id, price, 'unchanged', 'ok', active, stock FROM prices
       WHERE supplier_id = $1 AND material_id = $2 AND review_status = 'ok' ORDER BY price_date DESC, id DESC LIMIT 1`, [sid, mid]);
    if (!rowCount) throw notFound("No approved price to confirm yet.");
  });
  res.status(201).json({ data: true });
});

/** PUT /api/supplier/prices/:materialId/active  { active: boolean } */
r.put("/prices/:materialId/active", async (req, res) => {
  const mid = parse(id, req.params.materialId);
  const { active } = req.body ?? {};
  if (typeof active !== "boolean") throw invalid({ active: "Send active as true or false." });
  const sid = req.user.supplierId;
  await tx(async (c) => {
    const { rowCount } = await c.query("UPDATE prices SET active = $3 WHERE supplier_id = $1 AND material_id = $2", [sid, mid, active]);
    if (!rowCount) throw notFound("No listing for this material.");
    // What buyers see changed without a new price row, so publish an event explicitly.
    await c.query("SELECT emit_price_event(NULL, $1, $2) FROM public_suppliers WHERE id = $1", [sid, mid]);
  });
  res.json({ data: { active } });
});

/** GET /api/supplier/prices/:materialId/history: every row, newest first. */
r.get("/prices/:materialId/history", async (req, res) => {
  res.json({ data: await query(`SELECT ${PRICE_COLS} FROM prices WHERE supplier_id = $1 AND material_id = $2 ORDER BY price_date DESC, id DESC LIMIT 200`, [req.user.supplierId, parse(id, req.params.materialId)]) });
});

module.exports = r;
