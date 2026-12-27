// The game entry has no trailing slash, so the registration includes it.
export async function prepareOffline(game: "night-shift" | "manic-minute") {
	const path = `/${game}`;
	await navigator.serviceWorker.register(`${path}/sw.js`, { scope: path });
	// The worker activates only after it has cached a complete, anonymous shell.
	await navigator.serviceWorker.ready;
}
