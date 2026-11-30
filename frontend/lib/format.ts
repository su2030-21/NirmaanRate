import type { Unit } from "./types";

const inr0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Rs amounts: whole rupees for totals, up to 2 decimals for unit rates like Rs 61.2/kg. */
export const rupees = (n: number, exact = false) => `₹ ${(exact ? inr2 : inr0).format(n)}`;
export const num = (n: number) => inr0.format(n);

export const UNIT_LABEL: Record<Unit, { one: string; many: string; short: string }> = {
  bag: { one: "bag", many: "bags", short: "bag" },
  kg: { one: "kg", many: "kg", short: "kg" },
  tonne: { one: "tonne", many: "tonnes", short: "t" },
  piece: { one: "piece", many: "pieces", short: "pc" },
};

export const qtyLabel = (qty: number, unit: Unit) => `${num(qty)} ${qty === 1 ? UNIT_LABEL[unit].one : UNIT_LABEL[unit].many}`;

export const DEFAULT_QTY: Record<Unit, number> = { bag: 100, kg: 1000, tonne: 10, piece: 2000 };

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const dateOnly = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
