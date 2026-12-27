/* global manifest */
const { version, pages, assets } = manifest;
async function install() {
	const cache = await caches.open(version);
	const files = new Set(assets);
	// Discover only the hashed Next assets referenced by Mafia's static pages.
	await Promise.all(
		pages.map(async (path) => {
			const response = await fetch(path, { cache: "reload", credentials: "omit" });
			if (!response.ok || response.redirected) throw new Error(path);
			const html = await response.clone().text();
			for (const [, file] of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css|woff2)(?:\?[^"]*)?)"/g))
				files.add(file);
			await cache.put(path, response);
		}),
	);
	await cache.addAll([...files]);
	const fonts = new Set();
	for (const file of files) {
		if (!file.split("?")[0].endsWith(".css")) continue;
		const css = await (await cache.match(file)).text();
		for (const [, path] of css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)) {
			const url = new URL(path, new URL(file, self.location.origin));
			if (url.origin === self.location.origin && url.pathname.startsWith("/_next/static/")) fonts.add(url.href);
		}
	}
	await cache.addAll([...fonts]);
}
self.addEventListener("install", (event) => event.waitUntil(install()));
self.addEventListener("activate", (event) =>
	event.waitUntil(
		(async () => {
			for (const name of await caches.keys())
				if (name.startsWith("games-mafia-") && name !== version) await caches.delete(name);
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
			return (await cache.match(request)) || fetch(request);
		})(),
	);
});
