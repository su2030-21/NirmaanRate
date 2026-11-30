import type { NextConfig } from "next";

// On Vercel, a missing address would ship a site that quietly talks to localhost (plan finding 16).
// PROXY_SECRET must match the API's, or rate limits fall back to one shared bucket per Vercel server.
if (process.env.VERCEL) {
  for (const k of ["API_URL", "NEXT_PUBLIC_STREAM_URL", "PROXY_SECRET"]) {
    if (!process.env[k]) throw new Error(`${k} must be set in the Vercel project settings (see frontend/README.md).`);
  }
}

// Security headers for every page. CSP without nonces (Next docs, "Without Nonces"): nonces would force every
// page to render per request and lose the static cache. Live prices open an EventSource straight to the API,
// so its origin must be in connect-src. https-only parts are skipped on plain-http localhost (dev and E2E).
const dev = process.env.NODE_ENV === "development";
const https = !!process.env.VERCEL;
const streamUrl = new URL(process.env.NEXT_PUBLIC_STREAM_URL ?? "http://localhost:4000");
if (https && streamUrl.protocol !== "https:") {
  throw new Error(`NEXT_PUBLIC_STREAM_URL must use https:// on Vercel (got ${streamUrl.origin}).`);
}
const streamOrigin = streamUrl.origin;
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' ${streamOrigin}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(https ? ["upgrade-insecure-requests"] : []),
].join("; ");
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=()" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
