"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { Ban, Check, Download, ShieldCheck, X } from "lucide-react";
import { adminOverview, ApiError, blockUser, REPORT_CSV_URL, reviewPrice, saveSettings, verifySupplier, type AdminData } from "@/lib/api";
import { dateOnly, dateTime, num, rupees, UNIT_LABEL } from "@/lib/format";
import { useLoad } from "@/lib/hooks";
import type { Role } from "@/lib/types";
import { RequireRole } from "@/components/RequireRole";
import { useToast } from "@/components/Toast";
import { btn, Button, describe, EmptyState, ErrorState, Field, FreshPill, inputCls, PageTitle, Skeleton, Stars, cx } from "@/components/ui";

export default function AdminPage() {
  return <Suspense fallback={<Skeleton className="h-64" />}><RequireRole roles={["admin"]}>{() => <Admin />}</RequireRole></Suspense>;
}

function Admin() {
  const res = useLoad(adminOverview, []);
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const d = res.data;

  const act = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast(ok); res.reload(true); } catch (e) { toast((e as Error).message, "error"); } finally { setBusy(null); }
  };

  if (res.error) return <ErrorState onRetry={() => res.reload()} />;
  if (!d) return <div className="space-y-3"><Skeleton className="h-10 w-60" /><div className="grid grid-cols-4 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div><Skeleton className="h-64" /></div>;

  const tiles = [
    { label: "Pending suppliers", value: d.counts.pending, href: "#verify" },
    { label: "Flagged prices", value: d.counts.flagged, href: "#flagged" },
    { label: "Stale listings", value: d.counts.stale, href: "#suppliers" },
    { label: "Comparisons, 7 days", value: d.counts.comparisons7d, href: "#analytics" },
  ];

  return (
    <div>
      <PageTitle eyebrow="Admin panel" title="Keep the rates trustworthy">
        <a href={REPORT_CSV_URL} download className={btn("secondary")}><Download className="size-4" aria-hidden />Download CSV report</a>
      </PageTitle>

      <nav aria-label="Admin sections" className="mb-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {[["#verify", "Verification"], ["#flagged", "Flagged prices"], ["#analytics", "Analytics"], ["#suppliers", "Suppliers"], ["#users", "Users"], ["#settings", "Settings"]].map(([h, l]) => (
          <a key={h} href={h} className="inline-flex min-h-11 items-center font-medium text-brick underline underline-offset-4">{l}</a>
        ))}
      </nav>

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <a key={t.label} href={t.href} className={cx("slip block p-4 hover:border-ink", t.value > 0 && t.href.match(/verify|flagged/) && "border-l-4 border-l-aging")}>
            <p className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{t.label}</p>
            <p className="mt-1 font-mono text-3xl font-semibold tabular">{num(t.value)}</p>
          </a>
        ))}
      </div>

      <section id="verify" aria-labelledby="verify-h" className="mb-10 scroll-mt-20">
        <h2 id="verify-h" className="mb-3 font-display text-xl font-extrabold">Supplier verification</h2>
        {!d.pending.length ? <EmptyState title="No suppliers waiting" body="New supplier registrations appear here for a GSTIN check." /> : (
          <ul className="space-y-3">
            {d.pending.map((s) => (
              <li key={s.id} className="slip flex flex-wrap items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm text-ink-2">{s.ownerName} · {s.city} · registered {dateOnly(s.submitted)}</p>
                  <p className="mt-1 text-sm">GSTIN <span className="font-mono">{s.gstin}</span> · {s.phone} · <span className="capitalize">{s.categories.join(", ") || "no categories yet"}</span></p>
                </div>
                <div className="flex gap-2">
                  <Button loading={busy === `v${s.id}`} onClick={() => act(`v${s.id}`, () => verifySupplier(s.id, true), `${s.name} verified. Their prices are now public.`)}><ShieldCheck className="size-4" aria-hidden />Verify</Button>
                  <Button variant="danger" loading={busy === `b${s.userId}`} onClick={() => confirm(`Block ${s.name}? They won't be able to sign in.`) && act(`b${s.userId}`, () => blockUser(s.userId, true), `${s.name} blocked.`)}><Ban className="size-4" aria-hidden />Block</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="flagged" aria-labelledby="flagged-h" className="mb-10 scroll-mt-20">
        <h2 id="flagged-h" className="mb-1 font-display text-xl font-extrabold">Flagged prices</h2>
        <p className="mb-3 text-sm text-ink-2">Quotes that moved more than 30% from the supplier&apos;s last approved rate. Buyers don&apos;t see them until you approve.</p>
        {!d.flagged.length ? <EmptyState title="Nothing flagged" body="All recent price updates passed the 30% check." /> : (
          <div className="slip overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <caption className="sr-only">Prices held for review</caption>
              <thead><tr className="border-b border-rule text-left text-xs tracking-wide text-ink-2 uppercase">
                <th scope="col" className="px-4 py-3">Supplier</th><th scope="col" className="px-4 py-3">Material</th>
                <th scope="col" className="px-4 py-3 text-right">Previous</th><th scope="col" className="px-4 py-3 text-right">New</th>
                <th scope="col" className="px-4 py-3 text-right">Change</th><th scope="col" className="px-4 py-3">Entered</th><th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>
                {d.flagged.map((f) => (
                  <tr key={f.price.id} className="border-b border-rule last:border-0">
                    <th scope="row" className="px-4 py-3 text-left font-medium">{f.supplier}<span className="block text-xs font-normal text-ink-2">{f.city}</span></th>
                    <td className="px-4 py-3">{f.material.name}</td>
                    <td className="px-4 py-3 text-right font-mono tabular">{f.previous != null ? rupees(f.previous, true) : "—"}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular">{rupees(f.price.price, true)}<span className="font-normal text-ink-2">/{UNIT_LABEL[f.material.unit].short}</span></td>
                    <td className="px-4 py-3 text-right font-mono text-stale tabular">{f.change != null ? `${f.change > 0 ? "+" : ""}${f.change}%` : "—"}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{dateTime(f.price.priceDate)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button variant="secondary" loading={busy === `a${f.price.id}`} onClick={() => act(`a${f.price.id}`, async () => { const r = await reviewPrice(f.price.id, true); if (!r?.current) toast("Approved. The supplier has posted a newer price since, so that one stays live."); }, "Price approved.")}><Check className="size-4" aria-hidden />Approve</Button>
                        <Button variant="danger" loading={busy === `r${f.price.id}`} onClick={() => act(`r${f.price.id}`, () => reviewPrice(f.price.id, false), "Price rejected. The previous rate stays live.")}><X className="size-4" aria-hidden />Reject</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Analytics d={d} />
      <SupplierTable d={d} busy={busy} act={act} />
      <Users d={d} busy={busy} act={act} />
      <Settings value={d.settings.transportRatePerTonneKm} onSaved={() => res.reload(true)} />
    </div>
  );
}

function Analytics({ d }: { d: AdminData }) {
  const max = Math.max(1, ...d.perDay.map((x) => x.count));
  const k = d.kpis;
  const kpis = [
    ["Registered suppliers", `${k.registeredSuppliers}`, `${k.verifiedSuppliers} verified`],
    ["Materials listed", `${k.materialsListed}`, "with a live verified rate"],
    ["Comparisons made", num(k.comparisonsTotal), "all time"],
    ["Engagement rate", `${k.engagementRate}%`, "buyers active in 30 days"],
    ["Supplier update frequency", k.updateEveryDays != null ? `${k.updateEveryDays} d` : "—", "median days between updates"],
  ];
  return (
    <section id="analytics" aria-labelledby="an-h" className="mb-10 scroll-mt-20">
      <h2 id="an-h" className="mb-3 font-display text-xl font-extrabold">Analytics</h2>
      <dl className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map(([label, v, sub]) => (
          <div key={label} className="slip p-4"><dt className="text-xs font-semibold text-ink-2 uppercase">{label}</dt><dd className="mt-1 font-mono text-2xl font-semibold tabular">{v}</dd><dd className="text-xs text-ink-2">{sub}</dd></div>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
        <figure className="slip p-4">
          <figcaption className="mb-3 text-sm font-semibold">Comparisons per day, last 7 days</figcaption>
          <ul className="space-y-2" aria-label="Comparisons per day">
            {d.perDay.map((x, i) => (
              <li key={i} className="grid grid-cols-[3rem_1fr_3rem] items-center gap-2 text-sm">
                <span className="text-ink-2">{x.day}</span>
                <span className="h-4 rounded-sm bg-ink" style={{ width: `${(x.count / max) * 100}%` }} aria-hidden />
                <span className="text-right font-mono tabular">{x.count}</span>
              </li>
            ))}
          </ul>
        </figure>

        <div className="slip overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="px-4 pt-4 text-left text-sm font-semibold">By material</caption>
            <thead><tr className="border-b border-rule text-left text-xs tracking-wide text-ink-2 uppercase">
              <th scope="col" className="px-4 py-2">Material</th><th scope="col" className="px-4 py-2 text-right">Comparisons 7d</th>
              <th scope="col" className="px-4 py-2 text-right">Active suppliers</th><th scope="col" className="px-4 py-2 text-right">Flagged share 30d</th>
            </tr></thead>
            <tbody>
              {[...d.byMaterial].sort((a, b) => b.comparisons - a.comparisons).map((m) => (
                <tr key={m.material.id} className="border-b border-rule last:border-0">
                  <th scope="row" className="px-4 py-2 text-left font-medium">{m.material.name}</th>
                  <td className="px-4 py-2 text-right font-mono tabular">{m.comparisons}</td>
                  <td className="px-4 py-2 text-right font-mono tabular">{m.activeSuppliers}<span className="text-ink-2"> / {m.listedSuppliers}</span></td>
                  <td className={cx("px-4 py-2 text-right font-mono tabular", m.flaggedShare > 0 && "text-aging")}>{m.flaggedShare}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

type Act = (key: string, fn: () => Promise<unknown>, ok: string) => void;

function SupplierTable({ d, busy, act }: { d: AdminData; busy: string | null; act: Act }) {
  return (
    <section id="suppliers" aria-labelledby="sup-h" className="mb-10 scroll-mt-20">
      <h2 id="sup-h" className="mb-3 font-display text-xl font-extrabold">Suppliers</h2>
      <div className="slip overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <caption className="sr-only">All suppliers with update and reply activity</caption>
          <thead><tr className="border-b border-rule text-left text-xs tracking-wide text-ink-2 uppercase">
            <th scope="col" className="px-4 py-2">Supplier</th><th scope="col" className="px-4 py-2">Status</th><th scope="col" className="px-4 py-2">Rating</th>
            <th scope="col" className="px-4 py-2">Last update</th><th scope="col" className="px-4 py-2 text-right">Updates every</th>
            <th scope="col" className="px-4 py-2 text-right">Inquiries</th><th scope="col" className="px-4 py-2 text-right">Reply rate</th><th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {d.bySupplier.map((s) => (
              <tr key={s.supplier.id} className="border-b border-rule last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-medium">
                  <Link href={`/suppliers/${s.supplier.id}`} className="underline decoration-rule underline-offset-4">{s.supplier.name}</Link>
                  <span className="block text-xs font-normal text-ink-2">{s.city}</span>
                </th>
                <td className="px-4 py-2 text-xs font-semibold">{s.blocked ? <span className="text-stale">Blocked</span> : s.supplier.verifiedAt ? <span className="text-fresh">Verified</span> : <span className="text-aging">Pending</span>}</td>
                <td className="px-4 py-2"><Stars avg={s.rating.avg} count={s.rating.count} compact /></td>
                <td className="px-4 py-2">{s.latest ? <FreshPill fresh={s.latest} /> : "—"}</td>
                <td className="px-4 py-2 text-right font-mono tabular">{s.updateEveryDays != null ? `${s.updateEveryDays} d` : "—"}</td>
                <td className="px-4 py-2 text-right font-mono tabular">{s.inquiries}</td>
                <td className="px-4 py-2 text-right font-mono tabular">{s.replyRate != null ? `${s.replyRate}%` : "—"}</td>
                <td className="px-4 py-2 text-right">
                  {s.supplier.verifiedAt && !s.blocked && (
                    <Button variant="ghost" className="text-sm" loading={busy === `u${s.supplier.id}`} onClick={() => confirm(`Remove verification from ${s.supplier.name}? Their prices will be hidden from buyers.`) && act(`u${s.supplier.id}`, () => verifySupplier(s.supplier.id, false), "Verification removed.")}>Unverify</Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Users({ d, busy, act }: { d: AdminData; busy: string | null; act: Act }) {
  const [role, setRole] = useState<Role | "all">("all");
  const [q, setQ] = useState("");
  const rows = d.users.filter((u) => (role === "all" || u.role === role) && `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <section id="users" aria-labelledby="users-h" className="mb-10 scroll-mt-20">
      <h2 id="users-h" className="mb-3 font-display text-xl font-extrabold">Users</h2>
      <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_200px]">
        <div><label htmlFor="uq" className="sr-only">Search users</label><input id="uq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" className={inputCls} /></div>
        <div><label htmlFor="urole" className="sr-only">Role</label>
          <select id="urole" value={role} onChange={(e) => setRole(e.target.value as Role | "all")} className={inputCls}>
            <option value="all">All roles ({d.users.length})</option><option value="contractor">Contractors</option><option value="supplier">Suppliers</option><option value="admin">Admins</option>
          </select>
        </div>
      </div>
      <div className="slip max-h-[480px] overflow-auto">
        <table className="w-full min-w-[640px] text-sm">
          <caption className="sr-only">User accounts</caption>
          <thead className="sticky top-0 bg-slip"><tr className="border-b border-rule text-left text-xs tracking-wide text-ink-2 uppercase">
            <th scope="col" className="px-4 py-2">Name</th><th scope="col" className="px-4 py-2">Role</th><th scope="col" className="px-4 py-2">Joined</th><th scope="col" className="px-4 py-2">Status</th><th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-rule last:border-0">
                <th scope="row" className="px-4 py-2 text-left font-medium">{u.name}<span className="block font-mono text-xs font-normal break-all text-ink-2">{u.email}</span></th>
                <td className="px-4 py-2 capitalize">{u.role}</td>
                <td className="px-4 py-2">{dateOnly(u.createdAt)}</td>
                <td className="px-4 py-2 text-xs font-semibold">{u.blockedAt ? <span className="text-stale">Blocked</span> : <span className="text-fresh">Active</span>}</td>
                <td className="px-4 py-2 text-right">
                  {u.role !== "admin" && (u.blockedAt
                    ? <Button variant="secondary" className="text-sm" loading={busy === `b${u.id}`} onClick={() => act(`b${u.id}`, () => blockUser(u.id, false), `${u.name} unblocked.`)}>Unblock</Button>
                    : <Button variant="danger" className="text-sm" loading={busy === `b${u.id}`} onClick={() => confirm(`Block ${u.name}? They'll be signed out and can't sign in.`) && act(`b${u.id}`, () => blockUser(u.id, true), `${u.name} blocked.`)}>Block</Button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-4 text-sm text-ink-2">No users match.</p>}
      </div>
    </section>
  );
}

function Settings({ value, onSaved }: { value: number; onSaved: () => void }) {
  const [rate, setRate] = useState(String(value));
  const [err, setErr] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(undefined);
    try { await saveSettings({ transportRatePerTonneKm: rate }); toast("Transport rate saved. New comparisons use it."); onSaved(); } catch (x) { const a = x as ApiError; setErr(a.fields.transportRatePerTonneKm ?? a.message); } finally { setBusy(false); }
  };
  return (
    <section id="settings" aria-labelledby="set-h" className="scroll-mt-20">
      <h2 id="set-h" className="mb-3 font-display text-xl font-extrabold">Settings</h2>
      <form onSubmit={submit} noValidate className="slip flex flex-wrap items-start gap-4 p-4">
        <Field id="rate" label="Transport rate (₹ per tonne per km)" hint="Used for the transport estimate in every landed cost" error={err} className="w-full max-w-xs">
          <input {...describe("rate", err, true)} type="number" inputMode="decimal" step="0.5" min={1} max={100} value={rate} onChange={(e) => setRate(e.target.value)} className={cx(inputCls, "tabular")} />
        </Field>
        <Button type="submit" loading={busy} className="sm:mt-6">Save rate</Button>
      </form>
    </section>
  );
}
