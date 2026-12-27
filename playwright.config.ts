import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  testIgnore: "**/paircast/**",
  timeout: 90000,
  expect: { timeout: 8500 },
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:3278",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    trace: "retain-on-failure",
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: "npm run start -- -H 127.0.0.1 -p 3278",
        url: "http://127.0.0.1:3278/robots.txt",
        reuseExistingServer: false,
      },
});
