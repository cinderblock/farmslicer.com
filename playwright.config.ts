import { defineConfig, devices } from "@playwright/test";

const hosting = /hosting\.spec\.ts$/;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: hosting,
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testIgnore: hosting,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testIgnore: hosting,
    },
    // Status codes and headers from the built site as Cloudflare serves it.
    {
      name: "hosting",
      testMatch: hosting,
      use: { baseURL: "http://localhost:4173" },
    },
  ],
  webServer: [
    {
      command: "bun run dev",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
    },
    {
      // The port is set in wrangler.jsonc.
      command: "bun run build && bun run preview",
      url: "http://localhost:4173",
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
