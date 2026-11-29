"use client";

import Link from "next/link";
import { AlertTriangle, BadgeCheck, Clock, Hourglass, Loader2, Minus, Star, TrendingDown, TrendingUp } from "lucide-react";
import type { Freshness, Stock } from "@/lib/types";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

/* ---------- buttons ---------- */

type Variant = "primary" | "secondary" | "ghost" | "danger" | "hazard";
const VARIANT: Record<Variant, string> = {
  primary: "bg-ink text-slip hover:bg-ink-2 border border-ink",
  secondary: "bg-slip text-ink border border-line hover:bg-chalk",
  ghost: "text-ink hover:bg-ink/5 border border-transparent",
  danger: "bg-slip text-stale border border-stale hover:bg-stale-bg",
  hazard: "bg-hazard text-ink border border-ink hover:brightness-95 font-semibold",
};
export const btn = (v: Variant = "primary", extra = "") =>
  cx("inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-4 text-[15px] font-medium transition-colors duration-150 disabled:opacity-50", VARIANT[v], extra);

export function Button({ variant = "primary", loading, className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean }) {
  return (
    <button {...rest} disabled={rest.disabled || loading} aria-busy={loading || undefined} className={btn(variant, className)}>
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ---------- status ---------- */

const FRESH = {
  fresh: { label: "Fresh", cls: "text-fresh bg-fresh-bg border-fresh/40", Icon: Clock },
  aging: { label: "Aging", cls: "text-aging bg-aging-bg border-aging/40", Icon: Hourglass },
  stale: { label: "Stale", cls: "text-stale bg-stale-bg border-stale/40", Icon: AlertTriangle },
} as const;

export function FreshPill({ fresh, long }: { fresh: Freshness; long?: boolean }) {
  const f = FRESH[fresh.state];
  const when = fresh.days === 0 ? "today" : `${fresh.days}d`;
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap", f.cls)}
      title={`Price last confirmed ${fresh.days === 0 ? "today" : `${fresh.days} days ago`}`}>
      <f.Icon className="size-3.5" aria-hidden />
      {f.label} {long ? (fresh.days === 0 ? "· updated today" : `· updated ${fresh.days} days ago`) : `· ${when}`}
    </span>
  );
}

export function VerifiedStamp({ small }: { small?: boolean }) {
  return (
    <span className={cx("inline-flex -rotate-2 items-center gap-1 rounded-sm border-2 border-fresh font-display font-extrabold uppercase tracking-wider text-fresh", small ? "px-1 text-[10px]" : "px-1.5 py-0.5 text-xs")}>
      <BadgeCheck className={small ? "size-3" : "size-3.5"} aria-hidden /> Verified
    </span>
  );
}

export function Stars({ avg, count, compact }: { avg: number | null; count: number; compact?: boolean }) {
  if (avg == null) return <span className="text-sm text-ink-2">No ratings yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-ink" aria-label={`Rated ${avg} out of 5 from ${count} ${count === 1 ? "review" : "reviews"}`}>
      <Star className="size-4 fill-ink" aria-hidden />
      <span className="font-semibold tabular">{avg.toFixed(1)}</span>
      {!compact && <span className="text-ink-2">({count})</span>}
    </span>
  );
}

const STOCK: Record<Stock, { label: string; cls: string }> = {
  in_stock: { label: "In stock", cls: "text-fresh" },
  limited: { label: "Limited stock", cls: "text-aging" },
  out_of_stock: { label: "Out of stock", cls: "text-stale" },
};
export const StockTag = ({ stock }: { stock: Stock }) => <span className={cx("text-xs font-semibold", STOCK[stock].cls)}>{STOCK[stock].label}</span>;
export const STOCK_OPTIONS = Object.entries(STOCK).map(([value, s]) => ({ value: value as Stock, label: s.label }));

export function Change({ pct, onBoard }: { pct: number | null; onBoard?: boolean }) {
  if (pct == null) return <span className={cx("text-xs", onBoard ? "text-chalk-dim" : "text-ink-2")}>no 7-day data</span>;
  const flat = Math.abs(pct) < 0.3;
  const up = pct > 0;
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  // Price rises are bad news for buyers: up = brick/red, down = green. Text carries the meaning too.
  const color = flat ? (onBoard ? "text-chalk-dim" : "text-ink-2") : up ? (onBoard ? "text-[#ff9b85]" : "text-stale") : onBoard ? "text-[#8fd6a5]" : "text-fresh";
  return (
    <span className={cx("inline-flex items-center gap-1 font-mono text-xs tabular", color)} aria-label={flat ? "Flat over 7 days" : `${up ? "Up" : "Down"} ${Math.abs(pct)}% over 7 days`}>
      <Icon className="size-3.5" aria-hidden />
      {flat ? "flat" : `${up ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`}
    </span>
  );
}

/* ---------- forms ---------- */

export const inputCls = "block w-full min-h-11 rounded-sm border border-line bg-slip px-3 text-[16px] text-ink placeholder:text-ink-2/70 focus:border-ink aria-[invalid=true]:border-stale";

export function Field({ id, label, hint, error, required, children, className }: { id: string; label: string; hint?: string; error?: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-ink">
        {label} {required && <span className="text-stale" aria-hidden>*</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="mt-1 text-xs text-ink-2">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1 flex items-start gap-1 text-sm text-stale" role="alert"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />{error}</p>}
    </div>
  );
}

/** aria props wiring an input to its Field hint/error */
export const describe = (id: string, error?: string, hint?: boolean) => ({
  id, "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

/* ---------- states ---------- */

export const Skeleton = ({ className }: { className?: string }) => <div className={cx("skeleton", className)} aria-hidden />;

export function EmptyState({ title, body, children }: { title: string; body?: string; children?: React.ReactNode }) {
  return (
    <div className="slip px-6 py-10 text-center">
      <p className="font-display text-lg font-extrabold">{title}</p>
      {body && <p className="mx-auto mt-1 max-w-md text-ink-2">{body}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function ErrorState({ message = "Couldn't load this. Check your connection and try again.", onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="slip flex flex-col items-start gap-3 border-stale/50 px-5 py-5 sm:flex-row sm:items-center" role="alert">
      <AlertTriangle className="size-5 text-stale" aria-hidden />
      <p className="flex-1">{message}</p>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-xs font-semibold tracking-[0.14em] text-ink-2 uppercase">{eyebrow}</p>}
        <h1 className="font-display text-3xl leading-tight font-extrabold text-balance sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function TextLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={cx("font-medium text-brick underline decoration-brick/40 underline-offset-4 hover:decoration-brick", className)}>{children}</Link>;
}
