"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MailWarning, ShieldOff } from "lucide-react";
import { logoutAll, resendVerification } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useToast } from "./Toast";
import { Button } from "./ui";

/** Dealers must confirm their email before posting prices (the API enforces it). */
export function ConfirmEmailBanner() {
  const { user } = useSession();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (!user || user.emailVerified !== false) return null;
  const resend = async () => {
    setBusy(true);
    try { await resendVerification(); toast(`We sent a new link to ${user.email}.`); }
    catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(false); }
  };
  return (
    <div role="status" className="mb-5 flex flex-wrap items-center gap-3 rounded-sm border border-aging bg-aging-bg px-4 py-3 text-sm">
      <MailWarning className="size-5 text-aging" aria-hidden />
      <p className="flex-1"><strong>Confirm your email to list rates.</strong> We sent a link to {user.email}. It works for 48 hours.</p>
      <Button variant="secondary" loading={busy} onClick={resend}>Resend link</Button>
    </div>
  );
}

/** "Log out everywhere": for a lost phone or a shared computer. */
export function AccountSecurity() {
  const { refresh } = useSession();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const signOutEverywhere = async () => {
    if (!confirm("Sign out on every device, including this one?")) return;
    setBusy(true);
    try { await logoutAll(); await refresh(); router.replace("/login"); }
    catch (e) { toast((e as Error).message, "error"); setBusy(false); }
  };
  return (
    <section aria-labelledby="security-h" className="mt-10 border-t border-rule pt-6">
      <h2 id="security-h" className="font-display text-xl font-extrabold">Account security</h2>
      <p className="mt-1 text-sm text-ink-2">Lost a phone or used a shared computer? End every login to your account at once.</p>
      <Button variant="danger" loading={busy} onClick={signOutEverywhere} className="mt-3"><ShieldOff className="size-4" aria-hidden />Sign out on all devices</Button>
    </section>
  );
}
