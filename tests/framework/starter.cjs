// Runs only inside the disposable project after create-game has registered both games.
const assert = require("node:assert/strict");
const test = require("node:test");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

test("the server-rendered starter has rules, a preview and directory artwork", () => {
  // Next handles CSS modules in production. Only the markup matters in this process.
  require.extensions[".css"] = () => {};
  const routes = require("../../app/sitemap.ts")
    .default()
    .map(({ url }) => new URL(url).pathname);
  assert(routes.includes("/last-token"));
  assert(routes.includes("/games/last-token"));
  const page = require("../../app/last-token/page.tsx");
  const { listing } = require("../../lib/discovery/games.ts");
  const { default: LidArt } = require("../../components/home/LidArt.tsx");
  const { default: Mark } = require("../../components/hub/Mark.tsx");
  const game = "last-token";
  const data = listing(game);
  assert.equal(data.name, "Last Token");
  assert.equal(data.minutes, 2);
  assert.deepEqual(data.setups, [{ phones: "one", net: "offline" }]);
  assert.equal(page.metadata.title, data.name);
  assert.equal(page.metadata.description, data.tagline);
  assert.equal(new URL(page.metadata.alternates.canonical).pathname, "/last-token");
  assert.equal(page.metadata.openGraph.url, page.metadata.alternates.canonical);
  assert.ok(page.metadata.openGraph.images[0].url);
  assert.equal(page.metadata.twitter.card, "summary_large_image");
  const html = renderToStaticMarkup(createElement(page.default));
  assert.match(html, /How to play Last Token/);
  assert.match(html, /Player 1 vs. Player 2/);
  assert.match(renderToStaticMarkup(createElement(LidArt, { game })), /\/home\/last-token.svg/);
  assert.match(renderToStaticMarkup(createElement(Mark, { game })), /<path/);
});

test("the worker caches an anonymous game page without evicting similarly named games", async () => {
  const worker = require("../../app/last-token/sw.js/route.ts").GET();
  const other = require("../../app/last-token-extra/sw.js/route.ts").GET();
  const manifest = async (response) =>
    JSON.parse((await response.text()).match(/^const manifest=(.*);/)[1]);
  assert.equal(worker.headers.get("Service-Worker-Allowed"), "/last-token");
  const first = await manifest(worker);
  assert.deepEqual(first.pages, ["/last-token"]);
  assert.equal((await manifest(other)).version.startsWith(first.prefix), false);
});
