import { defineConfig, devices } from "@playwright/test";

/**
 * Full cross-browser + responsive matrix is defined here for local/nightly use
 * (`npm run e2e` runs all projects). CI runs only `chromium-desktop` on every PR
 * for fast feedback — see .github/workflows/ci.yml.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? [["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium-desktop",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox-desktop",
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit-desktop",
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "mobile-chrome",
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "mobile-safari",
      use: { ...devices["iPhone 14"] },
    },
  ],
  webServer: [
    {
      command:
        "node ../backend/node_modules/tsx/dist/cli.mjs ../backend/test/browser-server.ts",
      url: "http://localhost:4000/api/ready",
      reuseExistingServer: false,
      timeout: 120000,
    },
    {
      command: "npm run build && npm run start",
      url: "http://localhost:3000",
      reuseExistingServer: false,
      timeout: 240000,
      env: { NEXT_PUBLIC_API_URL: "http://localhost:4000/api/v1" },
    },
  ],
});
