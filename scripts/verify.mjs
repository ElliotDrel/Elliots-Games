import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { enterWorkspace } from "./browser-workspace.mjs";

process.env.GAMES_RESULTS = resolve("test-results");
enterWorkspace();
for (const script of ["check", "check-previews", "test:browser"]) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, "run", script], {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
