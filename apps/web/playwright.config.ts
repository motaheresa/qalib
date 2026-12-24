import { defineConfig, devices } from "@playwright/test";

const CI = process.env.CI !== undefined;
const API_PORT = 3000;
const WEB_PORT = 3001;

/**
 * End-to-end tests against the built apps: Playwright starts the Nest server
 * (ROLE=web) and the web app, then drives Chromium. Both must be built first
 * (`pnpm build` at the root), and the server needs DATABASE_URL (in CI from
 * the workflow, locally from apps/server/.env) with migrations applied.
 */
export default defineConfig({
  testDir: "e2e",
  forbidOnly: CI,
  // No retries: a flaky e2e test should fail loudly, not pass on a rerun.
  retries: 0,
  reporter: CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${String(WEB_PORT)}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "api",
      command: "node dist/main.js",
      cwd: "../server",
      // Wait for readiness, not just liveness: the tests start only once the
      // API answers with a working database connection.
      url: `http://127.0.0.1:${String(API_PORT)}/api/health/ready`,
      env: {
        ROLE: "web",
        PORT: String(API_PORT),
        RUN_MIGRATIONS: "false",
      },
      reuseExistingServer: !CI,
      timeout: 60_000,
    },
    {
      name: "web",
      command: "pnpm start",
      url: `http://localhost:${String(WEB_PORT)}/en`,
      env: {
        API_INTERNAL_URL: `http://127.0.0.1:${String(API_PORT)}`,
      },
      reuseExistingServer: !CI,
      timeout: 120_000,
    },
  ],
});
