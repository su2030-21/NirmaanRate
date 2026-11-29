const express = require("express");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const { rateLimit, ipKeyGenerator } = require("express-rate-limit");
const { loadUser, DEV } = require("./auth");
const { query } = require("./db");
const { errorHandler, forbidden, notFound, clientIp, proxyHops } = require("./http");

const app = express();
app.disable("x-powered-by");

// Client IP for rate limits. Render's proxy adds one X-Forwarded-For hop. Requests forwarded by our
// Next.js proxy add a second, but only those carry PROXY_SECRET, so a caller hitting the API directly
// can't prepend a fake address to dodge the limits (a fixed "trust proxy = 2" would let them).
const PROXY_SECRET = process.env.PROXY_SECRET || "";
if (!DEV && PROXY_SECRET.length < 32) throw new Error("PROXY_SECRET (32+ chars, same value on Vercel) is required in production");
app.use((req, _res, next) => {
  const hops = proxyHops(req.get("x-nr-proxy"), PROXY_SECRET);
  Object.defineProperty(req, "ip", { value: clientIp(req.get("x-forwarded-for"), req.socket.remoteAddress, hops) });
  next();
});
app.use(helmet());
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

const ORIGINS = (process.env.FRONTEND_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);
if (!DEV && !ORIGINS.length) throw new Error("FRONTEND_ORIGIN is required in production");

// Writes must come from our frontend (CSRF defence on top of SameSite=Lax cookies).
app.use((req, _res, next) => {
  const origin = req.get("origin");
  const write = req.method !== "GET" && req.method !== "HEAD";
  if (write && ORIGINS.length && (origin ? !ORIGINS.includes(origin) : !DEV)) return next(forbidden("Request origin not allowed."));
  next();
});

const limit = (windowMin, max, extra = {}) => rateLimit({
  windowMs: windowMin * 60_000, limit: max, standardHeaders: "draft-8", legacyHeaders: false,
  validate: { xForwardedForHeader: false }, // req.ip is resolved above, not by Express's trust proxy
  handler: (_req, res, _next, opts) => res.status(429).json({ error: "rate_limited", message: "Too many requests. Wait a minute and try again.", retryAfter: Math.ceil(opts.windowMs / 1000) }),
  ...extra,
});
const off = process.env.NODE_ENV === "test" ? (_req, _res, next) => next() : null;
app.use("/api", off ?? limit(15, 300, { skip: (req) => req.path === "/stream" }));
const loginByIp = off ?? limit(15, 10, { skipSuccessfulRequests: true });
const loginByEmail = off ?? limit(15, 5, { skipSuccessfulRequests: true, keyGenerator: (req) => `${String(req.body?.email ?? "").trim().toLowerCase()}|${ipKeyGenerator(req.ip)}` });
const registerLimit = off ?? limit(60, 10);
const writeLimit = off ?? limit(1, 60, { skip: (req) => req.method === "GET" });
app.use("/api/auth/login", loginByIp, loginByEmail);
app.use("/api/auth/register", registerLimit);
app.use(["/api/auth/forgot", "/api/auth/resend-verification"], off ?? limit(60, 5));
app.use(["/api/auth/reset", "/api/auth/verify"], off ?? limit(15, 20));
app.use(["/api/supplier", "/api/saved", "/api/inquiries", "/api/reviews"], writeLimit);

// Ready = the database answers, not just the process. Render's health check and the dev script use this.
app.get("/api/health", async (_req, res) => {
  try {
    await query("SELECT 1");
    res.json({ data: { ok: true } });
  } catch {
    res.status(503).json({ error: "unavailable", message: "The database is not reachable." });
  }
});
app.use("/api/stream", off ?? limit(1, 30));
app.use("/api", require("./stream").router); // public, no cookie needed
app.use("/api", loadUser);
app.use("/api", require("./routes/public"));
app.use("/api", require("./routes/account"));
app.use("/api/supplier", require("./routes/supplier"));
app.use("/api/admin", require("./routes/admin"));
app.use((_req, _res, next) => next(notFound("No such endpoint.")));
app.use(errorHandler);

module.exports = app;
