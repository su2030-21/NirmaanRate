"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ArrowRight, Search, SlidersHorizontal } from "lucide-react";
import { getMeta, listMaterials, type MaterialRow } from "@/lib/api";
import { rupees, UNIT_LABEL } from "@/lib/format";
import { preferredCity, rememberCity, useDebounced, useLoad, useQueryState } from "@/lib/hooks";
import { subscribe } from "@/lib/live";
import { useSession } from "@/lib/session";
import type { Category } from "@/lib/types";
import { Change, EmptyState, ErrorState, Field, FreshPill, inputCls, cx } from "@/components/ui";

const CATEGORIES: { id: Category | ""; label: string; noun: string }[] = [
  { id: "", label: "All", noun: "building material" },
  { id: "cement", label: "Cement", noun: "cement" },
  { id: "steel", label: "TMT steel", noun: "TMT steel" },
  { id: "sand", label: "Sand", noun: "sand" },
  { id: "aggregate", label: "Aggregate", noun: "aggregate" },
  { id: "bricks", label: "Bricks", noun: "brick" },
  { id: "blocks", label: "Blocks & stone", noun: "block" },
];

export default function MaterialsPage() {
  return <Suspense fallback={<BoardSkeleton />}><Materials /></Suspense>;
}

function Materials() {
  const { sp, set, num } = useQueryState();
  const { user } = useSession();
  const meta = useLoad(getMeta, []);
  const cityId = num("city") ?? 0;
  const category = (sp.get("cat") ?? "") as Category | "";
  const sort = (sp.get("sort") ?? "category") as "category" | "price" | "rating" | "distance";
  const [q, setQ] = useState(sp.get("q") ?? "");
  const dq = useDebounced(q);
  const [showFilters, setShowFilters] = useState(false);

  // First visit: pick the remembered city or the signed-in user's city.
  useEffect(() => { if (!cityId && meta.data) set({ city: preferredCity(meta.data.cities.map((c) => c.id), user?.cityId) }); }, [cityId, user, set, meta.data]);
  useEffect(() => { if (dq !== (sp.get("q") ?? "")) set({ q: dq }); }, [dq, sp, set]);

  const filters = { cityId, q: sp.get("q") ?? "", category, min: num("min"), max: num("max"), supplierId: num("supplier"), localityId: num("loc"), sort };
  const rows = useLoad(() => (cityId ? listMaterials(filters) : Promise.resolve([])), [JSON.stringify(filters)]);

  // Live: a supplier price change in this city refreshes the board quietly.
  useEffect(() => (cityId ? subscribe({ cityId }, () => rows.reload(true)) : undefined), [cityId, rows.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const city = meta.data?.cities.find((c) => c.id === cityId);
  const cat = CATEGORIES.find((c) => c.id === category)!;
  const suppliers = meta.data?.suppliers.filter((s) => s.cityId === cityId) ?? [];
  const localities = meta.data?.localities.filter((l) => l.cityId === cityId) ?? [];
  const activeFilters = [num("supplier"), num("min"), num("max")].filter((x) => x != null).length;

  const grouped = useMemo(() => {
    const data = rows.data ?? [];
    if (sort !== "category") return [{ key: "all", label: "", items: data }];
    return CATEGORIES.slice(1).map((c) => ({ key: c.id, label: c.label, items: data.filter((r) => r.material.category === c.id) })).filter((g) => g.items.length);
  }, [rows.data, sort]);

  const latest = rows.data?.map((r) => r.latest).filter(Boolean).sort((a, b) => a!.days - b!.days)[0];
  const priced = rows.data?.filter((r) => r.low).length ?? 0;

  return (
    <div>
      <section aria-labelledby="board-title" className="mb-6">
        <h1 id="board-title" className="font-display text-[28px] leading-[1.15] font-extrabold text-balance sm:text-[40px]">
          {cat.id ? `What is ${cat.noun}` : "What are building materials"} going for in{" "}
          <span className="relative inline-flex items-center">
            <label htmlFor="city" className="sr-only">City</label>
            <select id="city" value={cityId || ""} onChange={(e) => { rememberCity(+e.target.value); set({ city: e.target.value, supplier: null, loc: null }); }}
              className="appearance-none border-b-4 border-ink bg-transparent pr-7 font-display font-extrabold text-ink focus:outline-none focus-visible:outline-2">
              {meta.data?.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <span aria-hidden className="pointer-events-none absolute right-0 text-[0.6em]">▾</span>
          </span>
          ?
        </h1>
        <p className="mt-2 max-w-2xl text-ink-2">
          Lowest rate from verified dealers today, before GST. Open a material to see the <strong className="font-semibold text-ink">landed cost</strong>: price plus GST plus an estimated delivery charge to your site.
        </p>
      </section>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Category">
        {CATEGORIES.map((c) => (
          <button key={c.id || "all"} onClick={() => set({ cat: c.id })} aria-pressed={category === c.id}
            className={cx("min-h-11 rounded-sm border px-3 text-sm font-medium", category === c.id ? "border-ink bg-ink text-slip" : "border-line bg-slip text-ink hover:bg-chalk")}>
            {c.label}
          </button>
        ))}
      </div>

      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <label htmlFor="q" className="sr-only">Search materials</label>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
          <input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: OPC 53, 12 mm TMT, M-sand…" className={cx(inputCls, "pl-9")} autoComplete="off" />
        </div>
        <div>
          <label htmlFor="sort" className="sr-only">Sort by</label>
          <select id="sort" value={sort} onChange={(e) => set({ sort: e.target.value === "category" ? null : e.target.value })} className={inputCls}>
            <option value="category">Sort: by category</option>
            <option value="price">Sort: lowest price</option>
            <option value="rating">Sort: best-rated dealer</option>
            <option value="distance">Sort: nearest dealer</option>
          </select>
        </div>
        <button type="button" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} aria-controls="more-filters"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-line bg-slip px-4 text-sm font-medium hover:bg-chalk">
          <SlidersHorizontal className="size-4" aria-hidden /> Filters{activeFilters ? ` (${activeFilters})` : ""}
        </button>
        {showFilters && (
          <div id="more-filters" className="slip grid gap-4 p-4 sm:col-span-3 sm:grid-cols-4">
            <Field id="supplier" label="Supplier">
              <select id="supplier" value={num("supplier") ?? ""} onChange={(e) => set({ supplier: e.target.value })} className={inputCls}>
                <option value="">Any verified supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field id="min" label="Min price (₹, ex-GST)" hint="Per unit of each material">
              <input id="min" type="number" inputMode="decimal" min={0} key={`min-${num("min")}`} defaultValue={num("min") ?? ""} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} onBlur={(e) => set({ min: e.target.value })} className={inputCls} aria-describedby="min-hint" />
            </Field>
            <Field id="max" label="Max price (₹, ex-GST)">
              <input id="max" type="number" inputMode="decimal" min={0} key={`max-${num("max")}`} defaultValue={num("max") ?? ""} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} onBlur={(e) => set({ max: e.target.value })} className={inputCls} />
            </Field>
            <Field id="loc" label="Deliver to" hint="Used for nearest-dealer sort">
              <select id="loc" value={num("loc") ?? ""} onChange={(e) => set({ loc: e.target.value })} className={inputCls} aria-describedby="loc-hint">
                <option value="">City centre</option>
                {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
            {activeFilters > 0 && (
              <button type="button" onClick={() => set({ supplier: null, min: null, max: null })} className="justify-self-start text-sm font-medium text-brick underline underline-offset-4 sm:col-span-4">
                Clear filters
              </button>
            )}
          </div>
        )}
      </form>

      {meta.error ? <ErrorState message="Couldn't load cities. Check your connection and try again." onRetry={() => meta.reload()} />
        : rows.error ? <ErrorState message="Couldn't load prices. Check your connection and try again." onRetry={() => rows.reload()} />
        : rows.loading && !rows.data ? <BoardSkeleton />
        : !rows.data?.length ? (
          <EmptyState title="No materials match that search" body="Try a shorter word like “cement” or “sand”, or clear the filters.">
            <button className="font-medium text-brick underline underline-offset-4" onClick={() => { setQ(""); set({ q: null, cat: null, supplier: null, min: null, max: null }); }}>Clear search and filters</button>
          </EmptyState>
        ) : (
          <section aria-label={`Rate board for ${city?.name ?? "your city"}`} className={cx("on-board overflow-hidden rounded-sm bg-board text-chalk transition-opacity", rows.loading && "opacity-70")}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-board-line px-4 py-3 sm:px-5">
              <p className="font-mono text-xs tracking-[0.16em] text-chalk-dim uppercase">
                Rate board · {city?.name} · {latest ? `updated ${latest.days === 0 ? "today" : `${latest.days} d ago`}` : "no recent updates"}
              </p>
              <p className="font-mono text-xs text-chalk-dim">{priced} of {rows.data.length} materials priced · ex-GST</p>
            </div>
            {grouped.map((g) => (
              <div key={g.key}>
                {g.label && <h2 className="bg-board-2 px-4 py-1.5 font-mono text-[11px] tracking-[0.18em] text-chalk-dim uppercase sm:px-5">{g.label}</h2>}
                <ul>{g.items.map((r) => <BoardRow key={r.material.id} row={r} cityId={cityId} locId={num("loc")} cityName={city?.name ?? ""} />)}</ul>
              </div>
            ))}
          </section>
        )}
      <p className="mt-3 text-xs text-ink-2">▲ / ▼ is the 7-day change in the median dealer rate. Stale quotes (older than 30 days) are never shown as the lowest rate.</p>
    </div>
  );
}

function BoardRow({ row, cityId, locId, cityName }: { row: MaterialRow; cityId: number; locId: number | null; cityName: string }) {
  const m = row.material;
  const href = `/compare/${m.id}?city=${cityId}${locId ? `&loc=${locId}` : ""}`;
  return (
    <li className="border-b border-board-line last:border-b-0">
      <Link href={href} className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 hover:bg-board-2 sm:grid-cols-[minmax(0,1.4fr)_auto_7rem_8.5rem_auto] sm:px-5">
        <div className="flex min-w-0 items-baseline gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-chalk">{m.name}</p>
            <p className="truncate text-xs text-chalk-dim">{m.spec}</p>
          </div>
          <span className="leader hidden sm:block" aria-hidden />
        </div>
        <div className="text-right">
          {row.low ? (
            <p className="font-mono text-xl font-semibold text-chalk tabular sm:text-2xl">
              {rupees(row.low.price, true)}<span className="ml-1 text-xs font-normal text-chalk-dim">/{UNIT_LABEL[m.unit].one}</span>
            </p>
          ) : (
            <p className="text-sm text-chalk-dim">{row.offerCount ? "Only stale quotes" : `No dealer in ${cityName} yet`}</p>
          )}
        </div>
        <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 sm:col-span-1 sm:block">
          <Change pct={row.change7} onBoard />
        </div>
        <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1">
          {row.low ? <FreshPill fresh={row.low.fresh} /> : row.latest ? <FreshPill fresh={row.latest} /> : null}
          <span className="text-xs text-chalk-dim">{row.offerCount} {row.offerCount === 1 ? "dealer" : "dealers"}</span>
        </div>
        <span className="col-span-2 inline-flex items-center gap-1 text-sm font-semibold text-chalk underline decoration-chalk-dim underline-offset-4 sm:col-span-1">
          Compare <span className="sr-only">{m.name} prices</span><ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>
    </li>
  );
}

function BoardSkeleton() {
  return (
    <div className="overflow-hidden rounded-sm bg-board p-4" aria-busy aria-label="Loading rates">
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="mb-3 h-12 rounded-sm bg-board-2" />
      ))}
    </div>
  );
}
