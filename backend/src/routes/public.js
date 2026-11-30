const { Router } = require("express");
const { query, one } = require("../db");
const { notFound, invalid, parse } = require("../http");
const { z, id, optNum, optId } = require("../schemas");
const { freshness, roadKm, landed, pickBest, median } = require("../pricing");

const r = Router();

const MATERIAL_COLS = `m.id, m.slug, m.name, m.spec, m.category, m.unit, m.gst_percent AS "gstPercent",
  m.unit_weight_kg AS "unitWeightKg", m.min_plausible AS "minPlausible", m.max_plausible AS "maxPlausible"`;
// Public profile omits the login email and internal user/admin ids; GSTIN stays (public registry data, the trust signal).
const PUBLIC_SUPPLIER_COLS = `s.id, s.name, s.city_id AS "cityId", s.locality_id AS "localityId", s.address, s.lat, s.lng,
  s.gstin, s.phone, s.categories, s.since, s.about, s.hours, s.verified_at AS "verifiedAt", s.is_demo AS "isDemo"`;
const SUPPLIER_COLS = `s.id, s.user_id AS "userId", s.name, s.city_id AS "cityId", s.locality_id AS "localityId", s.address,
  s.lat, s.lng, s.gstin, s.phone, s.email, s.categories, s.since, s.about, s.hours,
  s.verified_at AS "verifiedAt", s.verified_by AS "verifiedBy", s.is_demo AS "isDemo"`;

/** GET /api/meta: cities, areas, catalogue, public suppliers for filters, settings. */
r.get("/meta", async (_req, res) => {
  const [cities, localities, materials, suppliers, settings] = await Promise.all([
    query("SELECT id, name, lat, lng FROM cities ORDER BY id"),
    query(`SELECT id, city_id AS "cityId", name, lat, lng FROM localities ORDER BY city_id, name`),
    query(`SELECT ${MATERIAL_COLS} FROM materials m ORDER BY m.id`),
    query(`SELECT id, name, city_id AS "cityId" FROM public_suppliers ORDER BY name`),
    getSettings(),
  ]);
  res.json({ data: { cities, localities, materials, suppliers, settings } });
});

async function getSettings() {
  const row = await one("SELECT value FROM settings WHERE key = 'transport_rate_per_tonne_km'");
  if (!row) throw new Error("transport rate setting missing: run npm run db:migrate");
  return { transportRatePerTonneKm: Number(row.value) };
}

/** Current approved, active offers from public suppliers in a city, filtered in SQL (plan p20). */
const offersSql = (asOf) => `
  SELECT * FROM (
    SELECT DISTINCT ON (p.supplier_id, p.material_id)
      p.id AS "priceId", p.supplier_id AS "supplierId", p.material_id AS "materialId", p.price,
      p.price_date AS "priceDate", p.stock, p.active, s.name AS "supplierName", s.lat, s.lng, s.phone,
      l.name AS locality, sr.avg AS "ratingAvg", sr.count AS "ratingCount"
    FROM prices p
    JOIN public_suppliers s ON s.id = p.supplier_id
    JOIN localities l ON l.id = s.locality_id
    JOIN supplier_ratings sr ON sr.supplier_id = s.id
    WHERE s.city_id = $1 AND p.review_status = 'ok' ${asOf ? "AND p.price_date <= now() - interval '7 days'" : ""}
      AND ($2::int IS NULL OR p.material_id = $2)
    ORDER BY p.supplier_id, p.material_id, p.price_date DESC, p.id DESC
  ) cur
  WHERE active
    AND ($3::int IS NULL OR "supplierId" = $3)
    AND ($4::numeric IS NULL OR price >= $4) AND ($5::numeric IS NULL OR price <= $5)`;

const listQuery = z.object({
  city: id, q: z.string().trim().max(60).optional(), category: z.string().max(20).optional(),
  min: optNum, max: optNum, supplier: optId, loc: optId,
  sort: z.enum(["category", "price", "rating", "distance"]).optional(),
});

async function cityOr400(cityId) {
  const city = await one("SELECT id, name, lat, lng FROM cities WHERE id = $1", [cityId]);
  if (!city) throw invalid({ city: "Choose a city." });
  return city;
}

