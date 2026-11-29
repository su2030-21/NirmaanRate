"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { ApiError, createReview } from "@/lib/api";
import { useToast } from "./Toast";
import { Button, describe, Field, inputCls, cx } from "./ui";

/** Rate 1 to 5 after a supplier replied (F14). */
export function ReviewForm({ supplierId, onDone, compact }: { supplierId: number; onDone: () => void; compact?: boolean }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const idp = `rv-${supplierId}`;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stars) return setErr({ stars: "Choose 1 to 5 stars." });
    setBusy(true);
    try { await createReview({ supplierId, stars, comment }); toast("Rating saved. Thanks for helping other buyers."); onDone(); }
    catch (x) { const a = x as ApiError; setErr(a.fields && Object.keys(a.fields).length ? a.fields : { form: a.message }); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className={cx("slip space-y-3 p-4", compact && "border-dashed")} noValidate>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Rate this supplier</legend>
        <div className="flex gap-1" role="radiogroup" aria-describedby={err.stars ? `${idp}-stars-err` : undefined}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => { setStars(n); setErr({}); }}
              className="grid size-11 place-items-center rounded-sm hover:bg-chalk">
              <Star className={cx("size-6", n <= stars ? "fill-ink text-ink" : "text-line")} aria-hidden />
            </button>
          ))}
        </div>
        {err.stars && <p id={`${idp}-stars-err`} className="text-sm text-stale" role="alert">{err.stars}</p>}
      </fieldset>
      <Field id={`${idp}-c`} label="Comment (optional)" error={err.comment}>
        <textarea {...describe(`${idp}-c`, err.comment)} rows={2} maxLength={300} value={comment} onChange={(e) => setComment(e.target.value)} className={cx(inputCls, "py-2")} placeholder="Was the rate honoured? Was delivery on time?" />
      </Field>
      {err.form && <p className="text-sm text-stale" role="alert">{err.form}</p>}
      <Button type="submit" loading={busy}>Save rating</Button>
    </form>
  );
}
