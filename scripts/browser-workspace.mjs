import { constants, cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";

// Next also writes tsconfig, next-env.d.ts and dev locks. Isolate the whole
// project, including uncommitted source. Turbopack requires dependencies inside
// its root, so use copy-on-write where available instead of a symlink.
export function enterWorkspace({ built = false } = {}) {
  const root = process.cwd();
  if (built && !existsSync(".next/BUILD_ID")) {
    throw new Error("Run npm run build first, or npm run test:verify for an isolated build.");
  }
  const dir = mkdtempSync(join(tmpdir(), "games-test-"));
  process.once("exit", () => {
    process.chdir(root);
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  process.once("SIGTERM", () => process.exit(143));
  process.once("SIGINT", () => process.exit(130));

  cpSync(root, dir, {
    recursive: true,
    verbatimSymlinks: true,
    mode: constants.COPYFILE_FICLONE,
    filter(path) {
      const [name, child] = relative(root, path).split(sep);
      if (name === ".next") return built && !["cache", "dev"].includes(child);
      if (name.startsWith(".") || name.endsWith(".tsbuildinfo")) return false;
      if (["test-results", "playwright-report", "coverage", "next-env.d.ts"].includes(name))
        return false;
      if (name === "supabase" && child?.startsWith(".")) return false;
      return name !== "node_modules" || child !== ".cache";
    },
  });
  process.chdir(dir);
  for (const key of Object.keys(process.env)) {
    if (
      /^(NEXT_PUBLIC_|SUPABASE_|BASE_URL$|PLAYWRIGHT_TEST_BASE_URL$|PREVIEW_CHECK_ORIGIN$|PORT$|SHOTS$)/.test(
        key,
      )
    )
      delete process.env[key];
  }
  process.env.NEXT_TELEMETRY_DISABLED = "1";
}
