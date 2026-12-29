import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import type { PlaywrightTestConfig } from "@playwright/test";

export function browserConfig(suite: "e2e" | "account" | "paircast"): PlaywrightTestConfig {
  // Playwright reloads the config in each worker. Keep the same run directory
  // in those workers, even when another copy of this suite starts concurrently.
  if (!process.env.TEST_WORKER_INDEX) process.env.GAMES_BROWSER_RUN = randomUUID();
  const outputDir = resolve(
    process.env.GAMES_RESULTS || "test-results",
    suite,
    process.env.GAMES_BROWSER_RUN ?? randomUUID(),
  );
  const external = suite === "e2e" && process.env.BASE_URL;
  return {
    outputDir,
    workers: 3,
    forbidOnly: !!process.env.CI,
    timeout: 90_000,
    expect: { timeout: 10_000 },
    use: {
      ...(external ? { baseURL: external } : {}),
      viewport: suite === "paircast" ? { width: 360, height: 640 } : { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      trace: "retain-on-failure",
      screenshot: "only-on-failure",
    },
    webServer: external
      ? undefined
      : {
          cwd: process.cwd(),
          command: `node scripts/browser-server.mjs ${suite}`,
          wait: {
            stdout: /Games ready at (?<PLAYWRIGHT_TEST_BASE_URL>http:\/\/127\.0\.0\.1:\d+)\//,
          },
          gracefulShutdown: { signal: "SIGTERM", timeout: 15_000 },
          timeout: 120_000,
        },
  };
}
