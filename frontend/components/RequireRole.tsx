"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/lib/session";
import type { Role, SessionUser } from "@/lib/types";
import { EmptyState, Skeleton, TextLink } from "./ui";

/** Client-side gate for signed-in pages. The real API enforces roles on every route too. */
export function RequireRole({ roles, children }: { roles?: Role[]; children: (user: SessionUser) => React.ReactNode }) {
  const { user, ready } = useSession();
  const router = useRouter();
  const path = usePathname();
  const qs = useSearchParams().toString();

  useEffect(() => {
    if (ready && !user) router.replace(`/login?next=${encodeURIComponent(path + (qs ? `?${qs}` : ""))}`);
  }, [ready, user, router, path, qs]);

  if (!ready || !user) return <div className="space-y-3" aria-busy><Skeleton className="h-10 w-64" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>;
  if (roles && !roles.includes(user.role)) {
    return (
      <EmptyState title="This page isn't for your account" body={`You're signed in as a ${user.role}. ${roles.includes("admin") ? "Only admins can open the admin panel." : "Switch accounts to continue."}`}>
        <TextLink href="/materials">Go to materials</TextLink>
      </EmptyState>
    );
  }
  return <>{children(user)}</>;
}
