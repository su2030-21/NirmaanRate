export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-chalk">
      <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-4 py-6 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl">
          Rates are ex-GST unless marked. Landed cost adds GST and an estimated transport charge.
          Dealers shown are <strong className="font-semibold text-ink">sample dealers</strong> with prices modelled on Nov 2026 retail ranges in Karnataka.
        </p>
      </div>
    </footer>
  );
}
