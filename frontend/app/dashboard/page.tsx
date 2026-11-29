"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { BookmarkX, Check, History, Pencil, Plus, Power, X } from "lucide-react";
import {
  addPrice, ApiError, buyerDashboard, confirmUnchanged, getMeta, priceHistory, setListingActive, setSaved, supplierConsole, updateProfile, type Listing,
} from "@/lib/api";
import { dateTime, DEFAULT_QTY, qtyLabel, rupees, UNIT_LABEL } from "@/lib/format";
import { useLoad } from "@/lib/hooks";
import type { Price, SessionUser, Stock } from "@/lib/types";
import { RequireRole } from "@/components/RequireRole";
import { AccountSecurity, ConfirmEmailBanner } from "@/components/AccountSecurity";
import { useToast } from "@/components/Toast";
import { btn, Button, describe, EmptyState, ErrorState, Field, FreshPill, inputCls, PageTitle, Skeleton, Stars, StockTag, STOCK_OPTIONS, TextLink, cx } from "@/components/ui";

export default function DashboardPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <RequireRole>{(u) => (u.role === "supplier" ? <SupplierView user={u} /> : u.role === "admin" ? <AdminRedirect /> : <BuyerView user={u} />)}</RequireRole>
    </Suspense>
  );
}

function AdminRedirect() {
  const router = useRouter();
  useEffect(() => router.replace("/admin"), [router]);
  return <Skeleton className="h-40" />;
}

