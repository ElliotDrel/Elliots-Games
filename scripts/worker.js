const cacheName = "night-shift-__BUILD__";
const files = ["__FILES__"];
self.addEventListener("install", (event) => {
	// Install the HTML and its matching chunk hashes together even after a long time offline.
	const requests = files.map((url) => new Request(url, { cache: "reload" }));
	event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(requests)));
});
self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys.filter((key) => key.startsWith("night-shift-") && key !== cacheName).map((key) => caches.delete(key)),
				),
			)
			.then(() => self.clients.claim()),
	);
});
self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);
	if (event.request.method !== "GET" || url.origin !== self.location.origin || !files.includes(url.pathname)) return;
	event.respondWith(
		caches
			.open(cacheName)
			.then((cache) => cache.match(url.pathname))
			.then((hit) => hit ?? fetch(event.request)),
	);
});
