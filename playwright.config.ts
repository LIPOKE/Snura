import { defineConfig, devices } from "@playwright/test";

/**
 * E2E testy proti lokálnemu Supabase (`npx supabase start`) a produkčnému buildu.
 * Spustenie: npm run build && npm run test:e2e
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    ...devices["iPhone 13"],
    browserName: "chromium",
    locale: "sk-SK",
    timezoneId: "Europe/Bratislava",
    trace: "off",
  },
  webServer: {
    command: "npm run start -- -p 3000",
    url: "http://localhost:3000/prihlasenie",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
