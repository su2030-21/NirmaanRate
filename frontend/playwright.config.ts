import { defineConfig } from "@playwright/test";

// End-to-end tests (plan p30): drive the real UI against the real API and database.
// Runs on its own stack so your dev data is never touched and every run starts from the same seed:
//   API :4100 on database nirmaanrate_e2e (reset + seeded at start), production build of the frontend on :3100.
// One-time setup: createdb -h localhost -p 5433 -U nirmaan nirmaanrate_e2e   (see backend/README.md)
// Uses the installed Chrome, so no Playwright browser download is needed.
const API = "http://localhost:4100";
const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  workers: 1, // the journeys share demo accounts and prices
  use: { baseURL, channel: "chrome", trace: "retain-on-failure" },
  webServer: [
    {
      command: "npm --prefix ../backend run e2e:api",
      url: `${API}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { NODE_ENV: "development", PORT: "4100", DATABASE_URL: process.env.E2E_DATABASE_URL ?? "postgres://nirmaan@localhost:5433/nirmaanrate_e2e" },
    },
    {
      // shortcut: builds into .next, so a later local `npm start` points at :4100 until the next `npm run build`.
      command: "npx next build && npx next start -p 3100",
      url: `${baseURL}/materials`,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { API_URL: API, NEXT_PUBLIC_STREAM_URL: API },
    },
  ],
});
