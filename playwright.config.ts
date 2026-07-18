import { defineConfig, devices } from "@playwright/test";

// Port is overridable so a local run can dodge a port already taken by another
// project; CI leaves PORT unset and uses 3000.
const PORT = process.env.PORT ?? "3000";
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  // CI runs against a production build; local runs hit `next dev`, whose
  // first-request compile per route can take tens of seconds — a single test
  // may pay that several times (login page, target page, dynamic detail).
  timeout: process.env.CI ? 30_000 : 240_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [["github"], ["html", { open: "never" }]]
    : "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: process.env.CI ? "pnpm start" : "pnpm dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
