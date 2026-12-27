import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const worker = readFileSync(new URL("../../games/offline/worker.js", import.meta.url), "utf8");
const origin = "https://games.example";

test("offline installation keeps the game's local and deployed font URLs intact", async () => {
  const html =
    '<link href="/_next/static/chunks/local.css"><link href="/_next/static/immutable/chunks/live.css?dpl=test">';
  const css = [
    "url(../media/space-mono-latin.abc.woff2)",
    'url("../media/space-mono-bold.def.woff2?dpl=test")',
    "url(../media/other-game.woff2)",
    "url(https://outside.example/_next/static/media/space-mono-external.woff2)",
    "url(/uploads/space-mono-user.woff2)",
  ].join(",");
  const files = [];
  const cache = {
    put() {},
    match: () => new Response(css),
    addAll(requests) {
      for (const request of requests) {
        assert.equal(request.credentials, "omit");
        files.push(request.url);
      }
    },
  };
  await runInNewContext(worker + "\ninstall()", {
    manifest: { pages: ["/manic-minute"], assets: [], fonts: ["space-mono-"] },
    self: { location: { origin }, addEventListener() {} },
    caches: { open: () => cache },
    fetch: () => new Response(html, { headers: { "Content-Type": "text/html" } }),
    URL,
    Request: class extends Request {
      constructor(path, options) {
        super(new URL(path, origin), options);
      }
    },
  });
  assert.deepEqual(files, [
    origin + "/_next/static/chunks/local.css",
    origin + "/_next/static/immutable/chunks/live.css?dpl=test",
    origin + "/_next/static/media/space-mono-latin.abc.woff2",
    origin + "/_next/static/media/space-mono-bold.def.woff2?dpl=test",
    origin + "/_next/static/immutable/media/space-mono-latin.abc.woff2",
    origin + "/_next/static/immutable/media/space-mono-bold.def.woff2?dpl=test",
  ]);
});
