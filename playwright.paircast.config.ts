import { defineConfig } from "@playwright/test";

// These two loopback services are always started together. Never reuse another
// server or inherit real credentials or a deployed BASE_URL from the shell.
const app = "http://127.0.0.1:38114";
const rooms = "http://127.0.0.1:38113";
export default defineConfig({
  testDir: "./tests/paircast/e2e",
  workers: 3,
  timeout: 90000,
  expect: { timeout: 8500 },
  use: {
    baseURL: app,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    isMobile: true,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node tests/paircast/local-rooms.mjs",
      url: `${rooms}/ready`,
      reuseExistingServer: false,
      env: { PORT: new URL(rooms).port },
    },
    {
      command: "node node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 38114",
      url: `${app}/paircast`,
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        NEXT_TELEMETRY_DISABLED: "1",
        NEXT_PUBLIC_SUPABASE_URL: rooms,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "paircast-test-browser",
        SUPABASE_SECRET_KEY: "paircast-test-server",
      },
    },
  ],
});
