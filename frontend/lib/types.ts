// Shapes the Express API returns (backend/src/routes). Rows mirror the PostgreSQL tables (plan pp. 18-19).

export type Role = "contractor" | "supplier" | "admin";
export type Category = "cement" | "steel" | "sand" | "aggregate" | "bricks" | "blocks";
export type Unit = "bag" | "kg" | "tonne" | "piece";
export type ReviewStatus = "ok" | "flagged" | "rejected";
export type Stock = "in_stock" | "limited" | "out_of_stock";
export type InquiryStatus = "sent" | "replied" | "closed";

export interface City { id: number; name: string; lat: number; lng: number }
export interface Locality { id: number; cityId: number; name: string; lat: number; lng: number }

export interface Material {
  id: number;
  slug: string;
  name: string;
  spec: string;
  category: Category;
  unit: Unit;
  gstPercent: number;
  unitWeightKg: number;
  minPlausible: number; // ex-GST, per unit; entries outside are rejected (plan p26)
  maxPlausible: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  cityId: number;
  phone?: string;
  createdAt: string;
  blockedAt: string | null;
  blockedBy: number | null;
}

export interface Supplier {
  id: number;
  userId: number;
  name: string;
  cityId: number;
  localityId: number;
  address: string;
  lat: number;
  lng: number;
  gstin: string;
  phone: string;
  email: string;
  categories: Category[];
  since: number;
  about: string;
  hours: string;
  verifiedAt: string | null;
  verifiedBy: number | null;
  isDemo: boolean;
}

export interface Price {
  id: number;
  supplierId: number;
  materialId: number;
  price: number; // ex-GST per unit
  priceDate: string;
  source: "supplier-entered" | "unchanged" | "seed";
  reviewStatus: ReviewStatus;
  active: boolean;
  stock: Stock;
}

export interface Inquiry {
  id: number;
  contractorId: number;
  supplierId: number;
  materialId: number;
  quantity: number;
  localityId: number | null;
  note: string;
  status: InquiryStatus;
  reply: string | null;
  quotedPrice: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Review { id: number; userId: number; supplierId: number; stars: number; comment: string; createdAt: string }
export interface Settings { transportRatePerTonneKm: number }

export type SessionUser = User & { supplierId?: number | null; emailVerified?: boolean };

/* ---------- API response shapes ---------- */

export type Freshness = { state: "fresh" | "aging" | "stale"; days: number };
export interface Rating { avg: number | null; count: number }

export interface Meta {
  cities: City[];
  localities: Locality[];
  materials: Material[];
  suppliers: { id: number; name: string; cityId: number }[];
  settings: Settings;
}

export interface MaterialRow {
  material: Material;
  low: { price: number; supplierId: number; supplierName: string; fresh: Freshness; rating: number | null } | null;
  offerCount: number;
  staleCount: number;
  change7: number | null;
  latest: Freshness | null;
  nearestKm: number | null;
}

export interface Offer {
  supplier: { id: number; name: string; locality: string; phone: string };
  priceId: number; price: number; priceDate: string; stock: Stock; fresh: Freshness; rating: Rating; km: number;
  subtotal: number; gst: number; transport: number; total: number; tonnes: number; saved: boolean;
}

export interface CompareResult {
  material: Material; city: City; locality: Locality; qty: number; rate: number; offers: Offer[];
  bestId: number | null; savingsVsNext: number | null; filteredOut: number; otherCities: string[];
}

export interface SupplierProfile {
  supplier: Omit<Supplier, "userId" | "email" | "verifiedBy">; city: City; locality: Locality; rating: Rating;
  rates: { material: Material; price: number; priceDate: string; stock: Stock; fresh: Freshness }[];
  reviews: (Omit<Review, "userId"> & { userName: string })[];
  canReview: boolean; saved: boolean; replyRate: number | null; verified: boolean;
}

export type InquiryRow = Inquiry & { material: Material; supplierName: string; buyerName: string; buyerPhone: string | null; locality: string | null; canReview: boolean };

export interface BuyerDashboard {
  saved: { supplier: { id: number; name: string; cityId: number }; city: string; rating: Rating; latest: Freshness | null; listed: boolean }[];
  inquiries: InquiryRow[];
  counts: { saved: number; open: number; replied: number; comparisons: number };
}

export interface Listing { material: Material; current: Price | null; held: Price | null; active: boolean; fresh: Freshness | null; rows: number }
export interface SupplierConsole { supplier: Supplier; verified: boolean; rating: Rating; listings: Listing[]; counts: { open: number; total: number; stale: number } }

export interface AdminData {
  counts: { pending: number; flagged: number; stale: number; comparisons7d: number };
  kpis: { registeredSuppliers: number; verifiedSuppliers: number; materialsListed: number; comparisonsTotal: number; engagementRate: number; updateEveryDays: number | null };
  perDay: { day: string; count: number }[];
  pending: (Supplier & { ownerName: string; city: string; submitted: string })[];
  flagged: { price: Price; supplier: string; city: string; material: Material; previous: number | null; change: number | null }[];
  byMaterial: { material: Material; comparisons: number; activeSuppliers: number; listedSuppliers: number; flaggedShare: number }[];
  bySupplier: { supplier: Supplier; ownerName: string; blocked: boolean; city: string; rating: Rating; updateEveryDays: number | null; latest: Freshness | null; inquiries: number; replyRate: number | null }[];
  users: User[];
  settings: Settings;
}
