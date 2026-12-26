import { defineConfig } from "@playwright/test";

const baseURL = process.env.MAFIA_URL ?? "http://127.0.0.1:3472";
export default defineConfig({
	testDir: "./tests",
	testMatch: "**/*.spec.ts",
	timeout: 60000,
	fullyParallel: true,
	workers: 3,
	use: {
		baseURL,
		channel: process.env.MAFIA_BROWSER ?? (process.platform === "win32" ? "msedge" : "chromium"),
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true,
	},
	webServer: process.env.MAFIA_URL ? undefined : { command: "pnpm start -H 127.0.0.1 -p 3472", url: baseURL },
});
