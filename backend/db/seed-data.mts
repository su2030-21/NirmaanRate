import type { Category, City, Inquiry, Locality, Material, Price, Review, Supplier, User } from "../../frontend/lib/types";

// Seed rows carry the plain demo password; db/seed.mts hashes it before inserting.
type SeedUser = User & { password: string };

/*
 * Sample data for the Phase 1 demo. Dealers and people are fictional sample dealers
 * (said once in the site footer, per plan p26). Price levels follow the cited retail
 * ranges in the plan (Nov 2025-2026): cement ~Rs 330-370 per 50 kg bag ex-GST,
 * TMT ~Rs 58-66 per kg, sand/aggregate per tonne, masonry per piece.
 * GST rates are as of the 22 Sept 2025 revision; verify before relying on them.
 */

export const DEMO_PASSWORD = "Demo@2026";
export const DEMO_ACCOUNTS = [
  { role: "contractor", email: "ravi.kumar@demo.nirmaanrate.in", label: "Contractor" },
  { role: "supplier", email: "durga.cement@demo.nirmaanrate.in", label: "Supplier" },
  { role: "admin", email: "admin@demo.nirmaanrate.in", label: "Admin" },
] as const;

const cities: City[] = [
  { id: 1, name: "Mangaluru", lat: 12.9141, lng: 74.856 },
  { id: 2, name: "Udupi", lat: 13.3409, lng: 74.7421 },
  { id: 3, name: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { id: 4, name: "Mysuru", lat: 12.2958, lng: 76.6394 },
  { id: 5, name: "Hubballi", lat: 15.3647, lng: 75.124 },
];

const localities: Locality[] = [
  { id: 1, cityId: 1, name: "Hampankatta", lat: 12.8698, lng: 74.843 },
  { id: 2, cityId: 1, name: "Kankanady", lat: 12.873, lng: 74.861 },
  { id: 3, cityId: 1, name: "Bejai", lat: 12.886, lng: 74.842 },
  { id: 4, cityId: 1, name: "Padil", lat: 12.873, lng: 74.889 },
  { id: 5, cityId: 1, name: "Kulai", lat: 12.944, lng: 74.802 },
  { id: 6, cityId: 1, name: "Surathkal", lat: 13.008, lng: 74.794 },
  { id: 7, cityId: 2, name: "Udupi City", lat: 13.3409, lng: 74.7421 },
  { id: 8, cityId: 2, name: "Manipal", lat: 13.3525, lng: 74.7928 },
  { id: 9, cityId: 2, name: "Malpe", lat: 13.35, lng: 74.704 },
  { id: 10, cityId: 3, name: "Peenya", lat: 13.0285, lng: 77.5197 },
  { id: 11, cityId: 3, name: "Whitefield", lat: 12.9698, lng: 77.75 },
  { id: 12, cityId: 3, name: "Yelahanka", lat: 13.1007, lng: 77.5963 },
  { id: 13, cityId: 3, name: "Jayanagar", lat: 12.925, lng: 77.5938 },
  { id: 14, cityId: 4, name: "Vijayanagar", lat: 12.3375, lng: 76.615 },
  { id: 15, cityId: 4, name: "Hebbal Industrial Area", lat: 12.357, lng: 76.607 },
  { id: 16, cityId: 4, name: "Kuvempunagar", lat: 12.286, lng: 76.625 },
  { id: 17, cityId: 5, name: "Vidyanagar", lat: 15.37, lng: 75.123 },
  { id: 18, cityId: 5, name: "Gokul Road", lat: 15.36, lng: 75.09 },
  { id: 19, cityId: 5, name: "Unkal", lat: 15.383, lng: 75.111 },
];

const materials: Material[] = [
  { id: 1, slug: "opc53", name: "OPC 53 Grade Cement", spec: "IS 12269 · 50 kg bag", category: "cement", unit: "bag", gstPercent: 18, unitWeightKg: 50, minPlausible: 150, maxPlausible: 800 },
  { id: 2, slug: "ppc", name: "PPC Cement", spec: "IS 1489 · 50 kg bag", category: "cement", unit: "bag", gstPercent: 18, unitWeightKg: 50, minPlausible: 150, maxPlausible: 800 },
  { id: 3, slug: "psc", name: "PSC Cement", spec: "IS 455 · 50 kg bag", category: "cement", unit: "bag", gstPercent: 18, unitWeightKg: 50, minPlausible: 150, maxPlausible: 800 },
  { id: 4, slug: "tmt8", name: "TMT Bar Fe 500D, 8 mm", spec: "IS 1786 · sold by weight", category: "steel", unit: "kg", gstPercent: 18, unitWeightKg: 1, minPlausible: 40, maxPlausible: 110 },
  { id: 5, slug: "tmt12", name: "TMT Bar Fe 500D, 12 mm", spec: "IS 1786 · sold by weight", category: "steel", unit: "kg", gstPercent: 18, unitWeightKg: 1, minPlausible: 40, maxPlausible: 110 },
  { id: 6, slug: "tmt16", name: "TMT Bar Fe 550D, 16 mm", spec: "IS 1786 · sold by weight", category: "steel", unit: "kg", gstPercent: 18, unitWeightKg: 1, minPlausible: 40, maxPlausible: 110 },
  { id: 7, slug: "riversand", name: "River Sand", spec: "Zone II, washed", category: "sand", unit: "tonne", gstPercent: 5, unitWeightKg: 1000, minPlausible: 500, maxPlausible: 4000 },
  { id: 8, slug: "msand", name: "M-Sand (Concrete)", spec: "Zone II, VSI crushed", category: "sand", unit: "tonne", gstPercent: 5, unitWeightKg: 1000, minPlausible: 400, maxPlausible: 3000 },
  { id: 9, slug: "psand", name: "P-Sand (Plastering)", spec: "Fine, 0-4.75 mm", category: "sand", unit: "tonne", gstPercent: 5, unitWeightKg: 1000, minPlausible: 400, maxPlausible: 3000 },
  { id: 10, slug: "agg20", name: "Coarse Aggregate 20 mm", spec: "Blue metal, IS 383", category: "aggregate", unit: "tonne", gstPercent: 5, unitWeightKg: 1000, minPlausible: 300, maxPlausible: 2500 },
  { id: 11, slug: "agg40", name: "Coarse Aggregate 40 mm", spec: "Blue metal, IS 383", category: "aggregate", unit: "tonne", gstPercent: 5, unitWeightKg: 1000, minPlausible: 300, maxPlausible: 2500 },
  { id: 12, slug: "redbrick", name: "Red Clay Brick", spec: "Wire-cut, 230 × 110 × 75 mm", category: "bricks", unit: "piece", gstPercent: 12, unitWeightKg: 3.2, minPlausible: 3, maxPlausible: 25 },
  { id: 13, slug: "flyash", name: "Fly Ash Brick", spec: "IS 12894, 230 × 110 × 75 mm", category: "bricks", unit: "piece", gstPercent: 12, unitWeightKg: 2.7, minPlausible: 3, maxPlausible: 20 },
  { id: 14, slug: "aac", name: "AAC Block", spec: "IS 2185-3, 600 × 200 × 150 mm", category: "blocks", unit: "piece", gstPercent: 12, unitWeightKg: 11.5, minPlausible: 20, maxPlausible: 150 },
  { id: 15, slug: "cblock", name: "Solid Concrete Block", spec: "IS 2185-1, 400 × 200 × 150 mm", category: "blocks", unit: "piece", gstPercent: 18, unitWeightKg: 19, minPlausible: 15, maxPlausible: 120 },
  { id: 16, slug: "laterite", name: "Laterite Stone", spec: "Dressed, 15 × 9 × 6 in", category: "blocks", unit: "piece", gstPercent: 5, unitWeightKg: 30, minPlausible: 15, maxPlausible: 120 },
];

// Mangaluru base levels, ex-GST per unit.
const BASE: Record<string, number> = {
  opc53: 345, ppc: 326, psc: 314, tmt8: 63.6, tmt12: 61.2, tmt16: 62.4,
  riversand: 1480, msand: 1020, psand: 1180, agg20: 880, agg40: 790,
  redbrick: 9.4, flyash: 6.8, aac: 54, cblock: 42, laterite: 44,
};
const CITY_FACTOR: Record<number, number> = { 1: 1, 2: 1.012, 3: 1.035, 4: 0.985, 5: 0.972 };
// Sand is where cities really differ: river sand is scarce inland, M-sand plentiful.
const SAND_FACTOR: Record<number, Partial<Record<string, number>>> = {
  3: { riversand: 1.24, msand: 0.93, psand: 0.95 },
  4: { riversand: 1.1, msand: 0.9 },
  5: { riversand: 0.92, msand: 0.88, agg20: 0.9, agg40: 0.9 },
};

// Deterministic RNG so every fresh seed looks the same.
function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function roundPrice(unit: Material["unit"], p: number) {
  if (unit === "bag") return Math.round(p);
  if (unit === "tonne") return Math.round(p / 10) * 10;
  if (unit === "kg") return Math.round(p * 10) / 10;
  return p < 20 ? Math.round(p * 10) / 10 : Math.round(p);
}

interface SupplierSeed {
  name: string; locality: number; cats: Category[]; since: number; lastDays: number; cadence: number;
  verified: boolean; about: string; owner: string; slug: string; pan: string;
}

const SUPPLIERS: SupplierSeed[] = [
  { slug: "durga.cement", owner: "Ganesh Shenoy", name: "Shree Durga Cement Agencies", locality: 2, cats: ["cement", "steel"], since: 2004, lastDays: 1, cadence: 5, verified: true, pan: "AAKFS4821L", about: "Authorised cement stockist and TMT dealer serving Mangaluru city and Bantwal taluk. Own two 10-tonne trucks for same-day delivery inside city limits." },
  { slug: "coastal.steel", owner: "Abdul Rasheed", name: "Coastal Steel & Cement Traders", locality: 4, cats: ["steel", "cement"], since: 1998, lastDays: 41, cadence: 10, verified: true, pan: "AAGFC7310K", about: "Wholesale TMT bars, binding wire and cement. Bulk orders above 5 tonnes get yard pickup rates." },
  { slug: "netravati", owner: "Sudhir Poojary", name: "Netravati Sand & Aggregates", locality: 5, cats: ["sand", "aggregate"], since: 2011, lastDays: 2, cadence: 4, verified: true, pan: "AAHFN2287M", about: "Licensed M-sand and blue-metal supplier with a crusher tie-up at Mudipu. Delivers by tipper, 6 to 18 tonne loads." },
  { slug: "karavali", owner: "Rohan D'Souza", name: "Karavali Building Materials", locality: 3, cats: ["cement", "steel", "sand", "aggregate", "bricks", "blocks"], since: 2009, lastDays: 12, cadence: 7, verified: true, pan: "AAJFK9034P", about: "One-stop building material depot: cement, steel, sand, blocks and laterite. Credit available for registered contractors." },
  { slug: "kudla.laterite", owner: "Shankar Bhandary", name: "Kudla Laterite & Blocks", locality: 6, cats: ["blocks", "bricks"], since: 2014, lastDays: 3, cadence: 6, verified: true, pan: "AAEFK5512Q", about: "Machine-dressed laterite from our own quarry, plus AAC and solid concrete blocks. Loading included." },
  { slug: "pai.hardware", owner: "Vinay Pai", name: "Pai Hardware & Cement", locality: 1, cats: ["cement", "steel"], since: 2019, lastDays: 0, cadence: 6, verified: false, pan: "AAFFP6620R", about: "Retail cement and steel counter near the central market. Small quantities welcome." },
  { slug: "manipal.buildmart", owner: "Kiran Acharya", name: "Manipal Build Mart", locality: 8, cats: ["cement", "steel", "bricks", "blocks"], since: 2012, lastDays: 4, cadence: 7, verified: true, pan: "AAKFM3349S", about: "Cement, TMT and masonry for Udupi and Manipal. Free unloading for orders above Rs 50,000." },
  { slug: "malpe.aggregates", owner: "Prashanth Kotian", name: "Malpe Aggregates", locality: 9, cats: ["sand", "aggregate", "blocks"], since: 2016, lastDays: 6, cadence: 7, verified: true, pan: "AAHFM1182T", about: "Sand, blue metal and laterite for the Udupi coast. Weighbridge slip with every load." },
  { slug: "bhat.steel", owner: "Raghavendra Bhat", name: "Bhat & Sons Steel", locality: 7, cats: ["steel"], since: 2021, lastDays: 0, cadence: 5, verified: false, pan: "AABFB4410U", about: "TMT bars and structural steel. Cut-and-bend service on request." },
  { slug: "peenya.steel", owner: "Manjunath Gowda", name: "Peenya Steel Hub", locality: 10, cats: ["steel"], since: 2007, lastDays: 1, cadence: 3, verified: true, pan: "AAKFP8851V", about: "Primary and secondary TMT from the Peenya stockyard. Rates revised daily against mill circulars." },
  { slug: "whitefield.cement", owner: "Naveen Reddy", name: "Whitefield Cement Depot", locality: 11, cats: ["cement", "blocks"], since: 2013, lastDays: 2, cadence: 5, verified: true, pan: "AAGFW2203W", about: "Cement and AAC blocks for East Bengaluru sites. Pallet delivery with crane truck." },
  { slug: "yelahanka.msand", owner: "Harish Kumar", name: "Yelahanka M-Sand Company", locality: 12, cats: ["sand", "aggregate"], since: 2015, lastDays: 9, cadence: 8, verified: true, pan: "AAHFY7764X", about: "Washed M-sand and P-sand, 20 mm and 40 mm jelly. North Bengaluru delivery." },
  { slug: "chamundi", owner: "Shivakumar Swamy", name: "Chamundi Building Supplies", locality: 14, cats: ["cement", "steel", "bricks"], since: 2006, lastDays: 3, cadence: 6, verified: true, pan: "AAKFC3390Y", about: "Cement, steel and wire-cut bricks for Mysuru and Srirangapatna." },
  { slug: "kaveri.bricks", owner: "Lokesh Gowda", name: "Kaveri Bricks & Blocks", locality: 15, cats: ["bricks", "blocks", "sand"], since: 2010, lastDays: 18, cadence: 10, verified: true, pan: "AAJFK6671Z", about: "Kiln-direct red bricks and fly-ash bricks. Truckload (3,000 pcs) pricing on request." },
  { slug: "dharwad.steel", owner: "Mahesh Patil", name: "Dharwad Road Steel Traders", locality: 18, cats: ["steel", "cement"], since: 2001, lastDays: 2, cadence: 5, verified: true, pan: "AAKFD5528A", about: "TMT and cement dealer on Gokul Road serving Hubballi-Dharwad." },
  { slug: "unkal.bricks", owner: "Basavaraj Hiremath", name: "Unkal Bricks & Aggregates", locality: 19, cats: ["bricks", "aggregate", "sand"], since: 2012, lastDays: 5, cadence: 7, verified: true, pan: "AAHFU9917B", about: "Red bricks, fly-ash bricks and crusher aggregates. Own tractor delivery up to 15 km." },
];

const BUYERS = [
  "Ravi Kumar", "Prakash Kamath", "Anitha Rao", "Mohammed Irfan", "Sandeep Nayak",
  "Lavina D'Souza", "Venkatesh Hegde", "Deepa Shetty", "Arun Prabhu",
];

const REVIEW_LINES = [
  "Rate matched the quote, delivery next morning.",
  "Good stock, bills with GST without asking.",
  "Truck came a day late but the material was fine.",
  "Fair price and they unloaded at site.",
  "Replied within an hour on the inquiry.",
  "Weighbridge slip matched. Will order again.",
  "Slightly costlier than others but reliable.",
  "Bags were fresh, manufacture date within two weeks.",
];

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();

export function buildSeed(now = Date.now()) {
  const r = rng(20261127);
  const users: SeedUser[] = [];
  const suppliers: Supplier[] = [];
  const prices: Price[] = [];
  const reviews: Review[] = [];
  const inquiries: Inquiry[] = [];
  let uid = 1, pid = 1;

  const admin: SeedUser = { id: uid++, name: "Meera Kulkarni", email: "admin@demo.nirmaanrate.in", password: DEMO_PASSWORD, role: "admin", cityId: 1, createdAt: iso(now - 200 * DAY), blockedAt: null, blockedBy: null };
  users.push(admin);

  const buyerIds = BUYERS.map((name, i) => {
    const email = i === 0 ? "ravi.kumar@demo.nirmaanrate.in" : `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@demo.nirmaanrate.in`;
    const u: SeedUser = { id: uid++, name, email, password: DEMO_PASSWORD, role: "contractor", cityId: 1, phone: `+91 99000 2${String(1000 + i).slice(1)}`, createdAt: iso(now - (160 - i * 9) * DAY), blockedAt: null, blockedBy: null };
    users.push(u);
    return u.id;
  });

  SUPPLIERS.forEach((s, i) => {
    const loc = localities.find((l) => l.id === s.locality)!;
    const u: SeedUser = { id: uid++, name: s.owner, email: `${s.slug}@demo.nirmaanrate.in`, password: DEMO_PASSWORD, role: "supplier", cityId: loc.cityId, phone: `+91 99000 1${String(1000 + i).slice(1)}`, createdAt: iso(now - (180 - i * 6) * DAY), blockedAt: null, blockedBy: null };
    users.push(u);
    const sup: Supplier = {
      id: i + 1, userId: u.id, name: s.name, cityId: loc.cityId, localityId: loc.id,
      address: `${10 + i * 7}, Main Road, ${loc.name}, ${cities.find((c) => c.id === loc.cityId)!.name}`,
      lat: loc.lat + (r() - 0.5) * 0.01, lng: loc.lng + (r() - 0.5) * 0.01,
      gstin: `29${s.pan}1Z${"ABCDEFGHJK"[i % 10]}`, phone: u.phone!, email: u.email,
      categories: s.cats, since: s.since, about: s.about,
      hours: i % 3 === 0 ? "Mon-Sat, 8:30 am - 7:30 pm" : "Mon-Sat, 9 am - 7 pm; Sun till 1 pm",
      verifiedAt: s.verified ? iso(now - (120 - i * 3) * DAY) : null,
      verifiedBy: s.verified ? admin.id : null,
      isDemo: true,
    };
    suppliers.push(sup);

    const offset = 1 + (r() - 0.5) * 0.09;
    for (const m of materials) {
      if (!s.cats.includes(m.category)) continue;
      if (m.slug === "laterite" && sup.cityId > 2) continue; // laterite is a coastal stone
      if (m.slug !== "laterite" && s.slug === "kudla.laterite" && m.category === "bricks" && m.slug !== "redbrick") continue;
      const target = BASE[m.slug] * CITY_FACTOR[sup.cityId] * (SAND_FACTOR[sup.cityId]?.[m.slug] ?? 1) * offset;
      let p = target * (1 + (r() - 0.5) * 0.04);
      const last = s.lastDays + Math.floor(r() * 2);
      // Walk forward from ~150 days ago to the last update, one quote every `cadence` days.
      const start = 150 - Math.floor(r() * 10);
      for (let d = start; d >= last; d -= Math.max(2, s.cadence + Math.floor((r() - 0.5) * 4))) {
        p = p * (1 + (r() - 0.5) * 0.028) + (target - p) * 0.15;
        prices.push({
          id: pid++, supplierId: sup.id, materialId: m.id, price: roundPrice(m.unit, p),
          priceDate: iso(now - d * DAY - Math.floor(r() * 8) * 3_600_000), source: "seed",
          reviewStatus: "ok", active: true, stock: r() < 0.82 ? "in_stock" : "limited",
        });
      }
      if (prices[prices.length - 1].priceDate < iso(now - last * DAY - DAY)) {
        prices.push({ ...prices[prices.length - 1], id: pid++, priceDate: iso(now - last * DAY) });
      }
    }
  });

  // Two held price jumps (>30% over last approved) for the admin queue.
  const jump = (supplierSlug: string, matSlug: string, factor: number, hoursAgo: number) => {
    const sid = SUPPLIERS.findIndex((x) => x.slug === supplierSlug) + 1;
    const m = materials.find((x) => x.slug === matSlug)!;
    const lastOk = [...prices].reverse().find((p) => p.supplierId === sid && p.materialId === m.id)!;
    prices.push({ ...lastOk, id: pid++, price: roundPrice(m.unit, lastOk.price * factor), priceDate: iso(now - hoursAgo * 3_600_000), source: "supplier-entered", reviewStatus: "flagged" });
  };
  jump("karavali", "riversand", 1.38, 5);
  jump("manipal.buildmart", "tmt12", 1.34, 26);

  // Ratings: 3 to 8 per verified supplier from distinct buyers.
  let rid = 1;
  suppliers.filter((s) => s.verifiedAt).forEach((s) => {
    const n = 3 + Math.floor(r() * 6);
    const pool = buyerIds.slice(1).sort(() => r() - 0.5).slice(0, n);
    pool.forEach((userId) => {
      const stars = r() < 0.55 ? 5 : r() < 0.8 ? 4 : 3;
      reviews.push({ id: rid++, userId, supplierId: s.id, stars, comment: REVIEW_LINES[Math.floor(r() * REVIEW_LINES.length)], createdAt: iso(now - Math.floor(5 + r() * 90) * DAY) });
    });
  });

  // Inquiries so every role sees a lived-in inbox.
  const ravi = buyerIds[0];
  const inq = (o: Partial<Inquiry> & Pick<Inquiry, "contractorId" | "supplierId" | "materialId" | "quantity" | "note">, daysAgo: number): Inquiry => ({
    id: 0, localityId: 2, status: "sent", reply: null, quotedPrice: null,
    createdAt: iso(now - daysAgo * DAY), updatedAt: iso(now - daysAgo * DAY + 3 * 3_600_000), ...o,
  });
  inquiries.push(
    inq({ contractorId: ravi, supplierId: 1, materialId: 1, quantity: 200, note: "Slab casting at Kankanady on Monday. Need delivery by Saturday evening.", status: "replied", reply: "We can do Rs 339 per bag ex-GST for 200 bags, delivered Saturday 4 pm. Manufacture date this month.", quotedPrice: 339 }, 3),
    inq({ contractorId: ravi, supplierId: 4, materialId: 8, quantity: 12, note: "Two loads of M-sand for plastering and blockwork. Is a 6-tonne tipper possible?", localityId: 3 }, 1),
    inq({ contractorId: ravi, supplierId: 3, materialId: 10, quantity: 18, note: "20 mm jelly for footing concrete.", status: "closed", reply: "Rs 860 per tonne ex-GST, 18 tonnes in one tipper. Delivered and closed.", quotedPrice: 860, localityId: 5 }, 16),
    inq({ contractorId: buyerIds[2], supplierId: 1, materialId: 5, quantity: 1800, note: "12 mm TMT for columns, 1.8 tonnes. Cut lengths not needed." }, 0.3),
    inq({ contractorId: buyerIds[4], supplierId: 1, materialId: 2, quantity: 80, note: "PPC for plastering, deliver to Padil." , localityId: 4}, 1.2),
  );
  inquiries.forEach((x, i) => { x.id = i + 1; }); // ids assigned after the batch push

  // About 7 days of comparison activity for the admin analytics.
  const comparisonLogs: { materialId: number; cityId: number; userId: number | null; at: string }[] = [];
  const weight = [9, 5, 3, 4, 8, 5, 6, 7, 3, 6, 3, 4, 3, 4, 3, 5];
  for (let d = 0; d < 7; d++) {
    for (const m of materials) {
      const n = Math.round(weight[m.id - 1] * (0.6 + r() * 0.9));
      for (let k = 0; k < n; k++) {
        comparisonLogs.push({ materialId: m.id, cityId: r() < 0.62 ? 1 : 1 + Math.ceil(r() * 4), userId: r() < 0.4 ? buyerIds[Math.floor(r() * buyerIds.length)] : null, at: iso(now - d * DAY - Math.floor(r() * DAY)) });
      }
    }
  }

  return {
    version: 2,
    seededAt: iso(now),
    cities, localities, materials, users, suppliers, prices, inquiries, reviews,
    saved: [{ userId: ravi, supplierId: 1, createdAt: iso(now - 20 * DAY) }, { userId: ravi, supplierId: 3, createdAt: iso(now - 15 * DAY) }],
    comparisonLogs,
    settings: { transportRatePerTonneKm: 12 },
  };
}
