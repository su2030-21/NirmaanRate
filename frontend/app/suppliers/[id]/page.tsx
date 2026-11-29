"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Clock, FileCheck2, MapPin, MessageSquareText, Phone } from "lucide-react";
import { getSupplier, setSaved } from "@/lib/api";
import { dateOnly, rupees, UNIT_LABEL, DEFAULT_QTY } from "@/lib/format";
import { useLoad } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { useToast } from "@/components/Toast";
import { btn, Button, EmptyState, ErrorState, FreshPill, Skeleton, Stars, StockTag, TextLink, VerifiedStamp } from "@/components/ui";
import { ReviewForm } from "@/components/ReviewForm";

export default function SupplierPage() {
  return <Suspense fallback={<Skeleton className="h-64" />}><Supplier /></Suspense>;
}

function Supplier() {
  const id = Number(useParams<{ id: string }>().id);
  const { user } = useSession();
  const router = useRouter();
  const toast = useToast();
  const res = useLoad(() => getSupplier(id), [id, user?.id]);
  const [saving, setSaving] = useState(false);

  // Journey 2 (plan p13): finish a Save the guest started before signing in.
  const pendingSave = useSearchParams().get("save") === "1";
  const saveDone = useRef(false); // effects can run twice (dev mode, session refresh); save once
  useEffect(() => {
    if (!pendingSave || !user || saveDone.current) return;
    saveDone.current = true;
    router.replace(`/suppliers/${id}`, { scroll: false });
    if (user.role !== "contractor") return toast("Saving suppliers needs a contractor account.", "error");
    setSaved(id, true).then(() => { toast("Supplier saved to your dashboard."); res.reload(true); }, () => toast("Couldn't save. Try again.", "error"));
  }, [pendingSave, user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (res.error) return res.error.message.includes("isn't listed")
    ? <EmptyState title="This supplier isn't listed" body="They may be waiting for verification, or no longer on NirmaanRate."><TextLink href="/materials">Browse materials</TextLink></EmptyState>
    : <ErrorState onRetry={() => res.reload()} />;
  if (!res.data) return <div className="space-y-4" aria-busy><Skeleton className="h-10 w-80" /><Skeleton className="h-32" /><Skeleton className="h-64" /></div>;

  const { supplier: s, city, locality, rating, rates, reviews, canReview, replyRate, verified } = res.data;
  const self = `/suppliers/${s.id}`;

  const toggleSave = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent(`${self}?save=1`)}`);
    setSaving(true);
    try { await setSaved(s.id, !res.data!.saved); toast(res.data!.saved ? "Removed from saved suppliers." : "Supplier saved to your dashboard."); res.reload(true); }
    catch { toast("Couldn't save. Try again.", "error"); }
    finally { setSaving(false); }
  };
  const inquireHref = `/inquiries?new=1&supplier=${s.id}`;
  const inquire = () => router.push(user ? inquireHref : `/login?next=${encodeURIComponent(inquireHref)}`);

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-ink-2">
        <Link href={`/materials?city=${city.id}`} className="underline underline-offset-4 hover:text-ink">Materials in {city.name}</Link>
        <span aria-hidden> / </span><span aria-current="page">{s.name}</span>
      </nav>

      {!verified && (
        <p className="mb-4 rounded-sm border border-aging bg-aging-bg px-4 py-3 text-sm" role="status">
          <strong>Not yet verified.</strong> Buyers can&apos;t see this profile or its prices until an admin checks the GSTIN.
        </p>
      )}

      <section className="slip mb-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-3">{verified && <VerifiedStamp />}<Stars avg={rating.avg} count={rating.count} /></div>
            <h1 className="font-display text-3xl leading-tight font-extrabold sm:text-4xl">{s.name}</h1>
            <p className="mt-2 max-w-2xl text-ink-2">{s.about || "This supplier hasn't added a description yet."}</p>
          </div>
          {(!user || user.role === "contractor") && verified && (
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <Button onClick={inquire} className="flex-1 sm:flex-none"><MessageSquareText className="size-4" aria-hidden />Send inquiry</Button>
              <Button variant="secondary" onClick={toggleSave} loading={saving} aria-pressed={res.data.saved} className="flex-1 sm:flex-none">
                {res.data.saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}{res.data.saved ? "Saved" : "Save supplier"}
              </Button>
            </div>
          )}
        </div>
        <dl className="mt-5 grid gap-4 border-t border-rule pt-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Info icon={<MapPin className="size-4" aria-hidden />} k="Yard" v={<>{s.address}<br /><span className="text-ink-2">{locality.name}, {city.name}</span></>} />
          <Info icon={<Phone className="size-4" aria-hidden />} k="Contact" v={<><a className="font-medium text-brick underline underline-offset-4" href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a></>} />
          <Info icon={<Clock className="size-4" aria-hidden />} k="Hours" v={<>{s.hours}<br /><span className="text-ink-2">In business since {s.since}</span></>} />
          <Info icon={<FileCheck2 className="size-4" aria-hidden />} k="GSTIN" v={<><span className="font-mono">{s.gstin}</span><br /><span className="text-ink-2">{replyRate != null ? `Replies to ${replyRate}% of inquiries` : "No inquiries yet"}</span></>} />
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="rates-h">
          <h2 id="rates-h" className="mb-3 font-display text-xl font-extrabold">Current rates</h2>
          {!rates.length ? <EmptyState title="No current rates" body="This supplier hasn't listed any prices yet." /> : (
            <div className="slip overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <caption className="sr-only">Current rates from {s.name}, ex-GST</caption>
                <thead>
                  <tr className="border-b border-rule text-left text-xs tracking-wide text-ink-2 uppercase">
                    <th scope="col" className="px-4 py-3 font-semibold">Material</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Rate (ex-GST)</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Updated</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Stock</th>
                    <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r) => (
                    <tr key={r.material.id} className="border-b border-rule last:border-0">
                      <th scope="row" className="px-4 py-3 text-left font-medium">{r.material.name}<span className="block text-xs font-normal text-ink-2">{r.material.spec}</span></th>
                      <td className="px-4 py-3 text-right font-mono whitespace-nowrap tabular">{rupees(r.price, true)}<span className="text-ink-2"> /{UNIT_LABEL[r.material.unit].one}</span></td>
                      <td className="px-4 py-3"><FreshPill fresh={r.fresh} /></td>
                      <td className="px-4 py-3"><StockTag stock={r.stock} /></td>
                      <td className="px-4 py-3 text-right">
                        <Link href={`/compare/${r.material.id}?city=${city.id}&qty=${DEFAULT_QTY[r.material.unit]}`} className="font-medium whitespace-nowrap text-brick underline underline-offset-4">Compare</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-ink-2 sm:hidden">Swipe the table sideways to see all columns.</p>
        </section>

        <section aria-labelledby="reviews-h">
          <h2 id="reviews-h" className="mb-3 font-display text-xl font-extrabold">Ratings</h2>
          {canReview && <div className="mb-4"><ReviewForm supplierId={s.id} onDone={() => res.reload(true)} /></div>}
          {!reviews.length ? <p className="slip p-4 text-sm text-ink-2">No ratings yet. Buyers can rate a supplier after it replies to their inquiry.</p> : (
            <ul className="space-y-3">
              {reviews.slice(0, 8).map((r) => (
                <li key={r.id} className="slip p-4 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{r.userName}</span>
                    <span className="font-mono" aria-label={`${r.stars} out of 5 stars`}>{"★".repeat(r.stars)}<span className="text-rule">{"★".repeat(5 - r.stars)}</span></span>
                  </div>
                  {r.comment && <p className="mt-1 text-ink-2">{r.comment}</p>}
                  <p className="mt-1 text-xs text-ink-2">{dateOnly(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
          {!user && <p className="mt-3 text-sm text-ink-2"><Link href={`/login?next=${encodeURIComponent(self)}`} className={btn("ghost", "px-0 text-brick underline")}>Sign in</Link> to save this supplier or send an inquiry.</p>}
        </section>
      </div>
    </div>
  );
}

const Info = ({ icon, k, v }: { icon: React.ReactNode; k: string; v: React.ReactNode }) => (
  <div>
    <dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-2 uppercase">{icon}{k}</dt>
    <dd>{v}</dd>
  </div>
);
