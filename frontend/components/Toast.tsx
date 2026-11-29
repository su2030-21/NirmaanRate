"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";

type Toast = { id: number; text: string; tone: "ok" | "error" };
const Ctx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const dismiss = (id: number) => setItems((xs) => xs.filter((x) => x.id !== id));
  const push = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs.slice(-2), { id, text, tone }]);
    setTimeout(() => dismiss(id), 4500);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      {/* polite live region: announced without stealing focus */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 sm:bottom-6">
        {items.map((t) => (
          <div key={t.id} className="pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-sm border border-ink bg-ink px-4 py-3 text-sm text-slip">
            {t.tone === "ok" ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#8fd6a5]" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#ff9b85]" aria-hidden />}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} className="-m-3 grid size-11 place-items-center" aria-label="Dismiss"><X className="size-4" aria-hidden /></button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
