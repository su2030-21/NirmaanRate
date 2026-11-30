"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, BadgeCheck, Calculator, Clock, LocateFixed, MessageSquareText, Search, ShieldCheck, Store } from "lucide-react";
import { getMeta, listMaterials } from "@/lib/api";
import { rupees, UNIT_LABEL } from "@/lib/format";
import { km, nearest } from "@/lib/geo";
import { rememberCity, useLoad } from "@/lib/hooks";
import { btn, ErrorState, Skeleton, cx } from "@/components/ui";

// One benchmark per trade, so each city card answers "what's it going for here?" at a glance.
const BENCHMARKS = ["opc53", "tmt12", "msand"];
const COVERAGE_KM = 60; // farther than this from every city we list = outside our area

export default function Home() {
  const router = useRouter();
  const data = useLoad(async () => {
    const meta = await getMeta();
    const boards = await Promise.all(meta.cities.map((c) => listMaterials({ cityId: c.id })));
    return { meta, boards };
  }, []);
  const [locating, setLocating] = useState(false);
  const [geoMsg, setGeoMsg] = useState("");

  const openCity = (cityId: number, locId?: number) => {
    rememberCity(cityId);
    router.push(`/materials?city=${cityId}${locId ? `&loc=${locId}` : ""}`);
  };

  // The browser's permission prompt appears only after this tap; the coordinates are used once and never stored.
  const useMyLocation = () => {
    const meta = data.data?.meta;
    if (!meta) return;
    if (!("geolocation" in navigator)) return setGeoMsg("This browser can't share location. Choose your city below.");
    setLocating(true);
    setGeoMsg("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const here = { lat: coords.latitude, lng: coords.longitude };
        const city = nearest(meta.cities, here);
        if (km(city, here) > COVERAGE_KM) {
          return setGeoMsg(`We don't cover your area yet. The nearest city we list is ${city.name}.`);
        }
        const area = nearest(meta.localities.filter((l) => l.cityId === city.id), here);
        openCity(city.id, area.id);
      },
      () => {
        setLocating(false);
        setGeoMsg("No problem. Choose your city below.");
      },
      { timeout: 10_000, maximumAge: 600_000 },
    );
  };

  return (
    <div className="-mt-6 sm:-mt-8">
      {/* Full-bleed: break out of the page's max-width column. */}
      <section className="on-board mx-[calc(50%-50vw)] bg-board px-4 py-10 text-chalk sm:py-14" aria-labelledby="hero-h">
        <div className="mx-auto max-w-[1120px]">
          <p className="font-mono text-xs tracking-[0.16em] text-chalk-dim uppercase">Karnataka · cement · steel · sand · blocks</p>
          <h1 id="hero-h" className="mt-2 max-w-3xl font-display text-[34px] leading-[1.1] font-extrabold text-balance sm:text-5xl">
            Today&apos;s building material rates, near you.
          </h1>
          <p className="mt-3 max-w-2xl text-lg text-chalk-dim">
            Verified dealers. GST and delivery added, so you see what really reaches your site. Prices update live.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button onClick={useMyLocation} disabled={!data.data || locating} className={btn("secondary", "border-chalk bg-chalk text-board hover:bg-white")}>
              <LocateFixed className={cx("size-4", locating && "animate-spin")} aria-hidden />
              {locating ? "Finding your city…" : "Use my location"}
            </button>
            <a href="#cities" className="inline-flex min-h-11 items-center px-2 font-medium text-chalk underline decoration-chalk-dim underline-offset-4 hover:decoration-chalk">Choose a city instead</a>
          </div>
          <p className="mt-3 text-sm text-chalk-dim">Optional. Used once to find your city and nearest dealers; we keep only the city.</p>
          {geoMsg && <p role="status" className="mt-3 inline-block rounded-sm bg-chalk px-3 py-2 text-sm text-ink">{geoMsg}</p>}
        </div>
      </section>

      <section id="cities" aria-labelledby="cities-h" className="scroll-mt-20 py-10">
        <h2 id="cities-h" className="font-display text-2xl font-extrabold">Rates by city</h2>
        <p className="mt-1 text-ink-2">Lowest current rate from a verified dealer, before GST.</p>
        {data.error ? <div className="mt-4"><ErrorState onRetry={() => data.reload()} /></div> : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {!data.data ? [0, 1, 2].map((i) => <li key={i}><Skeleton className="h-40" /></li>) : data.data.meta.cities.map((c, i) => {
              const rows = data.data!.boards[i];
              const dealers = new Set(rows.flatMap((r) => (r.low ? [r.low.supplierId] : []))).size;
              return (
                <li key={c.id}>
                  <button onClick={() => openCity(c.id)} className="slip group block h-full w-full p-4 text-left hover:border-ink">
                    <span className="flex items-baseline justify-between">
                      <span className="font-display text-xl font-extrabold">{c.name}</span>
                      <span className="text-xs text-ink-2">{dealers} {dealers === 1 ? "dealer" : "dealers"} pricing</span>
                    </span>
                    <span className="mt-3 block space-y-1.5">
                      {BENCHMARKS.map((slug) => {
                        const r = rows.find((x) => x.material.slug === slug);
                        return r && (
                          <span key={slug} className="flex items-baseline gap-2 text-sm">
                            <span className="text-ink-2">{r.material.name}</span>
                            <span className="flex-1 border-b border-dotted border-rule" aria-hidden />
                            <span className="font-mono font-semibold tabular">{r.low ? `${rupees(r.low.price, true)}/${UNIT_LABEL[r.material.unit].short}` : "no dealer yet"}</span>
                          </span>
                        );
                      })}
                    </span>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4">
                      See all {c.name} rates <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="how-h" className="border-t border-rule py-10">
        <h2 id="how-h" className="font-display text-2xl font-extrabold">How it works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { Icon: Search, title: "Pick a material", body: "Cement, TMT steel, sand, aggregate, bricks or blocks, in your city." },
            { Icon: Calculator, title: "See the landed cost", body: "Every dealer's price plus GST plus delivery to your area, cheapest first." },
            { Icon: MessageSquareText, title: "Contact the dealer", body: "Call, WhatsApp or send an inquiry with your quantity. Only that dealer sees it." },
          ].map(({ Icon, title, body }, i) => (
            <li key={title} className="slip p-4">
              <span className="font-mono text-xs text-ink-2">Step {i + 1}</span>
              <p className="mt-1 flex items-center gap-2 font-semibold"><Icon className="size-4" aria-hidden />{title}</p>
              <p className="mt-1 text-sm text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="trust-h" className="border-t border-rule py-10">
        <h2 id="trust-h" className="font-display text-2xl font-extrabold">Why you can trust a rate here</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { Icon: BadgeCheck, title: "Verified dealers", body: "An admin checks each dealer's GSTIN before their prices are shown." },
            { Icon: Clock, title: "Every price is dated", body: "You see when each rate was last confirmed. Rates older than 30 days are never called lowest." },
            { Icon: ShieldCheck, title: "Sudden jumps are checked", body: "A price that moves more than 30% waits for an admin before buyers see it." },
          ].map(({ Icon, title, body }) => (
            <li key={title} className="flex gap-3">
              <Icon className="mt-0.5 size-5 shrink-0 text-fresh" aria-hidden />
              <span><span className="block font-semibold">{title}</span><span className="text-sm text-ink-2">{body}</span></span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="dealer-h" className="slip mb-4 flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 id="dealer-h" className="flex items-center gap-2 font-display text-xl font-extrabold"><Store className="size-5" aria-hidden />Are you a dealer?</h2>
          <p className="text-ink-2">List your rates free and get inquiries from contractors near you.</p>
        </div>
        <Link href="/login?tab=register&role=supplier" className={btn("primary")}>Register as a dealer</Link>
      </section>
    </div>
  );
}
