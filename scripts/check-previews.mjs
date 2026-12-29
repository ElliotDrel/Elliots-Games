import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import next from "next";
import sharp from "sharp";

const site = "https://games.elliotdrel.com";
const manifest = (name) => JSON.parse(readFileSync(".next/" + name + ".json", "utf8"));
const built = Object.entries(manifest("prerender-manifest").routes);
const gameSlugs = new Set(
  built.filter(([, r]) => r.srcRoute === "/games/[slug]").map(([path]) => path.split("/")[2]),
);
assert(gameSlugs.size, "No generated game pages found for share card checks");
const paths = new Set([
  "/impostor/room?room=CHECK_PRIVATE",
  "/groups?invite=CHECK_PRIVATE",
  "/paircast?room=CHECK_PRIVATE",
  "/settings?returnTo=CHECK_PRIVATE",
]);
for (const [key, path] of Object.entries(manifest("app-path-routes-manifest"))) {
  if (!key.endsWith("/page") || path.startsWith("/_")) continue;
  if (!path.includes("[")) paths.add(path);
  else {
    const samples = built.filter(([, r]) => r.srcRoute === path);
    assert(samples.length, "No preview cases for " + path);
    for (const [url] of samples) paths.add(url);
  }
}

const external = process.env.PREVIEW_CHECK_ORIGIN;
const app = external ? null : next({ dev: false, hostname: "127.0.0.1" });
let server;
try {
  let base = external;
  if (app) {
    await app.prepare();
    server = createServer(app.getRequestHandler()).listen(0, "127.0.0.1");
    await once(server, "listening");
    base = "http://127.0.0.1:" + server.address().port;
  }
  const images = new Set();
  for (const agent of ["facebookexternalhit/1.1", "Slackbot-LinkExpanding 1.0"]) {
    async function get(path) {
      const response = await fetch(new URL(path, base), {
        headers: { "user-agent": agent },
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(response.status, 200, agent + " " + path + " returned " + response.status);
      return response;
    }
    for (const path of paths) {
      const html = await (await get(path)).text();
      const tags = html.match(/<(?:meta|link)\b[^>]*>/gi) || [];
      function value(name, attr = "content") {
        const tag = tags.find((t) =>
          ["property", "name", "rel"].some((a) => t.includes(a + '="' + name + '"')),
        );
        const result = tag?.match(new RegExp(" " + attr + '="([^"]+)"'))?.[1];
        assert(
          result?.trim() && !result.includes("CHECK_PRIVATE"),
          path + " missing or unsafe " + name,
        );
        return result;
      }
      for (const key of [
        "og:title",
        "og:description",
        "og:image:alt",
        "description",
        "twitter:title",
        "twitter:description",
      ])
        value(key);
      assert.equal(value("canonical", "href"), value("og:url"), path);
      assert.equal(new URL(value("og:url")).origin, site, path);
      assert.equal(value("twitter:card"), "summary_large_image", path);
      const image = value("og:image");
      assert.equal(image, value("twitter:image"), path);
      const url = new URL(image);
      assert.equal(url.origin, site, path);
      const [, root, child, topic] = new URL(path, site).pathname.split("/");
      const slug = root === "games" ? (topic ? undefined : child) : root;
      if (gameSlugs.has(slug))
        assert.equal(url.pathname, "/share/" + slug, path + " used another game’s card");
      if (images.has(agent + image)) continue;
      const response = await get(url.pathname + url.search);
      assert.match(response.headers.get("content-type") || "", /^image\/(png|jpeg)/, image);
      const bytes = Buffer.from(await response.arrayBuffer());
      assert(bytes.length < 5000000, image + " exceeds image size limit");
      const { info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height], [1200, 630], image);
      images.add(agent + image);
    }
  }
  console.log(
    "Verified " +
      paths.size +
      " page and private-link cases across two crawlers, " +
      images.size +
      " image fetches.",
  );
} finally {
  server?.close();
  await app?.close();
}
