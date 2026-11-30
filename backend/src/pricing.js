// Pure pricing rules (plan p21). No database access; unit-tested in test/pricing.test.js.

const STALE_DAYS = 30;
const AGING_DAYS = 7;
const JUMP_LIMIT = 0.3;
const ROAD_FACTOR = 1.3; // straight-line to road distance; shortcut: replace with OpenRouteService in Phase 2

function freshness(priceDate, now = Date.now()) {
  const days = Math.max(0, Math.floor((now - Date.parse(priceDate)) / 86_400_000));
  return { state: days > STALE_DAYS ? "stale" : days > AGING_DAYS ? "aging" : "fresh", days };
}

function roadKm(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)) * ROAD_FACTOR * 10) / 10;
}


/** landed = price x qty + GST + tonnes x km x rate. Transport is an estimate and carries no GST here. */
function landed({ price, qty, gstPercent, unitWeightKg, km, ratePerTonneKm }) {
  const subtotal = round2(price * qty);
  const gst = round2((subtotal * gstPercent) / 100);
  const tonnes = (unitWeightKg * qty) / 1000;
  const transport = Math.round(tonnes * km * ratePerTonneKm);
  return { subtotal, gst, transport, total: round2(subtotal + gst + transport), tonnes };
}

/** A new quote more than 30% away from the last *approved* price is held for admin review. */
function isJump(newPrice, lastApproved) {
  if (!lastApproved) return false;
  return Math.abs(newPrice - lastApproved) / lastApproved > JUMP_LIMIT;
}


/** Marks the cheapest non-stale offer as best; stale offers are never "lowest" (F6). */
function pickBest(offers) {
  const eligible = offers.filter((o) => o.fresh.state !== "stale").sort((a, b) => a.total - b.total);
  if (!eligible.length) return { best: null, savingsVsNext: null };
  return { best: eligible[0], savingsVsNext: eligible[1] ? round2(eligible[1].total - eligible[0].total) : null };
}

function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const round2 = (n) => Math.round(n * 100) / 100;

module.exports = { STALE_DAYS, AGING_DAYS, JUMP_LIMIT, freshness, roadKm, landed, isJump, pickBest, median };
