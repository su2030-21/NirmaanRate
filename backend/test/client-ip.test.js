const test = require("node:test");
const assert = require("node:assert/strict");
const { clientIp, proxyHops } = require("../src/http");

test("only our proxy's exact secret earns the extra forwarded hop", () => {
  const secret = "x".repeat(40);
  assert.equal(proxyHops(secret, secret), 2);
  assert.equal(proxyHops("y".repeat(40), secret), 1);
  assert.equal(proxyHops(undefined, secret), 1);
  assert.equal(proxyHops(secret, ""), 1); // no secret configured (development)
  assert.equal(proxyHops("é".repeat(40), secret), 1); // same characters, more bytes: must not throw
});

test("client IP can't be spoofed by a direct caller", () => {
  // Direct to Render: attacker sends "1.1.1.1", Render appends the real address.
  assert.equal(clientIp("1.1.1.1, 203.0.113.9", "10.0.0.1", 1), "203.0.113.9");
  // Via our Next.js proxy (secret present): Vercel adds the client, Render adds Vercel's egress.
  assert.equal(clientIp("1.1.1.1, 49.36.10.20, 76.76.21.1", "10.0.0.1", 2), "49.36.10.20");
  // No header (local tests): the socket address.
  assert.equal(clientIp(undefined, "::1", 1), "::1");
  assert.equal(clientIp("49.36.10.20", "10.0.0.1", 2), "10.0.0.1");
});