const Tile = ({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) => (
  <div className="slip p-4">
    <p className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{label}</p>
    <p className="mt-1 font-mono text-3xl font-semibold tabular">{value}</p>
    {sub && <p className="text-xs text-ink-2">{sub}</p>}
  </div>
);

/* ---------------- buyer ---------------- */

function BuyerView({ user }: { user: SessionUser }) {
  const res = useLoad(buyerDashboard, [user.id]);
  const meta = useLoad(getMeta, []);
  const toast = useToast();
  const d = res.data;
  const city = meta.data?.cities.find((c) => c.id === user.cityId);
  const quick = meta.data?.materials.filter((m) => ["opc53", "tmt12", "msand", "agg20", "aac"].includes(m.slug)) ?? [];

  const unsave = async (id: number, name: string) => {
    res.setData((cur) => cur && { ...cur, saved: cur.saved.filter((s) => s.supplier.id !== id) });
    try { await setSaved(id, false); toast(`${name} removed from saved suppliers.`); } catch { toast("Couldn't remove. Try again.", "error"); res.reload(true); }
  };

  return (
    <div>
      <PageTitle eyebrow="Dashboard" title={`Namaskara, ${user.name.split(" ")[0]}`}>
        <Link href={`/materials?city=${user.cityId}`} className={btn("primary")}>Compare prices</Link>
      </PageTitle>
      {res.error ? <ErrorState onRetry={() => res.reload()} /> : !d ? <div className="grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div> : (
        <>
          <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Saved suppliers" value={d.counts.saved} />
            <Tile label="Awaiting reply" value={d.counts.open} />
            <Tile label="Replied" value={d.counts.replied} sub="Rate suppliers after they reply" />
            <Tile label="Comparisons" value={d.counts.comparisons} sub="Price checks you've run" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section aria-labelledby="saved-h">
              <h2 id="saved-h" className="mb-3 font-display text-xl font-extrabold">Saved suppliers</h2>
              {!d.saved.length ? <EmptyState title="No saved suppliers yet" body="Tap Save on a comparison to keep a dealer here."><TextLink href="/materials">Find suppliers</TextLink></EmptyState> : (
                <ul className="slip divide-y divide-rule">
                  {d.saved.map((s) => (
                    <li key={s.supplier.id} className="flex flex-wrap items-center gap-3 p-4">
                      <div className="min-w-0 flex-1">
                        {s.listed ? <Link href={`/suppliers/${s.supplier.id}`} className="font-semibold underline decoration-rule underline-offset-4 hover:decoration-ink">{s.supplier.name}</Link> : <span className="font-semibold">{s.supplier.name}</span>}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                          <span>{s.city}</span><Stars avg={s.rating.avg} count={s.rating.count} compact />
                          {s.latest && <FreshPill fresh={s.latest} />}
                          {!s.listed && <span className="text-stale">Not currently listed</span>}
                        </div>
                      </div>
                      <Button variant="ghost" onClick={() => unsave(s.supplier.id, s.supplier.name)} aria-label={`Remove ${s.supplier.name} from saved`}><BookmarkX className="size-4" aria-hidden />Remove</Button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="inq-h">
              <div className="mb-3 flex items-baseline justify-between">
                <h2 id="inq-h" className="font-display text-xl font-extrabold">Recent inquiries</h2>
                <TextLink href="/inquiries" className="text-sm">All inquiries</TextLink>
              </div>
              {!d.inquiries.length ? <EmptyState title="No inquiries yet" body="Send one from any comparison to get a confirmed rate." /> : (
                <ul className="slip divide-y divide-rule">
                  {d.inquiries.map((i) => (
                    <li key={i.id} className="p-4">
                      <Link href="/inquiries" className="font-semibold underline decoration-rule underline-offset-4">{i.material.name} · {qtyLabel(i.quantity, i.material.unit)}</Link>
                      <p className="text-sm text-ink-2">{i.supplierName} · {i.status === "sent" ? "awaiting reply" : i.status} · {dateTime(i.updatedAt)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section aria-labelledby="quick-h" className="mt-8">
            <h2 id="quick-h" className="mb-3 font-display text-xl font-extrabold">Quick compare in {city?.name}</h2>
            <div className="flex flex-wrap gap-2">
              {quick.map((m) => <Link key={m.id} href={`/compare/${m.id}?city=${user.cityId}&qty=${DEFAULT_QTY[m.unit]}`} className={btn("secondary")}>{m.name}</Link>)}
            </div>
          </section>
        </>
      )}
      <AccountSecurity />
    </div>
  );
}

/* ---------------- supplier ---------------- */

function SupplierView({ user }: { user: SessionUser }) {
  const res = useLoad(supplierConsole, [user.id]);
  const meta = useLoad(getMeta, []);
  const toast = useToast();
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [historyFor, setHistoryFor] = useState<Listing | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const d = res.data;
  if (res.error) return <ErrorState onRetry={() => res.reload()} />;
  if (!d) return <div className="space-y-3"><Skeleton className="h-10 w-72" /><Skeleton className="h-64" /></div>;

  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast(ok); res.reload(true); } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  };
  const listedIds = new Set(d.listings.filter((l) => l.current || l.held).map((l) => l.material.id));
  const unlisted = meta.data?.materials.filter((m) => !listedIds.has(m.id)) ?? [];

  return (
    <div>
      <PageTitle eyebrow="Dashboard · supplier view" title={d.supplier.name}>
        <Link href={`/suppliers/${d.supplier.id}`} className={btn("secondary")}>View public profile</Link>
      </PageTitle>

      <ConfirmEmailBanner />
      {!d.verified && (
        <p className="mb-5 rounded-sm border border-aging bg-aging-bg px-4 py-3 text-sm" role="status">
          <strong>Waiting for verification.</strong> An admin is checking GSTIN {d.supplier.gstin}. You can add rates now; buyers see them once you&apos;re verified.
        </p>
      )}

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Open inquiries" value={d.counts.open} sub={`${d.counts.total} total`} />
        <Tile label="Rating" value={d.rating.avg?.toFixed(1) ?? "—"} sub={`${d.rating.count} reviews`} />
        <Tile label="Listed rates" value={d.listings.filter((l) => l.current && l.active).length} />
        <Tile label="Stale rates" value={d.counts.stale} sub="Older than 30 days, not ranked lowest" />
      </div>

      <section aria-labelledby="rates-h">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="rates-h" className="font-display text-xl font-extrabold">Your rates</h2>
          <Button onClick={() => setEditing("new")} disabled={!unlisted.length}><Plus className="size-4" aria-hidden />Add rate</Button>
        </div>
        <p className="mb-3 text-sm text-ink-2">Confirm a price each week even when it hasn&apos;t changed. Fresh rates rank higher and get more inquiries.</p>
        {editing === "new" && <PriceForm materials={unlisted} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); res.reload(true); }} />}

        {!d.listings.length && editing !== "new" ? <EmptyState title="No rates yet" body="Add your first rate so buyers in your city can find you." /> : (
          <ul className="space-y-3">
            {d.listings.map((l) => {
              const m = l.material;
              return (
                <li key={m.id} className={cx("slip p-4", !l.active && "opacity-75")}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <div className="min-w-[12rem] flex-1">
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-xs text-ink-2">{m.spec}</p>
                    </div>
                    <p className="font-mono text-xl font-semibold tabular">{l.current ? <>{rupees(l.current.price, true)}<span className="text-sm font-normal text-ink-2"> /{UNIT_LABEL[m.unit].one}</span></> : <span className="text-base text-ink-2">No approved rate</span>}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {l.fresh && <FreshPill fresh={l.fresh} />}
                      {l.current && <StockTag stock={l.current.stock} />}
                      {!l.active && <span className="text-xs font-semibold text-ink-2">Deactivated · hidden from buyers</span>}
                    </div>
                  </div>
                  {l.held && (
                    <p className="mt-3 rounded-sm border border-aging bg-aging-bg px-3 py-2 text-sm" role="status">
                      New rate {rupees(l.held.price, true)} is held for admin review because it moved more than 30% from your last approved rate. Buyers still see {l.current ? rupees(l.current.price, true) : "no price"}.
                    </p>
                  )}
                  {editing === m.id ? (
                    <PriceForm materials={[m]} initial={l.current} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); res.reload(true); }} />
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="secondary" disabled={!l.current || !!l.held || !l.active} loading={busy === `c${m.id}`}
                        onClick={() => run(`c${m.id}`, () => confirmUnchanged(m.id), `${m.name}: price confirmed for today.`)}>
                        <Check className="size-4" aria-hidden />Confirm unchanged
                      </Button>
                      <Button variant="secondary" onClick={() => setEditing(m.id)}><Pencil className="size-4" aria-hidden />Edit price</Button>
                      <Button variant="ghost" onClick={() => setHistoryFor(l)} disabled={!l.rows}><History className="size-4" aria-hidden />History</Button>
                      {l.rows > 0 && (
                        <Button variant={l.active ? "ghost" : "secondary"} loading={busy === `a${m.id}`}
                          onClick={() => run(`a${m.id}`, () => setListingActive(m.id, !l.active), l.active ? `${m.name} hidden from buyers.` : `${m.name} is listed again.`)}>
                          <Power className="size-4" aria-hidden />{l.active ? "Deactivate" : "Reactivate"}
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ProfileForm key={d.supplier.id} supplier={d.supplier} onSaved={() => res.reload(true)} />
      <AccountSecurity />
      <HistoryDialog listing={historyFor} onClose={() => setHistoryFor(null)} />
    </div>
  );
}

function PriceForm({ materials, initial, onCancel, onSaved }: { materials: { id: number; name: string; unit: keyof typeof UNIT_LABEL; minPlausible: number; maxPlausible: number }[]; initial?: Price | null; onCancel: () => void; onSaved: () => void }) {
  const [materialId, setMaterialId] = useState<number | "">(materials.length === 1 ? materials[0].id : "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [stock, setStock] = useState<Stock>(initial?.stock ?? "in_stock");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const m = materials.find((x) => x.id === materialId);
  const id = `pf-${materials.length === 1 ? materials[0].id : "new"}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr({});
    try {
      const out = await addPrice({ materialId, price, stock });
      toast(out.status === "flagged" ? "Price saved and held for admin review (moved more than 30%)." : out.status === "hidden_unverified" ? "Price saved. Buyers see it after verification." : out.status === "inactive" ? "Price saved. This listing is deactivated, so buyers don't see it until you reactivate." : "Price saved. Open comparison pages update now.");
      onSaved();
    } catch (x) { const a = x as ApiError; setErr(Object.keys(a.fields).length ? a.fields : { form: a.message }); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="slip mt-3 mb-3 grid gap-3 border-ink p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-start">
      <Field id={`${id}-m`} label="Material" error={err.materialId}>
        <select {...describe(`${id}-m`, err.materialId)} value={materialId} onChange={(e) => setMaterialId(e.target.value ? +e.target.value : "")} className={inputCls} disabled={materials.length === 1}>
          {materials.length > 1 && <option value="">Choose a material</option>}
          {materials.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </Field>
      <Field id={`${id}-p`} label={`Price per ${m ? UNIT_LABEL[m.unit].one : "unit"} (₹, ex-GST)`} error={err.price} hint={m ? `Allowed ₹ ${m.minPlausible} to ₹ ${m.maxPlausible}` : undefined}>
        <input {...describe(`${id}-p`, err.price, !!m)} type="number" inputMode="decimal" step="0.1" min={0} value={price} onChange={(e) => setPrice(e.target.value)} className={cx(inputCls, "tabular")} />
      </Field>
      <Field id={`${id}-s`} label="Stock">
        <select id={`${id}-s`} value={stock} onChange={(e) => setStock(e.target.value as Stock)} className={inputCls}>
          {STOCK_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </Field>
      <div className="flex gap-2 sm:pt-6">
        <Button type="submit" loading={busy}>Save price</Button>
        <Button type="button" variant="ghost" onClick={onCancel} aria-label="Cancel"><X className="size-4" aria-hidden /></Button>
      </div>
      {err.form && <p className="text-sm text-stale sm:col-span-4" role="alert">{err.form}</p>}
    </form>
  );
}

function ProfileForm({ supplier, onSaved }: { supplier: { phone: string; hours: string; about: string }; onSaved: () => void }) {
  const [v, setV] = useState({ phone: supplier.phone, hours: supplier.hours, about: supplier.about });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr({});
    try { await updateProfile(v); toast("Profile saved."); onSaved(); } catch (x) { const a = x as ApiError; setErr(Object.keys(a.fields).length ? a.fields : { form: a.message }); } finally { setBusy(false); }
  };
  return (
    <section aria-labelledby="profile-h" className="mt-10">
      <h2 id="profile-h" className="mb-3 font-display text-xl font-extrabold">Profile buyers see</h2>
      <form onSubmit={submit} noValidate className="slip grid gap-4 p-4 sm:grid-cols-2">
        <Field id="pphone" label="Phone" error={err.phone}><input {...describe("pphone", err.phone)} type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} className={inputCls} /></Field>
        <Field id="phours" label="Opening hours" error={err.hours}><input {...describe("phours", err.hours)} value={v.hours} onChange={(e) => setV({ ...v, hours: e.target.value })} className={inputCls} /></Field>
        <Field id="pabout" label="About" error={err.about} className="sm:col-span-2"><textarea {...describe("pabout", err.about)} rows={3} maxLength={400} value={v.about} onChange={(e) => setV({ ...v, about: e.target.value })} className={cx(inputCls, "py-2")} /></Field>
        {err.form && <p className="text-sm text-stale sm:col-span-2" role="alert">{err.form}</p>}
        <div><Button type="submit" variant="secondary" loading={busy}>Save profile</Button></div>
      </form>
    </section>
  );
}

function HistoryDialog({ listing, onClose }: { listing: Listing | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const hist = useLoad(() => (listing ? priceHistory(listing.material.id) : Promise.resolve([] as Price[])), [listing?.material.id]);
  useEffect(() => { if (listing) ref.current?.showModal(); else ref.current?.close(); }, [listing]);
  const rows = hist.data ?? [];
  const pts = rows.filter((r) => r.reviewStatus === "ok").slice(0, 30).reverse();
  const lo = Math.min(...pts.map((p) => p.price)), hi = Math.max(...pts.map((p) => p.price));
  const path = pts.map((p, i) => `${i ? "L" : "M"}${(i / Math.max(1, pts.length - 1)) * 300},${hi === lo ? 30 : 56 - ((p.price - lo) / (hi - lo)) * 52}`).join(" ");
  const unit = listing ? UNIT_LABEL[listing.material.unit].one : "";

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="hist-h" className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-sm border border-ink bg-slip p-0 text-ink backdrop:bg-ink/50">
      <div className="flex items-center justify-between border-b border-rule px-5 py-3">
        <h2 id="hist-h" className="font-semibold">Price history · {listing?.material.name}</h2>
        <button onClick={onClose} className="grid size-11 place-items-center rounded-sm hover:bg-chalk" aria-label="Close history"><X className="size-5" aria-hidden /></button>
      </div>
      <div className="max-h-[70vh] overflow-y-auto p-5">
        {hist.loading ? <Skeleton className="h-40" /> : (
          <>
            {pts.length > 1 && (
              <figure className="mb-4">
                <svg viewBox="0 0 300 60" className="h-20 w-full" role="img" aria-label={`Approved price moved between ${rupees(lo, true)} and ${rupees(hi, true)} per ${unit} over the last ${pts.length} updates`}>
                  <path d={path} fill="none" stroke="var(--color-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                </svg>
                <figcaption className="flex justify-between font-mono text-xs text-ink-2 tabular"><span>low {rupees(lo, true)}</span><span>high {rupees(hi, true)}</span></figcaption>
              </figure>
            )}
            <table className="w-full text-sm">
              <caption className="sr-only">Every price you entered, newest first</caption>
              <thead><tr className="border-b border-rule text-left text-xs text-ink-2 uppercase"><th scope="col" className="py-2">When</th><th scope="col" className="py-2 text-right">Rate / {unit}</th><th scope="col" className="py-2 pl-3">Status</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-rule last:border-0">
                    <td className="py-2">{dateTime(r.priceDate)}{r.source === "unchanged" && <span className="text-ink-2"> · confirmed</span>}</td>
                    <td className="py-2 text-right font-mono tabular">{rupees(r.price, true)}</td>
                    <td className={cx("py-2 pl-3 text-xs font-semibold", r.reviewStatus === "ok" ? "text-fresh" : r.reviewStatus === "flagged" ? "text-aging" : "text-stale")}>
                      {r.reviewStatus === "ok" ? "Approved" : r.reviewStatus === "flagged" ? "Held for review" : "Rejected"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-ink-2">History is never edited. Each change is a new row.</p>
          </>
        )}
      </div>
    </dialog>
  );
}
