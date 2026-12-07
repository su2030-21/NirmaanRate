import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";

// The plan's journeys (p13) and E2E rows (p30), against the seeded demo data.
// Each run registers fresh buyers and puts any price it changes back, so runs can repeat.
const PW = "Demo@2026";
const SUPPLIER = "durga.cement@demo.nirmaanrate.in";
const ADMIN = "admin@demo.nirmaanrate.in";
const OPC_MANGALURU = "/compare/1?city=1&qty=100";
// Guard: a journey that "passes" while the page logs errors or the API fails is not a pass.
const problems: string[] = [];
function guard(page: Page) {
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    // A 4xx is an expected answer in some journeys (a wrong password is a 401); 5xx is checked below.
    if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) problems.push(`console error: ${m.text()}`);
  });
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) problems.push(`${r.status()} from ${r.url()}`); });
  return page;
}
const newPage = async (browser: Browser, options?: BrowserContextOptions) => guard(await (await browser.newContext(options)).newPage());
test.beforeEach(({ page }) => { problems.length = 0; guard(page); });
test.afterEach(() => { expect(problems, problems.join("\n")).toEqual([]); });

const uniq = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PW);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

test("compare: the lowest landed cost is marked and a stale quote is not", async ({ page }) => {
  await page.goto(OPC_MANGALURU);
  await expect(page.getByRole("listitem").getByText("Lowest landed cost", { exact: true })).toBeVisible(); // the card, not the sort option
  await expect(page.getByText("Not counted as lowest. Ask for a fresh rate.")).toBeVisible();
});

test("login: a wrong password shows a clear error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(SUPPLIER);
  await page.getByLabel("Password", { exact: true }).fill("wrong-pass1");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Email or password is incorrect." })).toBeVisible();
});

test("login: a return link to another site is ignored", async ({ page }) => {
  await page.goto("/login?next=/%5Cevil.example");
  await page.getByLabel("Email").fill(SUPPLIER);
  await page.getByLabel("Password", { exact: true }).fill(PW);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(/\/dashboard/);
});

test("guest saves a supplier, registers mid-task, comes back saved, then sends an inquiry", async ({ page }) => {
  await page.goto(OPC_MANGALURU);
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await page.waitForURL(/\/login/);
  await page.getByRole("tab", { name: "Register" }).click();
  await page.getByLabel("Full name").fill("E2E Buyer");
  await page.getByLabel("Email").fill(`e2e.${uniq()}@example.com`);
  await page.getByLabel(/^Password/).fill("abcd1234"); // label reads "Password *" on the register form
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL(/\/compare\/1/);
  await expect(page.getByText("Supplier saved to your dashboard.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

  await page.getByRole("button", { name: "Send inquiry" }).first().click();
  await page.waitForURL(/\/inquiries\?new=1/);
  await expect(page.getByLabel("Quantity (bags)")).toHaveValue("100");
  await page.getByLabel("Note to supplier").fill("E2E test, please ignore.");
  await page.locator("form").getByRole("button", { name: "Send inquiry" }).click();
  await expect(page.getByText(/Inquiry sent to/)).toBeVisible();
});

test("dealer signs up in two steps and is asked to confirm their email", async ({ page }) => {
  await page.goto("/login?tab=register&role=supplier");
  await expect(page.getByText("Step 1 of 2 · Your account")).toBeVisible();
  await page.getByLabel("Full name").fill("E2E Dealer");
  await page.getByLabel("Email").fill(`e2e.dealer.${uniq()}@example.com`);
  await page.getByLabel(/^Password/).fill("abcd1234");
  await page.getByLabel(/^Mobile number/).fill("9845012345");
  await page.getByRole("button", { name: "Next: business details" }).click();
  await page.getByLabel(/^Yard area/).selectOption({ index: 1 });
  await page.getByLabel(/^Business name/).fill("E2E Traders");
  const digits = String(Date.now()).slice(-4);
  await page.getByLabel(/^GSTIN/).fill(`29EEEEE${digits}E1Z${digits[0]}`);
  await page.getByRole("button", { name: "Register as dealer" }).click();
  await page.waitForURL(/\/dashboard/);
  await expect(page.getByText("Confirm your email to list rates.")).toBeVisible();
});

test("an invalid password-reset link shows a clear error", async ({ page }) => {
  await page.goto("/login?mode=reset&token=not-a-real-token-000000000000000000");
  await page.getByLabel(/^New password/).fill("newpass123");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText(/expired|invalid|already been used/i)).toBeVisible();
});

test("supplier's held price is approved by an admin, then restored", async ({ browser }) => {
  const sup = await newPage(browser);
  await signIn(sup, SUPPLIER);
  const listing = sup.getByRole("listitem").filter({ has: sup.getByText("PSC Cement", { exact: true }) });
  const editPrice = async (value?: (cur: number) => number) => {
    await listing.getByRole("button", { name: "Edit price" }).click();
    const input = listing.getByLabel(/Price per bag/);
    const cur = Number(await input.inputValue());
    if (value) { await input.fill(String(value(cur))); await listing.getByRole("button", { name: "Save price" }).click(); }
    return cur;
  };
  const original = await editPrice();
  await listing.getByLabel(/Price per bag/).fill(String(Math.round(original * 1.35)));
  await listing.getByRole("button", { name: "Save price" }).click();
  await expect(sup.getByText(/held for admin review/).first()).toBeVisible();

  const admin = await newPage(browser);
  await signIn(admin, ADMIN);
  const row = admin.getByRole("row").filter({ hasText: "Shree Durga Cement Agencies" }).filter({ hasText: "PSC Cement" });
  await row.getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText(/Price approved/)).toBeVisible();

  await sup.reload();
  await editPrice(() => original); // a 26% drop back: under the 30% rule, so it goes live
  await expect(sup.getByText("Price saved. Open comparison pages update now.")).toBeVisible();
});

