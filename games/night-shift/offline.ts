// Cache a fresh, anonymous document with its own hashed assets. Client
// navigation may have loaded only a subset of the standalone entry chunks.
export async function prepareOffline() {
	const path = "/night-shift";
	const registration = await navigator.serviceWorker.register(`${path}/sw.js`, { scope: path });
	const response = await fetch(path, { credentials: "omit", cache: "reload" });
	if (!response.ok || response.redirected || !response.headers.get("content-type")?.includes("text/html"))
		throw new Error("Offline shell unavailable");
	const doc = new DOMParser().parseFromString(await response.clone().text(), "text/html");
	const assets = new Set<string>();
	for (const node of doc.querySelectorAll("script[src],link[href]")) {
		const url = new URL(node.getAttribute("src") ?? node.getAttribute("href") ?? "", location.origin);
		if (url.origin === location.origin && url.pathname.startsWith("/_next/static/")) assets.add(url.href);
	}
	if (!assets.size) throw new Error("Missing game assets");
	const cache = await caches.open("night-shift-shell-v1");
	for (const file of ["manifest.webmanifest", "icon-192.png", "icon-512.png"]) assets.add(`${path}/${file}`);
	await cache.addAll([...assets].map((url) => new Request(url, { credentials: "omit" })));
	await cache.put(path, response);
	const worker = registration.active ?? registration.waiting ?? registration.installing;
	if (!worker) throw new Error("Offline worker unavailable");
	if (worker.state !== "activated")
		await new Promise<void>((resolve, reject) => {
			function changed() {
				if (worker?.state === "activated") resolve();
				else if (worker?.state === "redundant") reject(new Error("Offline worker unavailable"));
			}
			worker.addEventListener("statechange", changed);
			changed();
		});
}
