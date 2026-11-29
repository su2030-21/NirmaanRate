const { Router } = require("express");
const { query, one, tx } = require("../db");
const { ApiError, invalid, notFound, conflict, forbidden, parse } = require("../http");
const { hashPassword, checkPassword, setSession, clearSession, requireRole, SESSION_SQL } = require("../auth");
const { id, forgotSchema, resetSchema, tokenSchema, loginSchema, registerSchema, inquirySchema, replySchema, reviewSchema } = require("../schemas");
const { freshness } = require("../pricing");
const { MATERIAL_COLS } = require("./public");
const crypto = require("node:crypto");
const { sendMail, APP_URL } = require("../mail");

const sha256 = (t) => crypto.createHash("sha256").update(t).digest("hex");
/** Creates a one-time link token; only its hash is stored. */
async function issueToken(db, userId, purpose, minutes) {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.query("INSERT INTO auth_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1, $2, $3, now() + make_interval(mins => $4))",
    [sha256(token), userId, purpose, minutes]);
  return token;
}
/** Marks a valid token used and returns its user id, or throws if it is unknown, used or expired. */
async function useToken(db, token, purpose) {
  const { rows: [t] } = await db.query(
    `UPDATE auth_tokens SET used_at = now() WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now() RETURNING user_id`,
    [sha256(token), purpose]);
  if (!t) throw invalid({ token: "This link has expired or was already used. Ask for a new one." }, "This link has expired or was already used.");
  return t.user_id;
}
const sendVerification = async (userId, email) => {
  const token = await issueToken({ query }, userId, "verify", 48 * 60);
  await sendMail(email, "Confirm your NirmaanRate email",
    `Confirm your email to start listing your rates:\n${APP_URL}/login?mode=verify&token=${token}\n\nThe link works for 48 hours.`);
};

const r = Router();

/* ---------------- auth ---------------- */

r.get("/auth/me", (req, res) => res.json({ data: req.user }));

r.post("/auth/login", async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const u = await one("SELECT id, password_hash, blocked_at, session_version FROM users WHERE lower(email) = $1", [email]);
  const ok = await checkPassword(password, u?.password_hash); // always runs bcrypt, even for unknown emails
  if (!u || !ok) throw new ApiError(401, "auth", "Email or password is incorrect.");
  if (u.blocked_at) throw forbidden("This account is blocked. Contact support@nirmaanrate.in.");
  setSession(res, u.id, u.session_version);
  res.json({ data: await one(SESSION_SQL, [u.id]) });
});

