"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, ChevronDown, Info, MapPin, Phone, Radio, SlidersHorizontal } from "lucide-react";
import { getCompare, getMeta, setSaved, type CompareResult, type Offer } from "@/lib/api";
import { DEFAULT_QTY, num, qtyLabel, rupees, UNIT_LABEL } from "@/lib/format";
import { preferredCity, rememberCity, useLoad, useQueryState } from "@/lib/hooks";
import { subscribe, type LiveStatus } from "@/lib/live";
import { useSession } from "@/lib/session";
import { useToast } from "@/components/Toast";
import { btn, Button, EmptyState, ErrorState, Field, FreshPill, inputCls, Skeleton, Stars, StockTag, TextLink, VerifiedStamp, cx } from "@/components/ui";

export default function ComparePage() {
  return <Suspense fallback={<LadderSkeleton />}><Compare /></Suspense>;
}

function Compare() {
  const materialId = Number(useParams<{ id: string }>().id);
  const { sp, set, num: n } = useQueryState();
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const meta = useLoad(getMeta, []);
  const material = meta.data?.materials.find((m) => m.id === materialId);
  const cityId = n("city") ?? 0;
  const qty = n("qty") ?? (material ? DEFAULT_QTY[material.unit] : 0);
  const sort = (sp.get("sort") ?? "landed") as "landed" | "rating" | "distance";
  const [draft, setDraft] = useState<string | null>(null);
  const qtyDraft = draft ?? (qty ? String(qty) : "");
  const [showFilters, setShowFilters] = useState(false);
  const [flash, setFlash] = useState<{ id: number; n: number } | null>(null);

  useEffect(() => { if (!cityId && meta.data) set({ city: preferredCity(meta.data.cities.map((c) => c.id), user?.cityId) }); }, [cityId, user, set, meta.data]);

  const f = { cityId, qty, localityId: n("loc"), supplierId: n("supplier"), min: n("min"), max: n("max"), sort };
  const res = useLoad(() => (cityId && qty ? getCompare(materialId, f) : new Promise<CompareResult>(() => {})), [materialId, JSON.stringify(f)]);

  const [live, setLive] = useState<LiveStatus>("live");
  useEffect(() => {
    if (!cityId) return;
    return subscribe({ cityId, materialId }, (e) => {
      res.reload(true);
      if (!e) return; // a plain refresh (poll or reset): nothing specific to highlight
      setFlash((p) => ({ id: e.supplierId, n: (p?.n ?? 0) + 1 }));
    }, setLive);
  }, [materialId, cityId, res.reload]); // eslint-disable-line react-hooks/exhaustive-deps -- `res` is new every render; `reload` is stable
  const announce = flash ? `Price updated by ${meta.data?.suppliers.find((x) => x.id === flash.id)?.name ?? "a supplier"}.` : "";

  // Journey 2 (plan p13): a guest who tapped Save comes back from sign-in with ?save=<id>; finish it.
  const pendingSave = n("save");
  const saveDone = useRef(false); // effects can run twice (dev mode, session refresh); save once
  useEffect(() => {
    if (!pendingSave || !user || saveDone.current) return;
    saveDone.current = true;
    set({ save: null });
    if (user.role !== "contractor") return toast("Saving suppliers needs a contractor account.", "error");
    setSaved(pendingSave, true).then(() => { toast("Supplier saved to your dashboard."); res.reload(true); }, () => toast("Couldn't save. Try again.", "error"));
  }, [pendingSave, user]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = res.data;
  const unit = material?.unit ?? "bag";
  const best = d?.offers.find((o) => o.supplier.id === d.bestId) ?? null;
  const localities = meta.data?.localities.filter((l) => l.cityId === cityId) ?? [];
  const suppliers = meta.data?.suppliers.filter((s) => s.cityId === cityId) ?? [];
  const activeFilters = [n("supplier"), n("min"), n("max")].filter((x) => x != null).length;
  const allStale = !!d && d.offers.length > 0 && !d.bestId;
  const here = `/compare/${materialId}?${sp.toString()}`;

  const inquire = (o: Offer) => {
    const target = `/inquiries?new=1&supplier=${o.supplier.id}&material=${materialId}&qty=${d?.qty ?? qty}${d?.locality ? `&loc=${d.locality.id}` : ""}`;
    if (!user) return router.push(`/login?next=${encodeURIComponent(target)}`);
    if (user.role !== "contractor") return toast("Inquiries are sent from a contractor account.", "error");
    router.push(target);
  };
  const toggleSave = async (o: Offer) => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`${here}&save=${o.supplier.id}`)}`);
    if (user.role !== "contractor") return toast("Saving suppliers needs a contractor account.", "error");
    const next = !o.saved;
    res.setData((cur) => cur && { ...cur, offers: cur.offers.map((x) => (x.supplier.id === o.supplier.id ? { ...x, saved: next } : x)) });
    try { await setSaved(o.supplier.id, next); toast(next ? `${o.supplier.name} saved to your dashboard.` : "Removed from saved suppliers."); }
    catch { toast("Couldn't save. Try again.", "error"); res.reload(true); }
  };

  if (meta.data && !material) return <EmptyState title="That material isn't listed" body="It may have been removed from the catalogue."><TextLink href="/materials">Back to all materials</TextLink></EmptyState>;

  return (
    <div className="pb-24 lg:pb-0">
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-ink-2">
        <Link href={`/materials?city=${cityId}`} className="underline underline-offset-4 hover:text-ink">Materials</Link>
        <span aria-hidden> / </span>
        <Link href={`/materials?city=${cityId}&cat=${material?.category ?? ""}`} className="capitalize underline underline-offset-4 hover:text-ink">{material?.category}</Link>
        <span aria-hidden> / </span><span aria-current="page">{material?.name}</span>
      </nav>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl leading-tight font-extrabold sm:text-4xl">{material?.name ?? <Skeleton className="h-10 w-72" />}</h1>
          <p className="mt-1 text-ink-2">{material?.spec} · GST {material?.gstPercent}% · priced per {material && UNIT_LABEL[unit].one}</p>
        </div>
        <p className="inline-flex items-center gap-2 text-sm text-ink-2" title="Prices update on this page when a verified supplier changes or confirms a rate.">
          <Radio className={cx("size-4", live === "live" ? "text-fresh" : "text-aging")} aria-hidden />
          {live === "live" ? "Live · prices update here automatically"
            : live === "reconnecting" ? "Reconnecting… prices shown may be a few seconds old"
            : "Live updates paused · checking for new prices every 20 seconds"}
        </p>
        <p className="sr-only" aria-live="polite">{announce}</p>
      </div>

      <section aria-label="Comparison settings" className="slip mb-5 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
        <Field id="city" label="City">
          <select id="city" value={cityId || ""} onChange={(e) => { rememberCity(+e.target.value); set({ city: e.target.value, loc: null, supplier: null }); }} className={inputCls}>
            {meta.data?.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field id="loc" label="Deliver to">
          <select id="loc" value={d?.locality.id ?? n("loc") ?? ""} onChange={(e) => set({ loc: e.target.value })} className={inputCls}>
            {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
        <Field id="qty" label={`Quantity (${UNIT_LABEL[unit].many})`} hint="Press Enter or leave the field to update">
          <input id="qty" type="number" inputMode="numeric" min={1} max={1000000} value={qtyDraft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { const v = Math.round(+qtyDraft); if (v >= 1 && v <= 1_000_000) set({ qty: v }); setDraft(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className={cx(inputCls, "tabular")} aria-describedby="qty-hint" />
        </Field>
        <Field id="sort" label="Sort by">
          <select id="sort" value={sort} onChange={(e) => set({ sort: e.target.value === "landed" ? null : e.target.value })} className={inputCls}>
            <option value="landed">Lowest landed cost</option>
            <option value="rating">Best rated</option>
            <option value="distance">Nearest</option>
          </select>
        </Field>
        <div className="flex items-end">
          <button type="button" onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters} aria-controls="cmp-filters" className={btn("secondary", "w-full")}>
            <SlidersHorizontal className="size-4" aria-hidden /> Filters{activeFilters ? ` (${activeFilters})` : ""}
          </button>
        </div>
        {showFilters && (
          <div id="cmp-filters" className="grid gap-4 border-t border-rule pt-4 sm:col-span-2 sm:grid-cols-3 lg:col-span-5">
            <Field id="supplier" label="Supplier">
              <select id="supplier" value={n("supplier") ?? ""} onChange={(e) => set({ supplier: e.target.value })} className={inputCls}>
                <option value="">All verified suppliers</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field id="min" label={`Min price per ${UNIT_LABEL[unit].one} (₹, ex-GST)`}>
              <input id="min" type="number" inputMode="decimal" min={0} key={`min-${n("min")}`} defaultValue={n("min") ?? ""} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} onBlur={(e) => set({ min: e.target.value })} className={inputCls} />
            </Field>
            <Field id="max" label={`Max price per ${UNIT_LABEL[unit].one} (₹, ex-GST)`}>
              <input id="max" type="number" inputMode="decimal" min={0} key={`max-${n("max")}`} defaultValue={n("max") ?? ""} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} onBlur={(e) => set({ max: e.target.value })} className={inputCls} />
            </Field>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Offers" aria-busy={res.loading && !meta.error}>
          {meta.error ? <ErrorState message="Couldn't load comparison options. Check your connection and try again." onRetry={() => meta.reload()} />
            : res.error ? <ErrorState message="Couldn't load prices. Check your connection and try again." onRetry={() => res.reload()} />
            : !d ? <LadderSkeleton />
            : d.offers.length === 0 ? (
              d.filteredOut > 0 ? (
                <EmptyState title="No offers match your filters" body={`${d.filteredOut} ${d.filteredOut === 1 ? "offer is" : "offers are"} hidden by the supplier or price filter.`}>
                  <Button variant="secondary" onClick={() => set({ supplier: null, min: null, max: null })}>Clear filters</Button>
                </EmptyState>
              ) : (
                <EmptyState title={`No verified suppliers for this material in ${d.city.name} yet.`} body="We list a price only after an admin verifies the dealer.">
                  {d.otherCities.slice(0, 2).map((c) => {
                    const id = meta.data?.cities.find((x) => x.name === c)?.id;
                    return <Button key={c} variant="secondary" onClick={() => set({ city: id, loc: null })}>Try {c}</Button>;
                  })}
                  <TextLink href={`/materials?city=${cityId}`} className="self-center">See what {d.city.name} dealers stock</TextLink>
                </EmptyState>
              )
            ) : (
              <>
                <p className="mb-3 text-sm text-ink-2">
                  {d.offers.length} {d.offers.length === 1 ? "offer" : "offers"} for {qtyLabel(d.qty, unit)} delivered to {d.locality.name}.
                  Transport is estimated at {rupees(d.rate)} per tonne-km.
                </p>
                {allStale && (
                  <div className="mb-4 rounded-sm border border-aging bg-aging-bg px-4 py-3 text-sm text-ink" role="status">
                    <strong>All quotes are older than 30 days.</strong> None is marked lowest. Send an inquiry to ask for a fresh quote.
                  </div>
                )}
                <ol className={cx("space-y-4 transition-opacity", res.loading && "opacity-60")}>
                  {d.offers.map((o) => (
                    <OfferCard key={flash?.id === o.supplier.id ? `${o.supplier.id}-${flash.n}` : o.supplier.id} o={o} d={d}
                      best={o.supplier.id === d.bestId} flash={flash?.id === o.supplier.id}
                      canSave={!user || user.role === "contractor"} onInquire={() => inquire(o)} onSave={() => toggleSave(o)} />
                  ))}
                </ol>
              </>
            )}
        </section>

        <aside className="space-y-4">
          <div className="slip p-4 text-sm">
            <h2 className="mb-2 flex items-center gap-2 font-semibold"><Info className="size-4" aria-hidden /> How landed cost works</h2>
            <p className="text-ink-2">Landed cost is what reaches your site: the dealer&apos;s rate × quantity, plus GST, plus a transport estimate from the dealer&apos;s yard to your area.</p>
            <ul className="mt-3 space-y-1.5 text-ink-2">
              <li><strong className="text-ink">Lowest</strong> goes to the cheapest offer updated in the last 30 days.</li>
              <li><strong className="text-ink">Stale</strong> offers stay visible but are never marked lowest.</li>
              <li>Sudden price jumps over 30% are checked by an admin before buyers see them.</li>
            </ul>
          </div>
          <div className="rounded-sm border border-dashed border-line p-4 text-sm text-ink-2">
            <h2 className="mb-1 font-semibold text-ink">Price outlook</h2>
            <p>Forecasts arrive in Phase 2, once this city has 52 weeks of verified price history.</p>
          </div>
        </aside>
      </div>

      {best && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink bg-slip px-4 py-3 lg:hidden">
          <div className="mx-auto flex max-w-[1120px] items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-ink-2">Best landed · {best.supplier.name}</p>
              <p className="font-mono text-[22px] leading-tight font-semibold tabular">{rupees(best.total)}</p>
            </div>
            <Button variant="hazard" className="min-h-12" onClick={() => inquire(best)}>Send inquiry</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function OfferCard({ o, d, best, flash, canSave, onInquire, onSave }: { o: Offer; d: CompareResult; best: boolean; flash: boolean; canSave: boolean; onInquire: () => void; onSave: () => void }) {
  const unit = d.material.unit;
  const stale = o.fresh.state === "stale";
  const [open, setOpen] = useState(false);
  const Ladder = (
    <dl className="font-mono text-sm tabular">
      <Row k={`${rupees(o.price, true)} × ${qtyLabel(d.qty, unit)}`} v={num(o.subtotal)} />
      <Row k={`+ GST ${d.material.gstPercent}%`} v={num(o.gst)} />
      <Row k={`+ transport (estimate, ${o.km} km)`} v={num(o.transport)} />
      <div className="mt-2 flex items-baseline justify-between border-t-2 border-ink pt-2">
        <dt className="font-display text-sm font-extrabold tracking-wide">LANDED</dt>
        <dd className="font-mono text-2xl font-semibold">{rupees(o.total)}</dd>
      </div>
    </dl>
  );

  return (
    <li className={cx("slip relative overflow-hidden", best && "border-2 border-ink", stale && "opacity-90", flash && "live-flash")}>
      {best && <div className="hazard-tape h-2" aria-hidden />}
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {best && <p className="mb-1 font-display text-xs font-extrabold tracking-[0.14em] uppercase">Lowest landed cost</p>}
            <h2 className="text-lg font-semibold">
              <Link href={`/suppliers/${o.supplier.id}`} className="underline decoration-rule underline-offset-4 hover:decoration-ink">{o.supplier.name}</Link>
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-2">
              <VerifiedStamp small />
              <Stars avg={o.rating.avg} count={o.rating.count} />
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{o.supplier.locality} · {o.km} km</span>
              <FreshPill fresh={o.fresh} />
              <StockTag stock={o.stock} />
            </div>
          </div>
          {stale && <p className="max-w-xs text-sm text-stale">Not counted as lowest. Ask for a fresh rate.</p>}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="hidden sm:block">{Ladder}</div>
          <div className="sm:hidden">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-sm font-extrabold">LANDED</span>
              <span className="font-mono text-[22px] font-semibold tabular">{rupees(o.total)}</span>
            </div>
            <button onClick={() => setOpen((x) => !x)} aria-expanded={open} className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brick">
              See breakdown <ChevronDown className={cx("size-4 transition-transform", open && "rotate-180")} aria-hidden />
            </button>
            {open && <div className="mt-2">{Ladder}</div>}
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
            <Button onClick={onInquire} className="flex-1">Send inquiry</Button>
            {canSave && (
              <Button variant="secondary" onClick={onSave} aria-pressed={o.saved} className="flex-1">
                {o.saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
                {o.saved ? "Saved" : "Save"}
              </Button>
            )}
            <a href={`tel:${o.supplier.phone.replace(/\s/g, "")}`} className={btn("ghost", "flex-1 text-sm")}><Phone className="size-4" aria-hidden />Call</a>
          </div>
        </div>

        {best && d.savingsVsNext != null && d.savingsVsNext > 0 && (
          <p className="mt-3 inline-block rounded-sm bg-ink px-2 py-1 font-mono text-sm text-slip tabular">Saves {rupees(d.savingsVsNext)} vs next</p>
        )}
      </div>
    </li>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex items-baseline gap-2 py-0.5">
    <dt className="text-ink-2">{k}</dt>
    <span className="flex-1 translate-y-[-0.3em] border-b border-dotted border-rule" aria-hidden />
    <dd>{v}</dd>
  </div>
);

function LadderSkeleton() {
  return (
    <div className="space-y-4" aria-busy aria-label="Loading offers">
      {[0, 1, 2].map((i) => (
        <div key={i} className="slip space-y-3 p-5"><Skeleton className="h-5 w-56" /><Skeleton className="h-4 w-80 max-w-full" /><Skeleton className="h-24" /></div>
      ))}
    </div>
  );
}
