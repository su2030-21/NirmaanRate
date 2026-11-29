"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, HardHat, Store } from "lucide-react";
import Link from "next/link";
import { ApiError, forgotPassword, getMeta, login, register, resetPassword, verifyEmail } from "@/lib/api";
import { useLoad } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { Role } from "@/lib/types";
import { Button, describe, Field, inputCls, Skeleton, cx } from "@/components/ui";

/** Only same-origin paths; blocks open redirects like //evil.com, /\evil.com and /%09/evil.com. */
function safeNext(n: string | null) {
  if (!n || !n.startsWith("/")) return null;
  try {
    // A fixed base instead of window.location: same answer on the server and in the browser (no hydration mismatch).
    const base = "http://nirmaanrate.local";
    const u = new URL(n, base);
    return u.origin === base && !u.pathname.startsWith("/login") ? u.pathname + u.search : null;
  } catch { return null; }
}
// Seeded demo logins (backend/db/seed-data.mts). Shown only in development; evaluators get them from
// docs/SUBMISSION.md, so they never appear on the public site (plan p22).
const SHOW_DEMO = process.env.NODE_ENV === "development";
const DEMO_PASSWORD = "Demo@2026";
const DEMO_ACCOUNTS = [
  { email: "ravi.kumar@demo.nirmaanrate.in", label: "Contractor" },
  { email: "durga.cement@demo.nirmaanrate.in", label: "Supplier" },
  { email: "admin@demo.nirmaanrate.in", label: "Admin" },
];
const home = (r: Role) => (r === "admin" ? "/admin" : "/dashboard");

const LABELS: Record<string, string> = { email: "Email", password: "Password", name: "Full name", cityId: "City", phone: "Mobile number", businessName: "Business name", gstin: "GSTIN", localityId: "Yard area" };

export default function LoginPage() {
  return <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-md" />}><Login /></Suspense>;
}

function Login() {
  const sp = useSearchParams();
  const router = useRouter();
  const { user, ready, refresh } = useSession();
  const next = safeNext(sp.get("next"));
  const [tab, setTab] = useState<"login" | "register">(sp.get("tab") === "register" ? "register" : "login");
  const mode = sp.get("mode");
  const token = sp.get("token") ?? "";

  useEffect(() => { if (ready && user) router.replace(next ?? home(user.role)); }, [ready, user, next, router]);

  const done = async (role: Role) => { await refresh(); router.replace(next ?? home(role)); };

  return (
    <div className="mx-auto grid max-w-[960px] gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
      {mode === "forgot" ? <ForgotForm /> : mode === "reset" ? <ResetForm token={token} /> : mode === "verify" ? <VerifyPanel token={token} /> : (
      <div className="slip p-5 sm:p-8">
        <h1 className="font-display text-3xl font-extrabold">{tab === "login" ? "Sign in" : "Create your account"}</h1>
        <p className="mt-1 text-ink-2">{next ? "Sign in to finish what you started. You'll come straight back." : "Compare rates, save suppliers and send inquiries."}</p>
        <div role="tablist" aria-label="Sign in or register" className="mt-5 grid grid-cols-2 rounded-sm border border-line p-1">
          {(["login", "register"] as const).map((t) => (
            <button key={t} role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls={`panel-${t}`} onClick={() => setTab(t)}
              className={cx("min-h-11 rounded-sm text-sm font-semibold", tab === t ? "bg-ink text-slip" : "text-ink hover:bg-chalk")}>
              {t === "login" ? "Sign in" : "Register"}
            </button>
          ))}
        </div>
        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-6">
          {tab === "login" ? <LoginForm onDone={done} /> : <RegisterForm onDone={done} initialRole={sp.get("role") === "supplier" ? "supplier" : "contractor"} />}
        </div>
      </div>
      )}

      <aside className="space-y-4 text-sm">
        {SHOW_DEMO && <div className="slip p-5">
          <h2 className="font-semibold">Demo accounts</h2>
          <p className="mt-1 text-ink-2">For evaluating this demo. Password for all: <code className="font-mono text-ink">{DEMO_PASSWORD}</code></p>
          <ul className="mt-3 space-y-2">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("demo-fill", { detail: a.email }))}
                  className="w-full rounded-sm border border-line px-3 py-2 text-left hover:bg-chalk">
                  <span className="block font-semibold">{a.label}</span>
                  <span className="block font-mono text-xs break-all text-ink-2">{a.email}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>}
        <div className="rounded-sm border border-dashed border-line p-5 text-ink-2">
          <p><strong className="text-ink">Suppliers:</strong> after you register, an admin checks your GSTIN. Your prices stay hidden from buyers until then.</p>
        </div>
      </aside>
    </div>
  );
}

