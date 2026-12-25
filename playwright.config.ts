import { defineConfig, devices } from "@playwright/test";

/** The browser tests run the production build against their own database, filled by `npm run setup`. */
const DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://umbra:umbra@localhost:5432/umbra_e2e";
const PORT = Number(process.env.E2E_PORT ?? 3199), APP_URL = `http://localhost:${PORT}`;
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: 3, timeout: 60_000, reporter: "list",
  use: { baseURL: APP_URL, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /(mobile|a11y)\.spec\.ts/ },
  ],
  webServer: {
    command: `npm run setup && npx next start -p ${PORT}`, url: `${APP_URL}/about`, timeout: 90_000, reuseExistingServer: false,
    env: { DATABASE_URL, APP_URL, AI_PROVIDER: "", EMBEDDING_PROVIDER: "", COMMUNITY: "on" },
  },
});
