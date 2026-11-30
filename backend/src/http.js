const { timingSafeEqual } = require("node:crypto");
const { fieldErrors } = require("./schemas");

class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    Object.assign(this, { status, code, fields });
  }
}

const invalid = (fields, message = "Check the highlighted fields.") => new ApiError(400, "validation", message, fields);
const notFound = (message) => new ApiError(404, "not_found", message);
const conflict = (message) => new ApiError(409, "conflict", message);
const forbidden = (message = "Your account can't do this.") => new ApiError(403, "forbidden", message);

/** Validate untrusted input with zod; throws a 400 with per-field messages. */
function parse(schema, input) {
  const r = schema.safeParse(input);
  if (!r.success) throw invalid(fieldErrors(r.error));
  return r.data;
}

/** 2 when the request carries our Next.js proxy's secret (it added one more X-Forwarded-For hop), else 1. */
function proxyHops(sent, secret) {
  if (!secret || !sent) return 1;
  const a = Buffer.from(sent), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b) ? 2 : 1;
}

/** The address `hops` proxies back in X-Forwarded-For (each proxy appends the address it saw). */
function clientIp(xff, socketAddr, hops) {
  const chain = String(xff ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return chain.length >= hops ? chain[chain.length - hops] : socketAddr;
}

/** Final error handler: generic text to clients, detail only in logs (plan p22). */
function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.code, message: err.message, ...(err.fields ? { fields: err.fields } : {}) });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "validation", message: "Request body isn't valid JSON." });
  if (err.type === "entity.too.large") return res.status(413).json({ error: "too_large", message: "Request body is too large." });
  // Unique-violation races (double submit) surface as a clean conflict.
  if (err.code === "23505") return res.status(409).json({ error: "conflict", message: "That already exists." });
  console.error(`[${req.method} ${req.originalUrl}]`, process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test" ? err : (err?.message ?? "Internal error"));
  res.status(500).json({ error: "server", message: "Something went wrong on our side. Try again." });
}

module.exports = { ApiError, invalid, notFound, conflict, forbidden, parse, errorHandler, clientIp, proxyHops };
