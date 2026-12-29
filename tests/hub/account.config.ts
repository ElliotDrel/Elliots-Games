import { defineConfig } from "@playwright/test";
import { browserConfig } from "../browser";

export default defineConfig({
  ...browserConfig("account"),
  testMatch: "account.pw.ts",
});
