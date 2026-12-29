import { defineConfig } from "@playwright/test";
import { browserConfig } from "./tests/browser";

export default defineConfig({
  ...browserConfig("e2e"),
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  testIgnore: "**/paircast/**",
  projects: [
    { name: "chromium" },
    {
      name: "webkit",
      testMatch: "**/mobile.smoke.spec.ts",
      use: { browserName: "webkit" },
    },
    {
      name: "firefox",
      testMatch: "**/mobile.smoke.spec.ts",
      use: { browserName: "firefox", isMobile: false },
    },
  ],
});
