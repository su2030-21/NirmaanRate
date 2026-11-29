"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { WAKING } from "@/lib/api";

/** Shown while the API is unreachable and pages are retrying (free hosting sleeps when idle). */
export function WakingBanner() {
  const [waking, setWaking] = useState(false);
  useEffect(() => {
    const onWaking = (e: Event) => setWaking((e as CustomEvent<boolean>).detail);
    window.addEventListener(WAKING, onWaking);
    return () => window.removeEventListener(WAKING, onWaking);
  }, []);
  if (!waking) return null;
  return (
    <div role="status" className="border-b border-aging bg-aging-bg">
      <p className="mx-auto flex max-w-[1120px] items-center gap-2 px-4 py-2 text-sm text-ink">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        The server is waking up. On the free plan this takes about a minute; this page will load by itself.
      </p>
    </div>
  );
}
