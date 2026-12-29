import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, globSync } from "node:fs";
import ts from "typescript";
import { help } from "../components/game-help/content.ts";
import { catalog } from "../components/home/games.ts";
import { playLink } from "../components/hub/links.ts";
import { bySlug } from "../lib/discovery/games.ts";
import { gameNames } from "../lib/hub/model.ts";
import { gameSlug } from "./verify-game-slug.mjs";

function registration(slug) {
  assert(Object.hasOwn(gameNames, slug), `Unknown game "${slug}". Check games/registry.ts.`);
  const entries = catalog.filter((entry) => entry.game === slug);
  assert.equal(entries.length, 1, `Expected one directory entry for ${slug}.`);
  const [entry] = entries;
  assert.equal(entry.name, gameNames[slug], "Game names disagree in the hub and directory.");
  for (const key of ["name", "tagline", "people", "needs", "words"])
    assert(entry[key]?.trim(), `Missing directory field: ${key}`);
  assert(Number.isInteger(entry.min) && entry.min > 0, "Invalid minimum player count.");
  assert(
    (Number.isInteger(entry.max) || entry.max === Infinity) && entry.max >= entry.min,
    "Invalid maximum player count.",
  );
  assert(
    Number.isInteger(entry.phones) && entry.phones > 0 && entry.phones <= entry.min,
    "Invalid phone count.",
  );
  const listing = bySlug(slug);
  assert.equal(listing?.play, playLink(slug), "Missing discovery page or incorrect Play link.");
  assert(listing.steps.length && listing.faqs.length, `Missing instructions or FAQs for ${slug}.`);
  const guide = help[slug];
  assert(
    guide?.title.trim() && guide.players.trim() && guide.equipment.trim() && guide.faqs.length,
    `Incomplete game help for ${slug}.`,
  );
  for (const path of [`games/${slug}`, `app/${slug}/page.tsx`, `public/home/${slug}.svg`])
    assert(existsSync(path), `Missing ${path}`);
  if (listing.setups.some(({ net }) => net === "offline"))
    assert(existsSync(`app/${slug}/sw.js/route.ts`), `Missing offline worker for ${slug}.`);
}

// Use the project's aliases, JSX and strictness without needing a .next directory
// or writing the shared incremental build cache.
function typecheck(slug) {
  const config = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
  if (config.error)
    throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
  const { fileNames, options, errors } = ts.parseJsonConfigFileContent(
    {
      ...config.config,
      include: [
        `games/${slug}`,
        `app/${slug}`,
        `tests/${slug}`,
        "components/home/LidArt.tsx",
        "components/hub/Mark.tsx",
        "lib/discovery/games.ts",
      ],
    },
    ts.sys,
    process.cwd(),
    { incremental: false, noEmit: true },
  );
  const program = ts.createProgram(fileNames, options);
  const diagnostics = [...errors, ...ts.getPreEmitDiagnostics(program)];
  if (diagnostics.length)
    throw new Error(
      ts.formatDiagnosticsWithColorAndContext(diagnostics, {
        getCanonicalFileName: (path) => path,
        getCurrentDirectory: process.cwd,
        getNewLine: () => "\n",
      }),
    );
}

try {
  const slug = gameSlug("verify-game");
  registration(slug);
  const tests = globSync(`tests/${slug}/**/*.test.{ts,mts,js,mjs,cjs,cts}`);
  assert(tests.length, `Add unit tests in tests/${slug}/.`);
  typecheck(slug);
  const run = spawnSync(process.execPath, ["--import", "tsx", "--test", ...tests], {
    stdio: "inherit",
  });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exitCode = run.status ?? 1;
  else
    console.log(
      `Verified ${slug} registration, types and unit tests. Run npm run test:verify for browser coverage.`,
    );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
