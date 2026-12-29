import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "game-framework-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const file of [
    "package.json",
    "tsconfig.json",
    "app/sitemap.ts",
    "templates/game",
    "components",
    "lib",
    "games/local.ts",
    "games/offline",
    "scripts/create-game.mjs",
    "scripts/verify-game.mjs",
    "scripts/verify-game-slug.mjs",
  ]) {
    cpSync(file, join(root, file), { recursive: true });
  }
  writeFileSync(join(root, "games/registry.ts"), "export {};\n");
  for (const dir of ["app", "public/home", "tests"])
    mkdirSync(join(root, dir), { recursive: true });
  symlinkSync(resolve("node_modules"), join(root, "node_modules"), "junction");
  const read = (path) => readFileSync(join(root, path), "utf8");
  function run(command, ...args) {
    // Give the generated game's tests an independent Node test runner.
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const { status, stdout, stderr, error } = spawnSync("npm", ["run", command, "--", ...args], {
      cwd: root,
      encoding: "utf8",
      env,
    });
    if (error) throw error;
    return { status, output: stdout + stderr };
  }
  return { root, run, read };
}

test("two isolated games share the registry, hub, discovery and offline defaults", (t) => {
  const { run, read, root } = fixture(t);
  for (const slug of ["last-token", "last-token-extra"]) {
    const created = run("create-game", slug);
    assert.equal(created.status, 0, created.output);
  }
  const page = read("app/last-token/page.tsx");
  cpSync("tests/framework/starter.cjs", join(root, "tests/last-token/starter.test.cjs"));
  const verified = run("verify-game", "last-token");
  assert.equal(verified.status, 0, verified.output);
  assert.match(verified.output, /guests start immediately/);
  assert.match(verified.output, /server-rendered starter/);
  const registry = read("games/registry.ts");
  assert.notEqual(run("create-game", "last-token").status, 0);
  assert.equal(read("games/registry.ts"), registry);
  assert.equal(read("app/last-token/page.tsx"), page);
  rmSync(join(root, "tests/last-token-extra/rules.test.ts"));
  assert.match(run("verify-game", "last-token-extra").output, /Add unit tests/);
  const file = "games/last-token/definition.ts";
  writeFileSync(join(root, file), read(file).replace("min: 2", "min: 3"));
  assert.match(run("verify-game", "last-token").output, /maximum player count/);
});

test("bad arguments, existing artwork and unknown games fail without registering a game", (t) => {
  const { run, read, root } = fixture(t);
  const registry = read("games/registry.ts");
  for (const args of [[], ["../escape"], ["bad--slug"], ["one", "two"], ["games"], ["mafia"]]) {
    assert.notEqual(run("create-game", ...args).status, 0);
  }
  writeFileSync(join(root, "public/home/keep.svg"), "original");
  assert.match(run("create-game", "keep").output, /already exists/);
  assert.equal(read("public/home/keep.svg"), "original");
  assert.equal(existsSync(join(root, "games/keep")), false);
  assert.equal(read("games/registry.ts"), registry);
  assert.match(run("verify-game", "unknown").output, /Unknown game/);

  // Simulate a late write conflict after some files have already been made.
  writeFileSync(join(root, "templates/game/public/home/keep.svg.tpl"), "conflict");
  assert.notEqual(run("create-game", "blocked").status, 0);
  for (const path of ["games/blocked", "app/blocked", "tests/blocked", "public/home/blocked.svg"])
    assert.equal(existsSync(join(root, path)), false, path);
  assert.equal(read("public/home/keep.svg"), "original");
  assert.equal(read("games/registry.ts"), registry);
});
