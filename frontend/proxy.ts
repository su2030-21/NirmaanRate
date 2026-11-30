import { NextResponse, type NextRequest } from "next/server";

// Forwards /api/* to the Express API on the same origin, so the login cookie stays first-party (plan p9).
// The shared secret tells the API this request came through us, so it may trust our X-Forwarded-For hop
// when it works out the client IP for rate limits.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

export function proxy(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.delete("x-nr-proxy"); // never pass on a value a browser made up
  if (process.env.PROXY_SECRET) headers.set("x-nr-proxy", process.env.PROXY_SECRET);
  return NextResponse.rewrite(new URL(req.nextUrl.pathname + req.nextUrl.search, API_URL), { request: { headers } });
}

export const config = { matcher: "/api/:path*" };
