import { defineConfig } from "@playwright/test";
import { browserConfig } from "./tests/browser";

const config = browserConfig("paircast");
export default defineConfig({
  ...config,
  testDir: "./tests/paircast/e2e",
  use: { ...config.use, channel: process.env.PLAYWRIGHT_CHANNEL },
});
