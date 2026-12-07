"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { MessageSquarePlus, Phone, X } from "lucide-react";
import { ApiError, closeInquiry, createInquiry, getMeta, getSupplier, listInquiries, replyInquiry, type InquiryRow } from "@/lib/api";
import { dateTime, qtyLabel, rupees, UNIT_LABEL } from "@/lib/format";
import { useLoad, useQueryState } from "@/lib/hooks";
import type { InquiryStatus, SessionUser } from "@/lib/types";
import { RequireRole } from "@/components/RequireRole";
import { ReviewForm } from "@/components/ReviewForm";
import { useToast } from "@/components/Toast";
import { Button, describe, EmptyState, ErrorState, Field, inputCls, PageTitle, Skeleton, cx } from "@/components/ui";

const STATUS: Record<InquiryStatus, { label: string; cls: string }> = {
  sent: { label: "Awaiting reply", cls: "border-aging text-aging bg-aging-bg" },
  replied: { label: "Replied", cls: "border-fresh text-fresh bg-fresh-bg" },
  closed: { label: "Closed", cls: "border-line text-ink-2 bg-chalk" },
};

export default function InquiriesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64" />}>
      <RequireRole roles={["contractor", "supplier"]}>{(u) => <Inquiries user={u} />}</RequireRole>
    </Suspense>
  );
}

function Inquiries({ user }: { user: SessionUser }) {
  const { sp, set } = useQueryState();
  const list = useLoad(listInquiries, [user.id]);
  const [filter, setFilter] = useState<InquiryStatus | "all">("all");
  const newOpen = sp.get("new") === "1" && user.role === "contractor";

  const rows = list.data ?? [];
  const counts = { all: rows.length, sent: rows.filter((r) => r.status === "sent").length, replied: rows.filter((r) => r.status === "replied").length, closed: rows.filter((r) => r.status === "closed").length };
  const shown = filter === "all" ? rows : rows.filter((r) => r.status === filter);

  return (
    <div>
      <PageTitle eyebrow={user.role === "supplier" ? "Supplier inbox" : "Your inquiries"} title={user.role === "supplier" ? "Buyer inquiries" : "Inquiries"}>
        {user.role === "contractor" && !newOpen && <Button onClick={() => set({ new: 1 })}><MessageSquarePlus className="size-4" aria-hidden />New inquiry</Button>}
      </PageTitle>

      {newOpen && <NewInquiry onClose={() => set({ new: null, supplier: null, material: null, qty: null, loc: null })} onSent={() => list.reload(true)} />}

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {(["all", "sent", "replied", "closed"] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
            className={cx("min-h-11 rounded-sm border px-3 text-sm font-medium", filter === k ? "border-ink bg-ink text-slip" : "border-line bg-slip hover:bg-chalk")}>
            {k === "all" ? "All" : STATUS[k].label} <span className="tabular opacity-80">({counts[k]})</span>
          </button>
        ))}
      </div>

      {list.error ? <ErrorState onRetry={() => list.reload()} />
        : list.loading && !list.data ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div>
        : !shown.length ? (
          <EmptyState title={rows.length ? "Nothing in this view" : user.role === "supplier" ? "No inquiries yet" : "You haven't sent an inquiry yet"}
            body={user.role === "supplier" ? "Buyers see you when your rates are fresh. Confirm your prices on the dashboard to rank higher." : "Compare a material, pick a supplier and send an inquiry with your quantity."}>
            {user.role === "supplier" ? <Link className="font-medium text-brick underline underline-offset-4" href="/dashboard">Update your rates</Link>
              : <Link className="font-medium text-brick underline underline-offset-4" href="/materials">Compare prices</Link>}
          </EmptyState>
        ) : (
          <ul className="space-y-4">{shown.map((i) => <InquiryCard key={i.id} i={i} user={user} onChange={() => list.reload(true)} />)}</ul>
        )}
    </div>
  );
}

