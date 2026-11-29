const { z } = require("zod");

// Server-side validation for every body (plan p22). frontend/lib/schemas.ts mirrors these for inline form errors;
// keep the two in step. Messages say how to fix, not just "invalid".
const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PHONE_RE = /^(\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/;

const email = z.string().trim().toLowerCase().min(1, "Enter your email address.").email("Enter an email like name@example.com.");
const password = z.string().min(8, "Use at least 8 characters.").regex(/[A-Za-z]/, "Include at least one letter.").regex(/\d/, "Include at least one number.");

const forgotSchema = z.object({ email });
const resetSchema = z.object({ token: z.string().min(20, "This link is not valid. Ask for a new one."), password });
const tokenSchema = z.object({ token: z.string().min(20, "This link is not valid. Ask for a new one.") });

const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

const registerSchema = z
  .object({
    role: z.enum(["contractor", "supplier"]),
    name: z.string().trim().min(2, "Enter your full name.").max(80, "Keep the name under 80 characters."),
    email,
    password,
    cityId: z.coerce.number().int().positive("Choose your city."),
    phone: z.string().trim().optional().or(z.literal("")),
    businessName: z.string().trim().optional(),
    gstin: z.string().trim().toUpperCase().optional(),
    localityId: z.coerce.number().int().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.phone && !PHONE_RE.test(v.phone)) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a 10-digit Indian mobile number, like 98450 12345." });
    if (v.role === "supplier") {
      if (!v.businessName || v.businessName.length < 3) ctx.addIssue({ code: "custom", path: ["businessName"], message: "Enter the business name buyers will see." });
      if (!v.gstin || !GSTIN_RE.test(v.gstin)) ctx.addIssue({ code: "custom", path: ["gstin"], message: "Enter the 15-character GSTIN, like 29AAKFS4821L1ZA." });
      if (!v.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "Suppliers need a phone number buyers can call." });
      if (!v.localityId) ctx.addIssue({ code: "custom", path: ["localityId"], message: "Choose the area your yard is in." });
    }
  });

const inquirySchema = z.object({
  supplierId: z.coerce.number().int().positive("Choose a supplier."),
  materialId: z.coerce.number().int().positive("Choose a material."),
  quantity: z.coerce.number({ message: "Enter a quantity." }).int("Use a whole number.").positive("Quantity must be more than 0.").max(1_000_000, "That quantity is too large for one inquiry."),
  localityId: z.coerce.number().int().positive("Choose the delivery area.").nullable(),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").default(""),
});

const replySchema = z.object({
  reply: z.string().trim().min(5, "Write a short reply the buyer can act on.").max(800, "Keep the reply under 800 characters."),
  // max: the column is numeric(10,2); a bigger number would be a database error (500) instead of a field error.
  quotedPrice: z.union([z.literal(""), z.coerce.number().positive("Price must be more than 0.").max(99_999_999, "That price is too large.")]).optional(),
});

const reviewSchema = z.object({
  supplierId: z.coerce.number().int().positive(),
  stars: z.coerce.number().int().min(1, "Choose 1 to 5 stars.").max(5),
  comment: z.string().trim().max(300, "Keep the comment under 300 characters.").default(""),
});

const priceSchema = z.object({
  materialId: z.coerce.number().int().positive("Choose a material."),
  price: z.coerce.number({ message: "Enter a price." }).positive("Price must be more than 0."),
  stock: z.enum(["in_stock", "limited", "out_of_stock"]),
});

const profileSchema = z.object({
  phone: z.string().trim().regex(PHONE_RE, "Enter a 10-digit Indian mobile number."),
  hours: z.string().trim().min(3, "Enter your opening hours.").max(80),
  about: z.string().trim().min(10, "Tell buyers what you stock in a sentence or two.").max(400),
});

const settingsSchema = z.object({
  transportRatePerTonneKm: z.coerce.number({ message: "Enter a rate." }).min(1, "Use at least ₹ 1 per tonne-km.").max(100, "Use ₹ 100 per tonne-km or less."),
});

/** Turns a zod error into { field: message } for inline errors. */
function fieldErrors(err) {
  const out = {};
  for (const i of err.issues) { const k = String(i.path[0] ?? "form"); out[k] ??= i.message; }
  return out;
}

// Shared query/param shapes for the API.
const id = z.coerce.number().int().positive();
const optNum = z.preprocess((v) => (v === "" || v == null ? undefined : v), z.coerce.number().nonnegative().optional());
const optId = z.preprocess((v) => (v === "" || v == null ? undefined : v), id.optional());

module.exports = {
  forgotSchema, resetSchema, tokenSchema,
  GSTIN_RE, PHONE_RE, loginSchema, registerSchema, inquirySchema, replySchema, reviewSchema, priceSchema,
  profileSchema, settingsSchema, fieldErrors, z, id, optNum, optId,
};
