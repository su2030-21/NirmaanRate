"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { LayoutDashboard, LogOut, Menu, MessageSquareText, ShieldCheck, Store, X } from "lucide-react";
import { useSession } from "@/lib/session";
import { cx } from "./ui";

export function SiteHeader() {
  const { user, ready, signOut } = useSession();
  const path = usePathname();
  const qs = useSearchParams().toString();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/materials", label: "Materials", Icon: Store, show: true, match: (p: string) => p.startsWith("/materials") || p.startsWith("/compare") || p.startsWith("/suppliers") },
    { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard, show: !!user, match: (p: string) => p.startsWith("/dashboard") },
    { href: "/inquiries", label: "Inquiries", Icon: MessageSquareText, show: !!user && user.role !== "admin", match: (p: string) => p.startsWith("/inquiries") },
    { href: "/admin", label: "Admin", Icon: ShieldCheck, show: user?.role === "admin", match: (p: string) => p.startsWith("/admin") },
  ].filter((l) => l.show);

  const nav = (mobile: boolean) => links.map(({ href, label, Icon, match }) => {
    const active = match(path);
    return (
      <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
        className={cx("flex min-h-11 items-center gap-2 rounded-sm px-3 text-[15px] font-medium transition-colors",
          active ? "bg-chalk/10 text-chalk underline decoration-chalk decoration-2 underline-offset-[6px]" : "text-chalk-dim hover:text-chalk",
          mobile && "w-full")}>
        <Icon className="size-4" aria-hidden />{label}
      </Link>
    );
  });

  const account = ready && (user ? (
    <div className="flex items-center gap-2">
      <span className="hidden text-sm text-chalk-dim lg:inline">{user.name} · <span className="capitalize">{user.role}</span></span>
      <button onClick={async () => { await signOut(); router.push("/materials"); }}
        className="flex min-h-11 items-center gap-2 rounded-sm border border-board-line px-3 text-sm text-chalk hover:bg-board-2">
        <LogOut className="size-4" aria-hidden /> Sign out
      </button>
    </div>
  ) : (
    <Link href={path === "/login" ? "/login" : `/login?next=${encodeURIComponent(path + (qs ? `?${qs}` : ""))}`} className="flex min-h-11 items-center rounded-sm border border-chalk px-4 text-sm font-semibold text-chalk hover:bg-chalk hover:text-board">
      Sign in
    </Link>
  ));

  return (
    <header className="on-board sticky top-0 z-40 border-b border-board-line bg-board text-chalk">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-4 px-4">
        <Link href="/" className="flex items-center gap-2" aria-label="NirmaanRate home">
          <span className="grid size-8 place-items-center rounded-sm bg-chalk font-display text-lg font-extrabold text-board">N</span>
          <span className="font-display text-lg font-extrabold">Nirmaan<span className="text-chalk-dim">Rate</span></span>
        </Link>
        <nav aria-label="Main" className="ml-4 hidden flex-1 items-center gap-1 md:flex">{nav(false)}</nav>
        <div className="ml-auto hidden md:block">{account}</div>
        <button className="ml-auto grid size-11 place-items-center rounded-sm md:hidden" aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-board-line px-4 pt-2 pb-4 md:hidden">
          <nav aria-label="Main" className="flex flex-col gap-1">{nav(true)}</nav>
          <div className="mt-3 border-t border-board-line pt-3">{account}</div>
        </div>
      )}
    </header>
  );
}