/** Registration is contractor or supplier only; admins are created by seed or SQL. */
r.post("/auth/register", async (req, res) => {
  const v = parse(registerSchema, req.body);
  const loc = v.role === "supplier" ? await one("SELECT id, name, lat, lng FROM localities WHERE id = $1 AND city_id = $2", [v.localityId, v.cityId]) : null;
  if (v.role === "supplier" && !loc) throw invalid({ localityId: "Choose an area in the selected city." });
  if (!(await one("SELECT 1 FROM cities WHERE id = $1", [v.cityId]))) throw invalid({ cityId: "Choose your city." });
  if (await one("SELECT 1 FROM users WHERE lower(email) = $1", [v.email])) throw invalid({ email: "An account with this email already exists. Sign in instead." });
  if (v.role === "supplier" && (await one("SELECT 1 FROM suppliers WHERE gstin = $1", [v.gstin]))) throw invalid({ gstin: "This GSTIN is already registered." });
  const hash = await hashPassword(v.password);
  const userId = await tx(async (c) => {
    const { rows: [u] } = await c.query(
      "INSERT INTO users (name, email, password_hash, role, city_id, phone) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [v.name, v.email, hash, v.role, v.cityId, v.phone || null]);
    if (loc) {
      const city = await c.query("SELECT name FROM cities WHERE id = $1", [v.cityId]);
      await c.query(
        `INSERT INTO suppliers (user_id, name, city_id, locality_id, address, lat, lng, gstin, phone, email, since)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, extract(year FROM now()))`,
        [u.id, v.businessName, v.cityId, loc.id, `${loc.name}, ${city.rows[0].name}`, loc.lat, loc.lng, v.gstin, v.phone, v.email]);
    }
    return u.id;
  });
  // Dealers confirm their email before posting prices; a failed send must not fail the sign-up (they can resend).
  if (v.role === "supplier") await sendVerification(userId, v.email).catch((e) => console.error("verification email:", e.message));
  setSession(res, userId);
  res.status(201).json({ data: await one(SESSION_SQL, [userId]) });
});

/** POST /api/auth/forgot: always the same answer, so it can't be used to find out which emails have accounts. */
r.post("/auth/forgot", async (req, res) => {
  const { email } = parse(forgotSchema, req.body);
  const u = await one("SELECT id, email FROM users WHERE lower(email) = $1 AND blocked_at IS NULL", [email]);
  if (u) {
    const token = await issueToken({ query }, u.id, "reset", 30);
    sendMail(u.email, "Reset your NirmaanRate password",
      `Someone asked to reset your password. If it was you, open this link within 30 minutes:\n${APP_URL}/login?mode=reset&token=${token}\n\nIf it wasn't you, ignore this email.`)
      .catch((e) => console.error("reset email:", e.message));
  }
  res.json({ data: true });
});

/** POST /api/auth/reset: new password; every existing login (on any device) stops working. */
r.post("/auth/reset", async (req, res) => {
  const v = parse(resetSchema, req.body);
  const hash = await hashPassword(v.password);
  await tx(async (c) => {
    const userId = await useToken(c, v.token, "reset");
    await c.query("UPDATE users SET password_hash = $2, session_version = session_version + 1 WHERE id = $1", [userId, hash]);
  });
  clearSession(res);
  res.json({ data: true });
});

/** POST /api/auth/verify: confirms the email from the link sent at dealer sign-up. */
r.post("/auth/verify", async (req, res) => {
  const v = parse(tokenSchema, req.body);
  await tx(async (c) => {
    const userId = await useToken(c, v.token, "verify");
    await c.query("UPDATE users SET email_verified_at = coalesce(email_verified_at, now()) WHERE id = $1", [userId]);
  });
  res.json({ data: true });
});

r.post("/auth/resend-verification", requireRole(), async (req, res) => {
  if (req.user.emailVerified) return res.json({ data: true });
  await sendVerification(req.user.id, req.user.email);
  res.json({ data: true });
});

/** POST /api/auth/logout-all: ends this login and every other one (lost phone, shared computer). */
r.post("/auth/logout-all", requireRole(), async (req, res) => {
  await query("UPDATE users SET session_version = session_version + 1 WHERE id = $1", [req.user.id]);
  clearSession(res);
  res.json({ data: true });
});

r.post("/auth/logout", (_req, res) => { clearSession(res); res.json({ data: true }); });

/* ---------------- saved suppliers ---------------- */

r.post("/saved/:supplierId", requireRole("contractor"), async (req, res) => {
  const sid = parse(id, req.params.supplierId);
  if (!(await one("SELECT 1 FROM public_suppliers WHERE id = $1", [sid]))) throw notFound("This supplier isn't listed.");
  await query("INSERT INTO saved_suppliers (user_id, supplier_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [req.user.id, sid]);
  res.json({ data: true });
});

r.delete("/saved/:supplierId", requireRole("contractor"), async (req, res) => {
  await query("DELETE FROM saved_suppliers WHERE user_id = $1 AND supplier_id = $2", [req.user.id, parse(id, req.params.supplierId)]);
  res.json({ data: false });
});

/* ---------------- inquiries ---------------- */

/** Inquiries visible to the caller: a buyer sees their own, a supplier sees ones sent to them. */
function listInquiries(user) {
  return query(`
    SELECT i.id, i.contractor_id AS "contractorId", i.supplier_id AS "supplierId", i.material_id AS "materialId", i.quantity,
      i.locality_id AS "localityId", i.note, i.status, i.reply, i.quoted_price AS "quotedPrice",
      i.created_at AS "createdAt", i.updated_at AS "updatedAt",
      row_to_json(m) AS material, s.name AS "supplierName", b.name AS "buyerName",
      CASE WHEN $3 = 'supplier' THEN b.phone END AS "buyerPhone", l.name AS locality,
      ($3 = 'contractor' AND i.reply IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM reviews rv WHERE rv.user_id = $1 AND rv.supplier_id = i.supplier_id)) AS "canReview"
    FROM inquiries i
    JOIN (SELECT ${MATERIAL_COLS} FROM materials m) m ON m.id = i.material_id
    JOIN suppliers s ON s.id = i.supplier_id
    JOIN users b ON b.id = i.contractor_id
    LEFT JOIN localities l ON l.id = i.locality_id
    -- Every role uses all three parameters, so Postgres can always type them (an unused $2 errors).
    WHERE CASE $3 WHEN 'contractor' THEN i.contractor_id = $1 WHEN 'supplier' THEN i.supplier_id = $2::int ELSE FALSE END
    ORDER BY i.updated_at DESC`, [user.id, user.supplierId ?? null, user.role]);
}

r.get("/inquiries", requireRole("contractor", "supplier"), async (req, res) => res.json({ data: await listInquiries(req.user) }));

r.post("/inquiries", requireRole("contractor"), async (req, res) => {
  const v = parse(inquirySchema, req.body);
  const s = await one("SELECT id, city_id FROM public_suppliers WHERE id = $1", [v.supplierId]);
  if (!s) throw invalid({ supplierId: "This supplier isn't accepting inquiries right now." });
  if (!(await one("SELECT 1 FROM materials WHERE id = $1", [v.materialId]))) throw invalid({ materialId: "Choose a material." });
  if (v.localityId && !(await one("SELECT 1 FROM localities WHERE id = $1 AND city_id = $2", [v.localityId, s.city_id]))) throw invalid({ localityId: "Choose an area in the supplier's city." });
  const row = await one(
    `INSERT INTO inquiries (contractor_id, supplier_id, material_id, quantity, locality_id, note) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (contractor_id, supplier_id, material_id) WHERE status = 'sent' DO NOTHING RETURNING id`,
    [req.user.id, v.supplierId, v.materialId, v.quantity, v.localityId, v.note]);
  if (!row) throw conflict("You already have an open inquiry with this supplier for this material. Wait for the reply or close it first.");
  res.status(201).json({ data: row });
});

r.post("/inquiries/:id/reply", requireRole("supplier"), async (req, res) => {
  const v = parse(replySchema, req.body);
  const quoted = v.quotedPrice === "" || v.quotedPrice == null ? null : v.quotedPrice;
  const row = await one(
    `UPDATE inquiries SET status = 'replied', reply = $3, quoted_price = $4, updated_at = now()
     WHERE id = $1 AND supplier_id = $2 AND status <> 'closed' RETURNING id`,
    [parse(id, req.params.id), req.user.supplierId, v.reply, quoted]);
  if (!row) throw notFound("Inquiry not found or already closed.");
  res.json({ data: row });
});

r.post("/inquiries/:id/close", requireRole("contractor", "supplier"), async (req, res) => {
  const row = await one(
    `UPDATE inquiries SET status = 'closed', updated_at = now()
     WHERE id = $1 AND (contractor_id = $2 OR supplier_id = $3) RETURNING id`,
    [parse(id, req.params.id), req.user.id, req.user.supplierId ?? null]);
  if (!row) throw notFound("Inquiry not found.");
  res.json({ data: row });
});

/** POST /api/reviews: only after the supplier replied, one per buyer and supplier. */
r.post("/reviews", requireRole("contractor"), async (req, res) => {
  const v = parse(reviewSchema, req.body);
  if (!(await one("SELECT 1 FROM inquiries WHERE contractor_id = $1 AND supplier_id = $2 AND reply IS NOT NULL AND supplier_id IN (SELECT id FROM public_suppliers)", [req.user.id, v.supplierId]))) {
    throw forbidden("You can rate a supplier after they reply to your inquiry.");
  }
  const row = await one(
    "INSERT INTO reviews (user_id, supplier_id, stars, comment) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING id",
    [req.user.id, v.supplierId, v.stars, v.comment]);
  if (!row) throw conflict("You've already rated this supplier.");
  res.status(201).json({ data: row });
});

/* ---------------- buyer dashboard ---------------- */

r.get("/me/dashboard", requireRole("contractor"), async (req, res) => {
  const [saved, inquiries, comparisons] = await Promise.all([
    query(`SELECT row_to_json(s) AS supplier, c.name AS city, sr.avg, sr.count, (ps.id IS NOT NULL) AS listed,
             (SELECT max(price_date) FROM prices p WHERE p.supplier_id = s.id AND p.review_status = 'ok') AS latest
           FROM saved_suppliers ss
           JOIN (SELECT id, name, city_id AS "cityId" FROM suppliers) s ON s.id = ss.supplier_id
           JOIN cities c ON c.id = s."cityId"
           JOIN supplier_ratings sr ON sr.supplier_id = s.id
           LEFT JOIN public_suppliers ps ON ps.id = s.id
           WHERE ss.user_id = $1 ORDER BY ss.created_at DESC`, [req.user.id]),
    listInquiries(req.user),
    one("SELECT count(*)::int AS n FROM comparison_logs WHERE user_id = $1", [req.user.id]),
  ]);
  res.json({
    data: {
      saved: saved.map((x) => ({ supplier: x.supplier, city: x.city, rating: { avg: x.avg, count: x.count }, latest: x.latest ? freshness(x.latest) : null, listed: x.listed })),
      inquiries: inquiries.slice(0, 5),
      counts: { saved: saved.length, open: inquiries.filter((i) => i.status === "sent").length, replied: inquiries.filter((i) => i.status === "replied").length, comparisons: comparisons.n },
    },
  });
});

module.exports = r;
