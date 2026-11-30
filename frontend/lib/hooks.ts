"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

/** URL search params as page state, so every filter view is a shareable deep link. */
export function useQueryState() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const set = useCallback((patch: Record<string, string | number | null | undefined>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k); else next.set(k, String(v));
    }
    const qs = next.toString();
    router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
  }, [sp, router, path]);
  const num = (k: string) => { const v = sp.get(k); return v == null || v === "" || isNaN(Number(v)) ? null : Number(v); };
  return { sp, set, num };
}

const CITY_KEY = "nirmaanrate.city";
/** The remembered city, else the user's, else the first listed; only ids that really exist. */
export function preferredCity(cityIds: number[], userCityId?: number) {
  let saved = 0;
  try { saved = Number(localStorage.getItem(CITY_KEY)); } catch { /* storage blocked */ }
  return [saved, userCityId].find((id) => id && cityIds.includes(id)) ?? cityIds[0];
}
export function rememberCity(id: number) {
  try { localStorage.setItem(CITY_KEY, String(id)); } catch { /* ignore */ }
}

/** Load async data with loading/error state; `deps` re-run it, `reload` re-runs on demand.
 *  State is set only in promise callbacks, and `loading` is derived from which key last loaded. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const key = JSON.stringify(deps);
  const [res, setRes] = useState<{ key: string | null; data: T | null; error: Error | null }>({ key: null, data: null, error: null });
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const load = useCallback(() => {
    const id = ++seq.current;
    return fn().then(
      (data) => { if (id === seq.current) setRes({ key, data, error: null }); },
      (error: Error) => { if (id === seq.current) setRes((r) => ({ key, data: r.data, error })); },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures the caller's deps
  }, [key]);
  useEffect(() => { load(); }, [load]);
  const reload = useCallback((quiet = false) => {
    if (!quiet) setBusy(true);
    return load().finally(() => setBusy(false));
  }, [load]);
  const setData = useCallback((u: T | null | ((cur: T | null) => T | null)) =>
    setRes((r) => ({ ...r, data: typeof u === "function" ? (u as (c: T | null) => T | null)(r.data) : u })), []);
  return { data: res.data, error: res.key === key ? res.error : null, loading: res.key !== key || busy, reload, setData };
}

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
