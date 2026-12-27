import { readFileSync } from "node:fs";

// Statically generated once per build. Each game upgrades its cache independently.
export function gameWorker({
	game,
	pages = [""],
	assets,
	fonts = [],
}: {
	game: "mafia" | "manic-minute" | "night-shift";
	pages?: readonly string[];
	assets: string[];
	fonts?: string[];
}) {
	const scope = `/${game}`;
	const prefix = `games-${game}-`;
	const manifest = {
		prefix,
		version: prefix + crypto.randomUUID(),
		pages: pages.map((page) => scope + page),
		assets: assets.map((asset) => `${scope}/${asset}`),
		fonts,
	};
	const code = readFileSync("games/offline/worker.js", "utf8");
	return new Response(`const manifest=${JSON.stringify(manifest)};\n${code}`, {
		headers: {
			"Content-Type": "application/javascript",
			"Service-Worker-Allowed": scope,
			"Cache-Control": "no-cache",
		},
	});
}
