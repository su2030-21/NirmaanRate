// Live price updates (plan p24): Postgres trigger -> price_events outbox + NOTIFY -> this listener -> SSE.
const { Router } = require("express");
const { Client } = require("pg");
const { query, one, DATABASE_URL } = require("./db");
const { parse, ApiError } = require("./http");
const { z, id, optId } = require("./schemas");
const { DEV } = require("./auth");

const MAX_TOTAL = 500;
const MAX_PER_IP = 20; // plan said 5; raised because campus Wi-Fi and mobile carriers put many people behind one IP
const ORIGINS = (process.env.FRONTEND_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);

const hub = new Map(); // "materialId:cityId" or "*:cityId" -> Set<res>
const perIp = new Map();
let total = 0;

const EVENT_SQL = `SELECT id, material_id AS "materialId", city_id AS "cityId", supplier_id AS "supplierId", created_at AS at FROM price_events`;
const send = (res, e) => res.write(`id: ${e.id}\ndata: ${JSON.stringify({ type: "price", ...e })}\n\n`);

let lastSent = null; // highest event id fanned out (null = not set up yet; 0 is valid on an empty outbox)
function fanOut(e) {
  lastSent = Math.max(lastSent, e.id);
  for (const key of [`${e.materialId}:${e.cityId}`, `*:${e.cityId}`]) hub.get(key)?.forEach((res) => send(res, e));
}

const router = Router();
const streamQuery = z.object({ city: id, material: optId });

/** GET /api/stream?city=&material= (material optional = whole city). Public data, no cookie. */
router.get("/stream", async (req, res) => {
  const { city, material } = parse(streamQuery, req.query);
  const ip = req.ip;
  // Caps first, so refused connections cost no database work.
  if (total >= MAX_TOTAL) throw new ApiError(503, "busy", "Live updates are busy. Prices still load normally.");
  if ((perIp.get(ip) ?? 0) >= MAX_PER_IP) throw new ApiError(429, "rate_limited", "Too many live connections from this network.");
  // Take the slot before any await, so concurrent connects can't overshoot the caps; give it back exactly once.
  total++;
  perIp.set(ip, (perIp.get(ip) ?? 0) + 1);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    total--;
    const n = (perIp.get(ip) ?? 1) - 1;
    if (n) perIp.set(ip, n); else perIp.delete(ip);
  };
  res.on("close", release);
  try {
    // Validate ids so hub keys stay bounded.
    if (!(await one("SELECT 1 FROM cities WHERE id = $1", [city]))) throw new ApiError(400, "validation", "Unknown city.");
    if (material && !(await one("SELECT 1 FROM materials WHERE id = $1", [material]))) throw new ApiError(400, "validation", "Unknown material.");
  } catch (e) {
    release();
    throw e;
  }
  if (req.destroyed) return; // client left during the checks; "close" already released the slot
  const origin = req.get("origin");
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
    Connection: "keep-alive",
    ...(origin && (ORIGINS.includes(origin) || DEV) ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {}),
  });
  res.flushHeaders();
  res.write("retry: 5000\n\n");

  const key = `${material ?? "*"}:${city}`;
  if (!hub.has(key)) hub.set(key, new Set());
  hub.get(key).add(res);
  const hb = setInterval(() => res.write(": ping\n\n"), 20_000);
  res.on("close", () => {
    clearInterval(hb);
    hub.get(key)?.delete(res);
    if (!hub.get(key)?.size) hub.delete(key);
  });

  // Replay what a reconnecting client missed. Ids can commit out of order, so start 50 back;
  // the client just refetches on any event, so duplicates are harmless.
  const last = Number(req.get("last-event-id"));
  if (Number.isInteger(last) && last > 0) {
    const missed = await query(`${EVENT_SQL} WHERE id > $1 AND city_id = $2 AND ($3::int IS NULL OR material_id = $3) ORDER BY id LIMIT 201`, [last - 50, city, material ?? null]);
    if (missed.length > 200) res.write("event: reset\ndata: {}\n\n"); // too far behind: client refetches everything
    else missed.forEach((e) => send(res, e));
  }
});

/** Dedicated LISTEN connection (a pooled or transaction-mode URL would never receive NOTIFY). Never throws; always reconnects. */
let stopped = false;
let client = null;
let markReady;
const ready = new Promise((r) => { markReady = r; });
function listen(delay = 1000) {
  if (stopped) return;
  const c = new Client({ connectionString: process.env.DATABASE_DIRECT_URL || DATABASE_URL, keepAlive: true });
  client = c;
  let retried = false;
  const retry = (err) => {
    if (retried || stopped) return;
    retried = true;
    if (err) console.error("price listener:", err.message);
    c.end().catch(() => {});
    setTimeout(() => listen(Math.min(delay * 2, 30_000)), delay);
  };
  c.on("error", retry);
  c.on("end", () => retry());
  c.on("notification", async ({ payload }) => {
    try {
      const e = await one(`${EVENT_SQL} WHERE id = $1`, [Number(payload)]);
      if (e) fanOut(e);
    } catch (err) { console.error("price event:", err.message); }
  });
  c.connect().then(() => c.query("LISTEN price_events")).then(async () => {
    delay = 1000;
    // Events written while we were disconnected never reached open browsers (they did not reconnect).
    const missed = lastSent !== null ? await query(`${EVENT_SQL} WHERE id > $1 ORDER BY id LIMIT 500`, [lastSent]) : [];
    if (lastSent === null) lastSent = (await one("SELECT coalesce(max(id), 0) AS id FROM price_events")).id;
    missed.forEach(fanOut);
    markReady();
  }).catch(retry);
  return ready; // resolves once LISTEN is active and the catch-up point is known
}

function stop() {
  stopped = true;
  client?.end().catch(() => {});
  for (const set of hub.values()) for (const res of set) res.end();
}

module.exports = { router, listen, stop };