function InquiryCard({ i, user, onChange }: { i: InquiryRow; user: SessionUser; onChange: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const supplier = user.role === "supplier";
  const unit = i.material.unit;

  const close = async () => {
    if (!confirm("Close this inquiry? You can't reply to it after closing.")) return;
    setBusy(true);
    try { await closeInquiry(i.id); toast("Inquiry closed."); onChange(); } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(false); }
  };

  return (
    <li className="slip p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold">{i.material.name} · <span className="tabular">{qtyLabel(i.quantity, unit)}</span></h2>
          <p className="text-sm text-ink-2">
            {supplier ? <>From <strong className="text-ink">{i.buyerName}</strong></> : <>To <Link href={`/suppliers/${i.supplierId}`} className="font-semibold text-ink underline underline-offset-4">{i.supplierName}</Link></>}
            {i.locality && <> · deliver to {i.locality}</>} · sent {dateTime(i.createdAt)}
          </p>
        </div>
        <span className={cx("rounded-sm border px-2 py-0.5 text-xs font-semibold", STATUS[i.status].cls)}>{STATUS[i.status].label}</span>
      </div>

      <div className="mt-4 space-y-3 text-[15px]">
        <div className="rounded-sm bg-chalk px-4 py-3">
          <p className="mb-0.5 text-xs font-semibold tracking-wide text-ink-2 uppercase">{supplier ? "Buyer" : "You"}</p>
          <p>{i.note || <span className="text-ink-2">No note. Quantity only.</span>}</p>
        </div>
        {i.reply && (
          <div className="ml-4 rounded-sm border-l-4 border-fresh bg-fresh-bg/60 px-4 py-3 sm:ml-10">
            <p className="mb-0.5 text-xs font-semibold tracking-wide text-ink-2 uppercase">{supplier ? "Your reply" : i.supplierName} · {dateTime(i.updatedAt)}</p>
            <p>{i.reply}</p>
            {i.quotedPrice != null && <p className="mt-1 font-mono text-sm tabular">Quoted {rupees(i.quotedPrice, true)} / {UNIT_LABEL[unit].one} ex-GST</p>}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {supplier && i.buyerPhone && <a href={`tel:${i.buyerPhone.replace(/\s/g, "")}`} className="inline-flex min-h-11 items-center gap-2 px-2 text-sm font-medium text-brick underline underline-offset-4"><Phone className="size-4" aria-hidden />{i.buyerPhone}</a>}
        {i.status !== "closed" && <Button variant="ghost" onClick={close} loading={busy} className="text-sm">Close inquiry</Button>}
      </div>

      {supplier && i.status === "sent" && <ReplyForm i={i} onDone={onChange} />}
      {!supplier && i.canReview && <div className="mt-4"><ReviewForm supplierId={i.supplierId} onDone={onChange} compact /></div>}
    </li>
  );
}

function ReplyForm({ i, onDone }: { i: InquiryRow; onDone: () => void }) {
  const [reply, setReply] = useState("");
  const [quotedPrice, setQuotedPrice] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const id = `reply-${i.id}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr({});
    try { await replyInquiry(i.id, { reply, quotedPrice }); toast("Reply sent. The buyer can see it now."); onDone(); }
    catch (x) { const a = x as ApiError; setErr(Object.keys(a.fields).length ? a.fields : { form: a.message }); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-3 border-t border-rule pt-4 sm:grid-cols-[1fr_200px]">
      <Field id={id} label="Your reply" required error={err.reply}>
        <textarea {...describe(id, err.reply)} rows={3} value={reply} onChange={(e) => setReply(e.target.value)} className={cx(inputCls, "py-2")} placeholder="Rate, delivery day, any minimum order…" />
      </Field>
      <Field id={`${id}-p`} label={`Quoted price / ${UNIT_LABEL[i.material.unit].one}`} hint="Optional, ex-GST" error={err.quotedPrice}>
        <input {...describe(`${id}-p`, err.quotedPrice, true)} type="number" inputMode="decimal" min={0} step="0.1" value={quotedPrice} onChange={(e) => setQuotedPrice(e.target.value)} className={cx(inputCls, "tabular")} />
      </Field>
      {err.form && <p className="text-sm text-stale sm:col-span-2" role="alert">{err.form}</p>}
      <div className="sm:col-span-2"><Button type="submit" loading={busy}>Send reply</Button></div>
    </form>
  );
}

function NewInquiry({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const { num } = useQueryState();
  const toast = useToast();
  const meta = useLoad(getMeta, []);
  const [supplierId, setSupplierId] = useState<number | "">(num("supplier") ?? "");
  const sup = useLoad(() => (supplierId ? getSupplier(+supplierId) : Promise.resolve(null)), [supplierId]);
  const [materialId, setMaterialId] = useState<number | "">(num("material") ?? "");
  const [quantity, setQuantity] = useState(num("qty") ? String(num("qty")) : "");
  const [pickedLoc, setLocalityId] = useState<number | "">(num("loc") ?? "");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => { first.current?.focus(); }, []);

  const city = sup.data?.city;
  const rate = sup.data?.rates.find((r) => r.material.id === materialId);
  const localities = meta.data?.localities.filter((l) => l.cityId === city?.id) ?? [];
  // An area from another city (supplier changed) is dropped rather than sent.
  const localityId = localities.some((l) => l.id === pickedLoc) ? pickedLoc : "";
  const loadError = meta.error || (supplierId ? sup.error : null);
  const waitingForData = meta.loading || (!!supplierId && sup.loading);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (waitingForData || loadError) return;
    const payload = { supplierId: supplierId || 0, materialId: materialId || 0, quantity, localityId: localityId || null, note };
    setBusy(true); setErr({});
    try { await createInquiry(payload); toast(`Inquiry sent to ${sup.data?.supplier.name ?? "the supplier"}.`); onSent(); onClose(); }
    catch (x) { const a = x as ApiError; setErr(Object.keys(a.fields).length ? a.fields : { form: a.message }); }
    finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="new-inq" className="slip mb-6 border-2 border-ink p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="new-inq" className="font-display text-xl font-extrabold">New inquiry</h2>
        <button onClick={onClose} className="grid size-11 place-items-center rounded-sm hover:bg-chalk" aria-label="Close new inquiry"><X className="size-5" aria-hidden /></button>
      </div>
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field id="supplierId" label="Supplier" required error={err.supplierId}>
          <select ref={first} {...describe("supplierId", err.supplierId)} value={supplierId} onChange={(e) => { setSupplierId(e.target.value ? +e.target.value : ""); setMaterialId(""); }} className={inputCls}>
            <option value="">Choose a verified supplier</option>
            {meta.data?.cities.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {meta.data!.suppliers.filter((s) => s.cityId === c.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
        <Field id="materialId" label="Material" required error={err.materialId} hint={rate ? `Listed at ${rupees(rate.price, true)} / ${UNIT_LABEL[rate.material.unit].one} ex-GST` : undefined}>
          <select {...describe("materialId", err.materialId, !!rate)} value={materialId} onChange={(e) => setMaterialId(e.target.value ? +e.target.value : "")} className={inputCls} disabled={!sup.data || sup.loading}>
            <option value="">{sup.loading && supplierId ? "Loading rates…" : "Choose a material"}</option>
            {!sup.loading && sup.data?.rates.map((r) => <option key={r.material.id} value={r.material.id}>{r.material.name}</option>)}
          </select>
        </Field>
        <Field id="quantity" label={`Quantity${rate ? ` (${UNIT_LABEL[rate.material.unit].many})` : ""}`} required error={err.quantity}>
          <input {...describe("quantity", err.quantity)} type="number" inputMode="numeric" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={cx(inputCls, "tabular")} />
        </Field>
        <Field id="localityId" label="Deliver to" error={err.localityId}>
          <select {...describe("localityId", err.localityId)} value={localityId} onChange={(e) => setLocalityId(e.target.value ? +e.target.value : "")} className={inputCls} disabled={!city}>
            <option value="">{city ? `Somewhere in ${city.name}` : "Choose a supplier first"}</option>
            {localities.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </Field>
        <Field id="note" label="Note to supplier" hint="Delivery date, site access, brand preference" error={err.note} className="sm:col-span-2">
          <textarea {...describe("note", err.note, true)} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className={cx(inputCls, "py-2")} />
        </Field>
        {loadError && !waitingForData && (
          <p className="text-sm text-stale sm:col-span-2" role="alert">
            Couldn&apos;t load {meta.error ? "suppliers and areas" : "supplier rates"}.{" "}
            <button type="button" className="font-medium underline underline-offset-4" onClick={() => (meta.error ? meta.reload() : sup.reload())}>Try again</button>
          </p>
        )}
        {err.form && <p className="text-sm text-stale sm:col-span-2" role="alert">{err.form}</p>}
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
          <Button type="submit" loading={busy} disabled={waitingForData || !!loadError}>Send inquiry</Button>
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          {waitingForData && (
            <p className="text-sm text-ink-2" role="status">
              {meta.loading ? "Loading suppliers and areas…" : "Loading supplier rates…"}
            </p>
          )}
        </div>
      </form>
    </section>
  );
}