test("a supplier's confirmed price reaches an open compare page live", async ({ browser }) => {
  const buyer = await newPage(browser);
  await buyer.goto(OPC_MANGALURU);
  await expect(buyer.getByText("Live · prices update here automatically")).toBeVisible();

  const sup = await newPage(browser);
  await signIn(sup, SUPPLIER);
  const opc = sup.getByRole("listitem").filter({ has: sup.getByText("OPC 53 Grade Cement", { exact: true }) });
  await opc.getByRole("button", { name: "Confirm unchanged" }).click();
  await expect(sup.getByText(/price confirmed for today/)).toBeVisible();

  await expect(buyer.getByText("Price updated by Shree Durga Cement Agencies.")).toBeAttached({ timeout: 10_000 });
});

test("mobile: compare fits a 375px screen with the sticky inquiry bar", async ({ browser }) => {
  const page = await newPage(browser, { viewport: { width: 375, height: 812 } });
  await page.goto(OPC_MANGALURU);
  await expect(page.getByText("Best landed")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send inquiry" }).last()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("a sleeping API shows 'waking up', then the page loads by itself", async ({ browser }) => {
  // Not guarded: the first two failures are simulated on purpose.
  const page = await (await browser.newContext()).newPage();
  let failures = 2;
  await page.route("**/api/materials?**", (route) => (failures-- > 0 ? route.fulfill({ status: 502, body: "Bad Gateway" }) : route.continue()));
  await page.goto("/materials?city=1");
  await expect(page.getByText("The server is waking up")).toBeVisible();
  await expect(page.getByText("OPC 53 Grade Cement").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("The server is waking up")).toBeHidden();
});

test("home: city cards show today's rates", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today's building material rates, near you." })).toBeVisible();
  const mangaluru = page.getByRole("button", { name: /Mangaluru/ });
  await expect(mangaluru).toContainText("OPC 53 Grade Cement");
  await mangaluru.click();
  await page.waitForURL(/\/materials\?city=1/);
});

test("home: 'Use my location' opens the nearest city with the nearest delivery area", async ({ browser }) => {
  const page = await newPage(browser, { permissions: ["geolocation"], geolocation: { latitude: 12.874, longitude: 74.862 } }); // Kankanady
  await page.goto("/");
  await page.getByRole("button", { name: "Use my location" }).click();
  await page.waitForURL(/\/materials\?city=1&loc=2/);
  await page.getByRole("link", { name: /Compare OPC 53 Grade Cement/ }).click();
  await page.waitForURL(/\/compare\/1\?city=1&loc=2/);
  await expect(page.getByText(/delivered to Kankanady/)).toBeVisible();
});

test("home: refusing location falls back to choosing a city", async ({ browser }) => {
  const page = await newPage(browser); // no permission granted: the browser refuses
  await page.goto("/");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByText("No problem. Choose your city below.")).toBeVisible({ timeout: 15_000 });
});

test("compare: metadata load error clears aria-busy on the offers section", async ({ page }) => {
  await page.route("**/api/meta", (route) =>
    route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "unavailable", message: "Simulated metadata failure." }) }),
  );
  await page.goto("/compare/1");
  await expect(page.getByText("Couldn't load comparison options. Check your connection and try again.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Offers" })).toHaveAttribute("aria-busy", "false");
});

test("inquiries: form disables submission and explains while waiting for supplier data", async ({ page }) => {
  await signIn(page, "ravi.kumar@demo.nirmaanrate.in");
  let releaseSupplier!: () => void;
  const gate = new Promise<void>((resolve) => { releaseSupplier = resolve; });
  await page.route("**/api/suppliers/1", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/inquiries?new=1&supplier=1&material=1&qty=100");
  const submitBtn = page.locator("form").getByRole("button", { name: "Send inquiry" });
  await expect(submitBtn).toBeDisabled();
  await expect(page.getByRole("status").filter({ hasText: /Loading supplier/ })).toBeVisible();
  releaseSupplier();
  await expect(submitBtn).toBeEnabled();
  await expect(page.getByRole("status").filter({ hasText: /Loading supplier/ })).toBeHidden();
});