/** GET /api/materials?city&q&category&min&max&supplier&loc&sort */
r.get("/materials", async (req, res) => {
  const f = parse(listQuery, req.query);
  const city = await cityOr400(f.city);
  const from = (f.loc && (await one("SELECT lat, lng FROM localities WHERE id = $1 AND city_id = $2", [f.loc, city.id]))) || city;
  const like = f.q ? `%${f.q.toLowerCase()}%` : null;
  const [materials, offers, before] = await Promise.all([
    query(`SELECT ${MATERIAL_COLS} FROM materials m
           WHERE ($1::text IS NULL OR lower(m.name || ' ' || m.spec || ' ' || m.category) LIKE $1)
             AND ($2::text IS NULL OR m.category = $2) ORDER BY m.id`, [like, f.category || null]),
    query(offersSql(false), [city.id, null, f.supplier ?? null, f.min ?? null, f.max ?? null]),
    query(offersSql(true), [city.id, null, null, null, null]),
  ]);
  const now = Date.now();
  const rows = materials.map((m) => {
    const mine = offers.filter((o) => o.materialId === m.id).map((o) => ({ ...o, fresh: freshness(o.priceDate, now) }));
    const eligible = mine.filter((o) => o.fresh.state !== "stale").sort((a, b) => a.price - b.price);
    const low = eligible[0];
    // Same suppliers on both sides, so a new cheap dealer doesn't look like a market drop.
    const ids = new Set(mine.map((o) => o.supplierId));
    const past = before.filter((o) => o.materialId === m.id && ids.has(o.supplierId));
    const pastIds = new Set(past.map((o) => o.supplierId));
    const then = median(past.map((o) => o.price));
    const cur = median(mine.filter((o) => pastIds.has(o.supplierId)).map((o) => o.price));
    const latest = mine.reduce((a, o) => (!a || o.priceDate > a ? o.priceDate : a), null);
    return {
      material: m,
      low: low ? { price: low.price, supplierId: low.supplierId, supplierName: low.supplierName, fresh: low.fresh, rating: low.ratingAvg } : null,
      offerCount: mine.length,
      staleCount: mine.length - eligible.length,
      change7: then && cur ? Math.round(((cur - then) / then) * 1000) / 10 : null,
      latest: latest ? freshness(latest, now) : null,
      nearestKm: mine.length ? Math.min(...mine.map((o) => roadKm(from, o))) : null,
    };
  });
  const nullsLast = (a, b, dir = 1) => (a == null ? 1 : b == null ? -1 : (a - b) * dir);
  if (f.sort === "price") rows.sort((a, b) => nullsLast(a.low?.price, b.low?.price));
  if (f.sort === "rating") rows.sort((a, b) => nullsLast(a.low?.rating, b.low?.rating, -1));
  if (f.sort === "distance") rows.sort((a, b) => nullsLast(a.nearestKm, b.nearestKm));
  res.json({ data: rows });
});

const compareQuery = z.object({
  city: id, qty: z.coerce.number().int().min(1).max(1_000_000), loc: optId, supplier: optId, min: optNum, max: optNum,
  sort: z.enum(["landed", "rating", "distance"]).optional(),
});

// A "comparison made" (brief KPI) is one person opening one material in one city, not every qty change.
// shortcut: in-memory dedupe per process; move to a comparison_logs lookup if the API runs on several instances.
const recentViews = new Map();
function shouldLog(key) {
  const now = Date.now();
  if ((recentViews.get(key) ?? 0) > now - 30 * 60_000) return false;
  recentViews.set(key, now);
  if (recentViews.size > 10_000) for (const [k, t] of recentViews) if (t < now - 30 * 60_000) recentViews.delete(k);
  return true;
}

