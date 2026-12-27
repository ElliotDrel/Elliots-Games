/* global manifest */
const { version, pages, assets, prefix } = manifest;
const anonymous = (url) => new Request(url, { credentials: "omit" });
function gameFont(url) {
	// Vercel inserts an immutable/ directory between static/ and media/.
	const filename = url.pathname.match(/^\/_next\/static\/(?:immutable\/)?media\/([^/]+\.woff2)$/)?.[1];
	return filename && manifest.fonts.some((family) => filename.startsWith(family));
}
async function install() {
	const cache = await caches.open(version);
	const files = new Set(assets);
	// Discover only the hashed Next assets referenced by the game's static pages.
	await Promise.all(
		pages.map(async (path) => {
			const response = await fetch(path, { cache: "reload", credentials: "omit" });
			if (!response.ok || response.redirected || !response.headers.get("content-type")?.includes("text/html")) throw new Error(path);
			const html = await response.clone().text();
			for (const [, file] of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g))
				files.add(file);
			await cache.put(path, response);
		}),
	);
	await cache.addAll([...files].map(anonymous));
	const fonts = new Set();
	for (const file of files) {
		if (!file.split("?")[0].endsWith(".css")) continue;
		const css = await (await cache.match(file)).text();
		for (const [, path] of css.matchAll(/url\(["']?([^"')]+\.woff2(?:\?[^"')]*)?)["']?\)/g)) {
			const url = new URL(path, new URL(file, self.location.origin));
			// Shared hub CSS may reference many other themes. Cache only fonts used in this game.
			if (url.origin === self.location.origin && gameFont(url)) fonts.add(url.href);
		}
	}
	await cache.addAll([...fonts].map(anonymous));
}
self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) =>
	event.waitUntil(
		(async () => {
			for (const name of await caches.keys())
				if (name.startsWith(prefix) && name !== version) await caches.delete(name);
			await self.clients.claim();
		})(),
	),
);
self.addEventListener("fetch", (event) => {
	const request = event.request;
	const url = new URL(request.url);
	if (request.method !== "GET" || url.origin !== self.location.origin || request.headers.has("rsc")) return;
	const page = request.mode === "navigate" && pages.includes(url.pathname);
	if (!page && !assets.includes(url.pathname) && !url.pathname.startsWith("/_next/static/")) return;
	event.respondWith(
		(async () => {
			const cache = await caches.open(version);
			if (page) {
				try {
					return await fetch(request);
				} catch {
					return (await cache.match(url.pathname)) || Response.error();
				}
			}
			return (await cache.match(assets.includes(url.pathname) ? url.pathname : request)) || fetch(request);
		})(),
	);
});