function ErrorSummary({ errors, refEl }: { errors: Record<string, string>; refEl: React.RefObject<HTMLDivElement | null> }) {
  const items = Object.entries(errors).filter(([k]) => k !== "form");
  if (!items.length && !errors.form) return null;
  return (
    <div ref={refEl} tabIndex={-1} role="alert" className="mb-5 rounded-sm border-2 border-stale bg-stale-bg p-4 text-sm">
      <p className="font-semibold text-stale">{errors.form ?? "Fix these to continue:"}</p>
      {items.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {items.map(([k, v]) => <li key={k}><a href={`#${k}`} className="underline underline-offset-2">{LABELS[k] ?? k}: {v}</a></li>)}
        </ul>
      )}
    </div>
  );
}

function PasswordInput({ id, value, onChange, error, autoComplete, hint }: { id: string; value: string; onChange: (v: string) => void; error?: string; autoComplete: string; hint?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...describe(id, error, hint)} name={id} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className={cx(inputCls, "pr-12")} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
        className="absolute top-0 right-0 grid size-11 place-items-center text-ink-2 hover:text-ink">
        {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </button>
    </div>
  );
}

function LoginForm({ onDone }: { onDone: (r: Role) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fill = (e: Event) => { setEmail((e as CustomEvent<string>).detail); setPassword(DEMO_PASSWORD); setErrors({}); };
    window.addEventListener("demo-fill", fill);
    return () => window.removeEventListener("demo-fill", fill);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try { const u = await login({ email, password }); onDone(u.role); }
    catch (x) { const a = x as ApiError; setErrors(Object.keys(a.fields).length ? a.fields : { form: a.message }); setTimeout(() => summary.current?.focus()); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ErrorSummary errors={errors} refEl={summary} />
      <Field id="email" label="Email" error={errors.email}>
        <input {...describe("email", errors.email)} name="email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
      </Field>
      <Field id="password" label="Password" error={errors.password}>
        <PasswordInput id="password" value={password} onChange={setPassword} error={errors.password} autoComplete="current-password" />
      </Field>
      <Button type="submit" loading={busy} className="w-full">Sign in</Button>
      <p className="text-center text-sm"><Link href="/login?mode=forgot" className="font-medium text-brick underline underline-offset-4">Forgot password?</Link></p>
    </form>
  );
}

function RegisterForm({ onDone, initialRole }: { onDone: (r: Role) => void; initialRole: "contractor" | "supplier" }) {
  const meta = useLoad(getMeta, []);
  const [v, setV] = useState({ role: initialRole, name: "", email: "", password: "", cityId: "1", phone: "", businessName: "", gstin: "", localityId: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const up = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const supplier = v.role === "supplier";
  const [step, setStep] = useState<1 | 2>(1);
  const payload = () => ({ ...v, localityId: v.localityId ? Number(v.localityId) : undefined });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try { const u = await register(payload()); onDone(u.role); }
    catch (x) {
      const a = x as ApiError;
      setErrors(Object.keys(a.fields).length ? a.fields : { form: a.message });
      // A problem with an account field sends the dealer back to step 1 to fix it.
      if (Object.keys(a.fields).some((k) => !["businessName", "gstin", "localityId"].includes(k))) setStep(1);
      setTimeout(() => summary.current?.focus());
    }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <ErrorSummary errors={errors} refEl={summary} />
      {supplier && <p className="text-sm font-semibold text-ink-2" aria-live="polite">Step {step} of 2 · {step === 1 ? "Your account" : "Your business"}</p>}
      {step === 1 && <>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">I am a</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {([["contractor", "Contractor, builder or homeowner", HardHat], ["supplier", "Supplier or dealer", Store]] as const).map(([val, label, Icon]) => (
            <label key={val} className={cx("flex min-h-11 items-center gap-3 rounded-sm border px-3 py-2.5 text-sm", v.role === val ? "border-2 border-ink bg-chalk" : "border-line")}>
              <input type="radio" name="role" value={val} checked={v.role === val} onChange={() => setV((s) => ({ ...s, role: val }))} className="size-4 accent-ink" />
              <Icon className="size-4" aria-hidden />{label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Full name" required error={errors.name}>
          <input {...describe("name", errors.name)} autoComplete="name" value={v.name} onChange={up("name")} className={inputCls} />
        </Field>
        <Field id="email" label="Email" required error={errors.email}>
          <input {...describe("email", errors.email)} type="email" inputMode="email" autoComplete="email" value={v.email} onChange={up("email")} className={inputCls} />
        </Field>
        <Field id="password" label="Password" required hint="8+ characters with a letter and a number" error={errors.password}>
          <PasswordInput id="password" value={v.password} onChange={(p) => setV((s) => ({ ...s, password: p }))} error={errors.password} autoComplete="new-password" hint />
        </Field>
        <Field id="phone" label="Mobile number" required={supplier} hint={supplier ? "Shown to buyers on your profile" : "Optional; shared only with suppliers you contact"} error={errors.phone}>
          <input {...describe("phone", errors.phone, true)} type="tel" inputMode="tel" autoComplete="tel" placeholder="98450 12345" value={v.phone} onChange={up("phone")} className={inputCls} />
        </Field>
        <Field id="cityId" label="City" required error={errors.cityId}>
          <select {...describe("cityId", errors.cityId)} value={v.cityId} onChange={(e) => setV((s) => ({ ...s, cityId: e.target.value, localityId: "" }))} className={inputCls}>
            {meta.data?.cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>
      </>}
      {supplier && step === 2 && (
      <div className="grid gap-4 sm:grid-cols-2">
            <Field id="localityId" label="Yard area" required error={errors.localityId}>
              <select {...describe("localityId", errors.localityId)} value={v.localityId} onChange={up("localityId")} className={inputCls}>
                <option value="">Choose area</option>
                {meta.data?.localities.filter((l) => l.cityId === +v.cityId).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </Field>
            <Field id="businessName" label="Business name" required error={errors.businessName}>
              <input {...describe("businessName", errors.businessName)} autoComplete="organization" value={v.businessName} onChange={up("businessName")} className={inputCls} />
            </Field>
            <Field id="gstin" label="GSTIN" required hint="15 characters, e.g. 29AAKFS4821L1ZA" error={errors.gstin}>
              <input {...describe("gstin", errors.gstin, true)} autoCapitalize="characters" maxLength={15} value={v.gstin} onChange={(e) => setV((s) => ({ ...s, gstin: e.target.value.toUpperCase() }))} className={cx(inputCls, "font-mono uppercase")} />
            </Field>
      </div>
      )}
      {supplier && step === 1 ? (
        <Button type="button" className="w-full" onClick={() => setStep(2)}>Next: business details</Button>
      ) : (
        <div className="flex gap-2">
          {supplier && <Button type="button" variant="secondary" onClick={() => setStep(1)}>Back</Button>}
          <Button type="submit" loading={busy} className="flex-1">{supplier ? "Register as dealer" : "Create account"}</Button>
        </div>
      )}
      <p className="text-xs text-ink-2">We collect only your name, email, city, role and phone. No tracking pixels.</p>
    </form>
  );
}

function ModeCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="slip p-5 sm:p-8">
      <h1 className="font-display text-3xl font-extrabold">{title}</h1>
      <div className="mt-4 space-y-4">{children}</div>
      <p className="mt-6 text-sm"><Link href="/login" className="font-medium text-brick underline underline-offset-4">Back to sign in</Link></p>
    </div>
  );
}

function ForgotForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await forgotPassword(email); setSent(true); }
    catch (x) { const a = x as ApiError; setError(a.fields.email ?? a.message); }
    finally { setBusy(false); }
  };
  return (
    <ModeCard title="Reset your password">
      {sent ? (
        <p role="status">If an account exists for <strong>{email}</strong>, we&apos;ve emailed a reset link. It works for 30 minutes. Check your spam folder too.</p>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <p className="text-ink-2">Enter your account email and we&apos;ll send you a link to choose a new password.</p>
          <Field id="email" label="Email" error={error}>
            <input {...describe("email", error)} type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </Field>
          <Button type="submit" loading={busy} className="w-full">Send reset link</Button>
        </form>
      )}
    </ModeCard>
  );
}

function ResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await resetPassword(token, password); setDone(true); }
    catch (x) { const a = x as ApiError; setError(a.fields.password ?? a.fields.token ?? a.message); }
    finally { setBusy(false); }
  };
  return (
    <ModeCard title="Choose a new password">
      {done ? (
        <p role="status">Password changed. Every other login to your account has been signed out. <Link href="/login" className="font-semibold underline underline-offset-4">Sign in with your new password</Link>.</p>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field id="password" label="New password" hint="8+ characters with a letter and a number" error={error}>
            <PasswordInput id="password" value={password} onChange={setPassword} error={error} autoComplete="new-password" hint />
          </Field>
          <Button type="submit" loading={busy} className="w-full">Save new password</Button>
          <p className="text-sm text-ink-2">Link expired? <Link href="/login?mode=forgot" className="font-medium text-brick underline underline-offset-4">Ask for a new one</Link>.</p>
        </form>
      )}
    </ModeCard>
  );
}

function VerifyPanel({ token }: { token: string }) {
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const [message, setMessage] = useState("");
  const started = useRef(false); // the link works once; never send it twice (React may run effects twice in development)
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    verifyEmail(token).then(() => setState("done"), (x: ApiError) => { setState("failed"); setMessage(x.message); });
  }, [token]);
  return (
    <ModeCard title="Confirm your email">
      {state === "working" && <p role="status">Confirming…</p>}
      {state === "done" && <p role="status">Email confirmed. You can now list your rates. <Link href="/dashboard" className="font-semibold underline underline-offset-4">Go to your dashboard</Link>.</p>}
      {state === "failed" && <p role="alert" className="text-stale">{message} You can ask for a new link from your dashboard.</p>}
    </ModeCard>
  );
}
