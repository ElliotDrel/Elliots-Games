import { defineConfig } from "@playwright/test";

// Compile the browser client against loopback even when local credentials exist.
// Run this independently of the production build and its guest-only test server.
const baseURL = "http://127.0.0.1:3357";
export default defineConfig({
  testMatch: "account.pw.ts",
  timeout: 90000,
  expect: { timeout: 10000 },
  use: { baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  webServer: {
    cwd: process.cwd(),
    command: "npm run dev -- -H 127.0.0.1 -p 3357",
    url: `${baseURL}/robots.txt`,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: baseURL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test-only",
      NEXT_PUBLIC_GAME_SIGN_IN_METHODS: "email,google",
    },
  },
});