/** GET /api/materials/:id/compare?city&qty&loc&supplier&min&max&sort */
r.get("/materials/:id/compare", async (req, res) => {
  const materialId = parse(id, req.params.id);
  const f = parse(compareQuery, req.query);
  const material = await one(`SELECT ${MATERIAL_COLS} FROM materials m WHERE m.id = $1`, [materialId]);
  if (!material) throw notFound("That material isn't listed.");
  const city = await cityOr400(f.city);
  const locality = (f.loc && (await one(`SELECT id, city_id AS "cityId", name, lat, lng FROM localities WHERE id = $1 AND city_id = $2`, [f.loc, city.id])))
    || (await one(`SELECT id, city_id AS "cityId", name, lat, lng FROM localities WHERE city_id = $1 ORDER BY name LIMIT 1`, [city.id]));
  const { transportRatePerTonneKm: rate } = await getSettings();
  const [rows, unfiltered, saved, otherCities] = await Promise.all([
    query(offersSql(false), [city.id, material.id, f.supplier ?? null, f.min ?? null, f.max ?? null]),
    one(`SELECT count(*)::int AS n FROM (${offersSql(false)}) x`, [city.id, material.id, null, null, null]),
    req.user ? query("SELECT supplier_id FROM saved_suppliers WHERE user_id = $1", [req.user.id]) : [],
    query(`SELECT DISTINCT c.name, c.id FROM current_prices cp JOIN public_suppliers s ON s.id = cp.supplier_id
           JOIN cities c ON c.id = s.city_id WHERE cp.material_id = $1 AND cp.active AND c.id <> $2 ORDER BY c.id`, [material.id, city.id]),
  ]);
  const savedIds = new Set(saved.map((x) => x.supplier_id));
  const now = Date.now();
  const offers = rows.map((o) => {
    const km = roadKm(locality, o);
    return {
      supplier: { id: o.supplierId, name: o.supplierName, locality: o.locality, phone: o.phone },
      priceId: o.priceId, price: o.price, priceDate: o.priceDate, stock: o.stock, fresh: freshness(o.priceDate, now),
      rating: { avg: o.ratingAvg, count: o.ratingCount }, km,
      ...landed({ price: o.price, qty: f.qty, gstPercent: material.gstPercent, unitWeightKg: material.unitWeightKg, km, ratePerTonneKm: rate }),
      saved: savedIds.has(o.supplierId),
    };
  });
  const { best, savingsVsNext } = pickBest(offers);
  const sort = f.sort ?? "landed";
  const stale = (o) => (o.fresh.state === "stale" ? 1 : 0);
  offers.sort((a, b) => {
    if (sort === "landed") return stale(a) - stale(b) || a.total - b.total;
    if (sort === "rating") return (b.rating.avg ?? -1) - (a.rating.avg ?? -1) || b.rating.count - a.rating.count;
    return a.km - b.km;
  });

  const logKey = `${req.user?.id ?? req.ip}:${material.id}:${city.id}`;
  if (shouldLog(logKey)) {
    // Analytics only: a failed log write must not fail the buyer's comparison, and is retried next view.
    query("INSERT INTO comparison_logs (material_id, city_id, user_id) VALUES ($1, $2, $3)", [material.id, city.id, req.user?.id ?? null])
      .catch((err) => { recentViews.delete(logKey); console.error("comparison log:", err.message); });
  }

  res.json({
    data: {
      material, city, locality, qty: f.qty, rate, offers, bestId: best?.supplier.id ?? null, savingsVsNext,
      filteredOut: unfiltered.n - offers.length, otherCities: otherCities.map((c) => c.name),
    },
  });
});

/** GET /api/suppliers/:id: public profile; unverified ones only for their owner or an admin. */
r.get("/suppliers/:id", async (req, res) => {
  const sid = parse(id, req.params.id);
  const s = await one(`SELECT ${PUBLIC_SUPPLIER_COLS}, s.user_id AS "userId", (ps.id IS NOT NULL) AS verified FROM suppliers s LEFT JOIN public_suppliers ps ON ps.id = s.id WHERE s.id = $1`, [sid]);
  if (!s || (!s.verified && req.user?.role !== "admin" && req.user?.id !== s.userId)) throw notFound("This supplier isn't listed.");
  const { verified, userId: _owner, ...supplier } = s;
  const now = Date.now();
  const [city, locality, rating, rates, reviews, extra] = await Promise.all([
    one("SELECT id, name, lat, lng FROM cities WHERE id = $1", [s.cityId]),
    one(`SELECT id, city_id AS "cityId", name, lat, lng FROM localities WHERE id = $1`, [s.localityId]),
    one("SELECT avg, count FROM supplier_ratings WHERE supplier_id = $1", [s.id]),
    query(`SELECT ${MATERIAL_COLS}, cp.price, cp.price_date AS "priceDate", cp.stock
           FROM current_prices cp JOIN materials m ON m.id = cp.material_id WHERE cp.supplier_id = $1 AND cp.active ORDER BY m.id`, [s.id]),
    query(`SELECT r.id, r.supplier_id AS "supplierId", r.stars, r.comment, r.created_at AS "createdAt", u.name AS "userName"
           FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.supplier_id = $1 ORDER BY r.created_at DESC LIMIT 20`, [s.id]),
    one(`SELECT
           (SELECT round(100.0 * count(reply) / nullif(count(*), 0))::int FROM inquiries WHERE supplier_id = $1) AS "replyRate",
           EXISTS (SELECT 1 FROM saved_suppliers WHERE user_id = $2 AND supplier_id = $1) AS saved,
           ($3 = 'contractor'
             AND EXISTS (SELECT 1 FROM inquiries WHERE contractor_id = $2 AND supplier_id = $1 AND reply IS NOT NULL)
             AND NOT EXISTS (SELECT 1 FROM reviews WHERE user_id = $2 AND supplier_id = $1)) AS "canReview"`,
      [s.id, req.user?.id ?? null, req.user?.role ?? null]),
  ]);
  res.json({
    data: {
      supplier, city, locality, rating,
      rates: rates.map(({ price, priceDate, stock, ...material }) => ({ material, price, priceDate, stock, fresh: freshness(priceDate, now) })),
      reviews, canReview: !!extra.canReview, saved: extra.saved, replyRate: extra.replyRate, verified,
    },
  });
});

module.exports = r;
module.exports.MATERIAL_COLS = MATERIAL_COLS;
module.exports.SUPPLIER_COLS = SUPPLIER_COLS;
module.exports.getSettings = getSettings;
