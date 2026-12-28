import { defineConfig } from "@playwright/test";

/**
 * Browser tests of the 3D print shop with its real backend and made-up records.
 *
 * They need a checkout of motoclub-connect-backend (SHOP_BACKEND_DIR) and a MongoDB replica set on this computer
 * (SHOP_TEST_MONGO_URI). Uses the Google Chrome already installed. SKIP_BUILD=1 reuses the last build.
 */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/build.ts",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: "list",
  use: { channel: "chrome", trace: "retain-on-failure", permissions: ["clipboard-read", "clipboard-write"] },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { viewport: { width: 375, height: 700 }, hasTouch: true } },
  ],
});
