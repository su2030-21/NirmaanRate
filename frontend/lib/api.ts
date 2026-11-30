/*
 * Client for the NirmaanRate Express API (backend/). Calls go to same-origin /api/*, which
 * proxy.ts forwards to the API, so the session cookie stays first-party (plan p9).
 */
import type {
  AdminData, BuyerDashboard, CompareResult, InquiryRow, Listing, MaterialRow, Meta, Offer, Price, SessionUser, Settings, Supplier, SupplierConsole, SupplierProfile,
} from "./types";

export type { AdminData, CompareResult, InquiryRow, Listing, MaterialRow, Offer };
export type SortKey = "price" | "rating" | "distance";

export const SIGNED_OUT = "nirmaanrate:signed-out";

export class ApiError extends Error {
  constructor(public code: string, message: string, public fields: Record<string, string> = {}, public status = 0) {
    super(message);
  }
}

/** Fired with detail true while the API is unreachable and reads are being retried, false once it answers. */
export const WAKING = "nirmaanrate:waking";
const RETRY_MS = [2, 4, 8, 15, 30].map((s) => s * 1000); // ~1 minute: how long a free Render instance takes to wake

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let res: Response | null = null;
    try {
      res = await fetch(`/api${path}`, {
        method,
        headers: body === undefined ? undefined : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
      });
    } catch { /* offline or connection refused: handled below */ }
    const json = res ? await res.json().catch(() => null) : null;
    // Our API always answers in JSON. No answer, or a 5xx without our JSON, means it isn't reachable
    // (asleep on the free plan, restarting, or not started), which is different from a bug.
    if (!res || (res.status >= 500 && !json?.error)) {
      // Only reads are retried: repeating a write could submit it twice.
      if (method === "GET" && attempt < RETRY_MS.length) {
        window.dispatchEvent(new CustomEvent(WAKING, { detail: true }));
        await new Promise((r) => setTimeout(r, RETRY_MS[attempt]));
        continue;
      }
      window.dispatchEvent(new CustomEvent(WAKING, { detail: false }));
      throw new ApiError("unavailable", "NirmaanRate's server isn't responding. It may be starting up; try again in a minute.", {}, 503);
    }
    window.dispatchEvent(new CustomEvent(WAKING, { detail: false }));
    // Session expired or account blocked: tell the session provider, so the header and page guards react.
    if (res.status === 401 && path !== "/auth/login") window.dispatchEvent(new Event(SIGNED_OUT));
    if (!res.ok) throw new ApiError(json?.error ?? "server", json?.message ?? "Something went wrong. Try again.", json?.fields ?? {}, res.status);
    return json.data as T;
  }
}

const qs = (o: Record<string, unknown>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])).toString();

/* auth */
export const me = () => call<SessionUser | null>("GET", "/auth/me").catch(() => null);
export const login = (input: unknown) => call<SessionUser>("POST", "/auth/login", input);
export const register = (input: unknown) => call<SessionUser>("POST", "/auth/register", input);
export const logout = () => call<boolean>("POST", "/auth/logout");
export const logoutAll = () => call<boolean>("POST", "/auth/logout-all");
export const forgotPassword = (email: string) => call<boolean>("POST", "/auth/forgot", { email });
export const resetPassword = (token: string, password: string) => call<boolean>("POST", "/auth/reset", { token, password });
export const verifyEmail = (token: string) => call<boolean>("POST", "/auth/verify", { token });
export const resendVerification = () => call<boolean>("POST", "/auth/resend-verification");

/* catalogue: cities, areas, materials, listed suppliers */
export const getMeta = () => call<Meta>("GET", "/meta");

export const listMaterials = (f: { cityId: number; q?: string; category?: string; min?: number | null; max?: number | null; supplierId?: number | null; localityId?: number | null; sort?: SortKey | "category" }) =>
  call<MaterialRow[]>("GET", `/materials?${qs({ city: f.cityId, q: f.q, category: f.category, min: f.min, max: f.max, supplier: f.supplierId, loc: f.localityId, sort: f.sort === "category" ? null : f.sort })}`);

export const getCompare = (materialId: number, f: { cityId: number; qty: number; localityId?: number | null; supplierId?: number | null; min?: number | null; max?: number | null; sort?: "landed" | "rating" | "distance" }) =>
  call<CompareResult>("GET", `/materials/${materialId}/compare?${qs({ city: f.cityId, qty: f.qty, loc: f.localityId, supplier: f.supplierId, min: f.min, max: f.max, sort: f.sort })}`);

export const getSupplier = (id: number) => call<SupplierProfile>("GET", `/suppliers/${id}`);
export const setSaved = (supplierId: number, save: boolean) => call<boolean>(save ? "POST" : "DELETE", `/saved/${supplierId}`);

/* buyer */
export const buyerDashboard = () => call<BuyerDashboard>("GET", "/me/dashboard");
export const listInquiries = () => call<InquiryRow[]>("GET", "/inquiries");
export const createInquiry = (input: unknown) => call<{ id: number }>("POST", "/inquiries", input);
export const replyInquiry = (id: number, input: unknown) => call<{ id: number }>("POST", `/inquiries/${id}/reply`, input);
export const closeInquiry = (id: number) => call<{ id: number }>("POST", `/inquiries/${id}/close`);
export const createReview = (input: unknown) => call<{ id: number }>("POST", "/reviews", input);

/* supplier */
export const supplierConsole = () => call<SupplierConsole>("GET", "/supplier/me");
export const updateProfile = (input: unknown) => call<Supplier>("PUT", "/supplier/me", input);
export const addPrice = (input: unknown) => call<{ status: "flagged" | "live" | "hidden_unverified" | "inactive"; lastApproved: number | null }>("POST", "/supplier/prices", input);
export const confirmUnchanged = (materialId: number) => call<true>("POST", `/supplier/prices/${materialId}/unchanged`);
export const setListingActive = (materialId: number, active: boolean) => call<{ active: boolean }>("PUT", `/supplier/prices/${materialId}/active`, { active });
export const priceHistory = (materialId: number) => call<Price[]>("GET", `/supplier/prices/${materialId}/history`);

/* admin */
export const adminOverview = () => call<AdminData>("GET", "/admin/overview");
export const verifySupplier = (id: number, verified: boolean) => call("POST", `/admin/suppliers/${id}/verify`, { verified });
export const blockUser = (id: number, blocked: boolean) => call("POST", `/admin/users/${id}/block`, { blocked });
export const reviewPrice = (id: number, approve: boolean) => call<{ current: boolean }>("POST", `/admin/prices/${id}/review`, { approve });
export const saveSettings = (input: unknown) => call<Settings>("PUT", "/admin/settings", input);
export const REPORT_CSV_URL = "/api/admin/report.csv";
