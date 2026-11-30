// Live price events over SSE, opened directly on the API origin: a Vercel rewrite is not a safe
// carrier for a long-lived stream (plan p24). EventSource reconnects and sends Last-Event-ID itself.

export type PriceEvent = { type: "price"; id: number; materialId: number; cityId: number; supplierId: number; at: string };
export type LiveStatus = "live" | "reconnecting" | "polling";

const STREAM_URL = process.env.NEXT_PUBLIC_STREAM_URL ?? "http://localhost:4000";
const BATCH_MS = 300;
const SPREAD_MS = 1_500; // random extra wait, so every open page in a city doesn't refetch at the same instant
const POLL_MS = 20_000;
const RETRY_MS = 60_000;

/**
 * Calls `onChange` when prices may have changed: with the newest event, or null when the page should
 * simply refetch (stream reset, or polling). Events arriving close together (a reconnect replays up to
 * 50) are batched into one call, so one reconnect doesn't trigger 50 refetches.
 */
export function subscribe(where: { cityId: number; materialId?: number }, onChange: (e: PriceEvent | null) => void, onStatus?: (s: LiveStatus) => void) {
  let latest: PriceEvent | null = null;
  let batch: ReturnType<typeof setTimeout> | undefined;
  let poll: ReturnType<typeof setInterval> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let es: EventSource | null = null;
  let closed = false;
  const queue = (e: PriceEvent | null) => {
    latest = e;
    batch ??= setTimeout(() => { batch = undefined; onChange(latest); }, BATCH_MS + Math.random() * SPREAD_MS);
  };

  const q = new URLSearchParams({ city: String(where.cityId), ...(where.materialId ? { material: String(where.materialId) } : {}) });
  const open = () => {
    const src = (es = new EventSource(`${STREAM_URL}/api/stream?${q}`));
    src.onmessage = (m) => queue(JSON.parse(m.data));
    src.addEventListener("reset", () => queue(null));
    src.onopen = () => { clearInterval(poll); poll = undefined; onStatus?.("live"); };
    src.onerror = () => {
      if (src.readyState !== EventSource.CLOSED) return onStatus?.("reconnecting"); // the browser retries itself
      // Refused (e.g. too many connections, or the API was restarting): poll (plan p24 fallback), retry live later.
      onStatus?.("polling");
      poll ??= setInterval(() => queue(null), POLL_MS);
      retry = setTimeout(() => { if (!closed) open(); }, RETRY_MS);
    };
  };
  open();
  return () => { closed = true; es?.close(); clearTimeout(batch); clearInterval(poll); clearTimeout(retry); };
}
