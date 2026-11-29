const test = require("node:test");
const assert = require("node:assert/strict");
const { freshness, landed, isJump, pickBest, median } = require("../src/pricing");

test("pricing rules", () => {

const now = Date.parse("2026-11-27T12:00:00Z");
const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString();

assert.equal(freshness(daysAgo(2), now).state, "fresh");
assert.equal(freshness(daysAgo(12), now).state, "aging");
assert.equal(freshness(daysAgo(41), now).state, "stale");
assert.equal(freshness(daysAgo(30), now).state, "aging"); // 30 days is still not stale

// 100 bags x Rs 342, 18% GST, 5 t over 8 km at Rs 12/t-km
const l = landed({ price: 342, qty: 100, gstPercent: 18, unitWeightKg: 50, km: 8, ratePerTonneKm: 12 });
assert.deepEqual(l, { subtotal: 34200, gst: 6156, transport: 480, total: 40836, tonnes: 5 });

assert.equal(isJump(460, 342), true);
assert.equal(isJump(440, 342), false);
assert.equal(isJump(500, null), false);

const offers = [
  { id: "stale-cheapest", total: 100, fresh: { state: "stale", days: 41 } },
  { id: "b", total: 130, fresh: { state: "aging", days: 12 } },
  { id: "a", total: 120, fresh: { state: "fresh", days: 2 } },
];
const { best, savingsVsNext } = pickBest(offers);
assert.equal(best.id, "a");
assert.equal(savingsVsNext, 10);
assert.equal(pickBest([offers[0]]).best, null);

assert.equal(median([3, 1, 2]), 2);
assert.equal(median([4, 1, 2, 3]), 2.5);
});
